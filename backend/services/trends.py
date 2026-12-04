from __future__ import annotations

import logging
import os
from collections import Counter
from datetime import UTC, date, datetime, time, timedelta, timezone

import httpx

from backend.core.store import Store, now

KST = timezone(timedelta(hours=9))

log = logging.getLogger("cardsync.trends")
TOP_N = 8
# NAVER API HUB 검색어 트렌드. 결과는 요청 안에서 가장 큰 값을 100으로 둔 상대값이다
DATALAB_URL = "https://naverapihub.apigw.ntruss.com/search-trend/v1/search"
WEEKS = 8
# 화면의 연령대 → 데이터랩 연령 코드 (2: 13~18세, 3: 19~24세 … 11: 60세 이상)
AGES = {
    "10대": ["2"],
    "20대": ["3", "4"],
    "30대": ["5", "6"],
    "40대": ["7", "8"],
    "50대": ["9", "10"],
    "60대+": ["11"],
}


def _kst_start(day: date) -> datetime:
    return datetime.combine(day, time(), KST).astimezone(UTC)


def keyword_counts(rows: list[dict], today: date) -> dict:
    """이번 주(오늘 포함 최근 7일)와 지난주(그 앞 7일)에 모은 글을 키워드별로 센다."""
    this_start, last_start = today - timedelta(days=6), today - timedelta(days=13)
    now_kw, prev_kw, types = Counter(), Counter(), Counter()
    counts = {"now": 0, "prev": 0}
    for r in rows:
        at = datetime.fromisoformat(r["collected_at"])
        if at >= _kst_start(this_start):
            counts["now"] += 1
            types[r["source_type"]] += 1
            now_kw.update(set(r["keywords"]))
        elif at >= _kst_start(last_start):
            counts["prev"] += 1
            prev_kw.update(set(r["keywords"]))
    top = sorted(now_kw, key=lambda k: (-now_kw[k], -prev_kw[k], k))[:TOP_N]
    top_type = types.most_common(1)
    return {
        "this_week": {
            "start": this_start.isoformat(),
            "end": today.isoformat(),
            "count": counts["now"],
        },
        "last_week": {
            "start": last_start.isoformat(),
            "end": (this_start - timedelta(days=1)).isoformat(),
            "count": counts["prev"],
        },
        "top_type": {"type": top_type[0][0], "count": top_type[0][1]} if top_type else None,
        "keywords": [{"keyword": k, "now": now_kw[k], "prev": prev_kw[k]} for k in top],
    }


def _series(client: httpx.Client, headers: dict, keyword: str, today: date, ages: list | None):
    body = {
        "startDate": (today - timedelta(weeks=WEEKS) + timedelta(days=1)).isoformat(),
        "endDate": today.isoformat(),
        "timeUnit": "week",
        "keywordGroups": [{"groupName": keyword, "keywords": [keyword]}],
    }
    if ages:
        body["ages"] = ages
    res = client.post(DATALAB_URL, json=body, headers=headers)
    res.raise_for_status()
    data = res.json()["results"][0]["data"]
    return [(d["period"], d["ratio"]) for d in data][-WEEKS:]


def growth(values: list[float]) -> int | None:
    """마지막 주가 4주 전보다 몇 % 늘었는지. 4주 전 값이 0이거나 없으면 None."""
    if len(values) < 5 or not values[-5]:
        return None
    return round((values[-1] / values[-5] - 1) * 100)


def search_interest(client: httpx.Client, headers: dict, keyword: str, today: date) -> dict:
    """검색어 하나씩 따로 요청해 그 검색어의 최댓값이 100이 되게 한다. 연령대도 따로 요청한다."""
    weeks = _series(client, headers, keyword, today, None)
    ages = [
        growth([v for _, v in _series(client, headers, keyword, today, codes)])
        for codes in AGES.values()
    ]
    return {
        "periods": [p for p, _ in weeks],
        "weeks": [round(v) for _, v in weeks],
        "ages": ages,
    }


def compute(store: Store, client: httpx.Client, collect_ok: bool) -> dict:
    today = datetime.now(KST).date()
    rows = store.public_sources_since(_kst_start(today - timedelta(days=13)).isoformat())
    data = keyword_counts(rows, today)
    key_id, key = os.getenv("NAVER_API_HUB_KEY_ID"), os.getenv("NAVER_API_HUB_KEY")
    search = {}
    if key_id and key:
        headers = {"X-NCP-APIGW-API-KEY-ID": key_id, "X-NCP-APIGW-API-KEY": key}
        for kw in data["keywords"]:
            try:
                search[kw["keyword"]] = search_interest(client, headers, kw["keyword"], today)
            except (httpx.HTTPError, KeyError, IndexError, ValueError) as error:
                log.warning("검색 관심도 조회 실패: %s", type(error).__name__)
    else:
        log.info("네이버 데이터랩 키가 없어 검색 관심도를 건너뜀")
    data |= {
        "computed_at": now(),
        "last_collected_at": max((r["collected_at"] for r in rows), default=None),
        "collect_ok": collect_ok,
        "search": search,
        "search_available": bool(key_id and key),
    }
    store.save_trend(today.isoformat(), data)
    return data
