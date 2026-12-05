# DB 설계

<img src="images/readme/erd.png" alt="ERD" width="760" />

| 테이블 | 설명 | 기본 키 | 관계 |
| --- | --- | --- | --- |
| `documents` | 사용자가 넣은 원문 1건 | `id` | `user_id`로 Supabase 로그인 사용자와 연결 |
| `cards` | 원문에서 만든 카드 1장, `ord`는 카드 순서 | `id` | 원문 1 : 카드 N |
| `checks` | 카드 버전마다의 사실성, 완전성 판정 | `card_id`, `card_version` | 카드 1 : 검사 결과 N |
| `jobs` | 분석, 카드 생성, 검사 작업의 진행 상태 | `id` | 원문 1 : 작업 N |
| `sources` | 오늘의 소재로 모은 글 (출처, 제목, 본문, 키워드, 이용 조건) | `id` | `owner_id`가 비어 있으면 공용 출처 글, 있으면 그 사용자가 등록한 출처의 글 |
| `user_feeds` | 사용자가 등록한 출처와 확인 시각 | `id` | 사용자 1 : 출처 N (`user_id`, `url` 중복 불가) |
| `hidden_sources` | 사용자가 목록에서 숨긴 공용 출처 (수집은 계속됨) | `user_id`, `name` | 사용자 1 : 숨긴 출처 N |

- 색은 쓰임새를 나타냅니다. 파랑은 카드뉴스 제작(`documents`, `cards`, `checks`), 보라는 작업 진행(`jobs`), 초록은 오늘의 소재(`sources`, `user_feeds`, `hidden_sources`)입니다.
- 행의 내용은 `data`(JSONB) 한 칸에 담고, 조회 조건에 쓰는 열만 따로 둡니다.
- 테이블 사이 관계는 DB 외래 키 없이 코드에서 `document_id`, `card_id`로 잇는 논리적 관계입니다.
- 이 밖에 키워드 집계용 `trends` 테이블이 있으며, 화면 공개 전이라 ERD에서는 뺐습니다.
- Supabase가 public 테이블을 Data API로 노출하므로 모든 테이블에 RLS(행 수준 보안)를 켜 둡니다.
