"""정책브리핑이 아닌 사이트: 페이지를 안전하게 열고, trafilatura 로 본문을 추정한다.

사이트마다 정확도가 다르므로 뽑힌 본문은 사람이 화면에서 확인하고 고친 뒤 분석에 쓴다.

서버가 사용자가 넣은 주소를 대신 여는 기능이라 내부망 주소를 찌르는 데 쓰이지 않게 막는다.
- http/https, 기본 포트(80·443)만 연다.
- 주소의 IP가 공인 IP가 아니면(이 컴퓨터, 사설망, 클라우드 메타데이터 등) 열지 않는다.
- 리다이렉트는 자동으로 따라가지 않고, 이동할 때마다 같은 검사를 다시 한다.
"""

from __future__ import annotations

import ipaddress
import re
import socket
from urllib.parse import urljoin, urlsplit

import httpx
import trafilatura

from backend.services.url_extract.base import (
    MIN_BODY_CHARS,
    NOT_FOUND,
    USER_AGENT,
    Extracted,
    ExtractError,
)

TIMEOUT = 10.0
MAX_BYTES = 5_000_000
MAX_REDIRECTS = 5

# 범용 추출 뒤에도 남는 줄: 저작권 안내, 기자 이름·메일, 구독 권유. 짧은 줄만 본다
NOISE_LINE = re.compile(
    r"ⓒ|©|copyright|무단\s*전재|재배포\s*금지|저작권자|AI\s*학습\s*(이용\s*)?금지|"
    r"^\S{2,4}\s*(기자|특파원|객원기자)$|기자\s*\S+@|[\w.+-]+@[\w-]+\.[\w.]+$|"
    r"구독\s*(하기|신청)|^▶|^☞|^\[관련\s*기사\]",
    re.I,
)
NOISE_MAX_CHARS = 80


def _addresses(host: str, port: int) -> list[ipaddress.IPv4Address | ipaddress.IPv6Address]:
    try:
        return [ipaddress.ip_address(host)]
    except ValueError:
        pass
    try:
        infos = socket.getaddrinfo(host, port, type=socket.SOCK_STREAM)
    except (socket.gaierror, UnicodeError) as error:
        raise ExtractError("주소를 찾을 수 없어요. 주소를 확인해 주세요.", 400) from error
    return [ipaddress.ip_address(info[4][0].split("%")[0]) for info in infos]


def _is_public(ip: ipaddress.IPv4Address | ipaddress.IPv6Address) -> bool:
    if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped:
        ip = ip.ipv4_mapped
    return ip.is_global and not ip.is_multicast


def check_url(url: str) -> None:
    """열어도 되는 주소인지 본다. 아니면 ExtractError(400)."""
    parts = urlsplit(url)
    if parts.scheme not in ("http", "https") or not parts.hostname:
        raise ExtractError("http:// 또는 https:// 로 시작하는 기사 주소를 넣어 주세요.", 400)
    if parts.username or parts.password:
        raise ExtractError("아이디·비밀번호가 들어 있는 주소는 가져올 수 없어요.", 400)
    try:
        port = parts.port
    except ValueError as error:
        raise ExtractError("주소 형식이 올바르지 않아요.", 400) from error
    if port not in (None, 80, 443):
        raise ExtractError("일반 웹 주소만 가져올 수 있어요.", 400)
    default = 443 if parts.scheme == "https" else 80
    if not all(_is_public(ip) for ip in _addresses(parts.hostname, port or default)):
        raise ExtractError("내부망이나 이 컴퓨터의 주소는 가져올 수 없어요.", 400)


def _read(res: httpx.Response) -> bytes:
    if res.status_code == 404:
        raise ExtractError("기사를 찾을 수 없어요. 주소를 확인해 주세요.", 502)
    if res.status_code in (401, 403):
        raise ExtractError(
            "이 사이트는 자동으로 가져오는 것을 막고 있어요. 본문을 직접 붙여 넣어 주세요.", 502
        )
    if res.status_code >= 400:
        raise ExtractError(f"페이지를 열지 못했어요. (응답 {res.status_code})", 502)
    kind = res.headers.get("content-type", "").lower()
    if kind and "html" not in kind:
        raise ExtractError("웹 기사 페이지가 아니에요. PDF·이미지 등은 가져올 수 없어요.", 422)
    body = b""
    for chunk in res.iter_bytes():
        body += chunk
        if len(body) > MAX_BYTES:
            raise ExtractError("페이지가 너무 커서 가져오지 않았어요.", 502)
    return body


def fetch(url: str, client: httpx.Client | None = None) -> tuple[str, bytes]:
    """주소를 열어 (최종 주소, 본문 바이트)를 돌려준다. 이동할 때마다 check_url 을 다시 한다."""
    own = client is None
    client = client or httpx.Client(
        timeout=TIMEOUT,
        follow_redirects=False,
        headers={"User-Agent": USER_AGENT, "Accept-Language": "ko,en;q=0.8"},
    )
    current = url
    try:
        for _ in range(MAX_REDIRECTS + 1):
            check_url(current)
            with client.stream("GET", current) as res:
                if res.is_redirect and res.headers.get("location"):
                    current = urljoin(current, res.headers["location"])
                    continue
                return current, _read(res)
        raise ExtractError("페이지가 너무 여러 번 이동해서 가져오지 않았어요.", 502)
    except httpx.TimeoutException as error:
        raise ExtractError(
            "이 사이트가 응답하지 않아 가져오지 못했어요. 본문을 직접 붙여 넣어 주세요.", 502
        ) from error
    except httpx.HTTPError as error:
        raise ExtractError("사이트에 연결하지 못했어요.", 502) from error
    finally:
        if own:
            client.close()


def _site_name(sitename: str | None, url: str) -> str:
    if sitename and sitename.strip():
        return sitename.strip()
    host = (urlsplit(url).hostname or "").lower()
    return host.removeprefix("www.")


def parse_generic(body: bytes, url: str) -> Extracted:
    """정책브리핑이 아닌 페이지에서 본문을 추정한다."""
    doc = trafilatura.bare_extraction(
        body,
        url=url,
        with_metadata=True,
        include_comments=False,
        include_tables=False,
    )
    if doc is None or not doc.text:
        raise ExtractError(NOT_FOUND)
    title = re.sub(r"\s+", " ", doc.title or "").strip()
    lines = []
    for line in doc.text.split("\n"):
        line = re.sub(r"[ \t ​]+", " ", line).strip()
        if not line or (len(line) <= NOISE_MAX_CHARS and NOISE_LINE.search(line)):
            continue
        lines.append(line)
    if lines and title and lines[0] == title:  # 본문 첫 줄에 제목이 다시 들어가는 경우
        lines = lines[1:]
    text = "\n".join(lines)
    if len(text) < MIN_BODY_CHARS:
        raise ExtractError(NOT_FOUND)
    return Extracted(
        url, title, text, doc.date, "범용 추출", source_name=_site_name(doc.sitename, url)
    )
