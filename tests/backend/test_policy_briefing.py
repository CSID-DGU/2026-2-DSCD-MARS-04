"""정책브리핑 전용 규칙 테스트. 실제 사이트에 접속하지 않고 가짜 HTML로 돈다.

페이지를 여는 부분(리다이렉트, 크기 제한 등)은 test_url_extract.py 에서 본다.
"""

import pytest

from backend.services.url_extract.base import ExtractError, UnsupportedPage
from backend.services.url_extract.policy_briefing import normalize_url, parse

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


def test_normalize_url_accepts_policy_briefing_article():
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
    with pytest.raises(UnsupportedPage) as info:
        parse(page, URL)
    assert info.value.code == 422
    assert "문서 뷰어" in str(info.value)


def test_parse_without_body_fails():
    with pytest.raises(ExtractError) as info:
        parse("<html><body><p>짧은 글</p></body></html>", URL)
    assert info.value.code == 422
