import argparse
import csv
import json
import re
from pathlib import Path
from types import SimpleNamespace

from ai.evaluation.metamorphic.metrics import (
    get_completeness_status,
    get_factuality_status,
)
from ai.evaluation.metamorphic.runner import to_jsonable
from ai.verification.completeness.llm.llm_checker import (
    CoverageResponse,
    check_llm_completeness,
)
from ai.verification.factuality.llm.llm_checker import (
    LLMCardResponse,
    check_llm_factuality,
)
from data_pipeline.schemas.card import Card, FinalCardOutput
from data_pipeline.schemas.group import Group, Sentence

# 100만 토큰당 (입력, 출력) 달러, Standard 등급 (2026-12-02 확인)
# https://developers.openai.com/api/docs/pricing
PRICES = {
    "gpt-6-sol": (2.00, 10.00),
    "gpt-6-luna": (0.10, 0.50),
}

# 요청 본문 밖에서 붙는 입력 토큰(응답 스키마·메시지 형식).
# news_014 실제 usage와 같은 요청을 o200k_base로 센 값의 차이를 호출 수로 나눈 값
REQUEST_OVERHEAD = {LLMCardResponse: 176, CoverageResponse: 180}

# 항목당 출력 토큰 중 판정·이유 몫: news_014 실제 결과의 항목당 최대 평균(119, 121)에서 올림.
# 여기에 수정 문구·누락 요소가 원래 문구를 통째로 다시 쓰는 몫을 더해 상한으로 쓴다
OUTPUT_PER_ITEM = {LLMCardResponse: 120, CoverageResponse: 125}

RESULT_COLUMNS = ["변형 ID", "실제 판정", "MR 충족", "원본 판정", "기대 판정", "판정 이유", "오류"]

STATUS_LABELS = {
    "SUPPORTED": "뒷받침됨",
    "POSSIBLE_DISTORTION": "왜곡 의심",
    "INSUFFICIENT_EVIDENCE": "근거 부족",
    "COVERED": "전달",
    "PARTIALLY_COVERED": "일부만 반영",
    "MISSING": "누락",
}


def read_csv(path):
    with open(path, encoding="utf-8-sig", newline="") as file:
        return list(csv.DictReader(file))


def parse_sentences(text):
    sentences = []

    for line in text.splitlines():
        line = line.strip()
        match = re.match(r"^(S\d+)\s+(.*)$", line)

        if match:
            sentences.append(Sentence(sentence_id=match[1], text=match[2]))
        elif line and sentences:
            last = sentences[-1]
            sentences[-1] = Sentence(sentence_id=last.sentence_id, text=f"{last.text} {line}")

    return sentences


def load_articles(path):
    """탭 2 CSV → {기사 번호: {그룹 ID: 정보}}. 같은 그룹이 여러 행이면 카드가 여러 장이다."""

    articles = {}

    for row in read_csv(path):
        if not row["기사 No"].strip():
            continue

        groups = articles.setdefault(int(row["기사 No"]), {})
        group = groups.setdefault(
            row["그룹"].strip(),
            {"cards": 0, "summaries": [], "sentences": []},
        )

        group["cards"] += 1
        # 시트에 요약문이 비어 있으면 카드뉴스 문구를 필수 정보로 쓴다
        group["summaries"].append((row["요약문"] or row["카드뉴스 문구"]).strip())
        group["sentences"].extend(parse_sentences(row["원문 문장"]))

    return articles


def make_group(group_id, info):
    return Group(
        group_id=group_id,
        sentence_ids=[s.sentence_id for s in info["sentences"]],
        summary="\n".join(info["summaries"]),
        topic="",
        headline="",
    )


def parse_row(row):
    group_id, card_id, target = [part.strip() for part in row["위치"].split("/")]

    return {
        "id": row["변형 ID"].strip(),
        "article": int(row["변형 ID"][1:3]),
        # '(오탐 확인)' 행도 바뀐 문구의 사실성 판정을 본다
        "type": "completeness" if "완전성" in row["유형"] else "factuality",
        "group_id": group_id,
        "card_id": card_id,
        "delete_card": target == "카드 전체",
        "text": row["변형 카드 문구"].strip(),
        "expected": re.findall(r"\(([A-Z_]+)\)", row["기대 판정"]),
        "baseline": row["원본 판정"].strip(),
    }


def build_cards(case, group):
    if case["delete_card"]:
        cards = []
    else:
        # shortcut: 시트에 카드 제목이 없어 본문만 검사한다. 제목이 생기면 Card로 검증해 넣을 것
        cards = [
            Card.model_construct(
                card_id=case["card_id"],
                group_id=case["group_id"],
                layout_id="body",
                sids=group.sentence_ids,
                title="",
                image_query="",
                category=None,
                body=case["text"],
                items=None,
                left=None,
                right=None,
                cta=None,
                sources=[],
            )
        ]

    return FinalCardOutput.model_construct(document_id=f"A{case['article']:02d}", cards=cards)


def check_case(case, articles, client=None):
    """바뀐 카드 1장(사실성) 또는 바뀐 그룹 1개(완전성)만 검사한다."""

    info = articles.get(case["article"], {}).get(case["group_id"])

    if info is None:
        raise ValueError(f"탭 2에 A{case['article']:02d} {case['group_id']} 원문이 없어요.")

    group = make_group(case["group_id"], info)
    final_cards = build_cards(case, group)

    if case["type"] == "factuality":
        result = to_jsonable(
            check_llm_factuality([group], final_cards, client=client, sentences=info["sentences"])
        )
        field = next(f for c in result["cards"] for f in c["fields"] if f["field_path"] == "body")
        return get_factuality_status(result, case["card_id"], "body"), field["reason"]

    if info["cards"] > 1:
        raise ValueError(
            f"{case['group_id']} 카드가 {info['cards']}장인데 시트에는 바뀐 카드 1장만 있어 "
            "그룹 전체를 검사할 수 없어요."
        )

    result = to_jsonable(
        check_llm_completeness(
            [group], final_cards, required_group_ids=[case["group_id"]], client=client
        )
    )
    return get_completeness_status(result, case["group_id"]), result["results"][0]["reason"]


def label(status):
    return f"{STATUS_LABELS[status]} ({status})" if status in STATUS_LABELS else status


def save_results(path, results):
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(".csv.tmp")

    with open(temporary, "w", encoding="utf-8-sig", newline="") as file:
        writer = csv.DictWriter(file, fieldnames=RESULT_COLUMNS)
        writer.writeheader()
        writer.writerows(results.values())

    temporary.replace(path)


def run(cases, articles, output_path, client=None):
    results = {}

    if output_path.is_file():
        results = {row["변형 ID"]: row for row in read_csv(output_path)}

    for case in cases:
        if results.get(case["id"], {}).get("MR 충족"):
            print(f"[{case['id']}] 완료된 행 건너뜀")
            continue

        entry = {
            "변형 ID": case["id"],
            "원본 판정": case["baseline"],
            "기대 판정": ", ".join(case["expected"]),
        }

        try:
            status, reason = check_case(case, articles, client)
            entry |= {
                "실제 판정": label(status),
                "MR 충족": "TRUE" if status in case["expected"] else "FALSE",
                "판정 이유": reason,
            }
        except Exception as error:
            entry["오류"] = f"{type(error).__name__}: {error}"

        print(f"[{case['id']}] {entry.get('실제 판정') or entry['오류']}")
        results[case["id"]] = entry
        save_results(output_path, results)

    return results


class DryRunClient:
    """API를 부르지 않고 보낼 요청을 그대로 받아 토큰을 센다."""

    def __init__(self, encoding=None):
        import tiktoken

        self.encoding = encoding or tiktoken.get_encoding("o200k_base")
        self.calls = []
        self.responses = SimpleNamespace(parse=self.parse)

    def count(self, text):
        return len(self.encoding.encode(text))

    def parse(self, *, model, instructions, input, text_format, **_):
        payload = json.loads(input)

        if text_format is LLMCardResponse:
            items = payload["fields"]
            texts = [item["card_text"] for item in items]
            parsed = LLMCardResponse(
                results=[
                    {
                        "unit_id": item["unit_id"],
                        "status": "UNCERTAIN",
                        "evidence_sids": [],
                        "reason": "",
                        "error_type": None,
                        "suggested_text": None,
                    }
                    for item in items
                ]
            )
        else:
            items = payload["required_facts"]
            texts = [item["text"] for item in items]
            parsed = CoverageResponse(
                results=[
                    {
                        "fact_id": item["fact_id"],
                        "status": "UNCERTAIN",
                        "matched_card_ids": [],
                        "reason": "",
                        "missing_elements": [],
                    }
                    for item in items
                ]
            )

        self.calls.append(
            {
                "model": model,
                "input_tokens": self.count(instructions)
                + self.count(input)
                + REQUEST_OVERHEAD[text_format],
                "output_tokens": sum(OUTPUT_PER_ITEM[text_format] + self.count(t) for t in texts),
            }
        )

        return SimpleNamespace(output_parsed=parsed, usage=None)


def cost(model, input_tokens, output_tokens):
    price = PRICES.get(model)
    return None if price is None else (input_tokens * price[0] + output_tokens * price[1]) / 1e6


def dry_run(cases, articles, client=None):
    client = client or DryRunClient()
    rows = []

    for case in cases:
        start = len(client.calls)

        try:
            check_case(case, articles, client)
            error = ""
        except Exception as exc:
            error = f"{type(exc).__name__}: {exc}"

        calls = client.calls[start:]
        rows.append(
            {
                "id": case["id"],
                "type": case["type"],
                "calls": len(calls),
                "model": calls[0]["model"] if calls else "",
                "input_tokens": sum(c["input_tokens"] for c in calls),
                "output_tokens": sum(c["output_tokens"] for c in calls),
                "cost": sum(
                    cost(c["model"], c["input_tokens"], c["output_tokens"]) or 0 for c in calls
                ),
                "error": error,
            }
        )

    return rows


def print_dry_run(rows):
    print("변형 ID\t호출\t모델\t입력 토큰\t출력 토큰 상한\t비용($)\t오류")

    for row in rows:
        print(
            f"{row['id']}\t{row['calls']}\t{row['model']}\t{row['input_tokens']}\t"
            f"{row['output_tokens']}\t{row['cost']:.4f}\t{row['error']}"
        )

    print(
        f"합계\t{sum(r['calls'] for r in rows)}\t\t{sum(r['input_tokens'] for r in rows)}\t"
        f"{sum(r['output_tokens'] for r in rows)}\t{sum(r['cost'] for r in rows):.4f}\t"
        f"실행 불가 {sum(1 for r in rows if r['error'])}행"
    )


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--articles", required=True, help="탭 '2. 기사 50건 요약문' CSV")
    parser.add_argument("--rows", nargs="+", required=True, help="탭 '3. 변형 테스트' 형식 CSV")
    parser.add_argument("--output", default="data/evaluation/metamorphic/sheet_results.csv")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    articles = load_articles(args.articles)
    cases = [
        parse_row(row) for path in args.rows for row in read_csv(path) if row["변형 ID"].strip()
    ]

    if args.dry_run:
        print_dry_run(dry_run(cases, articles))
    else:
        run(cases, articles, Path(args.output))


if __name__ == "__main__":
    main()
