# 작업 이슈에서 첫 PR까지

## 시작

1. [작업 이슈](https://github.com/cnsFinalProject/FrontEnd/issues/new/choose)를 연다. 이슈 하나 = 화면 묶음 하나 = 담당 한 명이다. 제목은 `[WBS번호] F6a 앱으로 갚기`처럼 쓴다. 본문에 관련 **기능 ID**(예: F-TR-04)와 **화면 번호**(피그마 「1208 프론트」), 역할, 완료를 판정할 예시를 적는다. WBS 번호는 바로바로_WBS(team-hub 문서 「WBS」)의 번호를 그대로 쓴다.
2. API 연동이면 기준 API 문서(지금은 [API 명세서 초안 v0.6.15 시트](https://docs.google.com/spreadsheets/d/1nfnk0jAO105-nyPKWJTR9U83tyCmRBeI0baBh3F-f0k))의 API ID와 응답 상태를 함께 적는다. 명세에 없으면 목업에서 검증할 범위와 `src/api/MISSING.md`에 적은 항목을 나눈다.
3. 로컬 변경 사항을 확인하고 최신 `develop`에서 분기한다. 아래 `2.3.1`은 명령 형식을 보여 주는 예시다.

```powershell
git status --short --branch
git switch develop
git pull --ff-only origin develop
git switch -c feat/2.3.1-change-split
```

브랜치 이름은 [pr-rules](.github/workflows/pr-rules.yml)가 부르는 공통 검사([infrastructure `reusable-pr-rules.yml`](https://github.com/cnsFinalProject/infrastructure/blob/develop/.github/workflows/reusable-pr-rules.yml))의 `^(feat|fix|refactor|docs|chore)/([0-9]+\.[0-9]+(\.[0-9]+)?-)?[a-z0-9-]+$` 형식을 따른다. WBS 번호 부분은 빠져도 검사를 통과하지만, 작업 이슈가 있으면 `docs/4.1.11-frontend-docs`처럼 번호를 넣는다. 접두사는 `feat`, `fix`, `refactor`, `docs`, `chore` 중 하나다. 작업명에는 영문 소문자·숫자·하이픈을 쓴다. 커밋 첫 줄은 예를 들어 `[Add]_2.3.1/회차 나누기 요청 화면`으로 쓰고 본문에 `- 변경 내용`을 적는다. 팀 커밋 머리말은 `[Add]`, `[Fix]`, `[Refactor]`, `[Docs]`다.

## 인계 가능한 PR

`develop`은 보호된 브랜치다. 직접 push할 수 없고, 승인 1명과 pr-rules 통과가 있어야 머지된다.

PR 대상은 `develop`, 제목은 작업 이슈 제목과 같게 쓴다. 본문의 `Closes #` 뒤에 실제 작업 이슈 번호를 채운다. [PR 템플릿](.github/PULL_REQUEST_TEMPLATE.md)의 「화면」 표에 화면 번호·상태별로 피그마 「1208 프론트」와 웹 목업 스크린샷(가상 데이터, `devState` 예외 상태 포함)을 나란히 붙이고, API 변경에는 마스킹한 요청·응답 예시나 계약 링크를 붙인다. 다른 FE가 같은 조건으로 다시 실행할 수 있게 사용자 역할, 시작 상태, 조작, 기대 결과와 확인 환경(목업 / 실제 Gateway / 실기기)을 적는다. PR은 화면 묶음 단위로 작게(구역 10개 안팎) 나눈다. 공통 파일·타입·API 함수 모양·환경 변수를 바꿔 상대 작업이 달라지면 「깨지는 변경」의 「있음」에 체크하고 상대를 태그한다.

화면 하나가 끝났다고 보는 기준:

- 피그마 「1208 프론트」의 구역과 알림창이 다 있다.
- 예외 상태 스위치(`devState`)로 예외 화면이 다 열린다.
- 웹에서 넘치는 곳이 없다.
- `npm run check`(typecheck · lint · test)가 통과한다.

**7a 회차 나누기 예시 (F-CTR-27~29)** — 기본 목업 데이터에서 빌린 사람(이하린)이 약속 상세(F5c)의 「일정 바꾸기 요청」으로 7a를 연다. 3회차(10만원)를 3-1·3-2회차로 나누고 사유를 적어 보낸다. 빌려준 사람(박도윤) 계정으로 알림함에서 7b를 열어 지금 조건과 바뀔 조건을 나란히 보고 수락한다. 수락한 쪽이 먼저 새 차용증에 서명하고, 요청한 쪽이 이어서 서명한다. 한쪽만 서명한 상태에서는 기존 일정이 그대로인지 본다. 두 서명 뒤 7d에서 새 문서번호를, 약속 상세에서 새 회차와 남은 변경 횟수(1번)를, 이전 차용증이 「대체됨」으로 열리는지 확인한다. `devState`에서 「변경 3번 다 씀」을 켜면 보내기가 막히는지도 본다. 횟수 판정과 버전 충돌 거절은 실제 API에서 확인했을 때만 통과로 적는다.

## 자동 검사와 사람 리뷰

- [pr-rules](.github/workflows/pr-rules.yml)는 브랜치 형식과 PR 본문의 이슈 연결(`Closes #`)을 검사한다. `develop` → `main` 배포 PR은 검사를 건너뛴다. [app-check](.github/workflows/app-check.yml)는 typecheck, lint와 Expo 웹 빌드(`npm run build:web`)를 한 job에서, test를 넷으로 나눈 job(`테스트 1/4`~`4/4`)에서 동시에 돌린다. 마지막 `app-check` job은 모두 성공했고 빠지거나 두 번 돈 테스트 파일이 없을 때만 통과한다. 실패하면 나뉜 job의 로그를 본다.
- [CodeRabbit 설정](.coderabbit.yaml)은 한국어 리뷰, 일반 PR 자동 리뷰, 역할·버전·금융 요청·개인정보 관련 기준을 정의한다. Draft를 Ready for review로 바꾼 뒤 PR에서 봇의 리뷰 상태를 확인한다. 리뷰가 없으면 저장소의 GitHub App 접근 권한과 PR 대상 브랜치 설정을 확인한다.
- 봇이 지적한 문제는 요구사항과 실제 코드로 재현해 고친다. 제안이 맞지 않으면 해당 계약이나 테스트를 근거로 답한다. 작성자 외 FE 한 명이 결과를 확인하고 승인한다. 배포나 워크플로 변경은 인프라 담당자와도 확인한다.
- 문서만 바꾼 PR은 상대 링크, 기능 ID·화면 번호, 예시 명령과 설정 파일을 검증한다. 요구사항·범위가 바뀌면 결정 이슈의 결론과 관련 문서를 함께 갱신한다.

[팀 공통 브랜치·커밋·리뷰 규칙](https://github.com/cnsFinalProject/.github/blob/main/CONTRIBUTING.md)
