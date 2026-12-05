<div align="center">
  

# <img src="frontend/public/logo.svg" alt="CardSync 로고" height="40" align="absmiddle" /> CardSync | 원문 근거 기반 카드뉴스 생성 및 검수 웹 서비스

![Team MARS 2026년 2학기 동국대학교 데이터사이언스 캡스톤디자인](https://img.shields.io/badge/Team%20MARS-2026%EB%85%84%202%ED%95%99%EA%B8%B0%20%EB%8F%99%EA%B5%AD%EB%8C%80%ED%95%99%EA%B5%90%20%EB%8D%B0%EC%9D%B4%ED%84%B0%EC%82%AC%EC%9D%B4%EC%96%B8%EC%8A%A4%20%EC%BA%A1%EC%8A%A4%ED%86%A4%EB%94%94%EC%9E%90%EC%9D%B8-326CE5?style=for-the-badge&logo=data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgBAMAAACBVGfHAAAAMFBMVEUAAAD4nAbcThz+xhH5qBL+7g72bgv/AAD9xhn9xiDcVC/6mQ/hcF/tol35oRfeUir21aOYAAAAEHRSTlMA+ff3EQ8KAaBhZaMVEGufOsqZxgAAAahJREFUeNpV0DFoE1EAgOH/vby7w9TAvZqCWJXykAiFYso5NBAwQrEoEg7s5nKk1FFuKU5VUCi04NRBdCgd6qRDBRE3DzWoCBIQRFI5rpPaLiGR1qR6cchSv/mffhg46oSA5aMAmD5Zi98BB5uIQbAwcf9rF2XNuBJwWL5O52dIeaXYAid0cl6pbcZtdcQ7b0m6D7pzfq8IvfJKLPqysvvJT4hbSPVhDYV0C1v7APwqX4E+8jk3X7XcMViqJwlCyCydJiRwopoiZ3yGtM47q9qcs7xjugQS+FuK4KCanqbjIC8D34BMkiR676Ej/0TQ34SPKQLuRvJFGfZ2vJejCS7kAH9L6zxs62FpehFg557p/GwwpI15Cgisi3Xb2rEt59Tta5dSuAGxKWDf6UUACNT3gsg/WqpP+JCZeyKqb4CRJqvrg3dCA2SiW+9TAM6I7SJkJ7/QH4YYuYjSerRCDfP4xz3Pm7JEsPvZvK1tHEc1c1cv/G5g01ABQduY+QAsYF75wGtjxhZmpysAIWBnjSk4HBK0zXoAg2MA+w3OuocLOzvO/0JCAP4BpVh8t5NRR70AAAAASUVORK5CYII=)
[![YouTube Demo Video](https://img.shields.io/badge/YouTube-Demo%20Video-FF0000?style=for-the-badge&logo=youtube&logoColor=white)](https://youtu.be/MXU3zDVu6kk)


![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?logo=fastapi&logoColor=white)
![OpenAI](https://img.shields.io/badge/OpenAI-GPT--4.1%20mini%20%7C%20GPT--6-412991?logo=openai&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Supabase-4169E1?logo=postgresql&logoColor=white)

![Docker](https://img.shields.io/badge/Docker-Compose%20%2B%20Caddy-2496ED?logo=docker&logoColor=white)
![AWS](https://img.shields.io/badge/AWS-EC2-FF9900?logo=amazonwebservices&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-Frontend-000000?logo=vercel&logoColor=white)
![GitHub Actions](https://img.shields.io/badge/CI%2FCD-GitHub%20Actions-2088FF?logo=githubactions&logoColor=white)

<img src="docs/images/readme/00-cover.jpg" alt="CardSync 표지: 원문 검증 AI 기반 카드뉴스 제작 서비스" width="100%" />

</div>

---

> **CardSync**는 보도자료, 뉴스, 공지문, 안내문 같은 **원문을 넣으면 카드뉴스를 만들고, 만든 문구가 원문과 같은 뜻인지 검수까지 마치는 카드뉴스 제작 자동화 웹 서비스**입니다.
> 
> **[👉🏻 서비스 바로가기](https://cardsync-mars.vercel.app)**


원문을 문장 단위로 나누고 **LLM으로 정보 묶음**을 만든 뒤, 제작자가 고른 묶음과 레이아웃에 맞춰 **카드 문구를 생성**합니다.
생성한 문구는 다시 원문 근거와 비교해 **사실성**(원문과 다른 내용이 있는지)과 **완전성**(빠진 정보가 있는지)을 검사하고, 문제가 있는 문구에는 **근거 문장과 수정안**을 함께 보여 줍니다.

원문은 직접 붙여 넣거나, 하루 두 번 자동으로 모은 보도자료와 공지문(**오늘의 소재**)에서 고를 수 있습니다. 검수를 마친 카드뉴스는 PNG와 출처 기록으로 저장하거나 **인스타그램에 바로 게시**합니다.

검사기 성능은 사람이 정답을 표시한 **mFACE 공개 데이터셋**으로 측정하고, 문구에 일부러 오류를 넣는 **변형 테스트**와 상용 AI 카드뉴스 제작 서비스 **[망고보드](https://www.mangoboard.net/aichat/designer)와의 비교**로도 평가합니다.

서비스는 **React** 프론트엔드와 **FastAPI** 백엔드로 구성했으며, 백엔드는 **AWS EC2**에 **Docker**로, 프론트엔드는 **Vercel**에 배포했습니다.

<img src="docs/images/readme/poster-a4.jpg" alt="CardSync 서비스 소개 포스터: 원문 자동 정리, 카드뉴스 생성, 원문 대조 검증, 미리보기 및 저장" width="100%" />

---

## 목차

- [1. 프로젝트 개요](#1-프로젝트-개요)
- [2. 문제 정의](#2-문제-정의)
  - [2.1 카드뉴스 요약 과정의 의미 왜곡 유형](#21-카드뉴스-요약-과정의-의미-왜곡-유형)
  - [2.2 연구 질문](#22-연구-질문)
- [3. 데이터](#3-데이터)
  - [3.1 수집 및 구성](#31-수집-및-구성)
  - [3.2 전처리](#32-전처리)
  - [3.3 평가용 정답 데이터](#33-평가용-정답-데이터)
- [4. 전체 파이프라인](#4-전체-파이프라인)
  - [4.1 카드 검증 기준 (사실성, 완전성)](#41-카드-검증-기준-사실성-완전성)
- [5. 주요 결과](#5-주요-결과)
- [6. 시스템 구현](#6-시스템-구현)
  - [6.1 아키텍처](#61-아키텍처)
  - [6.2 기술 스택](#62-기술-스택)
  - [6.3 주요 기능](#63-주요-기능)
- [7. 실행 방법](#7-실행-방법)
- [8. 디렉토리 구조](#8-디렉토리-구조)
- [9. 팀 소개](#9-팀-소개)
  - [9.1 팀원](#91-팀원)
  - [9.2 지도교수 & 멘토](#92-지도교수--멘토)
- [10. 문서](#10-문서)

---

## 1. 프로젝트 개요

카드뉴스는 긴 원문을 여러 장의 짧은 제목과 본문으로 나누어 전달하는 형식입니다. 이 과정에서 대상이나 조건이 생략되거나, "최대 지원금"이 "고정 지급액"으로 바뀌는 것처럼 **문장은 자연스럽지만 원문과 의미가 달라지는 문제**가 생깁니다.

CardSync에서는 카드뉴스를 만드는 과정 안에서 원문과 대조하는 검수까지 함께 합니다.

<img src="docs/images/readme/service-flow.png" alt="서비스 흐름: 오늘의 소재, 원문 넣기, 이야기 고르기, 카드 다듬기, 원문과 맞춰 보기, 미리보기, 저장과 인스타그램 게시" width="100%" />

**검증 범위:** CardSync가 확인하는 것은 카드 문구가 입력한 원문의 뜻을 그대로 옮겼는지(**원문 충실성**)입니다. 원문 내용이 사실인지 외부 자료와 대조하는 팩트체크는 하지 않습니다.

---

## 2. 문제 정의

### 2.1 카드뉴스 요약 과정의 의미 왜곡 유형

| 유형 | 예시 |
| --- | --- |
| 대상, 조건 | 일부 대상에게만 적용되는 내용을 모든 사람에게 적용되는 것처럼 바꿉니다. |
| 수치, 단위 | 최대 지원금을 고정 지급액으로 쓰거나 월, 연 단위를 바꿉니다. |
| 기간 | 접수 기간과 지급 기간을 혼동합니다. |
| 진행 상태, 확실성 | 검토 중인 내용을 시행 확정으로 표현합니다. |
| 예외사항 | 제외 대상을 빼서 적용 범위를 넓힙니다. |
| 원문에 없는 추가 내용 | 원문에서 확인할 수 없는 혜택, 수치, 인과관계를 덧붙입니다. |

**예시**

| 원문 | 왜곡된 카드 문구 | 왜곡 유형 |
| --- | --- | --- |
| 만 19~34세 청년에게 월 **최대** 20만 원 지원 | **모든** 청년에게 매월 20만 원 지급 | 대상, 조건(연령 제한 삭제), 수치(최대 → 고정) |

### 2.2 연구 질문

- **RQ1:** 검증기는 카드 문구의 원문 불일치를 찾아내는가?
- **RQ2:** 검증을 제작 과정에 넣었을 때 최종 카드뉴스의 원문 충실성이 실제로 나아지는가?

---

## 3. 데이터

### 3.1 수집 및 구성

| 데이터 | 규모 | 출처 | 용도 | 상태 |
| --- | --- | --- | --- | --- |
| mFACE 한국어 요약 | 700행 (평가 698행, 평가자 만장일치 414행) | mFACE 공개 데이터. BBC 코리아 기사 100개 × 요약 7종, 평가자 3명 판정 | 요약 검증기, 카드 사실성 검사기의 성능 평가 정답 | 완료 |
| 비교용 정책브리핑 기사 | 기사 20건, 40세트 | 정책브리핑 | 타 서비스(망고보드)와의 비교 판정 | 완료 |
| 반복 일관성 실험 데이터 | 기사 10개, 카드 49장 (사실성 판정 단위 115개, 완전성 49개), 3회 반복 | CardSync로 생성한 카드 | temperature에 따른 판정 일관성 비교 | 완료 |
| 변형 테스트 파일럿 | 기사 1건, 변형 6건 | CardSync로 생성한 카드 (지자체 전기자동차 보조금 기사) | 변형 테스트 모듈 검증, 판정 프롬프트 비교 | 완료 |
| 변형 테스트 확장 | 목표 기사 50건 × 약 5변형 (약 250건) | 비교용 기사 20건 + AI Hub 긴 기사 30건 | 오류 유형별 검출률, 오탐률 측정 | 완료 |

### 3.2 전처리

1. **문장 분리:** 원문을 규칙 기반(정규식)으로 문장 단위로 나누고 문장마다 번호를 붙입니다. 이후 모든 근거는 이 문장 번호로 연결됩니다.
2. **정보 묶음 생성:** 관련된 문장끼리 LLM으로 묶고, 묶음마다 요약을 만듭니다.
3. **근거 연결:** 카드 문구는 만들 때부터 어느 묶음, 어느 문장에서 나왔는지를 함께 저장합니다. 그래서 문구를 고쳐도 근거 원문과의 연결이 남습니다.

### 3.3 평가용 정답 데이터

mFACE 정답 기준, 변형 테스트 정답, 타 서비스(망고보드)와의 비교 채점 기준은 [docs/experiments.md](docs/experiments.md#평가용-정답-데이터-구축)에 있습니다.

---

## 4. 전체 파이프라인

<img src="docs/images/readme/pipeline.png" alt="전체 파이프라인" width="760" />

### 4.1 카드 검증 기준 (사실성, 완전성)

| 검사 | 질문 | 판정 단위 | 판정값 |
| --- | --- | --- | --- |
| 사실성 | 카드 문구가 근거 원문과 다르지 않은가 | 카드 문구 한 칸 | 뒷받침됨 / 왜곡 의심 / 근거 부족 / 판단 불가 / 주장 없음 |
| 완전성 | 선택한 묶음의 정보가 카드에 빠지지 않았는가 | 정보 한 항목 | 전달 / 부분 전달 / 누락 / 왜곡 |

- **사실성 검사**는 LLM이 카드 문구마다 근거 문장 번호를 고르고 판정과 이유를 냅니다. 모델이 제시한 근거가 실제 원문에 없으면 "판단 불가"로 처리합니다.
- **완전성 검사**는 묶음 요약을 핵심 정보와 빠져도 되는 부가 정보로 나눈 뒤, 핵심 정보가 카드에 들어 있는지 판정합니다.

---

## 5. 주요 결과

> 2026-12-02 기준

| 실험 | 결과 | 조건 |
| --- | --- | --- |
| 타 서비스(망고보드)와의 비교 | 완전성 **96.6%**, 사실성 **92.9%** (망고보드 24.1%, 15.4%) | 서비스 기본 버전 (긴 묶음은 카드 2장), 기사 20건, 2회 합산 |
| 타 서비스(망고보드)와의 비교 (같은 조건) | 완전성 **82.8%**, 사실성 **91.9%** (망고보드 대비 +58.7%p, +76.5%p) | 그룹당 카드 1장으로 맞춘 공정 비교 버전, 기사 20건, 2회 합산 |
| 요약 검증기 | 재현율 0.454 → **0.760** (만장일치 0.571 → **0.857**) | mFACE 698행(다수결)·414행(만장일치), gpt-6-luna, temperature 0 |
| 카드 사실성 검사기 | 검증 모델 변경으로 재현율 0.470 → **0.657** (만장일치 0.520 → **0.776**) | gpt-4.1-mini → gpt-6-luna, mFACE |
| 판정 일관성 | 사실성 세부 판정 일치율 87.0% → **93.0%** | temperature 1 → 0, gpt-4.1-mini, 기사 10건·카드 49장, 3회 반복 |

실험 설계, 전체 결과, 오류 분석은 [docs/experiments.md](docs/experiments.md)에 있습니다.

---

## 6. 시스템 구현

### 6.1 아키텍처

<img src="docs/images/readme/architecture.png" alt="시스템 아키텍처" width="100%" />

- **비동기 작업 처리:** 분석, 카드 생성, 검사는 수십 초가 걸려서 API는 요청을 받으면 먼저 202로 응답하고 작업은 백그라운드에서 실행합니다. 프론트엔드는 `GET /jobs/{job_id}`로 진행 단계를 조회합니다.
- **배포:** 백엔드는 AWS EC2(서울 리전, t4g.small)에서 Docker Compose로 FastAPI와 Caddy(HTTPS 인증서 자동 발급) 두 컨테이너를 실행합니다. `main` 브랜치에 머지하면 GitHub Actions가 프론트엔드를 Vercel에 배포합니다.

#### ERD / DB 설계 요약

<img src="docs/images/readme/erd.png" alt="ERD" width="760" />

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

### 6.2 기술 스택

| 분류 | 기술 | 사용 목적 |
| --- | --- | --- |
| Frontend | ![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white) ![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=white) ![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white) | 단계별 제작 화면, 카드 편집, 미리보기 |
| Backend | ![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white) ![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?logo=fastapi&logoColor=white) ![Pydantic](https://img.shields.io/badge/Pydantic-2-E92063?logo=pydantic&logoColor=white) | AI 파이프라인과 같은 언어로 API 제공, 입출력 스키마 검증 |
| LLM | ![OpenAI](https://img.shields.io/badge/OpenAI-GPT--4.1%20mini%20%7C%20GPT--6-412991?logo=openai&logoColor=white) | 정보 묶음 생성과 요약, 카드 생성, 사실성과 완전성 판정 |
| NLP | ![Hugging Face](https://img.shields.io/badge/Transformers-KLUE--RoBERTa%20NLI-FFD21E?logo=huggingface&logoColor=black) ![PyTorch](https://img.shields.io/badge/PyTorch-NLI%20추론-EE4C2C?logo=pytorch&logoColor=white) ![Kiwi](https://img.shields.io/badge/Kiwi-형태소%20분석-5C6BC0) | 하이브리드 사실성 검사기의 근거 문장 매칭과 함의 판정 |
| Database, Auth | ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white) ![Supabase](https://img.shields.io/badge/Supabase-Auth%20%7C%20DB%20%7C%20Storage-3FCF8E?logo=supabase&logoColor=white) | 원문, 카드, 검사 기록, 수집한 소재 저장, Google 로그인, 게시용 카드 이미지 보관 |
| External API | ![Unsplash](https://img.shields.io/badge/Unsplash-API-000000?logo=unsplash&logoColor=white) ![Instagram](https://img.shields.io/badge/Instagram-Graph%20API-E4405F?logo=instagram&logoColor=white) ![정책브리핑](https://img.shields.io/badge/%EC%A0%95%EC%B1%85%EB%B8%8C%EB%A6%AC%ED%95%91-Open%20API-0B4EA2) | 카드 배경 사진 검색, 인스타그램 게시, 보도자료 수집 |
| Collection | ![trafilatura](https://img.shields.io/badge/trafilatura-%EB%B3%B8%EB%AC%B8%20%EC%B6%94%EC%B6%9C-4B5563) ![GitHub Actions](https://img.shields.io/badge/GitHub%20Actions-%EC%A0%95%EA%B8%B0%20%EC%88%98%EC%A7%91-2088FF?logo=githubactions&logoColor=white) | 주소로 본문 가져오기, 하루 두 번 소재 수집 |
| Infra | ![AWS](https://img.shields.io/badge/AWS-EC2-FF9900?logo=amazonwebservices&logoColor=white) ![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white) ![Caddy](https://img.shields.io/badge/Caddy-2-1F88C0?logo=caddy&logoColor=white) ![Vercel](https://img.shields.io/badge/Vercel-Frontend-000000?logo=vercel&logoColor=white) | 백엔드 컨테이너 운영과 HTTPS, 프론트엔드 배포 |
| Evaluation, CI | ![promptfoo](https://img.shields.io/badge/promptfoo-0.125-FF6F00) ![pytest](https://img.shields.io/badge/pytest-tests-0A9EDC?logo=pytest&logoColor=white) ![Ruff](https://img.shields.io/badge/Ruff-lint-D7FF64?logo=ruff&logoColor=black) ![GitHub Actions](https://img.shields.io/badge/GitHub%20Actions-CI%2FCD-2088FF?logo=githubactions&logoColor=white) | 판정 회귀 테스트, 단위 테스트, 린트, 자동 배포 |

### 6.3 주요 기능

<img src="docs/images/readme/feature-1.jpg" alt="원문 자동 정리: 원문을 붙여넣으면 문장마다 번호를 붙이고 비슷한 내용끼리 정보 묶음으로 나눔" width="100%" />

<img src="docs/images/readme/feature-2.jpg" alt="카드뉴스 생성: 고른 정보 묶음의 문장만으로 카드를 만들고 카드마다 근거 원문 문장을 붙임" width="100%" />

<img src="docs/images/readme/feature-3.jpg" alt="원문 대조 검증: 카드 문구를 원문과 맞춰 보고 달라진 문구와 빠진 정보를 찾아 수정안을 제안" width="100%" />

<img src="docs/images/readme/feature-4.jpg" alt="미리보기 및 저장: 인스타그램 화면처럼 미리 보고 4:5 PNG와 출처 기록을 저장" width="100%" />

<img src="docs/images/readme/feature-5.jpg" alt="오늘의 소재: 보도자료와 공지문을 하루 두 번 자동으로 모으고, 고른 글로 바로 카드 만들기를 시작" width="100%" />

<img src="docs/images/readme/feature-6.jpg" alt="인스타그램 게시: 검수를 마친 카드뉴스를 최대 20장까지 출처가 담긴 캡션과 함께 인스타그램에 게시" width="100%" />

---

## 7. 실행 방법

백엔드 없이 샘플 데이터로 화면을 띄우려면 다음과 같이 실행합니다.

```bash
git clone https://github.com/CSID-DGU/2026-2-DSCD-MARS-04.git
cd 2026-2-DSCD-MARS-04/frontend
npm install
VITE_API_MODE=mock npm run dev
```

환경 변수, 백엔드 실행, 서버 배포, 실험 재현은 [docs/setup.md](docs/setup.md)에 있습니다.

---

## 8. 디렉토리 구조

```text
.
├── frontend/            # React 웹 (views: 단계별 화면, api: 백엔드 및 mock 클라이언트)
├── backend/             # FastAPI 서버 (main.py: 라우트, services: 작업 흐름, core: 인증, 저장소, 로깅)
├── ai/
│   ├── analysis/        # 정보 묶음 생성, 요약
│   ├── generation/      # 레이아웃 선택, 카드 문구 생성, 형식 검사
│   ├── verification/    # 사실성(LLM, 하이브리드), 완전성, 일관성 검사, 피드백
│   ├── correction/      # 수정 정책
│   └── evaluation/      # 판정 프롬프트 비교(ablation), 변형 테스트(metamorphic)
├── data_pipeline/       # 문장 분리, 정보 추출, 공통 스키마
├── renderer/            # 카드 렌더링 템플릿, 내보내기
├── data/                # 레이아웃 정의, 샘플, 실험 결과
├── experiments/         # promptfoo 판정 회귀 테스트, 분석 스크립트
├── tests/               # pytest
├── Dockerfile, docker-compose.yml, Caddyfile
└── .github/             # CI, 배포, 소재 수집 워크플로, 이슈와 PR 템플릿
```

---

## 9. 팀 소개

### 9.1 팀원

| <a href="https://github.com/SeojunJang"><img src="https://github.com/SeojunJang.png" width="120px;" alt="장서준"/></a> | <a href="https://github.com/yooncandooit"><img src="https://github.com/yooncandooit.png" width="120px;" alt="김윤지"/></a> | <a href="https://github.com/krlyeon"><img src="https://github.com/krlyeon.png" width="120px;" alt="박수연"/></a> |
| :---: | :---: | :---: |
| **장서준** | **김윤지** | **박수연** |
| 국제통상학과 | 정보통신공학과 | 정보통신공학과 |
| [@SeojunJang](https://github.com/SeojunJang) | [@yooncandooit](https://github.com/yooncandooit) | [@krlyeon](https://github.com/krlyeon) |

### 9.2 지도교수 & 멘토

| 구분 | 이름 |
| --- | --- |
| 지도교수 | 김동호 교수님, 김민경 교수님 |
| 멘토 | 강성지 멘토님 (네이버클라우드) |

---

## 10. 문서

| 문서 | 내용 |
| --- | --- |
| [docs/experiments.md](docs/experiments.md) | 단계별 모듈과 기본 모델, 단계별 처리 방식, 평가용 정답 데이터, 실험 설계, 결과, 오류 분석 |
| [docs/setup.md](docs/setup.md) | 환경 변수, 서비스 실행, 서버 배포, 실험 재현 |
| [docs/api.md](docs/api.md) | API 명세 |
| [docs/contributing.md](docs/contributing.md) | 브랜치 전략, 커밋과 PR 규칙, CI |
