"""정책브리핑(korea.kr) 전용 규칙: 본문 영역을 정해 둔 선택자로 찾는다.

- 알려진 본문 영역(BODY_SELECTORS)을 앞에서부터 찾는다. 못 찾으면 ExtractError(422).
  이때 url_extract 가 범용 추출로 한 번 더 시도한다.
- 보도자료처럼 본문이 문서 뷰어(iframe)로만 보이는 페이지는 UnsupportedPage 로 알린다.
  범용 추출로 넘기면 댓글 운영 원칙 같은 엉뚱한 글이 본문으로 잡히기 때문이다.
- 사진 설명, 자료 제공, 문의처 같은 줄은 뺀다.
페이지를 여는 일은 generic.fetch 가 맡는다.
"""

from __future__ import annotations

import re
from urllib.parse import parse_qs, urlencode, urlsplit

from bs4 import BeautifulSoup, Tag

from backend.services.url_extract.base import (
    MIN_BODY_CHARS,
    NOT_FOUND,
    Extracted,
    ExtractError,
    UnsupportedPage,
)

HOSTS = {"www.korea.kr", "korea.kr", "m.korea.kr"}
SOURCE_NAME = "대한민국 정책브리핑"

# 정책브리핑 본문으로 쓰일 만한 영역. 실제 페이지로 확인하면서 앞쪽에 맞는 것을 둔다
BODY_SELECTORS = (
    "div.view_cont",
    "div.article_body",
    "div.view_content",
    "div.view_txt",
    "div.cont_view",
    "div#articleBody",
    "div#article_body",
    "article",
)
# 보도자료 페이지: 본문이 HTML에 없고 문서 뷰어(iframe)로만 보인다
DOC_VIEWER = "iframe#content_press, iframe[src*='/docViewer/']"
# 본문 안에서 지울 요소: 사진·표 설명, 버튼, 공유, 관련 기사, 첨부
DROP_TAGS = (
    "script",
    "style",
    "noscript",
    "iframe",
    "form",
    "button",
    "nav",
    "header",
    "footer",
    "aside",
    "figure",
    "figcaption",
    "img",
    "svg",
    "select",
    "input",
)
DROP_CLASS = re.compile(
    r"caption|photo|share|sns|btn|relate|attach|copyright|reporter|byline|banner|advert|listen",
    re.I,
)
# 본문 줄 중 기사 내용이 아닌 것
NOISE_LINE = re.compile(
    r"^(\[?자료제공|자료 제공|사진[=:]|ⓒ|©|저작권|출처[ :]|문의[ :]|<저작권자|이 누리집|"
    r"본문 듣기|말하기 속도|글자크기|뉴스레터 구독|목록$|공공누리)"
)
TITLE_SUFFIX = re.compile(r"\s*[|\-–:]\s*(대한민국\s*)?정책브리핑.*$")


def normalize_url(url: str) -> str:
    """지원하는 정책브리핑 주소면 https://www.korea.kr/... 형태로 바꾼다. 아니면 ExtractError."""
    parts = urlsplit(url.strip())
    if parts.scheme not in ("http", "https") or (parts.hostname or "").lower() not in HOSTS:
        raise ExtractError("정책브리핑(korea.kr) 기사 주소만 가져올 수 있어요.", 400)
    news_id = parse_qs(parts.query).get("newsId", [""])[0]
    if not parts.path.endswith("View.do") or not news_id.isdigit():
        raise ExtractError("기사 하나를 연 주소(…View.do?newsId=숫자)를 넣어 주세요.", 400)
    return f"https://www.korea.kr{parts.path}?{urlencode({'newsId': news_id})}"


def _meta(soup: BeautifulSoup, *keys: str) -> str | None:
    for key in keys:
        tag = soup.find("meta", attrs={"property": key}) or soup.find("meta", attrs={"name": key})
        if tag and tag.get("content", "").strip():
            return tag["content"].strip()
    return None


def _title(soup: BeautifulSoup) -> str:
    raw = _meta(soup, "og:title", "twitter:title")
    if not raw:
        h1 = soup.find("h1")
        raw = h1.get_text(" ", strip=True) if h1 else (soup.title.string if soup.title else "")
    return TITLE_SUFFIX.sub("", re.sub(r"\s+", " ", raw or "")).strip()


def _published(soup: BeautifulSoup) -> str | None:
    value = _meta(soup, "article:published_time", "og:regDate", "date")
    if value:
        return value
    match = re.search(r"20\d\d\.\d{2}\.\d{2}", soup.get_text(" ", strip=True)[:3000])
    return match.group(0) if match else None


def _lines(node: Tag) -> list[str]:
    """블록 단위로 줄을 나눠 텍스트를 뽑고, 기사 내용이 아닌 줄을 뺀다."""
    for br in node.find_all("br"):
        br.replace_with("\n")
    for block in node.find_all(["p", "div", "li", "h2", "h3", "h4", "tr"]):
        block.insert_before("\n")
        block.insert_after("\n")
    lines = []
    for line in node.get_text().split("\n"):
        line = re.sub(r"[ \t ​]+", " ", line).strip()
        if line and not NOISE_LINE.match(line):
            lines.append(line)
    return lines


def _clean(node: Tag) -> Tag:
    for tag in node.find_all(DROP_TAGS):
        tag.decompose()
    for tag in node.find_all(True):
        if tag.attrs is None:  # 앞에서 지운 요소의 자식
            continue
        names = " ".join(tag.get("class", [])) + " " + (tag.get("id") or "")
        if names.strip() and DROP_CLASS.search(names):
            tag.decompose()
    return node


def parse(html: str, url: str) -> Extracted:
    soup = BeautifulSoup(html, "html.parser")
    title = _title(soup)
    published = _published(soup)
    for tag in soup.find_all(["script", "style", "noscript"]):
        tag.decompose()
    # 본문 영역을 정리할 때 iframe이 지워지므로, 문서 뷰어 여부는 먼저 확인해 둔다
    has_viewer = soup.select_one(DOC_VIEWER) is not None

    for selector in BODY_SELECTORS:
        node = soup.select_one(selector)
        if node is None:
            continue
        text = "\n".join(_lines(_clean(node)))
        if len(text) >= MIN_BODY_CHARS:
            return Extracted(url, title, text, published, selector, SOURCE_NAME)

    if has_viewer:
        raise UnsupportedPage(
            "보도자료처럼 문서 뷰어로 보이는 글은 아직 가져올 수 없어요. "
            "본문을 직접 붙여 넣어 주세요."
        )
    raise ExtractError(NOT_FOUND)
