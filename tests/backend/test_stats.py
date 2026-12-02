from datetime import UTC, datetime

from backend.services.workflow import user_stats, week_start


def _check(version, verdict, issues=(), checked=None):
    return {
        "card_version": version,
        "verdict": verdict,
        "issues": list(issues),
        "checked_fields": checked,
    }


def _card(doc, cid, version, origin=None):
    return {
        "document_id": doc,
        "db_id": f"{doc}:{cid}",
        "version": version,
        "sids": ["S1"],
        "edit_origin": origin,
    }


def test_week_start_is_monday_kst():
    # 2026-12-02(수) 00:30 KST = 12-01 15:30 UTC
    start = week_start(datetime(2026, 12, 1, 15, 30, tzinfo=UTC))
    assert start.isoformat() == "2026-11-30T00:00:00+09:00"


def test_user_stats_definitions():
    docs = [
        {"document_id": "d1", "source": {"title": "A"}, "created_at": "2026-12-01T00:00:00+00:00"},
        {"document_id": "d2", "source": {"title": "B"}, "created_at": "2026-11-20T00:00:00+00:00"},
        {"document_id": "d3", "source": {}, "created_at": "2026-12-01T00:00:00+00:00"},  # 카드 없음
    ]
    distort = {"field_path": "body", "type": "수치 변경", "status": "POSSIBLE_DISTORTION"}
    weak = {"field_path": "title", "type": "근거 부족", "status": "INSUFFICIENT_EVIDENCE"}
    cards = [_card("d1", "C1", 2, "manual"), _card("d1", "C2", 3, "ai"), _card("d2", "C1", 2)]
    checks = [
        ("d1:C1", _check(1, "bad", [distort, weak], ["title", "body"])),
        ("d1:C1", _check(2, "ok", [], ["title", "body"])),  # 고쳐서 맞춤: body 1개(근거 부족 제외)
        ("d1:C2", _check(1, "bad", [distort], ["title", "body"])),
        ("d1:C2", _check(2, "ok", [], ["title", "body"])),  # 그 뒤 또 고친 v3은 검사 전이라 제외
        ("d2:C1", _check(1, "warn", [weak], None)),  # 옛 기록: 잡힌 문구만 검사한 문구로 센다
    ]
    out = user_stats(docs, cards, checks, datetime(2026, 11, 30, tzinfo=UTC))
    assert out["week"] == {
        "docs": 1,
        "cards": 2,
        "checked": 4,
        "diff": 2,
        "fixed": 1,
        "ai": 0,
        "manual": 1,
        "types": [("수치 변경", 2)],
    }
    assert out["all"]["docs"] == 2 and out["all"]["checked"] == 5 and out["all"]["diff"] == 2
    assert [(r["title"], r["unverified"]) for r in out["recent"]] == [("A", 1), ("B", 1)]
