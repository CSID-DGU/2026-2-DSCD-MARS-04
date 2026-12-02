<div align="center">

# <img src="frontend/public/logo.svg" alt="CardSync 로고" height="40" align="absmiddle" /> CardSync | 원문 근거 기반 카드뉴스 생성 및 검수 웹 서비스

![Team MARS 2026년 2학기 동국대학교 데이터사이언스 캡스톤디자인](https://img.shields.io/badge/Team%20MARS-2026%EB%85%84%202%ED%95%99%EA%B8%B0%20%EB%8F%99%EA%B5%AD%EB%8C%80%ED%95%99%EA%B5%90%20%EB%8D%B0%EC%9D%B4%ED%84%B0%EC%82%AC%EC%9D%B4%EC%96%B8%EC%8A%A4%20%EC%BA%A1%EC%8A%A4%ED%86%A4%EB%94%94%EC%9E%90%EC%9D%B8-326CE5?style=for-the-badge&logo=data:image/png;base64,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)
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

**[cardsync-mars.vercel.app](https://cardsync-mars.vercel.app)**

</div>

> **CardSync**는 뉴스, 정책 브리핑, 지원사업 안내 같은 **원문을 카드뉴스로 요약하는 과정에서 생기는 의미 왜곡을 찾아 고치도록 돕는 웹 서비스**입니다.

- 원문을 문장 단위로 나누고 **LLM(대규모 언어 모델)으로 정보 묶음**을 만든 뒤, 제작자가 고른 묶음과 레이아웃에 맞춰 **카드 문구를 생성**합니다.
- 생성한 문구는 다시 원문 근거와 비교해 **사실성**(원문과 다른 내용이 있는지)과 **완전성**(빠진 정보가 있는지)을 검사하고, 문제가 있는 문구에는 **근거 문장과 수정안**을 함께 보여 줍니다.

검사기의 성능은 사람이 정답을 표시한 **mFACE의 공개 데이터셋**을 활용해 측정하고, 문구에 일부러 오류를 넣는 **변형 테스트**, 상용 AI 카드뉴스 제작 서비스 **망고보드와의 비교**로 평가합니다.

서비스는 **React** 프론트엔드와 **FastAPI** 백엔드로 구성했으며, 백엔드는 **AWS EC2**에 **Docker**로, 프론트엔드는 **Vercel**에 배포했습니다.

---

## 목차

- [1. 프로젝트 개요](#1-프로젝트-개요)
- [2. 문제 정의](#2-문제-정의)
  - [2.1 카드뉴스 요약 과정의 의미 왜곡 유형](#21-카드뉴스-요약-과정의-의미-왜곡-유형)
  - [2.2 연구 질문](#22-연구-질문)
- [3. 데이터](#3-데이터)
  - [3.1 수집 및 구성](#31-수집-및-구성)
  - [3.2 전처리](#32-전처리)
  - [3.3 평가용 정답 데이터 구축](#33-평가용-정답-데이터-구축)
- [4. 방법론](#4-방법론)
  - [4.1 전체 파이프라인](#41-전체-파이프라인)
  - [4.2 정보 추출 및 묶음 분석](#42-정보-추출-및-묶음-분석)
  - [4.3 카드 생성](#43-카드-생성)
  - [4.4 카드 검증 (사실성, 완전성)](#44-카드-검증-사실성-완전성)
  - [4.5 피드백 및 수정안 생성](#45-피드백-및-수정안-생성)
- [5. 실험](#5-실험)
  - [5.1 실험 설계](#51-실험-설계)
  - [5.2 결과](#52-결과)
  - [5.3 오류 분석](#53-오류-분석)
- [6. 시스템 구현](#6-시스템-구현)
  - [6.1 아키텍처](#61-아키텍처)
  - [6.2 기술 스택](#62-기술-스택)
  - [6.3 주요 화면](#63-주요-화면)
- [7. 재현 방법](#7-재현-방법)
  - [7.1 환경 설정](#71-환경-설정)
  - [7.2 서비스 실행](#72-서비스-실행)
  - [7.3 실험 재현](#73-실험-재현)
- [8. 디렉토리 구조](#8-디렉토리-구조)
- [9. 팀 구성](#9-팀-구성)
- [부록 A. API 명세](#부록-a-api-명세)
- [부록 B. 개발 규칙](#부록-b-개발-규칙)

---

## 1. 프로젝트 개요

카드뉴스는 긴 원문을 여러 장의 짧은 제목과 본문으로 나누어 전달하는 형식입니다. 이 과정에서 대상이나 조건이 생략되거나, "최대 지원금"이 "고정 지급액"으로 바뀌는 것처럼 **문장은 자연스럽지만 원문과 의미가 달라지는 문제**가 생깁니다.

CardSync는 카드뉴스 생성과 원문 검수를 하나의 제작 흐름으로 묶습니다.

| 단계 | 사용자가 하는 일 | 시스템이 하는 일 |
| --- | --- | --- |
| 1. 원문 입력 | 원문을 붙여 넣습니다. | 문장을 나누고 정보 묶음을 만듭니다. |
| 2. 정보 선택 | 카드에 담을 정보 묶음을 고릅니다. | 묶음별 요약과 근거 문장을 보여 줍니다. |
| 3. 카드 생성, 편집 | 카드 문구를 확인하고 고칩니다. | 레이아웃을 고르고 카드 문구를 생성합니다. |
| 4. 검수 | 문제 문구와 근거 원문을 확인합니다. | 사실성, 완전성을 검사하고 수정안을 제시합니다. |
| 5. 저장 | 미리보기 후 내려받습니다. | 카드 이미지와 검수 기록을 내보냅니다. |

**검증 범위.** 검증 기준은 **원문 충실성**, 즉 카드 문구가 입력 원문의 의미를 유지하는지입니다. 원문 자체가 사실인지 외부 자료로 확인하는 팩트체크는 하지 않습니다.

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

- **RQ1.** 검증기는 카드 문구의 원문 불일치를 찾아내는가?
- **RQ2.** 검증을 제작 과정에 넣었을 때 최종 카드뉴스의 원문 충실성이 실제로 나아지는가?

---

## 3. 데이터

### 3.1 수집 및 구성

| 데이터 | 규모 | 출처 | 용도 | 상태 |
| --- | --- | --- | --- | --- |
| mFACE 한국어 요약 | 700행 (평가 698행, 평가자 만장일치 414행) | mFACE 공개 데이터. BBC 코리아 기사 100개 × 요약 7종, 평가자 3명 판정 | 요약 검증기, 카드 사실성 검사기의 성능 평가 정답 | 완료 |
| 비교용 정책브리핑 기사 | 기사 20건, 38세트 (CardSync 19, 망고보드 19), 검사 대상 카드 157장 (표지, 마무리 제외) | 정책브리핑 | CardSync와 망고보드 비교 판정 | 완료 |
| 반복 일관성 실험 데이터 | 기사 10개, 카드 49장 (사실성 판정 단위 115개, 완전성 49개), 3회 반복 | CardSync로 생성한 카드 | temperature에 따른 판정 일관성 비교 | 완료 |
| 변형 테스트 파일럿 | 기사 1건, 변형 6건 | CardSync로 생성한 카드 (지자체 전기자동차 보조금 기사) | 변형 테스트 모듈 검증, 판정 프롬프트 비교 | 완료 |
| 변형 테스트 확장 | 목표 기사 50건 × 약 5변형 (약 250건) | 비교용 기사 20건 + AI Hub 긴 기사 30건 | 오류 유형별 검출률, 오탐률 측정 | 구축 중 |

> CardSync 세트는 1건(a09)이 생성에 실패했고, 망고보드 세트는 1건(a03)이 없어 각각 19세트입니다.
>
> AI Hub 추상 요약 사실성 검증 데이터(101,386건)는 초기에 학습 및 평가 데이터로 검토했으나, 라벨 기준이 본 프로젝트의 사실성 기준과 달라 사실성 정답으로는 쓰지 않았습니다. 변형 테스트의 원문 후보로만 사용합니다.

### 3.2 전처리

1. **문장 분리.** 원문을 규칙 기반(정규식)으로 문장 단위로 나누고 문장마다 번호를 붙입니다. 이후 모든 근거는 이 문장 번호로 연결됩니다.
2. **정보 묶음 생성.** 관련된 문장끼리 LLM으로 묶고, 묶음마다 요약을 만듭니다.
3. **근거 연결.** 카드 문구는 생성 시점부터 자신이 나온 묶음과 문장 번호를 함께 저장하므로, 문구를 고쳐도 근거 원문이 유지됩니다.

### 3.3 평가용 정답 데이터 구축

**(1) mFACE 정답 기준.** 평가자 3명의 판정을 두 가지 기준으로 정답으로 씁니다.

- 다수결 기준: 698행
- 만장일치 기준: 414행 (평가자 간 의견이 갈린 행을 뺀 엄격한 기준)

**(2) 변형 테스트 정답.** 검증을 통과한 카드 문구에 일부러 변형을 넣고, 변형마다 검증기가 내야 할 판정을 미리 정합니다.

| 번호 | 검사 | 변형 내용 | 기대 판정 |
| --- | --- | --- | --- |
| F01 | 사실성 | 지원 대수 변경 (196대 → 296대) | 왜곡 의심 |
| F02 | 사실성 | 가능성을 확정으로 변경 ("탈락할 가능성이 있으니" → "반드시 탈락하니") | 왜곡 의심 |
| F03 | 사실성 | 출고 기한 변경 (2개월 → 3개월) | 왜곡 의심 |
| F04 | 사실성 | 의미를 보존한 의역 | 뒷받침됨 (오탐 확인용) |
| C01 | 완전성 | 출고 조건 문장 삭제 | 부분 전달 |
| C02 | 완전성 | 정보 묶음 전체 누락 | 누락 |

**(3) 망고보드 비교 채점 기준 (측정 기준 v1).** 두 서비스의 카드를 같은 기준으로 채점하기 위해 기준을 다음과 같이 고정했습니다.

- **채점 근거:** CardSync가 만든 정보 묶음 요약을 두 서비스 공통 근거로 씁니다.
- **사실성:** 정보 묶음 요약 단위로 판정합니다. 근거를 문장 단위로 쪼개 넣으면 같은 카드에서도 문제 카드 비율이 26%에서 41%로 흔들렸기 때문입니다.
- **완전성:** 요약 문장 하나를 항목 하나로 채점합니다. 한 항목에 사실이 여러 개 있으면 하나만 빠져도 항목 전체가 "부분 전달"이 되어, 두 서비스의 차이가 드러나지 않았기 때문입니다.
- **핵심, 부가 구분:** 카드를 보기 전에 요약만 보고 한 번 정해 파일로 고정합니다. 판정할 때마다 정하게 하면 카드에서 빠진 문장을 "부가"로 돌리는 경향이 있었기 때문입니다.
- **판정 주체:** AI 판정(gpt-6-luna가 카드 이미지, 원문, 요약을 보고 판정)을 1차로 쓰고, 사람이 최종 판정합니다. 필수 정보 작성자와 망고보드 카드 제작자는 판정에서 빠집니다.

---

## 4. 방법론

### 4.1 전체 파이프라인

```mermaid
flowchart LR
  A[원문] --> B[문장 분리<br/>문장 번호 부여]
  B --> C[정보 묶음 생성]
  C --> D[묶음별 요약<br/>+ 요약 검증]
  D --> E{제작자 선택}
  E --> F[레이아웃 선택]
  F --> G[카드 문구 생성<br/>+ 형식 검사]
  G --> H[사실성 검사]
  G --> I[완전성 검사]
  H --> J[피드백, 수정안]
  I --> J
  J -. 수정 후 재검사 .-> H
```

| 단계 | 모듈 | 기본 모델 |
| --- | --- | --- |
| 문장 분리 | `data_pipeline/extraction/llm/sentence_splitter.py` | 규칙 기반 |
| 정보 묶음 생성 | `ai/analysis/grouper.py` | gpt-4.1-mini |
| 묶음 요약 | `ai/analysis/summarizer.py` | gpt-6-luna |
| 레이아웃 선택 | `ai/generation/layout_selector.py` | gpt-4.1-mini |
| 카드 문구 생성 | `ai/generation/card_generator.py` | gpt-4.1-mini |
| 사실성 검사 | `ai/verification/factuality/llm` | gpt-6-sol |
| 완전성 검사 | `ai/verification/completeness/llm` | gpt-6-luna |

> 기본 모델은 `dev` 브랜치 코드의 기본값이며, 환경 변수(`GROUPING_MODEL`, `SUMMARY_MODEL`, `CARD_GENERATION_MODEL`, `VERIFICATION_MODEL` 등)로 바꿀 수 있습니다.

### 4.2 정보 추출 및 묶음 분석

- 원문 문장을 의미가 이어지는 묶음으로 나눕니다. 묶음은 이후 카드 한 장 또는 두 장의 단위가 됩니다.
- 묶음마다 요약을 만들고, 요약에 나온 숫자가 원문과 같은지 규칙으로 확인합니다. 요약이 틀리면 그 요약을 근거로 만든 카드도 틀리기 때문에, 요약 단계에서 먼저 검증합니다.

### 4.3 카드 생성

- 제작자가 고른 묶음마다 레이아웃(`data/layouts.json`)을 고르고 카드 문구를 생성합니다.
- 생성 결과는 레이아웃별 글자 수 상한과 출력 형식을 코드로 검사하고, 통과하지 못하면 다시 생성합니다.
- **긴 묶음 처리.** 요약이 카드 2장 분량(268자)을 넘는 묶음은 코드가 카드 2장을 지정합니다. 프롬프트로만 "길면 2장"을 지시했을 때는 "1장 우선" 조건과 충돌해 155개 묶음 중 2개에만 적용됐기 때문입니다.

### 4.4 카드 검증 (사실성, 완전성)

| 검사 | 질문 | 판정 단위 | 판정값 |
| --- | --- | --- | --- |
| 사실성 | 카드 문구가 근거 원문과 다르지 않은가 | 카드 문구 한 칸 | 뒷받침됨 / 왜곡 의심 / 근거 부족 / 판단 불가 / 주장 없음 |
| 완전성 | 선택한 묶음의 정보가 카드에 빠지지 않았는가 | 정보 한 항목 | 전달 / 부분 전달 / 누락 / 왜곡 |

- **사실성 검사**는 LLM이 카드 문구마다 근거 문장 번호를 고르고 판정과 이유를 냅니다. 모델이 제시한 근거가 실제 원문에 없으면 "판단 불가"로 처리합니다.
- **완전성 검사**는 묶음 요약을 핵심 정보와 생략을 허용하는 부가 정보로 나눈 뒤, 핵심 정보가 카드에 들어 있는지 판정합니다.
- **하이브리드 검사기(대안).** LLM 판정과 비교하기 위해, 형태소 분석(Kiwi)으로 근거 문장을 찾고 한국어 NLI 모델(`Huffon/klue-roberta-base-nli`, 두 문장 사이의 함의와 모순 판정)과 숫자, 한정어 규칙을 합친 검사기를 `ai/verification/factuality/hybrid`에 구현했습니다.

### 4.5 피드백 및 수정안 생성

- 사실성, 완전성 결과를 문구 단위로 합쳐(`ai/verification/feedback/merger.py`) 문제 유형, 근거 원문, 수정안을 함께 보여 줍니다.
- 제작자가 문구를 직접 고치거나 수정안을 적용하면, 내용이 바뀐 문구만 다시 검사합니다.

---

## 5. 실험

### 5.1 실험 설계

| 실험 | 확인하려는 것 | 데이터 | 비교 대상 | 지표 |
| --- | --- | --- | --- | --- |
| E1. 요약 검증기 평가 | 판단 기준을 설계한 프롬프트가 단순 질문보다 오류를 더 잡는가 (RQ1) | mFACE 698행 | 기본 프롬프트, 기본 + 숫자 규칙, 설계 프롬프트, 설계 + 숫자 규칙 | 재현율, BAcc |
| E2. 카드 사실성 검사기 평가 | 카드 검사기가 틀린 문장을 잡는가, 모델에 따라 달라지는가 (RQ1) | mFACE 698행 | gpt-4.1-mini, gpt-6-luna | 재현율, BAcc |
| E3. 판정 프롬프트 비교 | 프롬프트 길이를 줄여도 판정이 유지되는가 | 변형 테스트 파일럿 6건 | Basic, Full, Concise | 기대 판정 일치율, 토큰 수 |
| E4. 망고보드 비교 | CardSync 카드가 상용 도구보다 원문에 충실한가 (RQ2) | 정책브리핑 기사 | 원래 카드, 구조 변경, 구조 변경 + 생성 모델 변경, 망고보드 | 문제 카드 비율, 전달률 |

**지표 정의**

- **재현율** = TP / (TP + FN): 실제로 틀린 문장 중 검사기가 잡아낸 비율 (주 지표)
- **BAcc** (Balanced Accuracy) = (불충실 재현율 + 충실 재현율) / 2: 모든 문장을 "틀림"으로 표시해 재현율만 높이는 검사기를 걸러 냅니다 (보조 지표)
- **문제 카드 비율** = 사실성 문제가 하나 이상 있는 카드 수 / 주장이 있는 카드 수
- **전달률** = "전달"로 판정된 항목 수 / 전체 완전성 항목 수
- 95% 신뢰구간은 **기사 단위 부트스트랩 1,000회**로 계산합니다. 같은 기사에서 나온 문장을 서로 독립인 표본으로 세지 않기 위해서입니다.

### 5.2 결과

#### E1. 요약 검증기: 기본 프롬프트 대비 설계 프롬프트

> 조건: mFACE 698행 (다수결) / 414행 (만장일치), gpt-6-luna, 추론 끔, temperature 0, 네 방법 모두 같은 모델과 같은 문장 단위로 판정

| 방법 | 재현율 (다수결) | BAcc (다수결) | 재현율 (만장일치) | BAcc (만장일치) |
| --- | --- | --- | --- | --- |
| 기본 프롬프트 | 0.454 | 0.691 | 0.571 | 0.771 |
| 기본 프롬프트 + 숫자 규칙 | 0.522 | 0.713 | 0.645 | 0.808 |
| 설계 프롬프트 | 0.757 | 0.764 | 0.857 | 0.852 |
| **설계 프롬프트 + 숫자 규칙 (현재 검증기)** | **0.760** | **0.754** | **0.857** | **0.852** |

- 현재 검증기는 기본 프롬프트보다 재현율이 **+0.305** (95% 구간 0.249~0.365, 다수결) 높습니다. 구간에 0이 없으므로 우연에 의한 차이로 보기 어렵습니다.
- 향상은 대부분 프롬프트 설계에서 나왔습니다. 숫자 규칙은 설계 프롬프트 위에서는 재현율을 거의 바꾸지 않았고(+0.003), LLM 호출을 약 11% 줄이는 역할을 합니다.

#### E2. 카드 사실성 검사기: 모델 비교

> 조건: mFACE 698행 / 414행, 검사기 코드는 그대로 두고 근거 자리에 기사 원문, 카드 문구 자리에 요약 한 문장을 넣음, 같은 프롬프트, temperature 0

| 모델 | 재현율 (다수결) | BAcc (다수결) | 재현율 (만장일치) | BAcc (만장일치) |
| --- | --- | --- | --- | --- |
| gpt-4.1-mini | 0.470 | 0.611 | 0.520 | 0.651 |
| **gpt-6-luna** | **0.657** | **0.729** | **0.776** | **0.820** |

**추가 비교: gpt-6-luna와 gpt-6-sol**

> 조건: mFACE 700행, temperature 0, 추론 끔. 위 표와 별도로 실행한 비교라 gpt-6-luna 값이 조금 다릅니다(재현율 0.657 → 0.655).

| 모델 | 재현율 | BAcc |
| --- | --- | --- |
| gpt-6-luna | 0.655 | 0.732 |
| **gpt-6-sol (현재 기본값)** | **0.748** | **0.798** |

- gpt-6-sol이 재현율 +0.094 (95% 구간 0.031~0.152), BAcc +0.066 (95% 구간 0.025~0.101) 높아 사실성 검사기의 기본 모델을 gpt-6-sol로 바꿨습니다. 100만 토큰당 가격은 gpt-6-luna의 약 20배입니다.
- 같은 프롬프트에서 모델만 바꿨을 때 재현율이 0.470(gpt-4.1-mini)에서 0.657(gpt-6-luna)로 올랐고, 신뢰구간이 겹치지 않습니다.
- 반복 판정의 일관성(통과 여부 일치율)은 gpt-4.1-mini가 더 높았습니다(0.967 대 0.921).
- 실제 서비스는 짧은 묶음 요약을 근거로 짧은 카드 문구를 판정합니다. 이 실험은 긴 기사 원문을 근거로 넣었으므로 실제 사용보다 불리한 조건입니다.

#### E3. 판정 프롬프트 비교 (변형 테스트 파일럿)

> 조건: 기사 1건, 변형 6건(사실성 4, 완전성 2), gpt-4.1-mini, 1회 실행

| 프롬프트 | 기대 판정 일치 | 오류 검출 | 정상 문구 유지 | 입력 토큰 |
| --- | --- | --- | --- | --- |
| Basic | 4 / 6 | 4 / 5 | 0 / 1 | 22,123 |
| Full | 6 / 6 | 5 / 5 | 1 / 1 | 121,955 |
| **Concise** | **6 / 6** | **5 / 5** | **1 / 1** | **23,875** |

- Concise 프롬프트는 Full과 같은 판정을 내면서 입력 토큰을 약 80% 줄였습니다.
- 사례가 6건뿐인 파일럿이므로, 확장 변형 데이터(약 250건)로 다시 측정할 예정입니다.

#### E4. CardSync와 망고보드 비교

> 조건: 측정 기준 v1, 기사 2건, 버전마다 카드 1회 생성, AI 판정 3회 평균. 20건 대상 최종 결과가 아닌 중간 점검 값입니다.

| 지표 | 원래 카드 | 구조 변경 | 구조 변경 + 생성 모델 gpt-6-sol | 망고보드 |
| --- | --- | --- | --- | --- |
| 사실성: 문제 카드 비율 (낮을수록 좋음) | 28% | 21% | **3%** | 85% |
| 완전성: 전달률 (높을수록 좋음) | 54% | 61% | **84%** | 22% |

- **구조 변경**은 긴 묶음을 카드 2장으로 생성하고, 사실성 검사기 모델을 gpt-6-luna로 바꾸고, 근거를 문장 번호로 고르게 한 변경입니다.
- 같은 카드를 반복 판정할 때 전달률이 최대 22%p 흔들렸으므로, 구조 변경 단계의 작은 차이는 판정 흔들림 범위 안에 있습니다.
- 채점 근거가 CardSync의 묶음 요약이므로 요약 자체가 틀리면 CardSync에 유리합니다. 이 비교는 요약 검증기(E1, 재현율 0.760)를 통과한 요약은 맞다는 전제를 둡니다.

### 5.3 오류 분석

**카드 사실성 검사기가 놓친 오류 (E2)**

- 원문에 없는 지역, 장소 덧붙임 (예: 원문에는 나라만 있는데 "수도 ○○에서"를 붙임)
- 과장, 일반화 ("거리마다", "늘고 있다", "논란이 끊이지 않고")
- 서로 다른 시점의 일을 하나로 합침
- gpt-4.1-mini 기준으로 틀린 요약 182행을 "뒷받침됨"으로 통과시켰습니다. 반면 "근거 부족"과 "왜곡 의심" 판정은 나오면 대부분 맞았습니다(120행 중 111행).

**두 서비스의 오류 유형 차이 (E4)**

| 서비스 | 주된 오류 | 예 |
| --- | --- | --- |
| 망고보드 | 원문에 없는 내용 추가 | 원문에 없는 상담센터 안내 추가, 57만 명과 8만 명을 65만 명으로 합산 |
| CardSync | 한정, 확정 표현의 변화 | "양육비를 받지 못하는 한부모"를 "모든 한부모"로, "협력해 나가기로 했다"를 "협력할 예정"으로 표현 |

**완전성 손실이 생기는 단계**

- 정보가 빠지는 곳은 488자 이상인 긴 묶음 요약을 카드 한 장(본문 약 110자)으로 줄이는 단계였습니다. 카드에 담을 공간 자체가 병목입니다.
- 같은 공간에서도 생성 모델에 따라 담기는 양이 달랐습니다(기사 1 전달률: 구조 변경 51% → 생성 모델 변경 74%).
- 카드 단계에 숫자, 한정어 규칙 검사를 붙이는 방안도 검토했습니다. 그러나 AI 판정이 사실성 오류로 본 CardSync 카드 22장 중 규칙으로 잡히는 카드는 2장(9%)뿐이어서 적용하지 않았습니다. 나머지는 시점 기준 차이("내년"과 "2027년"), 범위 축소, 확정성 변화였고, LLM 검사기가 이미 잡고 있었습니다.

---

## 6. 시스템 구현

### 6.1 아키텍처

```mermaid
flowchart LR
  U[사용자] --> FE[Frontend<br/>React, Vite<br/>Vercel]
  FE -- Google 로그인 --> SB[(Supabase Auth)]
  FE -- REST /api/v1 + JWT --> CADDY[Caddy<br/>HTTPS]
  subgraph EC2[AWS EC2 / Docker Compose]
    CADDY --> API[FastAPI]
  end
  API --> DB[(PostgreSQL<br/>Supabase)]
  API --> LLM[OpenAI API]
  API --> UNS[Unsplash API]
```

- **비동기 작업 처리.** 분석, 카드 생성, 검사는 수십 초가 걸리므로, API는 요청을 받으면 202로 먼저 응답하고 작업을 백그라운드에서 실행합니다. 프론트엔드는 `GET /jobs/{job_id}`로 진행 단계를 조회합니다.
- **배포.** 백엔드는 AWS EC2(서울 리전, t4g.small)에서 Docker Compose로 FastAPI와 Caddy(HTTPS 인증서 자동 발급) 두 컨테이너를 실행합니다. 프론트엔드는 `main` 브랜치에 머지되면 GitHub Actions가 Vercel에 배포합니다.
- 백엔드 서버는 비용 문제로 시연, 테스트 기간에만 켜 둡니다.

#### 애플리케이션 구성

<!-- TODO: 애플리케이션 구성도 -->
<img src="docs/images/readme/app-structure.png" alt="애플리케이션 구성" width="760" />

#### 배포 흐름 (CI/CD)

<!-- TODO: 배포 흐름 아키텍처 이미지 -->
<img src="docs/images/readme/cicd.png" alt="배포 흐름 (CI/CD)" width="760" />

#### 데이터 흐름 (DFD)

<!-- TODO: 데이터 흐름도 -->
<img src="docs/images/readme/dfd.png" alt="데이터 흐름 (DFD)" width="760" />

#### ERD / DB 설계 요약

<!-- TODO: ERD 이미지와 주요 테이블 설명 -->
<img src="docs/images/readme/erd.png" alt="ERD" width="760" />

| 테이블 | 설명 |
| --- | --- |
| TODO | TODO |

### 6.2 기술 스택

| 분류 | 기술 | 사용 목적 |
| --- | --- | --- |
| Frontend | ![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white) ![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=white) ![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white) | 단계별 제작 화면, 카드 편집, 미리보기 |
| Backend | ![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white) ![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?logo=fastapi&logoColor=white) ![Pydantic](https://img.shields.io/badge/Pydantic-2-E92063?logo=pydantic&logoColor=white) | AI 파이프라인과 같은 언어로 API 제공, 입출력 스키마 검증 |
| LLM | ![OpenAI](https://img.shields.io/badge/OpenAI-GPT--4.1%20mini%20%7C%20GPT--6-412991?logo=openai&logoColor=white) | 정보 묶음 생성과 요약, 카드 생성, 사실성과 완전성 판정 |
| NLP | ![Hugging Face](https://img.shields.io/badge/Transformers-KLUE--RoBERTa%20NLI-FFD21E?logo=huggingface&logoColor=black) ![PyTorch](https://img.shields.io/badge/PyTorch-NLI%20추론-EE4C2C?logo=pytorch&logoColor=white) ![Kiwi](https://img.shields.io/badge/Kiwi-형태소%20분석-5C6BC0) | 하이브리드 사실성 검사기의 근거 문장 매칭과 함의 판정 |
| Database, Auth | ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white) ![Supabase](https://img.shields.io/badge/Supabase-Auth%20%7C%20DB-3FCF8E?logo=supabase&logoColor=white) | 원문, 카드, 검사 기록 저장, Google 로그인 |
| External API | ![Unsplash](https://img.shields.io/badge/Unsplash-API-000000?logo=unsplash&logoColor=white) | 카드 배경 사진 검색 |
| Infra | ![AWS](https://img.shields.io/badge/AWS-EC2-FF9900?logo=amazonwebservices&logoColor=white) ![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white) ![Caddy](https://img.shields.io/badge/Caddy-2-1F88C0?logo=caddy&logoColor=white) ![Vercel](https://img.shields.io/badge/Vercel-Frontend-000000?logo=vercel&logoColor=white) | 백엔드 컨테이너 운영과 HTTPS, 프론트엔드 배포 |
| Evaluation, CI | ![promptfoo](https://img.shields.io/badge/promptfoo-0.125-FF6F00) ![pytest](https://img.shields.io/badge/pytest-tests-0A9EDC?logo=pytest&logoColor=white) ![Ruff](https://img.shields.io/badge/Ruff-lint-D7FF64?logo=ruff&logoColor=black) ![GitHub Actions](https://img.shields.io/badge/GitHub%20Actions-CI%2FCD-2088FF?logo=githubactions&logoColor=white) | 판정 회귀 테스트, 단위 테스트, 린트, 자동 배포 |

### 6.3 주요 화면

<!-- TODO: 화면 캡처를 docs/images/readme/ 에 넣고 경로를 맞춘다 -->

#### 1) 원문 입력

<img src="docs/images/readme/01-input.png" alt="원문 입력" width="760" />

#### 2) 정보 묶음 선택

<img src="docs/images/readme/02-groups.png" alt="정보 묶음 선택" width="760" />

#### 3) 카드 생성, 편집

<img src="docs/images/readme/03-edit.png" alt="카드 생성, 편집" width="760" />

#### 4) 검수

<img src="docs/images/readme/04-check.png" alt="검수" width="760" />

#### 5) 미리보기, 저장

<img src="docs/images/readme/05-download.png" alt="미리보기, 저장" width="760" />

---

## 7. 재현 방법

### 7.1 환경 설정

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
| `VITE_API_BASE` | `frontend/.env.local` | 백엔드 주소. 비우면 `http://localhost:8000` |
| `VITE_API_MODE` | `frontend/.env.local` | `mock`이면 백엔드 없이 샘플 데이터로 동작 |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` | `frontend/.env.local` | Google 로그인. 비우면 로그인 없이 사용 |

### 7.2 서비스 실행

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

### 7.3 실험 재현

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
└── .github/             # CI, 배포 워크플로, 이슈와 PR 템플릿
```

---

## 9. 팀 구성

| <a href="https://github.com/SeojunJang"><img src="https://github.com/SeojunJang.png" width="120px;" alt="장서준"/></a> | <a href="https://github.com/yooncandooit"><img src="https://github.com/yooncandooit.png" width="120px;" alt="김윤지"/></a> | <a href="https://github.com/krlyeon"><img src="https://github.com/krlyeon.png" width="120px;" alt="박수연"/></a> |
| :---: | :---: | :---: |
| **장서준** | **김윤지** | **박수연** |
| [@SeojunJang](https://github.com/SeojunJang) | [@yooncandooit](https://github.com/yooncandooit) | [@krlyeon](https://github.com/krlyeon) |
| 데이터 확인, 선별, 분할, 기준선과 검증 모델 | 시스템 구조 설계, React와 FastAPI 연결, 카드 편집, 렌더링, 배포 | 카드 문구 생성, 재생성, 근거 연결, 검증 흐름 연동 |

---

## 부록 A. API 명세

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

## 부록 B. 개발 규칙

**브랜치 전략**

- `main`: 배포 브랜치. 머지되면 프론트엔드가 자동 배포됩니다.
- `dev`: 개발 브랜치. 작업 브랜치는 `dev`에서 만들고 `dev`로 PR을 올립니다.

**작업 흐름**

1. 이슈 템플릿(feature, fix, task)으로 이슈를 만듭니다.
2. `dev`에서 작업 브랜치를 만듭니다.
3. PR 템플릿에 관련 이슈(`close #번호`)와 작업 영역을 적습니다.
4. CI를 통과하면 `dev`에 머지합니다.

**커밋 메시지:** `<type>: <내용>` (예: `feat: 카드 제목 생성 기능 추가`)
허용 type: `feat`, `fix`, `refactor`, `docs`, `test`, `style`, `chore`, `deploy`, `init`

**PR 제목:** `[Type] <내용>` (예: `[Feat] 카드 제목 생성 기능 추가`)

**CI**

| 작업 | 내용 |
| --- | --- |
| python | Ruff 린트, 포맷 검사, pytest (PostgreSQL 17 서비스 컨테이너) |
| frontend | lint, build |
| promptfoo-smoke | API 키 없이 저장된 판정 결과 재생 |
| commit-msg | PR 안의 커밋 메시지 형식 검사 |
| gitleaks | 비밀 값 유출 검사 |
