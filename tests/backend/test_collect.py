from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient

from backend.core.auth import current_user
from backend.main import BASE, create_app
from backend.services import collect

ME = "00000000-0000-0000-0000-000000000001"
OTHER = "00000000-0000-0000-0000-000000000002"

KOREA_XML = """<?xml version="1.0" encoding="UTF-8"?>
<response><body><NewsItem>
  <NewsItemId>148976996</NewsItemId>
  <Title><![CDATA[청년 월세 지원 신청 연장]]></Title>
  <DataContents><![CDATA[<p>청년 월세 지원 신청 기간이 연장됩니다.</p>
  <p>청년 주거 부담을 줄입니다.</p>]]></DataContents>
  <MinisterCode>국토교통부</MinisterCode>
  <ApproveDate>20261202093000</ApproveDate>
</NewsItem></body></response>"""

RSS = """<?xml version="1.0"?><rss version="2.0"><channel><title>학사 공지</title>
<item><title>계절학기 수강 신청 안내</title><link>https://school.example.ac.kr/n/1</link>
<description>&lt;b&gt;계절학기&lt;/b&gt; 수강 신청은 12월 10일까지입니다.</description>
<pubDate>Tue, 01 Dec 2026 09:00:00 +0900</pubDate></item>
<item><title>링크 없는 글</title></item>
</channel></rss>"""

FIXTURES = Path(__file__).parent / "fixtures"
DONGGUK_LIST_HTML = (FIXTURES / "dongguk_list.html").read_text(encoding="utf-8")
DONGGUK_DETAIL_HTML = (FIXTURES / "dongguk_detail.html").read_text(encoding="utf-8")

ATOM = """<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom">
<entry><title>연말 채용 기사</title><link href="https://news.example.com/a"/>
<summary>기사 요약 본문</summary><updated>2026-12-01T00:00:00Z</updated></entry></feed>"""


def test_parse_korea_kr_api():
    [item] = collect.parse_korea_kr(KOREA_XML.encode())
    assert item["url"] == "https://www.korea.kr/news/policyNewsView.do?newsId=148976996"
    assert item["published_at"] == "2026-12-02"
    assert item["body"].startswith("청년 월세 지원")
    assert collect.finish(item)["license"] == "공공누리 제1유형"


def test_korea_kr_api_error_is_raised():
    xml = b"<OpenAPI_ServiceResponse><cmmMsgHeader><errMsg>SERVICE ERROR</errMsg>"
    xml += b"<returnAuthMsg>SERVICE_KEY_IS_NOT_REGISTERED_ERROR</returnAuthMsg>"
    xml += b"</cmmMsgHeader></OpenAPI_ServiceResponse>"
    with pytest.raises(ValueError):
        collect.parse_korea_kr(xml)


def test_parse_rss_and_atom():
    feed = {"name": "우리 학교 학사 공지", "kind": "공지문"}
    [item] = collect.parse_feed(RSS.encode(), feed)
    assert item["title"] == "계절학기 수강 신청 안내"
    assert item["body"] == "계절학기 수강 신청은 12월 10일까지입니다."
    assert item["published_at"] == "2026-12-01"
    [news] = collect.parse_feed(ATOM.encode(), {"name": "뉴스", "kind": "뉴스"})
    assert news["url"] == "https://news.example.com/a"
    assert news["published_at"] == "2026-12-01"


def test_news_keeps_link_only():
    row = collect.finish(
        {
            "source_type": "뉴스",
            "org": "언론사",
            "url": "https://n.example.com/1",
            "title": "청년 채용",
            "body": "본문",
        }
    )
    assert row["body"] is None
    assert row["license"] == "링크만 제공"
    assert "청년" in row["keywords"]


@pytest.mark.parametrize(
    "url",
    [
        "ftp://a.example.com/rss",
        "https://localhost/rss",
        "http://127.0.0.1/rss",
        "http://10.0.0.5/x",
        "abc",
    ],
)
def test_feed_url_rejects_unsafe(url):
    with pytest.raises(ValueError):
        collect.check_feed_url(url)


def test_run_collects_feeds_and_skips_failures(store, monkeypatch):
    korea = lambda c, s: collect.parse_korea_kr(KOREA_XML.encode())  # noqa: E731
    monkeypatch.setitem(collect.PUBLIC_ADAPTERS, "정책브리핑", korea)
    monkeypatch.delitem(collect.PUBLIC_ADAPTERS, collect.DONGGUK_NAME)
    ok = {
        "id": "feed_a",
        "user_id": ME,
        "name": "학사 공지",
        "kind": "공지문",
        "url": "https://school.example.ac.kr/rss",
    }
    bad = {**ok, "id": "feed_b", "url": "https://broken.example.com/rss"}
    pm_only = {**ok, "id": "feed_c", "url": "https://pm.example.com/rss", "check_time": "pm"}
    for f in (ok, bad, pm_only):
        store.add_feed({"check_time": "both", "enabled": True, "created_at": "2026-12-01", **f})

    def handler(request):
        if request.url.host == "school.example.ac.kr":
            return httpx.Response(200, content=RSS.encode())
        return httpx.Response(500)

    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        report = collect.run(store, client, "am")
        again = collect.run(store, client, "am")
    assert report == {"added": 2, "failed": ["feed_b"]}
    assert again["added"] == 0  # 같은 글은 다시 넣지 않는다
    assert {r["title"] for r in store.list_sources(ME, None, None, 10)} == {
        "청년 월세 지원 신청 연장",
        "계절학기 수강 신청 안내",
    }
    # 남이 등록한 출처의 글은 보이지 않는다
    assert [r["title"] for r in store.list_sources(OTHER, None, None, 10)] == [
        "청년 월세 지원 신청 연장"
    ]


def test_collect_main_skips_without_database(monkeypatch, capsys):
    monkeypatch.delenv("DATABASE_URL", raising=False)
    assert collect.main() == 0
    assert "건너뜁니다" in capsys.readouterr().out


def test_sources_and_feeds_api(store):
    app = create_app(store=store, pipeline=object())
    app.dependency_overrides[current_user] = lambda: ME
    client = TestClient(app)
    store.save_sources([collect.finish(i) for i in collect.parse_korea_kr(KOREA_XML.encode())])

    data = client.get(f"{BASE}/sources", params={"type": "보도자료", "keyword": "청년"}).json()[
        "data"
    ]
    assert [i["title"] for i in data["items"]] == ["청년 월세 지원 신청 연장"]
    assert data["week_count"] == 1
    assert client.get(f"{BASE}/sources", params={"type": "뉴스"}).json()["data"]["items"] == []
    assert client.get(f"{BASE}/sources", params={"type": "기타"}).status_code == 400

    body = {"name": "우리 학교 학사 공지", "url": "https://school.example.ac.kr/rss"}
    res = client.post(f"{BASE}/feeds", json=body)
    assert res.status_code == 201
    assert res.json()["data"]["kind"] == "공지문"
    assert client.post(f"{BASE}/feeds", json=body).status_code == 409
    bad = client.post(f"{BASE}/feeds", json={"name": "x", "url": "http://127.0.0.1/rss"})
    assert bad.status_code == 400
    assert client.post(f"{BASE}/feeds", json={"name": " ", "url": body["url"]}).status_code == 400
    feeds = client.get(f"{BASE}/feeds").json()["data"]
    assert feeds["builtin"][0]["name"] == "대한민국 정책브리핑"
    assert [f["name"] for f in feeds["mine"]] == ["우리 학교 학사 공지"]

    app.dependency_overrides[current_user] = lambda: OTHER
    assert client.get(f"{BASE}/feeds").json()["data"]["mine"] == []


def test_feed_update_and_delete_only_by_owner(store):
    app = create_app(store=store, pipeline=object())
    app.dependency_overrides[current_user] = lambda: ME
    client = TestClient(app)
    body = {"name": "학사 공지", "url": "https://school.example.ac.kr/rss"}
    feed_id = client.post(f"{BASE}/feeds", json=body).json()["data"]["id"]
    store.save_sources(
        [collect.finish(i, ME) for i in collect.parse_feed(RSS.encode(), body | {"kind": "공지문"})]
    )

    app.dependency_overrides[current_user] = lambda: OTHER
    assert client.patch(f"{BASE}/feeds/{feed_id}", json={"enabled": False}).status_code == 404
    assert client.delete(f"{BASE}/feeds/{feed_id}").status_code == 404

    app.dependency_overrides[current_user] = lambda: ME
    res = client.patch(f"{BASE}/feeds/{feed_id}", json={"enabled": False, "check_time": "pm"})
    assert {k: res.json()["data"][k] for k in ("enabled", "check_time")} == {
        "enabled": False,
        "check_time": "pm",
    }
    assert client.patch(f"{BASE}/feeds/{feed_id}", json={"check_time": "x"}).status_code == 400
    assert client.delete(f"{BASE}/feeds/{feed_id}").status_code == 200
    assert client.get(f"{BASE}/feeds").json()["data"]["mine"] == []
    assert client.delete(f"{BASE}/feeds/{feed_id}").status_code == 404
    # 출처를 지워도 이미 모은 글은 남는다
    assert [r["title"] for r in store.list_sources(ME, None, None, 10)] == [
        "계절학기 수강 신청 안내"
    ]


def test_run_skips_disabled_feed(store, monkeypatch):
    monkeypatch.setattr(collect, "PUBLIC_ADAPTERS", {})
    base = {"user_id": ME, "name": "학사 공지", "kind": "공지문", "check_time": "both"}
    store.add_feed(
        {
            **base,
            "id": "feed_on",
            "url": "https://on.example.com/rss",
            "enabled": True,
            "created_at": "1",
        }
    )
    store.add_feed(
        {
            **base,
            "id": "feed_off",
            "url": "https://off.example.com/rss",
            "enabled": True,
            "created_at": "2",
        }
    )
    store.update_feed("feed_off", ME, {"enabled": False})
    hosts = []

    def handler(request):
        hosts.append(request.url.host)
        return httpx.Response(200, content=RSS.encode())

    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        collect.run(store, client, "am")
    assert hosts == ["on.example.com"]


def test_hidden_builtin_source(store):
    app = create_app(store=store, pipeline=object())
    app.dependency_overrides[current_user] = lambda: ME
    client = TestClient(app)
    store.save_sources([collect.finish(i) for i in collect.parse_korea_kr(KOREA_XML.encode())])
    name = collect.BUILTIN[0]["name"]

    assert (
        client.put(f"{BASE}/feeds/hidden", json={"name": "없는 출처", "hidden": True}).status_code
        == 404
    )
    assert (
        client.put(f"{BASE}/feeds/hidden", json={"name": name, "hidden": True}).status_code == 200
    )
    assert client.get(f"{BASE}/feeds").json()["data"]["builtin"][0]["hidden"] is True
    data = client.get(f"{BASE}/sources").json()["data"]
    assert data["items"] == [] and data["week_count"] == 0
    assert data["last_collected_at"] is not None  # 수집은 계속되므로 마지막 수집 시각은 남는다

    # 다른 사용자에게는 그대로 보인다
    app.dependency_overrides[current_user] = lambda: OTHER
    assert len(client.get(f"{BASE}/sources").json()["data"]["items"]) == 1

    app.dependency_overrides[current_user] = lambda: ME
    client.put(f"{BASE}/feeds/hidden", json={"name": name, "hidden": False})
    assert len(client.get(f"{BASE}/sources").json()["data"]["items"]) == 1


def test_parse_dongguk_list():
    items = collect.parse_dongguk_list(DONGGUK_LIST_HTML)
    # 위에 고정된 공지가 아래 목록에 다시 나와도 한 번만 담는다
    assert [i["url"].rsplit("/", 1)[1] for i in items] == [
        "26767213",
        "26767225",
        "26767193",
        "26767186",
    ]
    first = items[0]
    assert first["title"] == "2026학년도 겨울계절학기 최종 개설·폐강 교과목 및 폐강대체신청 안내"
    assert first["url"] == "https://www.dongguk.edu/article/HAKSANOTICE/detail/26767213"
    assert (first["category"], first["published_at"]) == ("계절학기", "2026-12-03")
    assert collect.finish({**first, "body": None})["license"] == "출처 표기"


def test_parse_dongguk_detail_keeps_body_only():
    body = collect.parse_dongguk_detail(DONGGUK_DETAIL_HTML)
    assert body.startswith("2026학년도 겨울계절학기\n최종 개설·폐강 교과목")
    assert "등록인원 15명 이상" in body
    for outside in ("첨부파일", "downGO", "document", "이전글", "모의토익", "조회"):
        assert outside not in body
    # 이미지로만 된 공지는 본문 없음
    empty = '<div class="board_view"><div class="view_cont"><p><img alt="1번"></p></div></div>'
    assert collect.parse_dongguk_detail(empty) is None
    with pytest.raises(ValueError):
        collect.parse_dongguk_detail("<html>점검 중</html>")


def test_run_collects_dongguk_and_skips_known_details(store, monkeypatch):
    assert collect.DONGGUK_NAME in {b["name"] for b in collect.BUILTIN}
    monkeypatch.setattr(collect, "REQUEST_GAP", 0)
    paths = []

    def handler(request):
        paths.append(request.url.path)
        if request.url.path.endswith("/list"):
            return httpx.Response(200, text=DONGGUK_LIST_HTML)
        return httpx.Response(200, text=DONGGUK_DETAIL_HTML)

    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        report = collect.run(store, client, "am")
        assert report == {"added": 4, "failed": []}
        assert len(paths) == 5  # 목록 1번 + 상세 4번
        paths.clear()
        assert collect.run(store, client, "am")["added"] == 0
    assert paths == ["/article/HAKSANOTICE/list"]  # 이미 모은 글은 상세를 다시 받지 않는다
    rows = store.list_sources(ME, "공지문", None, 10)
    assert {r["org"] for r in rows} == {"동국대학교 학사 공지"}
    assert all(r["body"] and r["license"] == "출처 표기" for r in rows)
