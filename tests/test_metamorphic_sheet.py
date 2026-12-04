import csv
import json
from types import SimpleNamespace

import pytest

from ai.evaluation.metamorphic.sheet_runner import (
    OUTPUT_PER_ITEM,
    REQUEST_OVERHEAD,
    DryRunClient,
    check_case,
    load_articles,
    parse_row,
    read_csv,
    run,
)
from ai.verification.completeness.llm.llm_checker import CoverageResponse
from ai.verification.factuality.llm.llm_checker import LLMCardResponse, load_verification_prompt

ARTICLE_COLUMNS = ["기사 No", "그룹", "카드뉴스 문구", "요약문", "원문 문장"]
ROW_COLUMNS = [
    "변형 ID",
    "위치",
    "유형",
    "바뀐 부분",
    "변형 카드 문구",
    "기대 판정",
    "원본 판정",
    "실제 판정",
    "MR 충족",
    "메모",
]
SUPPORTED = "뒷받침됨 (SUPPORTED)"
DISTORTED = "왜곡 의심 (POSSIBLE_DISTORTION)"
PARTIAL = "일부만 반영 (PARTIALLY_COVERED)"
COVERED = "전달 (COVERED)"
SOURCE_G1 = "S1 지원 대상은 65세 이상이다.\nS2 예산은 25억 원이다."


def write_csv(path, columns, rows):
    with open(path, "w", encoding="utf-8", newline="") as file:
        writer = csv.writer(file)
        writer.writerow(columns)
        writer.writerows(rows)
    return path


@pytest.fixture
def sheet(tmp_path):
    articles = write_csv(
        tmp_path / "articles.csv",
        ARTICLE_COLUMNS,
        [
            ["1", "G1", "지원 대상은 65세 이상이에요.", "", SOURCE_G1],
            ["1", "G2", "신청은 센터에서 해요.", "", "S3 신청은 센터에서 받는다."],
            ["1", "G3", "첫 카드", "", "S4 가\n이어지는 줄"],
            ["1", "G3", "둘째 카드", "", "S5 나"],
        ],
    )
    rows = write_csv(
        tmp_path / "rows.csv",
        ROW_COLUMNS,
        [
            [
                "A01-F01",
                "G1 / C2 / 본문",
                "(사실성) 수치 변경",
                "25억 → 35억",
                "예산은 35억 원이에요.",
                DISTORTED,
                SUPPORTED,
                "",
                "",
                "",
            ],
            [
                "A01-P01",
                "G1 / C2 / 본문",
                "(오탐 확인) 뜻은 같고 표현만 바꿈",
                "",
                "예산은 25억 원 규모예요.",
                SUPPORTED,
                SUPPORTED,
                "",
                "",
                "",
            ],
            [
                "A01-C01",
                "G1 / C2 / 본문",
                "(완전성) 조건 삭제",
                "65세 이상 (삭제)",
                "지원 대상은 어르신이에요.",
                PARTIAL,
                COVERED,
                "",
                "",
                "",
            ],
            [
                "A01-C02",
                "G2 / C3 / 카드 전체",
                "(완전성) 그룹 전체 누락",
                "카드 전체 삭제",
                "(카드 삭제)",
                "누락 (MISSING)",
                COVERED,
                "",
                "",
                "",
            ],
            [
                "A01-C03",
                "G3 / C4 / 본문",
                "(완전성) 핵심 사실 삭제",
                "",
                "가",
                PARTIAL,
                COVERED,
                "",
                "",
                "",
            ],
        ],
    )
    return load_articles(articles), [parse_row(row) for row in read_csv(rows)]


class FakeClient:
    def __init__(self):
        self.calls = []
        self.responses = SimpleNamespace(parse=self.parse)

    def parse(self, *, model, instructions, input, text_format, **_):
        payload = json.loads(input)
        self.calls.append(payload)

        if text_format is LLMCardResponse:
            text = payload["fields"][0]["card_text"]
            status = "SUPPORTED" if "규모" in text else "POSSIBLE_DISTORTION"
            results = [
                {
                    "unit_id": f["unit_id"],
                    "status": status,
                    "evidence_sids": ["S2"],
                    "reason": "금액",
                    "error_type": None,
                    "suggested_text": None,
                }
                for f in payload["fields"]
            ]
        else:
            results = [
                {
                    "fact_id": f["fact_id"],
                    "status": "PARTIALLY_COVERED",
                    "matched_card_ids": ["C2"],
                    "reason": "연령 누락",
                    "missing_elements": ["65세 이상"],
                }
                for f in payload["required_facts"]
            ]

        return SimpleNamespace(output_parsed=text_format(results=results), usage=None)


def test_load_articles_merges_cards_and_continued_lines(sheet):
    articles, cases = sheet

    assert articles[1]["G3"]["cards"] == 2
    assert [s.sentence_id for s in articles[1]["G3"]["sentences"]] == ["S4", "S5"]
    assert articles[1]["G3"]["sentences"][0].text == "가 이어지는 줄"
    assert articles[1]["G1"]["summaries"] == ["지원 대상은 65세 이상이에요."]

    assert [c["type"] for c in cases] == [
        "factuality",
        "factuality",
        "completeness",
        "completeness",
        "completeness",
    ]
    assert cases[0]["expected"] == ["POSSIBLE_DISTORTION"]
    assert cases[3]["delete_card"] is True


def test_only_changed_card_or_group_is_checked_and_resume_skips(sheet, tmp_path):
    articles, cases = sheet
    client = FakeClient()
    output = tmp_path / "out.csv"

    results = run(cases, articles, output, client)

    # 사실성 2행 + 조건 삭제 1행만 호출. 카드 전체 삭제와 카드 2장 그룹은 호출 없음
    assert len(client.calls) == 3
    fact_payload = client.calls[0]
    assert fact_payload["card_id"] == "C2"
    assert [f["field_path"] for f in fact_payload["fields"]] == ["body"]
    assert fact_payload["fields"][0]["card_text"] == "예산은 35억 원이에요."
    assert [s["sentence_id"] for s in fact_payload["evidence_sentences"]] == ["S1", "S2"]
    assert [f["fact_id"] for f in client.calls[2]["required_facts"]] == ["G1:summary"]

    assert results["A01-F01"]["실제 판정"] == "왜곡 의심 (POSSIBLE_DISTORTION)"
    assert results["A01-F01"]["MR 충족"] == "TRUE"
    assert results["A01-P01"]["MR 충족"] == "TRUE"
    assert results["A01-C01"]["실제 판정"] == "일부만 반영 (PARTIALLY_COVERED)"
    assert results["A01-C02"]["실제 판정"] == "누락 (MISSING)"
    assert results["A01-C02"]["MR 충족"] == "TRUE"
    assert "2장" in results["A01-C03"]["오류"]

    saved = {row["변형 ID"]: row for row in read_csv(output)}
    assert saved["A01-F01"]["MR 충족"] == "TRUE"

    again = FakeClient()
    run(cases, articles, output, again)
    assert again.calls == []


def test_dry_run_counts_the_exact_request(sheet):
    articles, cases = sheet
    encoding = SimpleNamespace(encode=list)  # 글자 1개 = 토큰 1개
    client = DryRunClient(encoding=encoding)

    check_case(cases[0], articles, client)

    payload = {
        "card_id": "C2",
        "group_id": "G1",
        "card_title": "",
        "evidence_sentences": [
            {"sentence_id": "S1", "text": "지원 대상은 65세 이상이다."},
            {"sentence_id": "S2", "text": "예산은 25억 원이다."},
        ],
        "fields": [
            {
                "unit_id": "C2:body",
                "field_path": "body",
                "card_text": "예산은 35억 원이에요.",
                "card_context": "예산은 35억 원이에요.",
            },
        ],
    }
    expected_input = (
        len(load_verification_prompt())
        + len(json.dumps(payload, ensure_ascii=False))
        + REQUEST_OVERHEAD[LLMCardResponse]
    )

    assert client.calls == [
        {
            "model": client.calls[0]["model"],
            "input_tokens": expected_input,
            "output_tokens": OUTPUT_PER_ITEM[LLMCardResponse] + len("예산은 35억 원이에요."),
        }
    ]

    check_case(cases[3], articles, client)
    assert len(client.calls) == 1

    check_case(cases[2], articles, client)
    assert client.calls[1]["output_tokens"] == (
        OUTPUT_PER_ITEM[CoverageResponse] + len("지원 대상은 65세 이상이에요.")
    )
