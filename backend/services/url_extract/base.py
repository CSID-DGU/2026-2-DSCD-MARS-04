"""기사 주소 본문 가져오기에서 같이 쓰는 오류와 결과 형식."""

from __future__ import annotations

from dataclasses import dataclass

MIN_BODY_CHARS = 200  # 이보다 짧으면 본문을 못 찾은 것으로 본다
NOT_FOUND = "본문을 찾지 못했어요. 기사 본문을 직접 붙여 넣어 주세요."
USER_AGENT = (
    "Mozilla/5.0 (compatible; CardSync/0.1; +https://github.com/CSID-DGU/2026-2-DSCD-MARS-04)"
)


class ExtractError(Exception):
    """사용자에게 그대로 보여 줄 수 있는 짧은 이유를 담는다. 원문 내용은 넣지 않는다.

    code: 400 열 수 없는 주소, 502 페이지를 못 엶, 422 본문을 못 찾음
    """

    def __init__(self, message: str, code: int = 422):
        super().__init__(message)
        self.code = code


class UnsupportedPage(ExtractError):
    """열었지만 아직 지원하지 않는 형식(보도자료 문서 뷰어 등). 범용 추출로 넘기지 않는다."""


@dataclass
class Extracted:
    url: str
    title: str
    text: str
    published: str | None
    selector: str  # 본문을 찾은 방법. 확인용
    source_name: str

    def to_dict(self) -> dict:
        return {
            "source_url": self.url,
            "source_name": self.source_name,
            "title": self.title,
            "text": self.text,
            "published": self.published,
            "char_count": len(self.text),
        }
