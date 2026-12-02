# 개발 규칙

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
