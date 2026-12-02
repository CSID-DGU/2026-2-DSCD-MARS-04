"""문서·카드·검사 상태 전이. API 계층은 이 함수들만 부른다."""

from __future__ import annotations

import time
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
from typing import Any

from pydantic import ValidationError

from ai.correction.policy import (
    AI_RECHECK_LIMIT_REACHED,
    AI_REPAIR,
    CARD_NOT_EDITED,
    MANUAL,
    MANUAL_FINAL_CHECK_USED,
    can_apply_ai_repair,
    check_permission,
    classify_check,
    record_successful_check,
)
from backend.core import llm_usage
from backend.core.logging import current_request_id, log
from backend.core.responses import ApiError
from backend.core.store import Store, new_id, now
from backend.services.pipeline import CARD_CHECKER_NAME, Pipeline
from data_pipeline.schemas.card import CardGeneration

KST = timezone(timedelta(hours=9))
SUMMARY_CHECKER_NAME = "summary-consistency(in-agent)"
LAYOUT_FIELDS = ("title", "category", "body", "items", "left", "right", "cta")
MAX_TEXT_CHARS = 20_000
CLOSING_TITLE = "원문에서 확인하세요"
CLOSING_BODY = "자세한 조건과 신청 방법은 원문을 확인해 주세요."
CLOSING_CTA = "원문 보기"


# ---------------- 조회용 변환 ----------------


def card_view(store: Store, card: dict) -> dict:
    """저장된 카드에 검사 상태를 계산해 붙인다. 판정은 version이 같을 때만 유효하다."""
    check = store.latest_check(card["db_id"])
    if check is None:
        status, valid = "unchecked", None
    elif check["card_version"] != card["version"]:
        status, valid = "pending", None
    else:
        status, valid = check["verdict"], check
    view = {k: v for k, v in card.items() if k != "db_id"}
    view.setdefault("ai_recheck_count", 0)
    view.setdefault("manual_final_check_used", False)
    view.setdefault("pending_edit_source", None)
    view.update(status=status, check=valid)
    return view


def doc_view(doc: dict) -> dict:
    return {
        k: doc[k]
        for k in ("document_id", "status", "source", "sentences", "groups", "required_group_ids")
    }


def require_document(store: Store, document_id: str, *, analyzed: bool = False) -> dict:
    doc = store.get_document(document_id)
    if doc is None:
        raise ApiError(404, "존재하지 않는 문서입니다.")
    if analyzed and doc["status"] in ("analyzing", "analysis_failed"):
        raise ApiError(
            409,
            "아직 분석 중인 문서입니다."
            if doc["status"] == "analyzing"
            else "분석에 실패한 문서입니다.",
        )
    return doc


def find_card(store: Store, document_id: str, card_id: str) -> dict:
    """card_id(C1…)는 문서 안에서만 고유하므로 문서 ID와 함께 찾는다."""
    require_document(store, document_id)
    card = store.get_card(f"{document_id}:{card_id}")
    if card is None:
        raise ApiError(404, "존재하지 않는 카드입니다.")
    return card


# ---------------- 작업 공통 ----------------


def start_job(store: Store, kind: str, document_id: str) -> dict:
    if store.active_job(document_id):
        raise ApiError(409, "다른 작업이 진행 중입니다.")
    job = {
        "job_id": new_id("job"),
        "kind": kind,
        "document_id": document_id,
        "status": "queued",
        "stage": None,
        "error": None,
        "started_at": now(),
        "finished_at": None,
        "elapsed_seconds": None,
        "request_id": current_request_id(),
        "stages": [],
    }
    store.save_job(job)
    return job


def run_job(store: Store, job: dict, work) -> None:
    """작업을 실행하고 단계별 처리 시간을 job["stages"]와 JSON 로그에 남긴다."""
    started = time.perf_counter()
    rid = job.get("request_id")
    current = {"name": None, "t": started, "usage": None}
    total = {"llm_calls": 0, "input_tokens": 0, "output_tokens": 0}

    def close_stage(status: str) -> None:
        if current["name"] is None:
            return
        ms = round((time.perf_counter() - current["t"]) * 1000, 1)
        # LLM을 부른 단계에만 토큰을 붙인다. 실패한 시도의 토큰도 비용이라 같이 센다.
        usage = current["usage"] if current["usage"] and current["usage"]["llm_calls"] else {}
        for k, v in usage.items():
            total[k] += v
        job.setdefault("stages", []).append(
            {"name": current["name"], "duration_ms": ms, "status": status, **usage}
        )
        log(
            "job_stage",
            request_id=rid,
            job_id=job["job_id"],
            kind=job["kind"],
            stage=current["name"],
            status=status,
            duration_ms=ms,
            **usage,
        )

    def stage(name: str) -> None:
        close_stage("ok")
        current.update(name=name, t=time.perf_counter(), usage=llm_usage.start())
        job.update(status="running", stage=name)
        store.save_job(job)

    try:
        stage("start")
        work(stage)
        close_stage("ok")
        job.update(status="succeeded")
    except Exception as exc:  # 오류 본문에는 원문·키가 섞일 수 있어 종류와 단계만 남긴다
        close_stage("failed")
        job.update(status="failed", error={"type": type(exc).__name__, "stage": job.get("stage")})
        raise_for_doc = {"analysis": "analysis_failed", "generation": "generation_failed"}.get(
            job["kind"]
        )
        if raise_for_doc:
            doc = store.get_document(job["document_id"])
            if doc:
                doc["status"] = raise_for_doc
                store.save_document(doc)
    finally:
        job.update(finished_at=now(), elapsed_seconds=round(time.perf_counter() - started, 3))
        store.save_job(job)
        log(
            "job_finished",
            request_id=rid,
            job_id=job["job_id"],
            kind=job["kind"],
            status=job["status"],
            error_type=(job["error"] or {}).get("type"),
            elapsed_seconds=job["elapsed_seconds"],
            **(total if total["llm_calls"] else {}),
        )


# ---------------- 문서 ----------------


def create_document(store: Store, body: dict, user_id: str) -> tuple[dict, dict]:
    text = (body.get("text") or "").strip()
    if not text:
        raise ApiError(400, "원문이 비어 있습니다.")
    if len(text) > MAX_TEXT_CHARS:
        raise ApiError(413, f"원문이 너무 깁니다. {MAX_TEXT_CHARS:,}자 이하로 입력해 주세요.")
    source = {k: body.get(k) for k in ("title", "source_url", "source_name", "license")}
    doc = {
        "document_id": new_id("doc"),
        "user_id": user_id,
        "text": text,
        "source": source,
        "status": "analyzing",
        "sentences": [],
        "groups": [],
        "required_group_ids": [],
        "selection_version": 0,
        "cards_selection_version": None,
        "created_at": now(),
    }
    store.save_document(doc)
    return doc, start_job(store, "analysis", doc["document_id"])


def analysis_work(store: Store, pipeline: Pipeline, document_id: str):
    def work(stage):
        doc = require_document(store, document_id)
        stage("analysis")
        # 문장 분리·그룹화·요약·요약 검사(재요약·원문 대체)는 분석 에이전트 안에서 끝난다.
        # 백엔드는 그 결과를 저장만 하고, 같은 일을 다시 돌리지 않는다.
        result = pipeline.analyze(document_id, doc["text"])
        sentences = result["sentences"]
        stage("titles")
        groups = pipeline.titles(document_id, result["groups"])
        known = {s["sentence_id"] for s in sentences}
        if any(sid not in known for g in groups for sid in g["sentence_ids"]):
            raise RuntimeError("그룹의 문장 ID가 문장 목록과 맞지 않습니다.")
        groups = _attach_summary_check(groups, result.get("summary_check") or {})
        doc.update(sentences=sentences, groups=groups, status="analyzed")
        store.save_document(doc)

    return work


def _attach_summary_check(groups: list[dict], check: dict) -> list[dict]:
    """분석 에이전트가 요약 단계에서 이미 한 검사 결과를 그룹에 붙인다. 재검사하지 않는다.

    - retried: 요약이 검사에 걸려 다시 요약함(그 뒤 통과)
    - fallback: 다시 요약해도 걸려 원문 문장으로 대체함. reason에 이유
    """
    retried = set(check.get("retried_group_ids") or [])
    fallback = set(check.get("fallback_group_ids") or [])
    reasons = check.get("fallback_reasons") or {}
    out = []
    for g in groups:
        gid = g["group_id"]
        out.append(
            {
                **g,
                "summary_check": {
                    "retried": gid in retried,
                    "fallback": gid in fallback,
                    "reason": reasons.get(gid),
                    "checker": SUMMARY_CHECKER_NAME,
                },
            }
        )
    return out


# ---------------- 선택 ----------------


def save_selection(store: Store, document_id: str, ids: list[str]) -> dict:
    doc = require_document(store, document_id, analyzed=True)
    if not ids:
        raise ApiError(400, "선택된 그룹이 없습니다.")
    if len(ids) != len(set(ids)):
        raise ApiError(400, "선택된 그룹 ID가 중복되었습니다.")
    order = [g["group_id"] for g in doc["groups"]]
    invalid = [i for i in ids if i not in order]
    if invalid:
        raise ApiError(400, f"존재하지 않는 그룹 ID: {invalid}")
    ordered = [g for g in order if g in ids]
    if ordered != doc["required_group_ids"]:
        doc["selection_version"] += 1
    doc["required_group_ids"] = ordered
    store.save_document(doc)
    has_cards = bool(store.list_cards(document_id))
    outdated = has_cards and doc["cards_selection_version"] != doc["selection_version"]
    return {"document_id": document_id, "required_group_ids": ordered, "cards_outdated": outdated}


# ---------------- 카드 ----------------


def start_generation(store: Store, document_id: str, overwrite: bool) -> dict:
    doc = require_document(store, document_id, analyzed=True)
    if not doc["required_group_ids"]:
        raise ApiError(400, "선택된 그룹이 없습니다.")
    if store.list_cards(document_id) and not overwrite:
        raise ApiError(409, "이미 만든 카드가 있습니다. 다시 만들려면 overwrite=true로 요청하세요.")
    job = start_job(store, "generation", document_id)
    doc["status"] = "generating"
    store.save_document(doc)
    return job


def _template_cards(doc: dict, groups: list[dict]) -> tuple[dict, dict]:
    title = doc["source"].get("title") or groups[0]["topic"]
    cover = {
        "group_id": None,
        "layout_id": "cover",
        "sids": [],
        "title": title,
        "category": groups[0]["topic"],
        "image_query": "public policy announcement",
    }
    closing = {
        "group_id": None,
        "layout_id": "closing",
        "sids": [],
        "title": CLOSING_TITLE,
        "body": CLOSING_BODY,
        "cta": CLOSING_CTA,
        "image_query": "reading news on phone",
    }
    return cover, closing


GENERATION_RETRIES = 2


def _generate(
    pipeline: Pipeline, document_id: str, groups: list[dict], sentences: list[dict]
) -> list[dict]:
    """모델 출력이 스키마·레이아웃 검증에 걸리면 같은 입력으로 다시 생성한다."""
    for attempt in range(1, GENERATION_RETRIES + 2):
        try:
            return pipeline.generate(document_id, groups, sentences)
        except (ValidationError, ValueError) as exc:
            if attempt > GENERATION_RETRIES:
                raise
            log(
                "generation_retry",
                request_id=current_request_id(),
                document_id=document_id,
                attempt=attempt,
                error_type=type(exc).__name__,
            )


def generation_work(store: Store, pipeline: Pipeline, document_id: str):
    def work(stage):
        doc = require_document(store, document_id)
        groups = [g for g in doc["groups"] if g["group_id"] in doc["required_group_ids"]]
        stage("cards")
        generated = _generate(pipeline, document_id, groups, doc.get("sentences", []))
        # 에이전트가 표지·마무리를 함께 내면 그대로 쓰고, 본문만 오면 서버 임시 문구로 채운다
        body_cards = [c for c in generated if c["layout_id"] not in ("cover", "closing")]
        agent_cover = next((c for c in generated if c["layout_id"] == "cover"), None)
        agent_closing = next((c for c in generated if c["layout_id"] == "closing"), None)
        tpl_cover, tpl_closing = _template_cards(doc, groups)
        cover = (agent_cover, "llm") if agent_cover else (tpl_cover, "template")
        closing = (agent_closing, "llm") if agent_closing else (tpl_closing, "template")
        cards = []
        sequence = [cover] + [(c, "llm") for c in body_cards] + [closing]
        stage("images")
        used: set[str] = set()  # 같은 문서 안에서 같은 사진을 두 번 쓰지 않는다
        for order, (raw, by) in enumerate(sequence, 1):
            fields = CardGeneration.model_validate(raw).model_dump()
            card_id = f"C{order}"
            cards.append(
                {
                    **fields,
                    "card_id": card_id,
                    "db_id": f"{document_id}:{card_id}",
                    "document_id": document_id,
                    "order": order,
                    "version": 1,
                    "generated_by": by,
                    "ai_recheck_count": 0,
                    "manual_final_check_used": False,
                    "pending_edit_source": None,
                    "image": _photo(pipeline, fields["image_query"], used),
                }
            )
        store.replace_cards(document_id, cards)
        doc.update(status="generated", cards_selection_version=doc["selection_version"])
        store.save_document(doc)

    return work


def _photo(pipeline: Pipeline, query: str, used: set[str]) -> dict | None:
    """사진 검색 실패는 카드 생성을 막지 않는다. 없으면 None(프론트는 기본 배경)."""
    try:
        image = pipeline.photo(query, used)
        if image and image.get("id"):
            used.add(image["id"])
        return image
    except Exception as exc:  # noqa: BLE001
        return {"stage": "none", "query": query, "message": f"사진 검색 실패: {type(exc).__name__}"}


def over_limit(card: dict, layouts: dict) -> list[str]:
    spec = layouts.get("layouts", {}).get(card["layout_id"], {}).get("fields", {})
    out = []
    for name, rule in spec.items():
        value, limit = card.get(name), rule.get("max_chars")
        if limit and isinstance(value, str) and len(value.replace("\n", "")) > limit:
            out.append(name)
    return out


def update_card(store: Store, document_id: str, card_id: str, body: dict, layouts: dict) -> dict:
    card = find_card(store, document_id, card_id)
    expected = body.get("expected_version")
    if expected is None:
        raise ApiError(400, "expected_version이 필요합니다.")
    if expected != card["version"]:
        raise ApiError(409, "다른 곳에서 먼저 수정했습니다. 새로 고친 뒤 다시 시도하세요.")
    edit_source = body.get("edit_source", MANUAL)
    # 재검사 횟수 정책(edit_source)과 별개로, 통계용으로 문구를 누가 바꿨는지만 남긴다
    edit_origin = body.get("edit_origin", "manual")
    if edit_origin not in ("ai", "manual"):
        raise ApiError(400, "edit_origin은 'ai' 또는 'manual'이어야 합니다.")
    if edit_source not in (AI_REPAIR, MANUAL):
        raise ApiError(400, "edit_source는 'ai_repair' 또는 'manual'이어야 합니다.")
    if edit_source == AI_REPAIR and not can_apply_ai_repair(card.get("ai_recheck_count", 0)):
        raise ApiError(409, "AI 수정안 적용 후 재검사는 최대 2회까지 가능합니다.")
    locked = {"layout_id", "sids", "group_id", "card_id"} & set(body)
    if locked:
        raise ApiError(400, f"바꿀 수 없는 필드입니다: {sorted(locked)}")
    changes = {k: body[k] for k in LAYOUT_FIELDS if k in body}
    if not changes:
        raise ApiError(400, "바꿀 필드가 없습니다.")
    candidate = {
        k: card.get(k) for k in ("group_id", "layout_id", "sids", "image_query", *LAYOUT_FIELDS)
    }
    candidate.update(changes)
    try:
        fields = CardGeneration.model_validate(candidate).model_dump()
    except ValidationError as exc:
        reason = exc.errors()[0].get("msg", "").removeprefix("Value error, ")
        raise ApiError(400, reason or "카드 형식이 올바르지 않습니다.") from None
    if all(fields[k] == card.get(k) for k in LAYOUT_FIELDS):
        view = card_view(store, card)
        view["over_limit"] = over_limit(card, layouts)
        return view
    card.update({k: fields[k] for k in LAYOUT_FIELDS})
    card.update(
        version=card["version"] + 1,
        generated_by="user",
        ai_recheck_count=card.get("ai_recheck_count", 0),
        manual_final_check_used=card.get("manual_final_check_used", False),
        pending_edit_source=edit_source,
        edit_origin=edit_origin,
    )
    store.save_card(card)
    view = card_view(store, card)
    view["over_limit"] = over_limit(card, layouts)
    return view


# ---------------- 검사 ----------------


def start_check(
    store: Store, document_id: str, card_ids: list[str] | None
) -> tuple[dict, list[str]]:
    require_document(store, document_id, analyzed=True)
    cards = [card_view(store, c) | {"db_id": c["db_id"]} for c in store.list_cards(document_id)]
    if card_ids:
        known = {c["card_id"] for c in cards}
        missing = [i for i in card_ids if i not in known]
        if missing:
            raise ApiError(400, f"존재하지 않는 카드 ID: {missing}")
        targets = [c for c in cards if c["card_id"] in card_ids]
    else:
        targets = [c for c in cards if c["status"] in ("unchecked", "pending")]
    targets = [c for c in targets if c["sids"]]
    if not targets:
        raise ApiError(409, "검사할 카드가 없습니다.")
    for card in targets:
        _require_check_permission(store, card)
    return start_job(store, "check", document_id), [c["card_id"] for c in targets]


def check_work(store: Store, pipeline: Pipeline, document_id: str, card_ids: list[str]):
    """카드 단계 검사: 그룹 요약 ↔ 카드 문구. 수연 사실성·완전성·피드백 통합(pipeline.check_cards).

    완전성은 그룹의 카드 전체를 봐야 하므로 그룹 카드 전부를 넘기고, 판정은 card_ids에만 저장한다.
    """

    def work(stage):
        doc = require_document(store, document_id)
        all_cards = store.list_cards(document_id)
        versions = {c["card_id"]: c["version"] for c in all_cards}
        check_kinds = {
            c["card_id"]: _check_kind(store, c) for c in all_cards if c["card_id"] in card_ids
        }
        selected = set(doc["required_group_ids"])
        groups = [g for g in doc["groups"] if g["group_id"] in selected]
        stage("check")
        result = pipeline.check_cards(
            document_id, groups, [_card_input(c) for c in all_cards], doc.get("sentences", [])
        )
        checked_at = now()
        by_card = result.get("cards", {})
        completeness = result.get("completeness", [])
        feedback = result.get("feedback", [])
        for cid in card_ids:
            card = store.get_card(f"{document_id}:{cid}")
            if card is None or card["version"] != versions[cid]:
                continue  # 검사 중에 문구가 바뀌면 이 판정은 저장하지 않는다
            store.save_check(
                card["db_id"],
                _card_check(card, by_card.get(cid), completeness, feedback, result, checked_at),
            )
            ai_count, manual_used = record_successful_check(
                check_kind=check_kinds[cid],
                ai_recheck_count=card.get("ai_recheck_count", 0),
                manual_final_check_used=card.get("manual_final_check_used", False),
            )
            card.update(
                ai_recheck_count=ai_count,
                manual_final_check_used=manual_used,
                pending_edit_source=None,
            )
            store.save_card(card)

    return work


def _has_card_check(store: Store, card: dict) -> bool:
    check = store.latest_check(card["db_id"])
    return bool(check and str(check.get("checker", "")).startswith(CARD_CHECKER_NAME))


def _check_kind(store: Store, card: dict):
    try:
        return classify_check(
            has_previous_check=_has_card_check(store, card),
            pending_edit_source=card.get("pending_edit_source"),
        )
    except ValueError as exc:
        raise ApiError(409, str(exc)) from None


def _require_check_permission(store: Store, card: dict) -> None:
    permission = check_permission(
        check_kind=_check_kind(store, card),
        ai_recheck_count=card.get("ai_recheck_count", 0),
        manual_final_check_used=card.get("manual_final_check_used", False),
    )
    if permission.allowed:
        return
    messages = {
        AI_RECHECK_LIMIT_REACHED: "AI 수정안 적용 후 재검사는 최대 2회까지 가능합니다.",
        MANUAL_FINAL_CHECK_USED: "사용자 직접 수정 후 최종 검사는 1회만 가능합니다.",
        CARD_NOT_EDITED: "검사 이후 수정되지 않은 카드입니다.",
    }
    raise ApiError(409, messages.get(permission.reason, "재검사할 수 없는 카드입니다."))


def _card_input(card: dict) -> dict:
    keys = ("card_id", "group_id", "layout_id", "sids", "image_query", *LAYOUT_FIELDS)
    return {k: card.get(k) for k in keys} | {"sources": card.get("sources") or []}


FACT_VERDICT = {
    "SUPPORTED": "ok",
    "NON_ASSERTIVE": "ok",
    "POSSIBLE_DISTORTION": "bad",
    "INSUFFICIENT_EVIDENCE": "warn",
    "UNCERTAIN": "warn",
    "NOT_CHECKED": "ok",
}
FACT_LABEL = {
    "POSSIBLE_DISTORTION": "의미 왜곡 가능",
    "INSUFFICIENT_EVIDENCE": "근거 부족",
    "UNCERTAIN": "판단 보류",
}
COVER_LABEL = {
    "MISSING": "필수 정보 누락",
    "PARTIALLY_COVERED": "일부만 반영",
    "DISTORTED": "필수 정보 왜곡",
    "UNCERTAIN": "반영 여부 불확실",
}


def _card_check(card, fact, completeness, feedback, result, checked_at) -> dict:
    """수연 검사 결과를 카드 한 장의 check 레코드로 바꾼다. 수정안은 필드별 suggested_text."""
    fact = fact or {"status": "NOT_CHECKED", "fields": []}
    issues, suggested = [], {}
    for f in fact["fields"]:
        if f["status"] in FACT_LABEL:
            issues.append(
                {
                    "type": f.get("error_type") or FACT_LABEL[f["status"]],
                    "status": f["status"],
                    "field_path": f["field_path"],
                    "card_span": f["card_text"],
                    "source_span": f.get("evidence") or "",
                    "explanation": f.get("reason") or "",
                    "suggested_text": f.get("suggested_text"),
                }
            )
        if f.get("suggested_text"):
            suggested[f["field_path"]] = f["suggested_text"]
    cid = card["card_id"]
    # 완전성 판정에는 group_id 칸이 없다. fact_id가 "G4:summary"처럼 그룹 ID로 시작한다.
    # 누락(MISSING)은 연결 카드가 비어 있으므로 그룹으로 붙이지 않으면 어느 카드에도 안 보인다.
    cover = [
        c
        for c in completeness
        if cid in c.get("matched_card_ids", [])
        or c["fact_id"].split(":", 1)[0] == card.get("group_id")
    ]
    cover_issues = [
        {
            "type": COVER_LABEL[c["status"]],
            "fact_id": c["fact_id"],
            "explanation": c.get("reason") or "",
            "missing_elements": c.get("missing_elements", []),
        }
        for c in cover
        if c["status"] in COVER_LABEL
    ]
    verdict = FACT_VERDICT.get(fact["status"], "warn")
    if verdict == "ok" and any(c["status"] in ("MISSING", "DISTORTED") for c in cover):
        verdict = "warn"
    return {
        "card_id": cid,
        "card_version": card["version"],
        "verdict": verdict,
        "by": "llm",
        "factuality_status": fact["status"],
        "issues": issues,
        "completeness": cover_issues,
        "checked_fields": [f["field_path"] for f in fact["fields"]],
        "repair_fields": _repair_fields(card, suggested),
        "feedback": [i for i in feedback if cid in i.get("card_ids", [])],
        "checker": f"{CARD_CHECKER_NAME}/{result.get('model', '')}",
        "checked_at": checked_at,
    }


def _repair_fields(card: dict, suggested: dict[str, str]) -> dict | None:
    """field_path(title, body, items[2], left, right)별 수정안을 PATCH 가능한 필드 묶음으로."""
    if not suggested:
        return None
    out: dict[str, Any] = {}
    for path, text in suggested.items():
        if path in ("title", "body", "cta", "category"):
            out[path] = text
        elif path.startswith("items["):
            items = list(out.get("items") or card.get("items") or [])
            i = int(path[6:-1])
            if 0 <= i < len(items):
                items[i] = text
                out["items"] = items
        elif path in ("left", "right"):
            side = dict(card.get(path) or {})
            label, _, value = text.partition(" — ")
            if value:
                side.update(label=label.strip(), value=value.strip())
            else:
                side["value"] = text.strip()
            out[path] = side
    return out or None


# ---------------- 내 검증 기록 ----------------


def week_start(at: datetime) -> datetime:
    """한국 시간 월요일 0시."""
    local = at.astimezone(KST)
    return (local - timedelta(days=local.weekday())).replace(
        hour=0, minute=0, second=0, microsecond=0
    )


def user_stats(
    docs: list[dict], cards: list[dict], checks: list[tuple[str, dict]], since: datetime
) -> dict:
    """문구 = 카드의 검사 단위 필드(title, body, items[i] …).

    - 원문과 다르다고 나온 문구: '의미 달라짐'(bad) 판정 검사에서 POSSIBLE_DISTORTION으로 잡힌 문구
    - 고쳐서 맞춘 문구: 그 문구가 있던 카드의 현재 버전 검사가 '원문과 일치'(ok)인 경우
    - 이번 주: 이번 주(월요일 0시, 한국 시간)에 만든 문서 기준
    """
    history: dict[str, list[dict]] = defaultdict(list)
    for card_id, check in checks:
        history[card_id].append(check)
    by_doc: dict[str, list[dict]] = defaultdict(list)
    for card in cards:
        by_doc[card["document_id"]].append(card)
    made = sorted(
        (d for d in docs if by_doc[d["document_id"]]),
        key=lambda d: d.get("created_at") or "",
        reverse=True,
    )

    def latest_ok(card: dict) -> bool:
        hist = history.get(card["db_id"]) or [{}]
        return hist[-1].get("card_version") == card["version"] and hist[-1].get("verdict") == "ok"

    def summarize(doc_list: list[dict]) -> dict:
        checked: set = set()
        types: Counter = Counter()
        diff = fixed = ai = manual = 0
        n_cards = 0
        for d in doc_list:
            for card in by_doc[d["document_id"]]:
                n_cards += 1
                hist = history.get(card["db_id"], [])
                flagged: dict[str, str] = {}
                for k in hist:
                    paths = k.get("checked_fields")
                    if paths is None:  # 칸이 생기기 전 기록은 문제로 잡힌 문구만 안다
                        paths = [i.get("field_path") for i in k.get("issues", [])]
                    checked.update((card["db_id"], p) for p in paths if p)
                    if k.get("verdict") != "bad":
                        continue
                    for i in k.get("issues", []):
                        p = i.get("field_path")
                        status = i.get("status", "POSSIBLE_DISTORTION")
                        if p and status == "POSSIBLE_DISTORTION":
                            flagged.setdefault(p, i.get("type") or "")
                diff += len(flagged)
                types.update(flagged.values())
                if flagged and latest_ok(card):
                    fixed += len(flagged)
                    origin = card.get("edit_origin")
                    ai += len(flagged) if origin == "ai" else 0
                    manual += len(flagged) if origin == "manual" else 0
        return {
            "docs": len(doc_list),
            "cards": n_cards,
            "checked": len(checked),
            "diff": diff,
            "fixed": fixed,
            "ai": ai,
            "manual": manual,
            "types": types.most_common(),
        }

    recent = []
    for d in made[:5]:
        cs = by_doc[d["document_id"]]
        recent.append(
            {
                "document_id": d["document_id"],
                "title": (d.get("source") or {}).get("title") or "제목 없음",
                "created_at": d.get("created_at"),
                "card_count": len(cs),
                "unverified": sum(1 for c in cs if c.get("sids") and not latest_ok(c)),
                "checked": any(c["db_id"] in history for c in cs),
            }
        )
    week = [
        d for d in made if d.get("created_at") and datetime.fromisoformat(d["created_at"]) >= since
    ]
    return {"week": summarize(week), "all": summarize(made), "recent": recent}


# ---------------- 내보내기 ----------------


def build_record(store: Store, document_id: str) -> dict:
    doc = require_document(store, document_id, analyzed=True)
    cards = [card_view(store, c) for c in store.list_cards(document_id)]
    selected = set(doc["required_group_ids"])
    return {
        "exported_at": now(),
        "document_id": document_id,
        "source": doc["source"],
        "sentences": doc["sentences"],
        "groups": [{**g, "selected": g["group_id"] in selected} for g in doc["groups"]],
        "cards": cards,
        "unverified_card_count": sum(1 for c in cards if c["status"] != "ok"),
    }
