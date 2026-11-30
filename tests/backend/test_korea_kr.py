"""정책브리핑 본문 가져오기 테스트. 실제 사이트에 접속하지 않고 가짜 HTML과 가짜 응답으로 돈다."""

import httpx
import pytest
from fastapi.testclient import TestClient

from backend.core.auth import current_user
from backend.main import BASE, create_app
from backend.services import korea_kr
from backend.services.korea_kr import ExtractError, extract, normalize_url, parse

URL = "https://www.korea.kr/news/policyNewsView.do?newsId=148973764"
BODY = (
    "금융위원회와 보건복지부는 시니어 취약계층 통합지원사업 업무협약을 체결했다. "
    "보험업권 상생기금 96억 원을 포함한 총 105억 원을 투입한다. "
) * 3

PAGE = f"""<html><head>
<meta property="og:title" content="시니어 취약계층 통합지원 | 정책브리핑">
<meta property="article:published_time" content="2026-10-19">
</head><body>
<header><nav>정책 뉴스 브리핑 정책자료</nav></header>
<div class="article_head"><h1>시니어 취약계층 통합지원</h1><span>본문 듣기</span></div>
<div class="view_cont">
  <p>{BODY}</p>
  <figure><img src="a.jpg"><figcaption>업무협약식 모습</figcaption></figure>
  <p class="photo_caption">사진 설명입니다</p>
  <p>낙상사고 치료비에 25억 원을 투입한다.<br>금융교육에는 4억 원을 배정한다.</p>
  <p>문의 : 보건복지부 노인정책과 044-000-0000</p>
  <div class="share_btns">페이스북 공유</div>
</div>
<div class="related_news"><a href="#">관련 기사 하나</a><a href="#">관련 기사 둘</a></div>
<footer>저작권 정책</footer>
</body></html>"""


def test_normalize_url_accepts_korea_kr_article():
    assert normalize_url(URL) == URL
    mobile = "http://m.korea.kr/news/policyNewsView.do?newsId=148973764&pageIndex=2"
    assert normalize_url(mobile) == URL


@pytest.mark.parametrize(
    "url",
    [
        "https://www.example.com/news/policyNewsView.do?newsId=1",
        "https://www.korea.kr.evil.com/news/policyNewsView.do?newsId=1",
        "https://www.korea.kr/news/policyNewsList.do",
        "https://www.korea.kr/news/policyNewsView.do?newsId=abc",
        "file:///etc/passwd",
        "http://127.0.0.1/news/policyNewsView.do?newsId=1",
    ],
)
def test_normalize_url_rejects_other_addresses(url):
    with pytest.raises(ExtractError) as info:
        normalize_url(url)
    assert info.value.code == 400


def test_parse_takes_body_and_drops_noise():
    got = parse(PAGE, URL)
    assert got.title == "시니어 취약계층 통합지원"
    assert got.published == "2026-10-19"
    assert got.selector == "div.view_cont"
    assert "총 105억 원을 투입한다" in got.text
    assert "낙상사고 치료비에 25억 원을 투입한다.\n금융교육에는 4억 원을 배정한다." in got.text
    for noise in (
        "업무협약식 모습",
        "사진 설명",
        "문의 :",
        "페이스북",
        "관련 기사",
        "저작권",
        "본문 듣기",
    ):
        assert noise not in got.text


def test_parse_does_not_guess_unknown_layout():
    # 알려진 본문 영역이 없으면 긴 글이 있어도 본문으로 넘기지 않는다
    page = (
        "<html><body><div class='menu'><a>메뉴</a></div>"
        f"<div class='x'><p>{BODY}</p></div></body></html>"
    )
    with pytest.raises(ExtractError) as info:
        parse(page, URL)
    assert info.value.code == 422
    assert "직접 붙여 넣어" in str(info.value)


def test_parse_press_release_viewer_is_not_supported():
    # 실제 보도자료처럼 뷰어가 본문 영역 후보 안에 들어 있어도 안내가 나와야 한다
    page = (
        "<html><body><div class='view_cont'><p>2026.11.30</p><p>첨부파일</p>"
        "<iframe id='content_press' src='/docViewer/iframe_skin/doc.html?fn=abc'></iframe>"
        f"</div><div class='reply'><p>{BODY}</p></div></body></html>"
    )
    with pytest.raises(ExtractError) as info:
        parse(page, URL)
    assert info.value.code == 422
    assert "문서 뷰어" in str(info.value)


def test_parse_without_body_fails():
    with pytest.raises(ExtractError) as info:
        parse("<html><body><p>짧은 글</p></body></html>", URL)
    assert info.value.code == 422


def client_with(handler):
    return httpx.Client(transport=httpx.MockTransport(handler), follow_redirects=True)


def test_extract_fetches_and_parses():
    seen = []

    def handler(request):
        seen.append(str(request.url))
        return httpx.Response(200, text=PAGE, headers={"content-type": "text/html; charset=utf-8"})

    got = extract(
        "https://m.korea.kr/news/policyNewsView.do?newsId=148973764", client_with(handler)
    )
    assert seen == [URL]
    assert got.to_dict()["source_name"] == "대한민국 정책브리핑"
    assert got.to_dict()["char_count"] == len(got.text)


def test_extract_refuses_redirect_to_other_site():
    def handler(request):
        if request.url.host == "www.korea.kr":
            return httpx.Response(302, headers={"location": "https://example.com/x"})
        return httpx.Response(200, text=PAGE)

    with pytest.raises(ExtractError) as info:
        extract(URL, client_with(handler))
    assert info.value.code == 502


def test_extract_reports_missing_article():
    with pytest.raises(ExtractError) as info:
        extract(URL, client_with(lambda request: httpx.Response(404)))
    assert info.value.code == 502


def test_extract_refuses_too_large_page(monkeypatch):
    monkeypatch.setattr(korea_kr, "MAX_BYTES", 100)
    with pytest.raises(ExtractError):
        extract(URL, client_with(lambda request: httpx.Response(200, text=PAGE)))


@pytest.fixture
def api(monkeypatch):
    app = create_app(store=object(), pipeline=object())
    app.dependency_overrides[current_user] = lambda: "tester"
    return TestClient(app)


def test_api_returns_extracted_text(api, monkeypatch):
    monkeypatch.setattr(korea_kr, "extract", lambda url: parse(PAGE, URL))
    res = api.post(f"{BASE}/sources/extract", json={"url": URL})
    assert res.status_code == 200
    data = res.json()["data"]
    assert data["title"] == "시니어 취약계층 통합지원"
    assert data["source_url"] == URL
    assert "총 105억 원" in data["text"]


def test_api_rejects_unsupported_address(api):
    res = api.post(f"{BASE}/sources/extract", json={"url": "https://example.com/a"})
    assert res.status_code == 400
    assert "정책브리핑" in res.json()["message"]
