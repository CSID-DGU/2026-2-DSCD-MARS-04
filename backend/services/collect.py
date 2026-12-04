from __future__ import annotations

import hashlib
import ipaddress
import logging
import os
import re
import sys
import time
from collections import Counter
from collections.abc import Callable
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from urllib.parse import urlsplit
from xml.etree import ElementTree

import httpx
from bs4 import BeautifulSoup

from ai.verification.factuality.hybrid.evidence_matcher import get_kiwi
from backend.core.store import Store, now
from backend.services import trends
from backend.services.url_extract import policy_briefing
from backend.services.url_extract.base import USER_AGENT

log = logging.getLogger("cardsync.collect")
KST = timezone(timedelta(hours=9))
SOURCE_TYPES = ("보도자료", "공고문", "안내문", "공지문", "뉴스")
LICENSES = {
    "보도자료": "공공누리 제1유형",
    "공고문": "공공 공고 · 출처 표기",
    "안내문": "출처 표기",
    "공지문": "내 기관 글",
    "뉴스": "링크만 제공",
}
# 화면의 '수집 중인 출처'. 실제로 도는 어댑터만 적는다
DONGGUK_NAME = "동국대학교 학사 공지"
BUILTIN = [
    {"name": policy_briefing.SOURCE_NAME, "kind": "보도자료"},
    {"name": DONGGUK_NAME, "kind": "공지문"},
]
# 공공데이터포털 정책브리핑 정책뉴스 API(15095335). 정책브리핑 RSS는 2026-07-01에 중단됐다
KOREA_API = "https://apis.data.go.kr/1371000/policyNewsService2/policyNewsList2"
MAX_FEED_BYTES = 3_000_000
FETCH_TIMEOUT = 10.0
MAX_FEED_ITEMS = 30
DONGGUK_LIST = "https://www.dongguk.edu/article/HAKSANOTICE/list"
DONGGUK_DETAIL = "https://www.dongguk.edu/article/HAKSANOTICE/detail/{}"
REQUEST_GAP = 1.0  # 같은 학교 사이트에 연달아 요청하지 않도록 상세 요청 사이에 쉰다
# 주제를 말해 주지 않는 명사. 키워드 집계에서 뺀다
STOPWORDS = set(
    "기자 사진 자료 제공 관련 이번 올해 내년 지난해 오늘 경우".split()
    + "통해 위해 대한 문의 이하 이상 정도 이후".split()
)


def keywords(text: str, n: int = 5) -> list[str]:
    counts = Counter(
        t.form
        for t in get_kiwi().tokenize(text[:5000])
        if t.tag in ("NNG", "NNP") and len(t.form) >= 2 and t.form not in STOPWORDS
    )
    return [word for word, _ in counts.most_common(n)]


def source_id(url: str, owner_id: str | None = None) -> str:
    return "src_" + hashlib.sha1(f"{owner_id or ''}|{url}".encode()).hexdigest()[:16]


def finish(item: dict, owner_id: str | None = None) -> dict:
    """어댑터가 낸 글을 저장 형식으로 맞춘다. 뉴스는 저작권 때문에 본문을 버리고 링크만 남긴다."""
    kind = item["source_type"]
    text = f"{item['title']} {item.get('body') or ''}"
    return {
        **item,
        "id": source_id(item["url"], owner_id),
        "body": None if kind == "뉴스" else item.get("body"),
        "keywords": keywords(text),
        "license": item.get("license") or LICENSES[kind],
        "collected_at": now(),
        "owner_id": owner_id,
    }


def korea_kr_items(client: httpx.Client, store: Store) -> list[dict]:
    """정책브리핑 정책뉴스. 어제·오늘 승인된 기사를 본문과 함께 받는다."""
    key = os.getenv("KOREA_KR_API_KEY")
    if not key:
        log.info("정책브리핑 API: KOREA_KR_API_KEY가 없어 건너뜀")
        return []
    today = datetime.now(KST).date()
    params = {
        "serviceKey": key,
        "startDate": (today - timedelta(days=1)).strftime("%Y%m%d"),
        "endDate": today.strftime("%Y%m%d"),
    }
    res = client.get(KOREA_API, params=params)
    if res.is_error:
        log.warning("정책브리핑 API 응답 %s: %s", res.status_code, res.text[:300])
    res.raise_for_status()
    return parse_korea_kr(res.content)


def parse_korea_kr(xml: bytes) -> list[dict]:
    root = ElementTree.fromstring(xml)
    items = []
    for it in root.iter("NewsItem"):
        news_id = (it.findtext("NewsItemId") or "").strip()
        title = _text(it.find("Title"))
        if not news_id.isdigit() or not title:
            continue
        items.append(
            {
                "source_type": "보도자료",
                "org": policy_briefing.SOURCE_NAME,
                "url": f"https://www.korea.kr/news/policyNewsView.do?newsId={news_id}",
                "title": title,
                "category": (it.findtext("MinisterCode") or "").strip() or None,
                "published_at": _date(it.findtext("ApproveDate") or ""),
                "body": _text(it.find("DataContents")) or None,
            }
        )
    if not items and root.find(".//errMsg") is not None:
        raise ValueError(f"정책브리핑 API 오류: {root.findtext('.//returnAuthMsg')}")
    return items


def notice_api_items(client: httpx.Client, store: Store) -> list[dict]:
    # shortcut: 기업마당 지원사업정보 API는 키 발급과 이용·재가공 조건 확인 뒤 구현한다
    log.info("공고문(기업마당) API: 키·이용 조건 확인 필요, 건너뜀")
    return []


def parse_dongguk_list(html: str) -> list[dict]:
    """학사 공지 목록. 위에 고정된 공지는 아래 목록에도 다시 나오므로 한 번만 담는다."""
    items: dict[str, dict] = {}
    for li in BeautifulSoup(html, "html.parser").select(".board_list li"):
        a, tit = li.find("a", onclick=True), li.select_one("p.tit")
        seq = re.search(r"goDetail\((\d+)\)", a["onclick"]) if a else None
        if not seq or not tit:
            continue
        for mobile in tit.select(".mobile"):  # 모바일 화면용 '공지' 표시
            mobile.decompose()
        url = DONGGUK_DETAIL.format(seq.group(1))
        category, date = li.find("em"), li.find(string=re.compile(r"\d{4}\.\d{2}\.\d{2}"))
        items.setdefault(
            url,
            {
                "source_type": "공지문",
                "org": DONGGUK_NAME,
                "url": url,
                "title": tit.get_text(" ", strip=True),
                "category": category.get_text(strip=True) if category else None,
                "published_at": date.strip().rstrip(".").replace(".", "-") if date else None,
                # shortcut: 학교 공지의 재가공 허용 여부를 확인하지 못해 출처 표기만 요구한다
                "license": "출처 표기",
            },
        )
    return list(items.values())


def parse_dongguk_detail(html: str) -> str | None:
    """상세 본문만 글로 뽑는다. 첨부 파일·이전글/다음글은 본문 칸 밖이라 빠진다."""
    cont = BeautifulSoup(html, "html.parser").select_one(".board_view .view_cont")
    if cont is None:
        raise ValueError("동국대 학사 공지 본문 칸을 찾지 못함")
    for el in cont(["script", "style"]):
        el.decompose()
    for el in cont(["br", "p", "tr", "li", "div", "h1", "h2", "h3", "h4"]):
        el.append("\n")  # 한 글자씩 span으로 쪼갠 글도 이어 붙이고, 문단만 줄을 나눈다
    lines = (" ".join(line.split()) for line in cont.get_text().splitlines())
    return "\n".join(line for line in lines if line) or None


def dongguk_items(client: httpx.Client, store: Store) -> list[dict]:
    """목록 1쪽만 읽고, 이미 모은 글은 상세를 다시 받지 않는다."""
    res = client.get(DONGGUK_LIST, timeout=FETCH_TIMEOUT)
    res.raise_for_status()
    items = parse_dongguk_list(res.text)
    known = store.known_source_ids([source_id(i["url"]) for i in items])
    new = [i for i in items if source_id(i["url"]) not in known]
    for item in new:
        time.sleep(REQUEST_GAP)
        res = client.get(item["url"], timeout=FETCH_TIMEOUT)
        res.raise_for_status()
        item["body"] = parse_dongguk_detail(res.text)
    return new


PUBLIC_ADAPTERS: dict[str, Callable[[httpx.Client, Store], list[dict]]] = {
    "정책브리핑": korea_kr_items,
    "공고문(기업마당)": notice_api_items,
    DONGGUK_NAME: dongguk_items,
}


def check_feed_url(url: str) -> str:
    """사용자가 넣은 출처 주소를 검사한다. 내부망 주소는 받지 않는다. 문제가 있으면 ValueError."""
    url = url.strip()
    parts = urlsplit(url)
    host = (parts.hostname or "").lower()
    if parts.scheme not in ("http", "https") or "." not in host or len(url) > 500:
        raise ValueError("주소는 http:// 또는 https://로 시작해야 해요.")
    try:
        ip = ipaddress.ip_address(host)
    except ValueError:
        ip = None
    if (ip and not ip.is_global) or host.endswith((".local", ".internal", "localhost")):
        raise ValueError("내부망 주소는 등록할 수 없어요.")
    return url


def _text(node: ElementTree.Element | None) -> str:
    if node is None or not (node.text or "").strip():
        return ""
    return BeautifulSoup(node.text, "html.parser").get_text(" ", strip=True)


def _date(raw: str) -> str | None:
    raw = raw.strip()
    if not raw:
        return None
    if re.fullmatch(r"\d{8}.*", raw):  # 정책브리핑 API: 20261202...
        return f"{raw[:4]}-{raw[4:6]}-{raw[6:8]}"
    try:
        return parsedate_to_datetime(raw).date().isoformat()  # RSS
    except (TypeError, ValueError):
        match = re.match(r"\d{4}-\d{2}-\d{2}", raw)  # Atom
        return match.group(0) if match else None


def parse_feed(xml: bytes, feed: dict) -> list[dict]:
    """RSS 2.0·Atom을 읽는다. 본문은 피드에 담긴 설명만 쓰고 글 페이지는 열지 않는다."""
    root = ElementTree.fromstring(xml)
    for el in root.iter():  # 이름공간을 지워 RSS·Atom을 같은 이름으로 찾는다
        el.tag = el.tag.rsplit("}", 1)[-1]
    items = []
    for it in [*root.iter("item"), *root.iter("entry")][:MAX_FEED_ITEMS]:
        link = it.find("link")
        url = (link.get("href") or link.text or "").strip() if link is not None else ""
        title = _text(it.find("title"))
        if not title or not url.startswith(("http://", "https://")):
            continue
        bodies = [_text(it.find(t)) for t in ("description", "summary", "content")]
        dates = [it.findtext(t) or "" for t in ("pubDate", "published", "updated")]
        body, date = next(filter(None, bodies), ""), next(filter(None, dates), "")
        items.append(
            {
                "source_type": feed["kind"],
                "org": feed["name"],
                "url": url,
                "title": title,
                "category": None,
                "published_at": _date(date),
                "body": body or None,
            }
        )
    return items


def feed_items(feed: dict, client: httpx.Client) -> list[dict]:
    res = client.get(check_feed_url(feed["url"]))
    res.raise_for_status()
    if len(res.content) > MAX_FEED_BYTES:
        raise ValueError("피드가 너무 큽니다.")
    return parse_feed(res.content, feed)


def run(store: Store, client: httpx.Client, slot: str) -> dict:
    """slot: 'am'(06시 무렵) 또는 'pm'(18시 무렵). 출처 하나가 실패해도 나머지는 계속한다."""
    report = {"added": 0, "failed": []}
    for name, adapter in PUBLIC_ADAPTERS.items():
        try:
            rows = [finish(i) for i in adapter(client, store)]
        except Exception:
            log.exception("%s 수집 실패", name)
            report["failed"].append(name)
            continue
        report["added"] += store.save_sources(rows)
    for feed in store.list_feeds():
        if feed["check_time"] not in ("both", slot):
            continue
        try:
            rows = [finish(i, feed["user_id"]) for i in feed_items(feed, client)]
        except Exception as error:
            # 공개 저장소 Actions 로그에 남으므로 사용자 주소·이름은 적지 않는다
            log.warning("사용자 출처 %s 읽기 실패: %s", feed["id"], type(error).__name__)
            report["failed"].append(feed["id"])
            continue
        report["added"] += store.save_sources(rows)
        store.mark_feed_checked(feed["id"])
    return report


def main() -> int:
    url = os.getenv("DATABASE_URL")
    if not url:
        print("DATABASE_URL이 없어 수집을 건너뜁니다.")
        return 0
    logging.basicConfig(level=logging.INFO)
    slot = "am" if datetime.now(KST).hour < 12 else "pm"
    store = Store(url, recover_jobs=False)
    headers = {"User-Agent": USER_AGENT}
    try:
        with httpx.Client(timeout=FETCH_TIMEOUT, follow_redirects=True, headers=headers) as c:
            report = run(store, c, slot)
            failed = set(report["failed"]) & set(PUBLIC_ADAPTERS)
            trends.compute(store, c, collect_ok=not failed)
    finally:
        store.close()
    print(f"새 글 {report['added']}건, 실패한 출처 {len(report['failed'])}곳")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
