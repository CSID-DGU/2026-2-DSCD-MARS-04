from __future__ import annotations

import base64
import binascii
import io
import logging
import os
import uuid

import httpx
from PIL import Image

# Facebook 로그인 방식이라 graph.facebook.com 을 쓴다. v27.0 은 연결 당시 메타 앱 화면의 기본 버전
GRAPH_VERSION = "v27.0"
TIMEOUT = 20
# 공식 문서상 캐러셀은 20장까지지만, 카드뉴스는 10장 이하로 보수적으로 제한한다
MAX_CARDS = 10
MAX_CAPTION = 2200
MAX_JPEG_BYTES = 8 * 1024 * 1024
ENV = (
    "INSTAGRAM_ACCESS_TOKEN",
    "INSTAGRAM_USER_ID",
    "SUPABASE_URL",
    "SUPABASE_SERVICE_ROLE_KEY",
    "INSTAGRAM_IMAGE_BUCKET",
)

log = logging.getLogger(__name__)


class PublishError(Exception):
    pass


def config() -> dict[str, str] | None:
    """게시에 필요한 값이 하나라도 비면 None (연결 전)."""
    values = {k: os.getenv(k, "").strip() for k in ENV}
    return values if all(values.values()) else None


def png_to_jpeg(data_url: str) -> bytes:
    """data:image/png;base64,... 를 sRGB JPEG로 바꾼다. 4:5~1.91:1 비율만 받는다."""
    head, _, b64 = data_url.partition(",")
    if head != "data:image/png;base64":
        raise ValueError("PNG 이미지만 올릴 수 있어요.")
    try:
        raw = base64.b64decode(b64, validate=True)
        with Image.open(io.BytesIO(raw)) as im:
            if im.format != "PNG":
                raise ValueError("PNG 이미지만 올릴 수 있어요.")
            w, h = im.size
            if not 0.8 <= w / h <= 1.91:
                raise ValueError("이미지 비율은 4:5에서 1.91:1 사이여야 해요.")
            out = io.BytesIO()
            im.convert("RGB").save(out, "JPEG", quality=90)
    except (binascii.Error, OSError) as error:
        raise ValueError("이미지를 읽지 못했어요.") from error
    if out.tell() > MAX_JPEG_BYTES:
        raise ValueError("이미지가 8MB를 넘어요.")
    return out.getvalue()


def _post(step: str, url: str, **kwargs) -> dict:
    """토큰은 본문·헤더로만 보내고, 실패 로그에는 단계와 상태 코드만 남긴다."""
    try:
        res = httpx.post(url, timeout=TIMEOUT, **kwargs)
    except httpx.HTTPError as error:
        log.warning("instagram %s 요청 실패: %s", step, type(error).__name__)
        raise PublishError(f"{step} 중 연결에 실패했어요. 잠시 후 다시 시도해 주세요.") from error
    if res.status_code >= 400:
        log.warning("instagram %s 응답 %s", step, res.status_code)
        raise PublishError(f"{step}에 실패했어요. (응답 {res.status_code})")
    try:
        return res.json()
    except ValueError:
        return {}


def _upload(cfg: dict[str, str], path: str, jpeg: bytes) -> str:
    base = cfg["SUPABASE_URL"].rstrip("/")
    bucket = cfg["INSTAGRAM_IMAGE_BUCKET"]
    key = cfg["SUPABASE_SERVICE_ROLE_KEY"]
    _post(
        "이미지 업로드",
        f"{base}/storage/v1/object/{bucket}/{path}",
        content=jpeg,
        headers={"Authorization": f"Bearer {key}", "apikey": key, "Content-Type": "image/jpeg"},
    )
    return f"{base}/storage/v1/object/public/{bucket}/{path}"


def _media_id(body: dict, step: str) -> str:
    if not body.get("id"):
        raise PublishError(f"{step} 결과에 ID가 없어요.")
    return str(body["id"])


def publish(cfg: dict[str, str], jpegs: list[bytes], caption: str, document_id: str) -> str:
    """메타 공식 순서: 공개 주소 업로드 → (캐러셀 항목 →) 캐러셀 → 게시. 게시물 ID를 돌려준다."""
    token = cfg["INSTAGRAM_ACCESS_TOKEN"]
    graph = f"https://graph.facebook.com/{os.getenv('INSTAGRAM_GRAPH_VERSION') or GRAPH_VERSION}"
    media = f"{graph}/{cfg['INSTAGRAM_USER_ID']}/media"
    batch = uuid.uuid4().hex[:12]
    urls = [_upload(cfg, f"{document_id}/{batch}-{i + 1:02d}.jpg", j) for i, j in enumerate(jpegs)]
    if len(urls) == 1:
        # 캐러셀은 2장부터라 한 장이면 단일 이미지로 올린다
        body = {"image_url": urls[0], "caption": caption, "access_token": token}
        container = _media_id(_post("게시물 준비", media, data=body), "게시물 준비")
    else:
        children = [
            _media_id(
                _post(
                    "카드 등록",
                    media,
                    data={"image_url": u, "is_carousel_item": "true", "access_token": token},
                ),
                "카드 등록",
            )
            for u in urls
        ]
        body = {
            "media_type": "CAROUSEL",
            "children": ",".join(children),
            "caption": caption,
            "access_token": token,
        }
        container = _media_id(_post("게시물 준비", media, data=body), "게시물 준비")
    # shortcut: 이미지 컨테이너는 보통 바로 준비돼 상태 조회 없이 게시한다. 실패가 잦으면 조회 추가
    done = _post(
        "게시",
        f"{graph}/{cfg['INSTAGRAM_USER_ID']}/media_publish",
        data={"creation_id": container, "access_token": token},
    )
    return _media_id(done, "게시")
