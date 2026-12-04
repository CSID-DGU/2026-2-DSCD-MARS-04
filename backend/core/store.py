"""PostgreSQL 저장소. 행 하나에 JSON을 담는 단순 구조로 두고, 조회 조건에 쓰는 열만 따로 뺀다."""

from __future__ import annotations

from datetime import UTC, datetime
from uuid import uuid4

from psycopg.types.json import Jsonb
from psycopg_pool import ConnectionPool

# Supabase는 public 표를 Data API로 노출하므로 RLS를 켜 둔다. 서버는 소유자 역할이라 영향이 없다.
SCHEMA = """
CREATE TABLE IF NOT EXISTS documents (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, data JSONB NOT NULL
);
CREATE INDEX IF NOT EXISTS documents_user_id ON documents (user_id);
CREATE TABLE IF NOT EXISTS cards (
    id TEXT PRIMARY KEY, document_id TEXT NOT NULL, ord INTEGER NOT NULL, data JSONB NOT NULL
);
CREATE INDEX IF NOT EXISTS cards_document_id ON cards (document_id);
CREATE TABLE IF NOT EXISTS checks (
    card_id TEXT NOT NULL, card_version INTEGER NOT NULL, data JSONB NOT NULL,
    PRIMARY KEY (card_id, card_version)
);
CREATE TABLE IF NOT EXISTS jobs (
    id TEXT PRIMARY KEY, document_id TEXT NOT NULL, user_id TEXT NOT NULL, data JSONB NOT NULL
);
CREATE INDEX IF NOT EXISTS jobs_document_id ON jobs (document_id);
-- owner_id가 비어 있으면 모두에게 보이는 글, 있으면 그 사용자가 등록한 출처에서 모은 글이다
CREATE TABLE IF NOT EXISTS sources (
    id TEXT PRIMARY KEY, source_type TEXT NOT NULL, org TEXT NOT NULL, url TEXT NOT NULL,
    title TEXT NOT NULL, category TEXT, published_at TEXT, body TEXT,
    keywords JSONB NOT NULL DEFAULT '[]', license TEXT NOT NULL, collected_at TEXT NOT NULL,
    owner_id TEXT
);
CREATE INDEX IF NOT EXISTS sources_collected_at ON sources (collected_at DESC);
CREATE TABLE IF NOT EXISTS trends (id TEXT PRIMARY KEY, data JSONB NOT NULL);
CREATE TABLE IF NOT EXISTS user_feeds (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, name TEXT NOT NULL, kind TEXT NOT NULL,
    url TEXT NOT NULL, check_time TEXT NOT NULL, checked_at TEXT,
    enabled BOOLEAN NOT NULL DEFAULT TRUE, created_at TEXT NOT NULL, UNIQUE (user_id, url)
);
-- 공용 출처(이름)를 사용자 목록에서만 숨긴다. 수집은 계속된다
CREATE TABLE IF NOT EXISTS hidden_sources (
    user_id TEXT NOT NULL, name TEXT NOT NULL, created_at TEXT NOT NULL,
    PRIMARY KEY (user_id, name)
);
ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE checks ENABLE ROW LEVEL SECURITY;
ALTER TABLE jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_feeds ENABLE ROW LEVEL SECURITY;
ALTER TABLE hidden_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE trends ENABLE ROW LEVEL SECURITY;
"""


def now() -> str:
    return datetime.now(UTC).isoformat()


def new_id(prefix: str) -> str:
    return f"{prefix}_{uuid4().hex[:12]}"


class Store:
    def __init__(self, url: str, recover_jobs: bool = True):
        # 풀이 연결을 스레드마다 나눠 주므로 BackgroundTasks에서 불러도 안전하다
        self._pool = ConnectionPool(
            url, min_size=1, max_size=4, check=ConnectionPool.check_connection, open=True
        )
        with self._pool.connection() as db:
            db.execute(SCHEMA)
            # 이전 프로세스의 작업은 이어서 못 돌린다. 서버와 함께 도는 수집기는 건너뛴다
            if recover_jobs:
                db.execute(
                    """UPDATE jobs SET data = data || jsonb_build_object(
                           'status', 'failed',
                           'error', jsonb_build_object(
                               'type', 'ServerRestarted', 'stage', data->'stage'))
                       WHERE data->>'status' IN ('queued', 'running')"""
                )

    def close(self) -> None:
        self._pool.close()

    def _one(self, sql: str, params: tuple) -> dict | None:
        with self._pool.connection() as db:
            row = db.execute(sql, params).fetchone()
        return row[0] if row else None

    def _write(self, sql: str, params: tuple) -> None:
        with self._pool.connection() as db:
            db.execute(sql, params)

    # documents
    def get_document(self, document_id: str) -> dict | None:
        return self._one("SELECT data FROM documents WHERE id=%s", (document_id,))

    def save_document(self, doc: dict) -> None:
        self._write(
            """INSERT INTO documents (id, user_id, data) VALUES (%s, %s, %s)
               ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data""",
            (doc["document_id"], doc["user_id"], Jsonb(doc)),
        )

    # jobs
    def get_job(self, job_id: str, user_id: str) -> dict | None:
        return self._one("SELECT data FROM jobs WHERE id=%s AND user_id=%s", (job_id, user_id))

    def save_job(self, job: dict) -> None:
        # 작업 주인은 문서 주인과 같다
        self._write(
            """INSERT INTO jobs (id, document_id, user_id, data)
               VALUES (%s, %s, (SELECT user_id FROM documents WHERE id=%s), %s)
               ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data""",
            (job["job_id"], job["document_id"], job["document_id"], Jsonb(job)),
        )

    def active_job(self, document_id: str) -> dict | None:
        return self._one(
            """SELECT data FROM jobs
               WHERE document_id=%s AND data->>'status' IN ('queued', 'running') LIMIT 1""",
            (document_id,),
        )

    # cards
    def list_cards(self, document_id: str) -> list[dict]:
        with self._pool.connection() as db:
            rows = db.execute(
                "SELECT data FROM cards WHERE document_id=%s ORDER BY ord", (document_id,)
            ).fetchall()
        return [r[0] for r in rows]

    def get_card(self, card_id: str) -> dict | None:
        return self._one("SELECT data FROM cards WHERE id=%s", (card_id,))

    def replace_cards(self, document_id: str, cards: list[dict]) -> None:
        with self._pool.connection() as db:  # 블록 하나가 트랜잭션 하나다
            db.execute(
                "DELETE FROM checks WHERE card_id IN (SELECT id FROM cards WHERE document_id=%s)",
                (document_id,),
            )
            db.execute("DELETE FROM cards WHERE document_id=%s", (document_id,))
            db.cursor().executemany(
                "INSERT INTO cards (id, document_id, ord, data) VALUES (%s, %s, %s, %s)",
                [(c["db_id"], document_id, c["order"], Jsonb(c)) for c in cards],
            )

    def save_card(self, card: dict) -> None:
        self._write("UPDATE cards SET data=%s WHERE id=%s", (Jsonb(card), card["db_id"]))

    # checks
    def save_check(self, db_id: str, check: dict) -> None:
        self._write(
            """INSERT INTO checks (card_id, card_version, data) VALUES (%s, %s, %s)
               ON CONFLICT (card_id, card_version) DO UPDATE SET data = EXCLUDED.data""",
            (db_id, check["card_version"], Jsonb(check)),
        )

    # 내 카드뉴스: 본인 문서에 딸린 카드·검사만 읽는다
    def user_rows(self, user_id: str) -> tuple[list[dict], list[dict], list[tuple[str, dict]]]:
        with self._pool.connection() as db:
            docs = db.execute(
                """SELECT jsonb_build_object('document_id', id, 'source', data->'source',
                       'created_at', data->'created_at')
                   FROM documents WHERE user_id=%s""",
                (user_id,),
            ).fetchall()
            cards = db.execute(
                """SELECT c.data FROM cards c JOIN documents d ON d.id = c.document_id
                   WHERE d.user_id=%s ORDER BY c.document_id, c.ord""",
                (user_id,),
            ).fetchall()
            checks = db.execute(
                """SELECT k.card_id, k.data FROM checks k
                   JOIN cards c ON c.id = k.card_id JOIN documents d ON d.id = c.document_id
                   WHERE d.user_id=%s ORDER BY k.card_id, k.card_version""",
                (user_id,),
            ).fetchall()
        return [r[0] for r in docs], [r[0] for r in cards], [(r[0], r[1]) for r in checks]

    def latest_check(self, db_id: str) -> dict | None:
        return self._one(
            "SELECT data FROM checks WHERE card_id=%s ORDER BY card_version DESC LIMIT 1",
            (db_id,),
        )

    # sources: 수집한 글
    def save_sources(self, rows: list[dict]) -> int:
        """이미 모은 글(같은 id)은 건너뛰고 새로 넣은 개수를 돌려준다."""
        cols = SOURCE_COLS
        with self._pool.connection() as db:
            cur = db.cursor()
            added = 0
            for r in rows:
                cur.execute(
                    f"INSERT INTO sources ({', '.join(cols)})"
                    f" VALUES ({', '.join(['%s'] * len(cols))}) ON CONFLICT (id) DO NOTHING",
                    [Jsonb(r[c]) if c == "keywords" else r.get(c) for c in cols],
                )
                added += cur.rowcount
        return added

    def known_source_ids(self, ids: list[str]) -> set[str]:
        with self._pool.connection() as db:
            rows = db.execute("SELECT id FROM sources WHERE id = ANY(%s)", (ids,)).fetchall()
        return {r[0] for r in rows}

    def list_sources(
        self, user_id: str, source_type: str | None, keyword: str | None, limit: int
    ) -> list[dict]:
        sql = f"SELECT {', '.join(SOURCE_COLS)} FROM sources"
        sql += f" WHERE (owner_id IS NULL OR owner_id=%s) AND NOT {HIDDEN}"
        params: list = [user_id, user_id]
        if source_type:
            sql += " AND source_type=%s"
            params.append(source_type)
        if keyword:
            sql += " AND keywords ? %s"
            params.append(keyword)
        sql += " ORDER BY collected_at DESC, published_at DESC NULLS LAST LIMIT %s"
        params.append(limit)
        with self._pool.connection() as db:
            rows = db.execute(sql, params).fetchall()
        return [dict(zip(SOURCE_COLS, r, strict=True)) for r in rows]

    def source_counts(self, user_id: str, today: str, week: str) -> dict:
        """today·week는 그 시각 이후에 모은 글을 센다. 마지막 수집 시각도 함께 준다."""
        with self._pool.connection() as db:
            # 마지막 수집 시각은 숨긴 출처도 포함한다. 수집 자체는 계속 돌기 때문이다
            row = db.execute(
                f"""SELECT count(*) FILTER (WHERE collected_at >= %s AND NOT {HIDDEN}),
                          count(*) FILTER (WHERE collected_at >= %s AND NOT {HIDDEN}),
                          max(collected_at)
                   FROM sources WHERE owner_id IS NULL OR owner_id=%s""",
                (today, user_id, week, user_id, user_id),
            ).fetchone()
        return {"today_count": row[0], "week_count": row[1], "last_collected_at": row[2]}

    def public_sources_since(self, since: str) -> list[dict]:
        """트렌드 집계용. 사용자 출처에서 모은 글은 빼고 공개 출처 글만 센다."""
        with self._pool.connection() as db:
            rows = db.execute(
                """SELECT source_type, keywords, collected_at FROM sources
                   WHERE owner_id IS NULL AND collected_at >= %s""",
                (since,),
            ).fetchall()
        return [{"source_type": r[0], "keywords": r[1], "collected_at": r[2]} for r in rows]

    # trends: 하루 한 번 계산해 둔 이번 주 이슈
    def save_trend(self, day: str, data: dict) -> None:
        self._write(
            """INSERT INTO trends (id, data) VALUES (%s, %s)
               ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data""",
            (day, Jsonb(data)),
        )

    def latest_trend(self) -> dict | None:
        return self._one("SELECT data FROM trends ORDER BY id DESC LIMIT 1", ())

    # user_feeds: 사용자가 등록한 출처
    def add_feed(self, feed: dict) -> dict | None:
        """같은 사용자가 같은 주소를 이미 등록했으면 None."""
        with self._pool.connection() as db:
            row = db.execute(
                f"""INSERT INTO user_feeds ({", ".join(FEED_COLS)})
                    VALUES ({", ".join(["%s"] * len(FEED_COLS))})
                    ON CONFLICT (user_id, url) DO NOTHING RETURNING id""",
                [feed.get(c) for c in FEED_COLS],
            ).fetchone()
        return feed if row else None

    def list_feeds(self, user_id: str | None = None) -> list[dict]:
        """user_id가 없으면 켜진 출처 전체(수집기용)."""
        where, params = ("user_id=%s", (user_id,)) if user_id else ("enabled", ())
        with self._pool.connection() as db:
            rows = db.execute(
                f"SELECT {', '.join(FEED_COLS)} FROM user_feeds WHERE {where} ORDER BY created_at",
                params,
            ).fetchall()
        return [dict(zip(FEED_COLS, r, strict=True)) for r in rows]

    def mark_feed_checked(self, feed_id: str) -> None:
        self._write("UPDATE user_feeds SET checked_at=%s WHERE id=%s", (now(), feed_id))

    def update_feed(self, feed_id: str, user_id: str, changes: dict) -> dict | None:
        """changes: enabled·check_time 중 바꿀 것. 남의 출처거나 없으면 None."""
        sets = ", ".join(f"{k}=%s" for k in changes) or "id=id"
        with self._pool.connection() as db:
            row = db.execute(
                f"UPDATE user_feeds SET {sets} WHERE id=%s AND user_id=%s"
                f" RETURNING {', '.join(FEED_COLS)}",
                [*changes.values(), feed_id, user_id],
            ).fetchone()
        return dict(zip(FEED_COLS, row, strict=True)) if row else None

    def delete_feed(self, feed_id: str, user_id: str) -> bool:
        """출처만 지운다. 이미 모은 글(sources)은 남긴다."""
        with self._pool.connection() as db:
            cur = db.execute(
                "DELETE FROM user_feeds WHERE id=%s AND user_id=%s", (feed_id, user_id)
            )
            return cur.rowcount > 0

    # hidden_sources: 사용자가 목록에서 숨긴 공용 출처
    def hidden_sources(self, user_id: str) -> set[str]:
        with self._pool.connection() as db:
            rows = db.execute(
                "SELECT name FROM hidden_sources WHERE user_id=%s", (user_id,)
            ).fetchall()
        return {r[0] for r in rows}

    def set_hidden(self, user_id: str, name: str, hidden: bool) -> None:
        if hidden:
            self._write(
                "INSERT INTO hidden_sources (user_id, name, created_at) VALUES (%s, %s, %s)"
                " ON CONFLICT DO NOTHING",
                (user_id, name, now()),
            )
        else:
            self._write("DELETE FROM hidden_sources WHERE user_id=%s AND name=%s", (user_id, name))


# 공용 글 중 사용자가 숨긴 출처의 글. 매개변수로 user_id 하나를 받는다
HIDDEN = "(owner_id IS NULL AND org IN (SELECT name FROM hidden_sources WHERE user_id=%s))"

SOURCE_COLS = (
    "id",
    "source_type",
    "org",
    "url",
    "title",
    "category",
    "published_at",
    "body",
    "keywords",
    "license",
    "collected_at",
    "owner_id",
)
FEED_COLS = (
    "id",
    "user_id",
    "name",
    "kind",
    "url",
    "check_time",
    "checked_at",
    "enabled",
    "created_at",
)
