"""확인용: 실제 주소로 무엇이 뽑히는지 본다.

python -m backend.services.url_extract "<기사 주소>" ["<기사 주소>" ...]
"""

import sys

from backend.services.url_extract import ExtractError, extract

for arg in sys.argv[1:]:
    try:
        got = extract(arg)
    except ExtractError as error:
        print(f"[실패] {arg}\n  {error}\n")
        continue
    print(f"[성공] {got.url}")
    print(f"  찾은 방법: {got.selector} / 출처: {got.source_name} / 글자 수: {len(got.text)}")
    print(f"  제목: {got.title} / 날짜: {got.published}")
    print("  본문 앞 5줄:")
    for line in got.text.split("\n")[:5]:
        print(f"    {line}")
    print("  본문 끝 3줄:")
    for line in got.text.split("\n")[-3:]:
        print(f"    {line}")
    print()
