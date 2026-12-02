from backend.services.workflow import my_documents


def _check(version, verdict, issues=(), checked=None, at="t"):
    return {
        "card_version": version,
        "verdict": verdict,
        "issues": list(issues),
        "checked_fields": checked,
        "checked_at": at,
    }


def _card(doc, cid, version, origin=None, **fields):
    return {
        "document_id": doc,
        "card_id": cid,
        "db_id": f"{doc}:{cid}",
        "version": version,
        "sids": ["S1"],
        "edit_origin": origin,
        **fields,
    }


def _issue(path, span, kind="수치 변경"):
    return {"field_path": path, "type": kind, "card_span": span}


def test_my_documents_remaining_and_fixes():
    docs = [
        {"document_id": "d1", "source": {"title": "A"}, "created_at": "2026-12-01T00:00:00+00:00"},
        {"document_id": "d2", "source": {"title": "B"}, "created_at": "2026-11-20T00:00:00+00:00"},
        {"document_id": "d3", "source": {}, "created_at": "2026-12-02T00:00:00+00:00"},  # 카드 없음
    ]
    cards = [
        _card("d1", "C1", 2, "ai", body="월 10만 원 저축", items=["가", "나"]),
        _card("d1", "C2", 3, "manual", title="새 제목"),
        _card("d2", "C1", 1, title="그대로"),
    ]
    checks = [
        (
            "d1:C1",
            _check(
                1,
                "bad",
                [_issue("body", "월 99만 원 저축"), _issue("items[1]", "다")],
                ["body", "items[1]"],
                "t1",
            ),
        ),
        (
            "d1:C1",
            _check(2, "warn", [_issue("items[1]", "다", "근거 부족")], ["body", "items[1]"], "t2"),
        ),
        ("d1:C2", _check(1, "bad", [_issue("title", "옛 제목")], ["title"], "t1")),
        ("d1:C2", _check(2, "ok", [], None, "t3")),  # 옛 기록: 일치면 고친 것으로 본다
        ("d2:C1", _check(1, "ok", [], ["title"])),
    ]
    out = my_documents(docs, cards, checks)
    assert [d["title"] for d in out] == ["A", "B"]
    a, b = out
    assert a["card_count"] == 2 and a["unchecked"] == 1  # C2는 v3을 아직 검사 안 함
    assert a["remaining"] == [
        {"card_id": "C1", "field_path": "items[1]", "type": "근거 부족", "text": "다", "at": "t2"}
    ]
    assert a["fixes"] == [
        {
            "card_id": "C1",
            "field_path": "body",
            "type": "수치 변경",
            "before": "월 99만 원 저축",
            "after": "월 10만 원 저축",
            "at": "t2",
            "origin": "ai",
        },
        # 지금 버전(v3)을 검사한 기록이 아니라 고친 방식은 모른다
        {
            "card_id": "C2",
            "field_path": "title",
            "type": "수치 변경",
            "before": "옛 제목",
            "after": "새 제목",
            "at": "t3",
        },
    ]
    assert b["remaining"] == [] and b["fixes"] == [] and b["unchecked"] == 0


def test_unchecked_phrase_is_not_fixed():
    cards = [_card("d1", "C1", 2, body="x")]
    checks = [
        ("d1:C1", _check(1, "bad", [_issue("body", "y")], ["body"])),
        ("d1:C1", _check(2, "ok", [], ["title"])),  # body를 다시 검사하지 않았다
    ]
    [doc] = my_documents([{"document_id": "d1", "source": {"title": "A"}}], cards, checks)
    assert doc["fixes"] == [] and [r["field_path"] for r in doc["remaining"]] == ["body"]
