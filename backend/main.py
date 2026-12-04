"""FastAPI 앱. 실행: uvicorn backend.main:app --reload (레포 루트에서)"""

from __future__ import annotations

import json
import os
from datetime import datetime, timedelta
from pathlib import Path
from typing import Annotated, Literal

from dotenv import load_dotenv
from fastapi import BackgroundTasks, Body, Depends, FastAPI, Query, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from backend.core.auth import UserDep
from backend.core.logging import RequestLogMiddleware, configure_logging
from backend.core.responses import ApiError, api_error_handler, ok, validation_error_handler
from backend.core.store import Store, new_id, now
from backend.services import collect, instagram, url_extract
from backend.services import workflow as wf
from backend.services.pipeline import Pipeline, RepoPipeline

ROOT = Path(__file__).resolve().parents[1]
# 팀 AI 모듈은 첫 호출 때 .env를 읽는다. /health 가 처음부터 키 유무를 맞게 보고하도록 미리 읽는다.
load_dotenv(ROOT / ".env")
LAYOUTS_PATH = ROOT / "data" / "layouts.json"
BASE = "/api/v1"


def create_app(store: Store | None = None, pipeline: Pipeline | None = None) -> FastAPI:
    app = FastAPI(title="CardSync API", version="0.1.0", docs_url="/docs")
    app.state.store = store or Store(os.environ["DATABASE_URL"])
    app.state.pipeline = pipeline or RepoPipeline()
    app.state.layouts = json.loads(LAYOUTS_PATH.read_text(encoding="utf-8"))
    app.add_exception_handler(ApiError, api_error_handler)
    app.add_exception_handler(RequestValidationError, validation_error_handler)
    origins = os.getenv("CARDSYNC_CORS_ORIGINS", "http://localhost:5173").split(",")
    app.add_middleware(
        CORSMiddleware, allow_origins=origins, allow_methods=["*"], allow_headers=["*"]
    )
    # 마지막에 추가한 미들웨어가 가장 바깥에서 돈다. CORS 응답과 오류 응답에도 request_id가 붙는다
    app.add_middleware(RequestLogMiddleware)
    configure_logging(os.getenv("CARDSYNC_LOG_LEVEL", "INFO"))
    register(app)
    return app


def store_of(request: Request) -> Store:
    return request.app.state.store


def pipeline_of(request: Request) -> Pipeline:
    return request.app.state.pipeline


StoreDep = Annotated[Store, Depends(store_of)]
PipelineDep = Annotated[Pipeline, Depends(pipeline_of)]


def owned_document(document_id: str, store: StoreDep, user: UserDep) -> None:
    """남의 문서는 있는지조차 알리지 않으려고 없는 문서와 같은 404를 준다."""
    doc = store.get_document(document_id)
    if doc is None or doc.get("user_id") != user:
        raise ApiError(404, "존재하지 않는 문서입니다.")


Owned = [Depends(owned_document)]


class DocumentIn(BaseModel):
    text: str
    title: str | None = None
    source_url: str | None = None
    source_name: str | None = None
    license: str | None = None


class SourceUrlIn(BaseModel):
    url: str


class FeedIn(BaseModel):
    name: str
    url: str
    kind: Literal["보도자료", "공고문", "안내문", "공지문", "뉴스"] = "공지문"
    check_time: Literal["both", "am", "pm"] = "both"


class FeedPatch(BaseModel):
    enabled: bool | None = None
    check_time: Literal["both", "am", "pm"] | None = None


class HiddenIn(BaseModel):
    name: str
    hidden: bool


MAX_FEEDS = 20
FEED_VIEW = ("id", "name", "kind", "url", "check_time", "checked_at", "enabled")


class SelectionIn(BaseModel):
    required_group_ids: list[str]


class CheckIn(BaseModel):
    card_ids: list[str] | None = None


class InstagramIn(BaseModel):
    images: list[str]  # 카드 순서대로 data:image/png;base64,...
    caption: str


def register(app: FastAPI) -> None:
    @app.get(f"{BASE}/health", tags=["System"], summary="서버 상태 확인")
    def health():
        return ok(
            "서버가 정상입니다.",
            {
                "status": "ok",
                "openai_key_configured": bool(os.getenv("OPENAI_API_KEY")),
                "instagram_connected": instagram.config() is not None,
            },
        )

    @app.get(f"{BASE}/layouts", tags=["Layout"], summary="레이아웃 정의 조회")
    def layouts(request: Request, _: UserDep):
        return ok("레이아웃 정의를 조회했습니다.", request.app.state.layouts)

    @app.post(
        f"{BASE}/documents", tags=["Document"], summary="원문 등록 및 분석 시작", status_code=202
    )
    def create_document(
        body: DocumentIn,
        tasks: BackgroundTasks,
        store: StoreDep,
        pipeline: PipelineDep,
        user: UserDep,
    ):
        doc, job = wf.create_document(store, body.model_dump(), user)
        tasks.add_task(
            wf.run_job, store, job, wf.analysis_work(store, pipeline, doc["document_id"])
        )
        data = {"document_id": doc["document_id"], "job_id": job["job_id"], "status": "analyzing"}
        return ok("원문 분석을 시작했습니다.", data, 202)

    @app.post(
        f"{BASE}/sources/extract",
        tags=["Document"],
        summary="기사 주소에서 제목·본문 가져오기 (베타)",
    )
    def extract_source(body: SourceUrlIn, _: UserDep):
        # 로그인한 사용자만 쓴다. 가져온 본문은 저장하지 않고 돌려주기만 한다
        try:
            got = url_extract.extract(body.url)
        except url_extract.ExtractError as error:
            raise ApiError(error.code, str(error)) from error
        return ok("본문을 가져왔습니다. 내용을 확인한 뒤 분석을 시작해 주세요.", got.to_dict())

    @app.get(f"{BASE}/sources", tags=["Source"], summary="오늘의 소재: 수집한 글 목록")
    def list_sources(
        store: StoreDep,
        user: UserDep,
        source_type: Annotated[str | None, Query(alias="type")] = None,
        keyword: Annotated[str | None, Query(max_length=40)] = None,
        limit: Annotated[int, Query(ge=1, le=100)] = 50,
    ):
        if source_type and source_type not in collect.SOURCE_TYPES:
            raise ApiError(400, "원문 종류가 올바르지 않습니다.")
        items = store.list_sources(user, source_type, keyword, limit)
        today = datetime.now(collect.KST).replace(hour=0, minute=0, second=0, microsecond=0)
        week = today - timedelta(days=6)
        counts = store.source_counts(user, today.isoformat(), week.isoformat())
        return ok("수집한 글을 조회했습니다.", {"items": items, **counts})

    @app.get(f"{BASE}/feeds", tags=["Source"], summary="수집 중인 출처와 내가 등록한 출처")
    def list_feeds(store: StoreDep, user: UserDep):
        mine = [{k: f[k] for k in FEED_VIEW} for f in store.list_feeds(user)]
        hidden = store.hidden_sources(user)
        builtin = [{**b, "hidden": b["name"] in hidden} for b in collect.BUILTIN]
        return ok("출처를 조회했습니다.", {"builtin": builtin, "mine": mine})

    @app.put(
        f"{BASE}/feeds/hidden", tags=["Source"], summary="공용 출처를 내 목록에서 숨기기·되돌리기"
    )
    def hide_builtin(body: HiddenIn, store: StoreDep, user: UserDep):
        if body.name not in {b["name"] for b in collect.BUILTIN}:
            raise ApiError(404, "존재하지 않는 출처입니다.")
        store.set_hidden(user, body.name, body.hidden)
        message = "내 목록에서 숨겼어요." if body.hidden else "다시 보이게 했어요."
        return ok(message, {"name": body.name, "hidden": body.hidden})

    @app.patch(
        f"{BASE}/feeds/{{feed_id}}", tags=["Source"], summary="내 출처 켜기·끄기, 확인 시각 바꾸기"
    )
    def update_feed(feed_id: str, body: FeedPatch, store: StoreDep, user: UserDep):
        feed = store.update_feed(feed_id, user, body.model_dump(exclude_none=True))
        if feed is None:
            raise ApiError(404, "존재하지 않는 출처입니다.")
        return ok("출처를 바꿨어요.", {k: feed[k] for k in FEED_VIEW})

    @app.delete(
        f"{BASE}/feeds/{{feed_id}}", tags=["Source"], summary="내 출처 지우기 (모은 글은 남김)"
    )
    def delete_feed(feed_id: str, store: StoreDep, user: UserDep):
        if not store.delete_feed(feed_id, user):
            raise ApiError(404, "존재하지 않는 출처입니다.")
        return ok("출처를 지웠어요. 이미 모은 글은 그대로 남아요.")

    @app.post(f"{BASE}/feeds", tags=["Source"], summary="내 출처(RSS) 등록", status_code=201)
    def add_feed(body: FeedIn, store: StoreDep, user: UserDep):
        name = body.name.strip()
        if not name or len(name) > 40:
            raise ApiError(400, "출처 이름을 40자 안으로 적어 주세요.")
        try:
            url = collect.check_feed_url(body.url)
        except ValueError as error:
            raise ApiError(400, str(error)) from error
        if len(store.list_feeds(user)) >= MAX_FEEDS:
            raise ApiError(400, f"출처는 {MAX_FEEDS}곳까지 등록할 수 있어요.")
        feed = {
            "id": new_id("feed"),
            "user_id": user,
            "name": name,
            "kind": body.kind,
            "url": url,
            "check_time": body.check_time,
            "checked_at": None,
            "enabled": True,
            "created_at": now(),
        }
        if store.add_feed(feed) is None:
            raise ApiError(409, "이미 등록한 주소예요.")
        view = {k: feed[k] for k in FEED_VIEW}
        return ok("출처를 등록했어요. 다음 수집부터 반영돼요.", view, 201)

    @app.get(f"{BASE}/trends/weekly", tags=["Trend"], summary="이번 주 이슈: 저장된 주간 집계")
    def weekly_trend(store: StoreDep, _: UserDep):
        data = store.latest_trend()
        if data is None:
            raise ApiError(404, "아직 집계한 결과가 없어요.")
        return ok("이번 주 이슈를 조회했습니다.", data)

    @app.get(f"{BASE}/jobs/{{job_id}}", tags=["Job"], summary="작업 상태 조회")
    def get_job(job_id: str, store: StoreDep, user: UserDep):
        job = store.get_job(job_id, user)
        if job is None:
            raise ApiError(404, "존재하지 않는 작업입니다.")
        keys = ("job_id", "kind", "status", "stage", "document_id", "error", "elapsed_seconds")
        stages = job.get("stages", [])
        return ok(
            "작업 상태를 조회했습니다.",
            {k: job[k] for k in keys} | {"request_id": job.get("request_id"), "stages": stages},
        )

    @app.get(f"{BASE}/me/documents", tags=["Me"], summary="내 카드뉴스와 고친 기록")
    def my_documents(store: StoreDep, user: UserDep):
        data = {"documents": wf.my_documents(*store.user_rows(user))}
        return ok("내 카드뉴스를 조회했습니다.", data)

    @app.get(
        f"{BASE}/documents/{{document_id}}",
        dependencies=Owned,
        tags=["Document"],
        summary="원문·정보 묶음 조회",
    )
    def get_document(document_id: str, store: StoreDep):
        doc = wf.require_document(store, document_id, analyzed=True)
        return ok("문서를 조회했습니다.", wf.doc_view(doc))

    @app.put(
        f"{BASE}/documents/{{document_id}}/selection",
        dependencies=Owned,
        tags=["Selection"],
        summary="카드에 담을 정보 묶음 저장",
    )
    def put_selection(document_id: str, body: SelectionIn, store: StoreDep):
        data = wf.save_selection(store, document_id, body.required_group_ids)
        return ok("선택한 정보 묶음을 저장했습니다.", data)

    @app.post(
        f"{BASE}/documents/{{document_id}}/cards",
        dependencies=Owned,
        tags=["Card"],
        summary="카드뉴스 생성 시작",
        status_code=202,
    )
    def create_cards(
        document_id: str,
        tasks: BackgroundTasks,
        store: StoreDep,
        pipeline: PipelineDep,
        overwrite: Annotated[bool, Query()] = False,
    ):
        job = wf.start_generation(store, document_id, overwrite)
        tasks.add_task(wf.run_job, store, job, wf.generation_work(store, pipeline, document_id))
        data = {"document_id": document_id, "job_id": job["job_id"], "status": "generating"}
        return ok("카드 생성을 시작했습니다.", data, 202)

    @app.get(
        f"{BASE}/documents/{{document_id}}/cards",
        dependencies=Owned,
        tags=["Card"],
        summary="카드 목록 조회",
    )
    def list_cards(document_id: str, store: StoreDep):
        wf.require_document(store, document_id)
        cards = [wf.card_view(store, c) for c in store.list_cards(document_id)]
        return ok("카드 목록을 조회했습니다.", {"cards": cards})

    @app.patch(
        f"{BASE}/documents/{{document_id}}/cards/{{card_id}}",
        dependencies=Owned,
        tags=["Card"],
        summary="카드 문구 수정",
    )
    def patch_card(
        document_id: str,
        card_id: str,
        request: Request,
        body: Annotated[dict, Body()],
        store: StoreDep,
    ):
        card = wf.update_card(store, document_id, card_id, body, request.app.state.layouts)
        return ok("카드를 수정했습니다.", {"card": card})

    @app.post(
        f"{BASE}/documents/{{document_id}}/checks",
        dependencies=Owned,
        tags=["Check"],
        summary="카드 사실성 검사 시작",
        status_code=202,
    )
    def create_checks(
        document_id: str,
        tasks: BackgroundTasks,
        store: StoreDep,
        pipeline: PipelineDep,
        body: Annotated[CheckIn | None, Body()] = None,
    ):
        job, card_ids = wf.start_check(store, document_id, body.card_ids if body else None)
        # 카드 단계 검사만 있다. 그룹 요약 ↔ 카드 문구 (사실성 + 완전성 + 피드백 통합)
        work = wf.check_work(store, pipeline, document_id, card_ids)
        tasks.add_task(wf.run_job, store, job, work)
        return ok("카드 검사를 시작했습니다.", {"job_id": job["job_id"], "card_ids": card_ids}, 202)

    @app.post(
        f"{BASE}/documents/{{document_id}}/cards/{{card_id}}/repair",
        dependencies=Owned,
        tags=["Check"],
        summary="AI 수정안 조회",
    )
    def repair(document_id: str, card_id: str, store: StoreDep):
        """최근 카드 단계 검사의 필드별 수정안(suggested_text)을 돌려준다. 별도 LLM 호출 없음."""
        card = wf.find_card(store, document_id, card_id)
        view = wf.card_view(store, card)
        fields = (view.get("check") or {}).get("repair_fields")
        if not fields:
            raise ApiError(404, "이 카드 버전에 대한 수정안이 없습니다. 먼저 검사를 실행하세요.")
        return ok(
            "수정안을 조회했습니다.",
            {"card_id": card_id, "expected_version": card["version"], "fields": fields},
        )

    @app.get(
        f"{BASE}/documents/{{document_id}}/record",
        dependencies=Owned,
        tags=["Export"],
        summary="검수 기록 내보내기",
    )
    def record(document_id: str, store: StoreDep):
        response = ok("검수 기록을 만들었습니다.", wf.build_record(store, document_id))
        name = f"CardSync-{document_id}-record.json"
        response.headers["Content-Disposition"] = f'attachment; filename="{name}"'
        return response

    @app.post(
        f"{BASE}/documents/{{document_id}}/instagram",
        dependencies=Owned,
        tags=["Export"],
        summary="인스타그램에 올리기 (검수 통과 카드만)",
    )
    def publish_instagram(document_id: str, body: InstagramIn, store: StoreDep):
        cards = [wf.card_view(store, c) for c in store.list_cards(document_id)]
        # 화면(저장 단계)과 같은 기준: 원문 문장이 달린 카드는 모두 검사 결과가 ok 여야 한다
        blocked = sum(1 for c in cards if c.get("sids") and c["status"] != "ok")
        if blocked:
            raise ApiError(
                409,
                f"{blocked}장은 아직 원문과 다르거나 맞춰 보지 않았어요."
                " 검수를 마친 뒤 올릴 수 있어요.",
            )
        if not cards or len(body.images) != len(cards):
            raise ApiError(400, "카드 이미지 수가 카드 수와 맞지 않아요.")
        if len(cards) > instagram.MAX_CARDS:
            raise ApiError(400, f"인스타그램에는 카드 {instagram.MAX_CARDS}장까지 올릴 수 있어요.")
        caption = body.caption.strip()
        if not caption or len(caption) > instagram.MAX_CAPTION:
            raise ApiError(400, f"캡션은 1~{instagram.MAX_CAPTION}자로 적어 주세요.")
        cfg = instagram.config()
        if cfg is None:
            return ok(
                "인스타그램 계정을 연결하면 바로 올릴 수 있어요.", {"status": "not_connected"}
            )
        try:
            jpegs = [instagram.png_to_jpeg(i) for i in body.images]
        except ValueError as error:
            raise ApiError(400, str(error)) from error
        try:
            media_id = instagram.publish(cfg, jpegs, caption, document_id)
        except instagram.PublishError as error:
            raise ApiError(502, str(error)) from error
        return ok("인스타그램에 올렸어요.", {"status": "published", "media_id": media_id})

    @app.get(
        f"{BASE}/documents/{{document_id}}/cards/{{card_id}}/png",
        dependencies=Owned,
        tags=["Export"],
        summary="카드 PNG 내보내기 (준비 중)",
    )
    def png(document_id: str, card_id: str, store: StoreDep):
        wf.find_card(store, document_id, card_id)
        raise ApiError(501, "서버 렌더링은 아직 준비되지 않았습니다.")


class _LazyApp:
    """import만으로 DB에 접속하지 않게 첫 요청 때 앱을 만든다."""

    _app: FastAPI | None = None

    async def __call__(self, scope, receive, send):
        if self._app is None:
            self._app = create_app()
        await self._app(scope, receive, send)


app = _LazyApp()

__all__ = ["create_app", "app"]
