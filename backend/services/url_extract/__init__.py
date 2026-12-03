"""기사 주소에서 제목과 본문을 가져온다. (베타)

- policy_briefing: 정책브리핑(korea.kr) 전용 규칙
- generic: 그 밖의 사이트. 페이지를 안전하게 열고 범용 추출(trafilatura)로 본문을 추정
- base: 같이 쓰는 오류와 결과 형식

확인용 실행 (레포 루트에서):
  python -m backend.services.url_extract "<기사 주소>" ["<기사 주소>" ...]
"""

from __future__ import annotations

from urllib.parse import urlsplit

import httpx

from backend.services.url_extract import generic, policy_briefing
from backend.services.url_extract.base import Extracted, ExtractError, UnsupportedPage

__all__ = ["ExtractError", "Extracted", "UnsupportedPage", "extract"]


def _with_scheme(url: str) -> str:
    url = url.strip()
    if url and "://" not in url:
        url = "https://" + url
    return url


def extract(url: str, client: httpx.Client | None = None) -> Extracted:
    url = _with_scheme(url)
    if not url:
        raise ExtractError("기사 주소를 넣어 주세요.", 400)
    korea = False
    if (urlsplit(url).hostname or "").lower() in policy_briefing.HOSTS:
        try:
            url = policy_briefing.normalize_url(url)
            korea = True
        except ExtractError:
            pass  # 기사 한 건 형식이 아닌 정책브리핑 주소는 범용 추출로 본다
    final, body = generic.fetch(url, client)
    if (urlsplit(final).hostname or "").lower() not in policy_briefing.HOSTS:
        return generic.parse_generic(body, final)
    if korea:
        try:
            return policy_briefing.parse(body.decode("utf-8", errors="replace"), url)
        except UnsupportedPage:
            raise
        except ExtractError:
            pass  # 처음 보는 정책브리핑 형식이면 범용 추출을 한 번 더 해 본다
    got = generic.parse_generic(body, final)
    got.source_name = policy_briefing.SOURCE_NAME
    return got
