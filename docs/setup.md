# 설치 및 실행

## 환경 설정

**사전 요구사항:** Python 3.12, Node.js 22, PostgreSQL, OpenAI API 키, Unsplash Access Key

```bash
git clone https://github.com/CSID-DGU/2026-2-DSCD-MARS-04.git
cd 2026-2-DSCD-MARS-04
cp .env.example .env
cp frontend/.env.example frontend/.env.local
```

| 변수 | 위치 | 설명 |
| --- | --- | --- |
| `OPENAI_API_KEY` | `.env` | LLM 호출 |
| `UNSPLASH_ACCESS_KEY` | `.env` | 카드 배경 사진 검색 |
| `SUPABASE_URL` | `.env` | 로그인 토큰 검증 |
| `DATABASE_URL` | `.env` | 로컬 예: `postgresql://<user>:<password>@127.0.0.1:5432/<db>` |
| `CARDSYNC_DEV_USER` | `.env` | 로컬에서 로그인 없이 사용할 사용자 이름. `DATABASE_URL`이 localhost일 때만 동작 |
| `TEST_DATABASE_URL` | `.env` | 테스트 전용 DB. 테스트가 테이블을 비우므로 운영 DB를 넣지 않습니다. |
| `DOMAIN`, `CARDSYNC_CORS_ORIGINS` | `.env` | 서버 배포용 도메인, 허용할 프론트엔드 주소 |
| `SUPABASE_SERVICE_ROLE_KEY` | `.env` | 인스타그램 게시용 카드 이미지를 Supabase Storage에 올리는 서버 키. 서버에만 넣고 프론트엔드에는 넣지 않습니다. |
| `INSTAGRAM_IMAGE_BUCKET` | `.env` | 인스타그램이 카드 이미지를 내려받을 Supabase Storage 공개 버킷 이름 |
| `INSTAGRAM_ACCESS_TOKEN`, `INSTAGRAM_USER_ID` | `.env` | Instagram API 장기 사용자 토큰과 비즈니스 계정 ID. 하나라도 비면 게시 버튼이 "연결 전"으로 보입니다. |
| `INSTAGRAM_GRAPH_VERSION` | `.env` | Graph API 버전. 비우면 `v27.0` |
| `DATABASE_URL`, `KOREA_KR_API_KEY` | GitHub Actions 저장소 시크릿 | 정기 소재 수집(`.github/workflows/collect.yml`)이 쓰는 DB 주소와 정책브리핑 API 키 |
| `VITE_API_BASE` | `frontend/.env.local` | 백엔드 주소. 비우면 `http://localhost:8000` |
| `VITE_API_MODE` | `frontend/.env.local` | `mock`이면 백엔드 없이 샘플 데이터로 동작 |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` | `frontend/.env.local` | Google 로그인. 비우면 로그인 없이 사용 |

## 서비스 실행

**백엔드**

```bash
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
uvicorn backend.main:app --reload --port 8000
```

API 문서는 http://localhost:8000/docs 에서 확인할 수 있습니다.

**프론트엔드**

```bash
cd frontend
npm install
npm run dev                     # 백엔드와 함께 실행
VITE_API_MODE=mock npm run dev  # 백엔드 없이 샘플 데이터로 실행
```

**서버 배포**

```bash
# .env 에 DOMAIN, CARDSYNC_CORS_ORIGINS 설정 후
docker compose up -d --build
```

## 실험 재현

실험용 패키지(torch, transformers 등)는 루트 `requirements.txt`에 있습니다.

```bash
pip install -r requirements.txt
```

| 실험 | 명령 | 비고 |
| --- | --- | --- |
| 변형 테스트 | `python -m ai.evaluation.metamorphic.runner --document news_014` | `--rerun`을 붙이면 판정을 다시 실행합니다 (OpenAI API 호출) |
| 판정 프롬프트 비교 | `python -m ai.evaluation.ablation.runner --document news_014 --execute` | OpenAI API 호출 |
| 판정 회귀 테스트 | `cd experiments/promptfoo && npm ci && npm run smoke` | 저장된 판정 결과만 재생하므로 API 키와 비용이 들지 않습니다 |
| 단위 테스트 | `pytest` | |

결과 파일은 `data/evaluation/` 아래에 저장됩니다.
