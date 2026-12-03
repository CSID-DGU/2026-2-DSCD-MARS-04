# API 명세

모든 경로는 `/api/v1` 아래에 있습니다.

| Method | Path | 설명 |
| --- | --- | --- |
| GET | `/health` | 서버 상태 확인 |
| GET | `/layouts` | 레이아웃 정의 조회 |
| POST | `/documents` | 원문 등록 및 분석 시작 (202) |
| GET | `/jobs/{job_id}` | 작업 상태 조회 |
| GET | `/documents/{document_id}` | 원문, 정보 묶음 조회 |
| PUT | `/documents/{document_id}/selection` | 카드에 담을 정보 묶음 저장 |
| POST | `/documents/{document_id}/cards` | 카드뉴스 생성 시작 |
| GET | `/documents/{document_id}/cards` | 카드 목록 조회 |
| PATCH | `/documents/{document_id}/cards/{card_id}` | 카드 문구 수정 |
| POST | `/documents/{document_id}/checks` | 카드 검사 시작 |
| POST | `/documents/{document_id}/cards/{card_id}/repair` | AI 수정안 조회 |
| GET | `/documents/{document_id}/record` | 검수 기록 내보내기 |
| GET | `/documents/{document_id}/cards/{card_id}/png` | 카드 PNG 내보내기 (준비 중) |
