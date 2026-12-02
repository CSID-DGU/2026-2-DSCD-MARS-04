import json
from datetime import UTC, date, datetime, timedelta

import httpx
from fastapi.testclient import TestClient

from backend.core.auth import current_user
from backend.main import BASE, create_app
from backend.services import trends

TODAY = date(2026, 12, 2)


def at(days_ago: int) -> str:
    # 한국 시간 정오. 날짜 경계에 걸리지 않게 한다
    return (datetime(2026, 12, 2, 3, tzinfo=UTC) - timedelta(days=days_ago)).isoformat()


def row(days_ago, kws, kind="보도자료"):
    return {"source_type": kind, "keywords": kws, "collected_at": at(days_ago)}


def test_keyword_counts_by_week():
    rows = [
        row(0, ["청년", "취업"]),
        row(6, ["청년"], "공고문"),
        row(7, ["청년"]),
        row(13, ["돌봄"]),
    ]
    rows.append(row(14, ["청년"]))  # 2주보다 앞선 글은 세지 않는다
    data = trends.keyword_counts(rows, TODAY)
    assert data["this_week"] == {"start": "2026-11-26", "end": "2026-12-02", "count": 2}
    assert data["last_week"] == {"start": "2026-11-19", "end": "2026-11-25", "count": 2}
    assert data["keywords"][:2] == [
        {"keyword": "청년", "now": 2, "prev": 1},
        {"keyword": "취업", "now": 1, "prev": 0},
    ]
    assert data["top_type"] == {"type": "보도자료", "count": 1}


def test_growth_against_four_weeks_ago():
    assert trends.growth([10, 20, 30, 40, 50, 60, 70, 80]) == 100  # 이번 주 80, 4주 전 40
    assert trends.growth([0, 0, 0, 0, 0, 1, 2, 3]) is None
    assert trends.growth([1, 2]) is None


def test_search_interest_requests_each_age_group():
    seen = []

    def handler(request):
        body = json.loads(request.content)
        seen.append((body.get("ages"), request.headers["X-NCP-APIGW-API-KEY-ID"]))
        ratios = [50, 60, 70, 80, 40, 60, 90, 100] if body.get("ages") else list(range(1, 9))
        data = [{"period": f"2026-10-{i + 1:02d}", "ratio": r} for i, r in enumerate(ratios)]
        return httpx.Response(200, json={"results": [{"title": "청년", "data": data}]})

    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        got = trends.search_interest(client, {"X-NCP-APIGW-API-KEY-ID": "id"}, "청년", TODAY)
    assert got["weeks"] == list(range(1, 9))
    assert got["ages"] == [25] * 6  # 이번 주 100, 4주 전 80
    assert [a for a, _ in seen] == [None, *trends.AGES.values()]


def test_compute_without_key_saves_counts_only(store, monkeypatch):
    monkeypatch.delenv("NAVER_API_HUB_KEY_ID", raising=False)
    monkeypatch.delenv("NAVER_API_HUB_KEY", raising=False)
    store.save_sources(
        [
            {
                "id": "src_1",
                "source_type": "보도자료",
                "org": "대한민국 정책브리핑",
                "url": "https://www.korea.kr/1",
                "title": "청년",
                "keywords": ["청년"],
                "license": "공공누리 제1유형",
                "collected_at": datetime.now(UTC).isoformat(),
            },
            {
                "id": "src_2",
                "source_type": "공지문",
                "org": "학사 공지",
                "url": "https://school.example.ac.kr/1",
                "title": "계절학기",
                "keywords": ["계절학기"],
                "license": "내 기관 글",
                "collected_at": datetime.now(UTC).isoformat(),
                "owner_id": "someone",  # 사용자 출처 글은 트렌드에 넣지 않는다
            },
        ]
    )
    with httpx.Client() as client:
        data = trends.compute(store, client, collect_ok=True)
    assert data["keywords"] == [{"keyword": "청년", "now": 1, "prev": 0}]
    assert data["search"] == {} and data["search_available"] is False

    app = create_app(store=store, pipeline=object())
    app.dependency_overrides[current_user] = lambda: "u"
    res = TestClient(app).get(f"{BASE}/trends/weekly").json()["data"]
    assert res["this_week"]["count"] == 1


def test_weekly_trend_404_before_first_run(store):
    app = create_app(store=store, pipeline=object())
    app.dependency_overrides[current_user] = lambda: "u"
    assert TestClient(app).get(f"{BASE}/trends/weekly").status_code == 404
