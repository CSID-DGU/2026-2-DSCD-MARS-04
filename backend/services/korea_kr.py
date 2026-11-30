"""정책브리핑(korea.kr) 기사 주소에서 제목과 본문만 가져온다. (베타)

지원 범위: www.korea.kr, korea.kr, m.korea.kr 의 '...View.do?newsId=숫자' 형식 주소.
그 밖의 주소는 열지 않는다. 다른 주소를 열지 않으니 내부망 주소를 찌르는 문제도 생기지 않는다.

본문 찾기
- 알려진 본문 영역(BODY_SELECTORS)을 앞에서부터 찾는다.
- 못 찾으면 실패로 돌려준다. 엉뚱한 영역(댓글 운영 원칙 등)을 본문으로 넘기지 않으려고
  '가장 긴 영역' 같은 추정은 하지 않는다.
- 보도자료처럼 본문이 문서 뷰어(iframe)로만 보이는 페이지는 아직 지원하지 않는다.
사진 설명, 자료 제공, 문의처 같은 줄은 뺀다.
뽑힌 본문은 사람이 화면에서 확인하고 고친 뒤 분석에 쓴다.

확인용 실행 (레포 루트에서):
  python -m backend.services.korea_kr "https://www.korea.kr/news/policyNewsView.do?newsId=..."
"""

from __future__ import annotations

import re
import sys
from dataclasses import dataclass
from urllib.parse import parse_qs, urlencode, urlsplit

import httpx
from bs4 import BeautifulSoup, Tag

HOSTS = {"www.korea.kr", "korea.kr", "m.korea.kr"}
SOURCE_NAME = "대한민국 정책브리핑"
TIMEOUT = 10.0
MAX_BYTES = 3_000_000
MIN_BODY_CHARS = 200
USER_AGENT = (
    "Mozilla/5.0 (compatible; CardSync/0.1; +https://github.com/CSID-DGU/2026-2-DSCD-MARS-04)"
)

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


class ExtractError(Exception):
    """사용자에게 그대로 보여 줄 수 있는 짧은 이유를 담는다. 원문 내용은 넣지 않는다.

    code: 400 지원하지 않는 주소, 502 정책브리핑 페이지를 못 엶, 422 본문을 못 찾음
    """

    def __init__(self, message: str, code: int = 422):
        super().__init__(message)
        self.code = code


@dataclass
class Extracted:
    url: str
    title: str
    text: str
    published: str | None
    selector: str  # 본문을 찾은 방법. 확인용

    def to_dict(self) -> dict:
        return {
            "source_url": self.url,
            "source_name": SOURCE_NAME,
            "title": self.title,
            "text": self.text,
            "published": self.published,
            "char_count": len(self.text),
        }


def normalize_url(url: str) -> str:
    """지원하는 정책브리핑 주소면 https://www.korea.kr/... 형태로 바꾼다. 아니면 ExtractError."""
    parts = urlsplit(url.strip())
    if parts.scheme not in ("http", "https") or (parts.hostname or "").lower() not in HOSTS:
        raise ExtractError("정책브리핑(korea.kr) 기사 주소만 가져올 수 있어요.", 400)
    news_id = parse_qs(parts.query).get("newsId", [""])[0]
    if not parts.path.endswith("View.do") or not news_id.isdigit():
        raise ExtractError("기사 하나를 연 주소(…View.do?newsId=숫자)를 넣어 주세요.", 400)
    return f"https://www.korea.kr{parts.path}?{urlencode({'newsId': news_id})}"


def fetch_html(url: str, client: httpx.Client | None = None) -> str:
    own = client is None
    client = client or httpx.Client(
        timeout=TIMEOUT, follow_redirects=True, headers={"User-Agent": USER_AGENT}
    )
    try:
        with client.stream("GET", url) as res:
            if (res.url.host or "").lower() not in HOSTS:  # 다른 사이트로 넘어가면 읽지 않는다
                raise ExtractError("정책브리핑이 아닌 주소로 이동해서 가져오지 않았어요.", 502)
            if res.status_code == 404:
                raise ExtractError("기사를 찾을 수 없어요. 주소를 확인해 주세요.", 502)
            if res.status_code >= 400:
                raise ExtractError(f"페이지를 열지 못했어요. (응답 {res.status_code})", 502)
            body = b""
            for chunk in res.iter_bytes():
                body += chunk
                if len(body) > MAX_BYTES:
                    raise ExtractError("페이지가 너무 커서 가져오지 않았어요.", 502)
            return body.decode(res.encoding or "utf-8", errors="replace")
    except httpx.TimeoutException as error:
        raise ExtractError(
            "응답이 늦어 가져오지 못했어요. 잠시 뒤 다시 시도해 주세요.", 502
        ) from error
    except httpx.HTTPError as error:
        raise ExtractError("정책브리핑에 연결하지 못했어요.", 502) from error
    finally:
        if own:
            client.close()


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
            return Extracted(url, title, text, published, selector)

    if has_viewer:
        raise ExtractError(
            "보도자료처럼 문서 뷰어로 보이는 글은 아직 가져올 수 없어요. "
            "본문을 직접 붙여 넣어 주세요."
        )
    raise ExtractError("본문을 찾지 못했어요. 기사 본문을 직접 붙여 넣어 주세요.")


def extract(url: str, client: httpx.Client | None = None) -> Extracted:
    normalized = normalize_url(url)
    return parse(fetch_html(normalized, client), normalized)


if __name__ == "__main__":  # 확인용: 실제 주소로 무엇이 뽑히는지 본다
    for arg in sys.argv[1:]:
        try:
            got = extract(arg)
        except ExtractError as error:
            print(f"[실패] {arg}\n  {error}\n")
            continue
        print(f"[성공] {got.url}")
        print(f"  찾은 방법: {got.selector} / 글자 수: {len(got.text)} / 날짜: {got.published}")
        print(f"  제목: {got.title}")
        print("  본문 앞 5줄:")
        for line in got.text.split("\n")[:5]:
            print(f"    {line}")
        print("  본문 끝 3줄:")
        for line in got.text.split("\n")[-3:]:
            print(f"    {line}")
        print()
