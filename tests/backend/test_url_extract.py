"""기사 주소 본문 가져오기 테스트. 실제 사이트·DNS에 접속하지 않고 가짜 응답으로 돈다."""

import ipaddress

import httpx
import pytest
from fastapi.testclient import TestClient

from backend.core.auth import current_user
from backend.main import BASE, create_app
from backend.services import url_extract
from backend.services.url_extract import ExtractError, UnsupportedPage, extract, generic
from backend.services.url_extract.generic import check_url, parse_generic
from tests.backend.test_policy_briefing import BODY, PAGE
from tests.backend.test_policy_briefing import URL as KOREA_URL

NEWS_URL = "https://news.example.com/article/1"
PDF = "application/pdf"
PUBLIC_IP = ipaddress.ip_address("8.8.8.8")  # 가짜 DNS가 돌려주는 공인 IP

PARAGRAPHS = [
    "정부가 내년부터 청년 월세 지원 대상을 소득 기준 중위 60% 이하에서 100% 이하로 넓힌다고 "
    "30일 밝혔다. 지원 금액은 월 최대 20만 원이며 지원 기간은 최대 12개월이다.",
    "국토교통부는 이번 조치로 약 15만 명의 청년이 추가로 혜택을 받을 것으로 내다봤다. "
    "신청은 복지로 누리집과 주민센터에서 할 수 있다.",
    '정부 관계자는 "주거비 부담을 덜기 위해 지원 범위를 넓혔다"고 말했다.',
]
NEWS = f"""<html><head><meta charset="utf-8"><title>정부, 청년 월세 지원 확대 - 한빛일보</title>
<meta property="og:title" content="정부, 청년 월세 지원 확대">
<meta property="og:site_name" content="한빛일보">
<meta property="article:published_time" content="2026-11-30T09:00:00+09:00"></head>
<body><header><nav><a href="/">홈</a><a href="/pol">정치</a><a href="/eco">경제</a></nav></header>
<div class="ad">광고 문의 02-000-0000</div>
<article><h1>정부, 청년 월세 지원 확대</h1><p class="byline">김한빛 기자 kim@hanbit.example</p>
{"".join(f"<p>{p}</p>" for p in PARAGRAPHS)}
<p>ⓒ 한빛일보, 무단 전재 및 재배포 금지</p></article>
<aside><h3>많이 본 뉴스</h3><ul><li><a href="/1">다른 기사 제목 하나</a></li>
<li><a href="/2">다른 기사 제목 둘</a></li></ul></aside>
<footer>회사소개 | 개인정보처리방침 | Copyright 한빛일보 All rights reserved.</footer>
</body></html>"""


@pytest.fixture(autouse=True)
def fake_dns(monkeypatch):
    """IP가 아닌 호스트는 모두 공인 IP로 풀린다고 본다. internal.example 만 사설 IP로 풀린다."""
    real = generic._addresses

    def resolve(host, port):
        if host == "internal.example":
            return [ipaddress.ip_address("10.0.0.5")]
        try:
            ipaddress.ip_address(host)
        except ValueError:
            return [PUBLIC_IP]
        return real(host, port)

    monkeypatch.setattr(generic, "_addresses", resolve)


def client_with(handler):
    return httpx.Client(transport=httpx.MockTransport(handler), follow_redirects=False)


def html(text, status=200, charset="utf-8"):
    return httpx.Response(
        status,
        content=text.encode(charset),
        headers={"content-type": f"text/html; charset={charset}"},
    )


@pytest.mark.parametrize(
    "url",
    [
        "ftp://news.example.com/a",
        "file:///etc/passwd",
        "http://127.0.0.1/admin",
        "http://10.0.0.1/a",
        "http://192.168.0.10/a",
        "http://169.254.169.254/latest/meta-data",
        "http://[::1]/a",
        "http://[::ffff:127.0.0.1]/a",
        "http://0.0.0.0/a",
        "http://internal.example/a",
        "https://news.example.com:8080/a",
        "https://user:pw@news.example.com/a",
    ],
)
def test_check_url_rejects_unsafe_addresses(url):
    with pytest.raises(ExtractError) as info:
        check_url(url)
    assert info.value.code == 400


def test_check_url_accepts_public_news_address():
    check_url(NEWS_URL)
    check_url("http://news.example.com:80/a")


def test_parse_generic_takes_article_and_drops_noise():
    got = parse_generic(NEWS.encode(), NEWS_URL)
    assert got.title == "정부, 청년 월세 지원 확대"
    assert got.source_name == "한빛일보"
    assert got.selector == "범용 추출"
    assert got.text.split("\n") == PARAGRAPHS
    for noise in ("많이 본 뉴스", "광고 문의", "ⓒ", "개인정보처리방침", "kim@hanbit"):
        assert noise not in got.text


def test_parse_generic_reads_euc_kr_page():
    page = NEWS.replace('charset="utf-8"', 'charset="euc-kr"')
    got = parse_generic(page.encode("euc-kr"), NEWS_URL)
    assert got.text.split("\n") == PARAGRAPHS


def test_parse_generic_without_article_fails():
    page = "<html><body><nav>홈 정치 경제</nav><p>짧은 글</p></body></html>"
    with pytest.raises(ExtractError) as info:
        parse_generic(page.encode(), NEWS_URL)
    assert info.value.code == 422


def test_site_name_falls_back_to_host():
    assert generic._site_name(None, "https://www.hanbit.example/a") == "hanbit.example"


def test_extract_news_site_with_generic_parser():
    got = extract(NEWS_URL, client_with(lambda request: html(NEWS)))
    assert got.url == NEWS_URL
    assert got.source_name == "한빛일보"
    assert got.to_dict()["char_count"] == len(got.text)


def test_extract_adds_missing_scheme():
    seen = []

    def handler(request):
        seen.append(str(request.url))
        return html(NEWS)

    extract("news.example.com/article/1", client_with(handler))
    assert seen == [NEWS_URL]


def test_extract_follows_redirect_to_public_site():
    def handler(request):
        if request.url.path == "/short":
            return httpx.Response(301, headers={"location": "/article/1"})
        return html(NEWS)

    got = extract("https://news.example.com/short", client_with(handler))
    assert got.url == NEWS_URL


def test_extract_blocks_redirect_to_internal_address():
    seen = []

    def handler(request):
        seen.append(request.url.host)
        return httpx.Response(302, headers={"location": "http://127.0.0.1/admin"})

    with pytest.raises(ExtractError) as info:
        extract(NEWS_URL, client_with(handler))
    assert info.value.code == 400
    assert seen == ["news.example.com"]  # 내부 주소로는 요청을 보내지 않는다


def test_extract_stops_endless_redirects():
    handler = lambda request: httpx.Response(302, headers={"location": "/again"})  # noqa: E731
    with pytest.raises(ExtractError) as info:
        extract(NEWS_URL, client_with(handler))
    assert info.value.code == 502


@pytest.mark.parametrize(
    ("response", "code", "words"),
    [
        (httpx.Response(404), 502, "찾을 수 없어요"),
        (httpx.Response(403), 502, "막고 있어요"),
        (httpx.Response(500), 502, "응답 500"),
        (httpx.Response(200, content=b"%PDF", headers={"content-type": PDF}), 422, "PDF"),
    ],
)
def test_extract_reports_unusable_responses(response, code, words):
    with pytest.raises(ExtractError) as info:
        extract(NEWS_URL, client_with(lambda request: response))
    assert info.value.code == code
    assert words in str(info.value)


def test_extract_refuses_too_large_page(monkeypatch):
    monkeypatch.setattr(generic, "MAX_BYTES", 100)
    with pytest.raises(ExtractError) as info:
        extract(NEWS_URL, client_with(lambda request: html(NEWS)))
    assert info.value.code == 502


def test_extract_policy_briefing_uses_dedicated_parser():
    got = extract(KOREA_URL, client_with(lambda request: html(PAGE)))
    assert got.selector == "div.view_cont"
    assert got.source_name == "대한민국 정책브리핑"


def test_extract_policy_briefing_mobile_address_opens_www_article():
    seen = []

    def handler(request):
        seen.append(str(request.url))
        return html(PAGE)

    extract(
        "http://m.korea.kr/news/policyNewsView.do?newsId=148973764&pageIndex=2",
        client_with(handler),
    )
    assert seen == [KOREA_URL]


def test_extract_policy_briefing_press_release_is_not_guessed():
    page = (
        "<html><body><div class='view_cont'><p>첨부파일</p>"
        "<iframe id='content_press' src='/docViewer/iframe_skin/doc.html?fn=abc'></iframe>"
        f"</div><div class='reply'><p>{BODY}</p></div></body></html>"
    )
    with pytest.raises(UnsupportedPage):
        extract(KOREA_URL, client_with(lambda request: html(page)))


def test_extract_policy_briefing_unknown_layout_falls_back_to_generic():
    # 정책브리핑 전용 규칙에 없는 구조(article 도 없음)
    page = NEWS.replace("<article>", "<div class='news_area'>").replace("</article>", "</div>")
    got = extract(KOREA_URL, client_with(lambda request: html(page)))
    assert got.selector == "범용 추출"
    assert got.source_name == "대한민국 정책브리핑"


@pytest.fixture
def api():
    app = create_app(store=object(), pipeline=object())
    app.dependency_overrides[current_user] = lambda: "tester"
    return TestClient(app)


def test_api_returns_extracted_text(api, monkeypatch):
    monkeypatch.setattr(url_extract, "extract", lambda url: parse_generic(NEWS.encode(), NEWS_URL))
    res = api.post(f"{BASE}/sources/extract", json={"url": NEWS_URL})
    assert res.status_code == 200
    data = res.json()["data"]
    assert data["title"] == "정부, 청년 월세 지원 확대"
    assert data["source_name"] == "한빛일보"
    assert data["source_url"] == NEWS_URL


def test_api_rejects_internal_address(api):
    res = api.post(f"{BASE}/sources/extract", json={"url": "http://127.0.0.1/api/v1/health"})
    assert res.status_code == 400
    assert "가져올 수 없어요" in res.json()["message"]
