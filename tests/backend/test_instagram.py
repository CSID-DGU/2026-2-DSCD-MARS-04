import base64
import io

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from backend.core.auth import current_user
from backend.main import BASE, create_app
from backend.services import instagram

USER = "00000000-0000-0000-0000-000000000001"
URL = f"{BASE}/documents/D1/instagram"
ENV = {
    "INSTAGRAM_ACCESS_TOKEN": "secret-token",
    "INSTAGRAM_USER_ID": "1784",
    "SUPABASE_URL": "https://ref.supabase.co",
    "SUPABASE_SERVICE_ROLE_KEY": "service-key",
    "INSTAGRAM_IMAGE_BUCKET": "cards",
}


def png(w=1080, h=1350):
    out = io.BytesIO()
    Image.new("RGBA", (w, h), (10, 20, 30, 255)).save(out, "PNG")
    return "data:image/png;base64," + base64.b64encode(out.getvalue()).decode()


class FakeStore:
    """게시 API가 쓰는 조회만 흉내 낸다. 검사 판정은 카드 version 과 같을 때만 유효하다."""

    def __init__(self, verdicts):
        self.cards = [
            {"db_id": f"c{i}", "card_id": f"C{i}", "version": 1, "sids": sids}
            for i, (sids, _) in enumerate(verdicts)
        ]
        self.checks = {
            f"c{i}": {"card_version": 1, "verdict": v} if v else None
            for i, (_, v) in enumerate(verdicts)
        }

    def get_document(self, document_id):
        return {"document_id": "D1", "user_id": USER, "status": "ready"}

    def list_cards(self, document_id):
        return self.cards

    def latest_check(self, db_id):
        return self.checks[db_id]


def client_for(verdicts):
    app = create_app(store=FakeStore(verdicts), pipeline=object())
    app.dependency_overrides[current_user] = lambda: USER
    return TestClient(app)


@pytest.fixture
def calls(monkeypatch):
    sent = []

    def fake_post(url, timeout, **kwargs):
        sent.append((url, kwargs))
        n = len(sent)
        return httpx_response({"id": f"m{n}"})

    monkeypatch.setattr(instagram.httpx, "post", fake_post)
    return sent


def httpx_response(body, status=200):
    return instagram.httpx.Response(status, json=body)


@pytest.fixture
def no_env(monkeypatch):
    for k in ENV:
        monkeypatch.delenv(k, raising=False)


@pytest.fixture
def env(monkeypatch):
    for k, v in ENV.items():
        monkeypatch.setenv(k, v)


PASSED = [([], None), (["S1"], "ok"), (["S2"], "ok")]  # 표지는 원문 문장이 없어 검사 대상이 아니다


def test_blocks_cards_not_passed_review(env, calls):
    client = client_for([([], None), (["S1"], "ok"), (["S2"], "bad"), (["S3"], None)])
    res = client.post(URL, json={"images": [png()] * 4, "caption": "제목"})
    assert res.status_code == 409
    assert res.json()["message"].startswith("2장은 아직 원문과 다르거나")
    assert calls == []


def test_not_connected_makes_no_external_call(no_env, calls):
    client = client_for(PASSED)
    assert client.get(f"{BASE}/health").json()["data"]["instagram_connected"] is False
    res = client.post(URL, json={"images": [png()] * 3, "caption": "제목\n\n출처: 기관"})
    assert res.status_code == 200
    assert res.json()["data"] == {"status": "not_connected"}
    assert calls == []


def test_publish_order_upload_items_carousel_publish(env, calls, caplog):
    client = client_for(PASSED)
    res = client.post(URL, json={"images": [png()] * 3, "caption": "제목\n\n출처: 기관"})
    assert res.status_code == 200, res.json()
    assert res.json()["data"] == {"status": "published", "media_id": "m8"}
    urls = [u for u, _ in calls]
    assert all("/storage/v1/object/cards/D1/" in u for u in urls[:3])
    assert urls[3:6] == ["https://graph.facebook.com/v27.0/1784/media"] * 3
    assert urls[6] == "https://graph.facebook.com/v27.0/1784/media"
    assert urls[7] == "https://graph.facebook.com/v27.0/1784/media_publish"
    upload = calls[0][1]
    assert upload["headers"]["Content-Type"] == "image/jpeg"
    assert upload["content"][:3] == b"\xff\xd8\xff"  # JPEG 로 바뀌었다
    item = calls[3][1]["data"]
    assert item["is_carousel_item"] == "true"
    assert item["image_url"].startswith(
        "https://ref.supabase.co/storage/v1/object/public/cards/D1/"
    )
    carousel = calls[6][1]["data"]
    assert carousel["media_type"] == "CAROUSEL" and carousel["children"] == "m4,m5,m6"
    assert carousel["caption"] == "제목\n\n출처: 기관"
    assert calls[7][1]["data"]["creation_id"] == "m7"
    assert "secret-token" not in caplog.text


def test_meta_error_is_502_without_token(env, monkeypatch, caplog):
    def fail(url, timeout, **kwargs):
        if "graph.facebook.com" in url:
            return httpx_response({"error": {"message": "bad"}}, 400)
        return httpx_response({"Key": "ok"})

    monkeypatch.setattr(instagram.httpx, "post", fail)
    res = client_for(PASSED).post(URL, json={"images": [png()] * 3, "caption": "제목"})
    assert res.status_code == 502
    assert "카드 등록에 실패했어요" in res.json()["message"]
    assert "secret-token" not in caplog.text + res.text


@pytest.mark.parametrize(
    "images, message",
    [
        ([png()] * 2, "카드 이미지 수가"),
        ([png(1000, 1000)] * 2 + ["data:image/jpeg;base64,AA"], "PNG"),
    ],
)
def test_bad_images_rejected_before_upload(env, calls, images, message):
    res = client_for(PASSED).post(URL, json={"images": images, "caption": "제목"})
    assert res.status_code == 400 and message in res.json()["message"]
    assert calls == []


def test_too_many_cards_rejected(env, calls):
    client = client_for([(["S1"], "ok")] * 11)
    res = client.post(URL, json={"images": [png()] * 11, "caption": "제목"})
    assert res.status_code == 400 and "10장까지" in res.json()["message"]
    assert calls == []
