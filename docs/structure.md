# 바로바로 앱 폴더와 파일 나누기 (확정판, 피그마 「1208 프론트」 기준, 2026-12-15 수정)

> 작성 탁유진, 수정 진성민 (2026-12-15)
>
> **기준 버전:** 기능명세서 v0.25 (12-14), API 명세서 초안 v0.6.15 (12-14), 요구사항 명세서 v4.2(12-15), 피그마 「1208 프론트」 12.15 상태 (F4a, F4b 새 모양, 계좌 등록 단계, 알림창 #81~#88 반영 뒤)

> **이 문서대로 만든다.** 코드를 쓰는 사람은 화면 하나를 만들 때 이 문서의 표에서 파일 이름과 위치를 찾아 그대로 쓴다.
>
> **한 줄 요약**
> 1. 화면은 **기능 폴더 15개**에 나눈다.
> 2. 기능 폴더 안은 **빌려준 사람 `lender/` / 빌린 사람 `borrower/` / 둘 다 `shared/`** 로 나눈다(연결 단계만 `starter/` / `joiner/`).
> 3. 화면 하나 = 화면 `.tsx` + 모양 `.styles.ts`(CSS 역할). 알림창이 있으면 `.dialogs.tsx`까지 **최대 세 개**.
> 4. 파일 이름은 **피그마 번호로 시작**한다(`F5aLenderDetail.tsx`). 피그마 번호로 검색하면 코드가 바로 나온다.

**근거:** 피그마 「1208 프론트」(1257:2) 섹션 91개의 긴 화면, 알림창, 구역 글자 전부와 「없앤 화면과 팀 결정 대기」 카드 5장, 「12.07 회의 반영」, 「읽는 법」, 12.12와 12.15 고친 내용(비대면 서명 연결, F9e 버튼, F4a, F4b, 계좌 등록 단계, 알림창 추가). 기능명세 v0.25(12-14)의 「화면 ID」와 「화면 (구역)」 열. API 명세서 초안 v0.6.15(12-14)의 「API 목록」. FrontEnd 저장소 develop(e793d3d, #12 타입과 #13 연결 API 머지 뒤)의 `app/`, `src/`, README, AGENTS.md, docs, `package.json`, `tsconfig.json`.

---

## 목차

1. 기본 원칙 5가지
2. 전체 폴더 모양
3. 역할을 나누는 규칙 (가장 중요)
4. 화면별 파일 표 (전부)
5. 화면 하나 안의 구성
6. 이름 짓는 규칙
7. 데이터, 상태, 문구는 어디에
8. 같이 쓰는 부품 `src/ui`
9. 지금 만들지 않는 화면
10. 새로 만들 주소 파일 목록
11. 화면 하나 만들 때 확인표
12. 한 장 요약

---

## 1. 기본 원칙 5가지

1. **「클래스」 대신 「컴포넌트 파일」로 나눈다.** React Native + TypeScript는 `class`를 쓰지 않는다. 화면 하나 = 함수 하나 = 파일 하나.
2. **모양은 `.styles.ts`에 따로 둔다.** React Native에는 `.css` 파일이 없다. `StyleSheet.create`로 쓰고, 화면 파일과 나란히 둔다.
3. **모양 값은 `src/ui/theme.ts`에서만 가져온다.** `.styles.ts`에도 `#` 색값, 색 이름, 숫자 글자 크기를 직접 쓰지 않는다(저장소 `src/ui/README.md` 규칙, `src/ui`는 `styleRules.test.ts`가 검사).
4. **`app/`은 주소만, `src/features/`가 진짜 화면.** `app/` 파일은 10줄 안팎으로, 데이터 하나 불러와 역할에 맞는 화면을 고르기만 한다.
5. **서버 부르기는 `src/api/`에서만.** 화면과 기능 폴더 안에서 `fetch`를 쓰지 않는다(저장소 AGENTS.md 규칙).

---

## 2. 전체 폴더 모양

```
app/                         주소 파일 (expo-router). 지금 저장소 구조 그대로 + 10절의 새 주소
src/
  features/                  ★ 진짜 화면. 지금은 connect/(F2a, 4.3.1)만 있음
    <기능>/
      lender/                빌려준 사람만 보는 화면
      borrower/              빌린 사람만 보는 화면
      shared/                둘 다 보는 화면
        parts/               두 역할 화면이 같이 쓰는 조각 (그 기능 안에서만)
      hooks/                 그 기능에서만 쓰는 화면 동작 (스크롤, 입력 상태 등)
  ui/                        모든 기능이 같이 쓰는 부품. 지금 있는 것은 theme.ts, 8-1절 부품 중 4.1.2(#16)로 만든 것, 테스트, README.md
                             (8절 나머지 부품은 만들 것. roleColors.ts 는 12.16, roleText.ts 와 RoleRoute 는 12.21 4.5.1)
    sign/                    서명 부품 (진성민). 원문 종이 SignDocument, 손서명칸 SignaturePad, ChangeQuota 는 아직 없음
  api/                       서버 부르기
                             지금 있는 것: client.ts, contract.ts, connect.ts, connectRefresh.ts, sign.ts(안전 확인, 다시 협상, 진성민), document.ts(문서, 서명 전 원문 API-DOC-01 은 4.4.3),
                             user.ts(내 정보, 주계좌 바꾸기, 카카오 연동), auth.ts, findLoginIdStep.ts(아이디 찾기 API-USR-17 실패 나누기, 탁유진),
                             repay.ts(홈 금액 요약, 갚기 API-TR-04, 송금 상태 API-TR-05, 탁유진), notice.ts(알림 설정, 알림함 API-NTF-01~04, 탁유진), realtime.ts(실시간 소식을 받으면 다시 읽을 것, 4.1.5, 탁유진), pin.ts(PIN 확인, 다시 정하기, 바꾸기, 탁유진), MISSING.md
    mock/                    목업 틀 (지금 있는 index.ts)
      fixtures/              목업 데이터 (지금 있는 contract.ts, connect.ts, user.ts, auth.ts, repay.ts, repayStory.ts(갚기 이야기 약속과 갚기 처리, 10번), notice.ts, inbox.ts(알림함, 16번), pin.ts, sign.ts, signSeeds.ts, original.ts(서명 전 원문, 4.4.3)와 각 *.test.ts)
  domain/                    계산 (지금 있는 schedule.ts, remaining.ts, installmentGroups.ts, people.ts, dates.ts, money.ts, homeCards.ts, homePair.ts, me.ts, pinCheck.ts, cannotSee.ts, barDates.ts, repay.ts(갚기 글과 고르기), repayFlow.ts(갚기 보내기와 결과 확인 순서), inbox.ts(알림함 글과 묶음), inboxOpen.ts(알림을 누르면 갈 곳, 16번), realtime.ts(실시간 소식 읽기, 4.1.5), safetyQuestions.ts, originalPaper.ts(원문 요약과 종이 표기, 4.4.3)와 각 *.test.ts)
  types/                     공통 타입 (지금 있는 index.ts)
  store/                     앱 안 상태 (지금 있는 devState.ts, repayAttempts.ts(갚기 시도 기억, 화면보다 오래 사는 메모리, 계정별로 기억, 로그아웃해도 남김, 앱을 끄면 사라짐, 10번), overdueNoteAttempts.ts(결과를 확인하지 못한 날짜 알림 보내기 기억, repayAttempts.ts 와 같은 방식, 12번). 토스트 상태는 ui/toast.ts 안)
  lib/                       카카오, 세션 토큰 저장, 두 번 누르기 막기 (session.ts, sessionSetup.ts, webSessionStorage.ts, oneAtATime.ts,
                             토큰 재발급 tokenRefresh.ts, 로그인이 끝났을 때와 가입을 덜 마쳤을 때 할 일 sessionEnd.ts, 실시간 연결 realtime.ts(4.1.5), 뒤로 가기 가로채기 usePreventRemove.ts(4.1.4, 탁유진),
                             목업 테스트 인증 창 열고 닫기 testIdentity.ts(12.19),
                             useNavigateOnce.ts, 알림함에서 연 화면의 뒤로 useInboxBack.ts(12.24), useSingleFlight.ts, 켜 둔 화면의 오늘 useToday.ts(캘린더, 알림함, 12.23), 목록 끝 가까이 내렸는지 useNearEnd.ts(알림함, 끝난 약속 목록, 12.29), 카카오 로그인 kakao.ts, kakaoSdk.ts(앱), kakaoSdk.web.ts(웹), 카카오에서 돌아온 주소 kakaoReturn.ts(4.1.8, 탁유진),
                             포트원 본인인증 identity.ts, portone.ts(앱), portone.web.ts(웹), identityReturn.ts, useIdentityReturn.ts, retryOnFail.ts, useAliveRef.ts(12.19),
                             앱 포트원 창 열고 닫기 portoneWindow.ts, 포트원 SDK 로그 끄기 quietPortOneLogs.ts(12.22),
                             계좌 등록 은행 화면 자리 testbedRegistration.ts(F10b, F1c), 화면이 앞에 올 때까지 기다리기 useUntilFocused.ts(12.28),
                             PIN 요청 본문 한 번만 꺼내기 sealOnce.ts(12.19), 흐른 시간 재기 elapsedClock.ts(12.20), 요청번호(UUID v4) requestKey.ts(12.21), 원문 지문 SHA-256 sha256.ts(12.22, 웹 crypto.subtle, 앱 expo-crypto) 있음)
  dev/                       개발용 (지금 있는 DevStatePanel.tsx, ScreenPlaceholder.tsx, UiGallery.tsx, MockQrInput.tsx)
```
- 지금 저장소에 있는 파일은 **하나도 옮기지 않는다.** `src/features/`와 `src/ui/` 부품, 10절의 주소 파일만 더한다.
- 불러올 때는 `@/` 별칭을 쓴다(`tsconfig.json`에 `@/* → src/*`가 이미 있음). 예: `import { F5aLenderDetail } from '@/features/contract/lender/F5aLenderDetail'`.
- 폴더마다 `index.ts`로 모아 내보내기(배럴)는 **만들지 않는다.** 파일을 직접 불러온다. 서로 불러오는 고리가 생기는 것을 막고, 검색이 쉽다.

---

## 3. 역할을 나누는 규칙 (가장 중요)

### 3-1. 역할은 사람이 아니라 약속마다 정해진다
- 피그마 F1f 홈을 보면 도윤님 한 사람이 **받을 돈과 갚을 돈을 같이** 가진다.
- 그래서 역할은 약속 데이터의 `contract.me`(`'lender' | 'borrower'`, `src/types/index.ts`)로 정한다.
- **주소는 하나, 화면 파일은 역할별.**

```tsx
// 역할 주소의 화면 고르기 (예: features/contract/shared/ContractDetailRoute.tsx)
const query = useContract(contractId, { networkMode: 'always' });
return <RoleRoute query={query} lender={F5aLenderDetail} borrower={F5cBorrowerDetail} fallback={DetailFallback} />;
```
- `RoleRoute`는 `src/ui/RoleRoute.tsx`에 한 번만 만든다(12.21 4.5.1). 성공이면 `contract.me`에 맞는 화면을 그리고, 불러오는 중이거나 실패면 `fallback`(`{error, onRetry, retrying}`, `error` 가 null 이면 불러오는 중)을 그린다. 화면마다 피그마의 빈 틀과 알림창(a1 불러오지 못함, a2 볼 수 없음)이 달라서 `LoadingScreen`, `ErrorScreen` 을 따로 두지 않고 주소가 고른다. 주소의 약속 번호가 잘못돼 읽기를 시작하지 않으면 없는 약속(`CONTRACT_NOT_FOUND`)으로 본다. 모든 역할 주소가 이걸 쓴다.
- 주소 파일(`app/contract/[id]/index.tsx`)은 번호만 읽어 기능의 화면 고르기(`ContractDetailRoute`)에 넘긴다(`negotiate` 와 같은 모양). 상환 중이 아닌 약속이 상세 주소로 오면 그 단계 주소(협상, 서명, 송금, 끝난 약속)로 보낸다(`src/domain/contractDetail.ts` `detailElsewhere`).
- 약속 번호는 API v0.6.15부터 숫자(`contractId`)다. 주소의 `id` 글자는 `parseContractId`로 바꿔 넘긴다(`src/api/contract.ts`).

### 3-2. 연결 단계(F2)는 약속이 아직 없다 → `starter/` / `joiner/`
- 피그마 F2a 첫 구역에서 시작한 사람이 「나는 빌려줘요 / 나는 빌려요」를 고른다(기능명세 F-CTR-04). 아직 약속이 없어서 `contract.me`가 없다.
- 그래서 연결 단계만 **시작한 사람 `starter/`, 상대 `joiner/`** 로 나눈다.
- 만나서 연결(QR): QR을 띄우는 쪽은 빌려주는 사람, 찍는 쪽은 빌리는 사람(기능명세 F-CTR-05). 떨어져서 연결(아이디 초대): 보낸 쪽이 starter, 연 쪽이 joiner.

### 3-3. 피그마에 한쪽만 그려진 「둘 다 보는 화면」
아래 화면은 피그마에 한쪽 예시만 있지만 두 사람이 다 본다. `shared/`에 두고, 글자만 역할에 따라 바꾼다(7-3절 `roleText`).

| 피그마 | 그려진 쪽 | 다른 쪽에서 바뀌는 글자 |
|---|---|---|
| F3e 협상 기록 | 빌려준 사람 | 글자는 같음(12.16 새 모양). 말풍선 좌우만 보는 사람 기준(내 제안 오른쪽) |
| F3c 협상 종료, 내가 끝냄 | 빌린 사람 | 거절했거나 받은 제안에 24시간 답하지 않은 사람이 본다. 역할과 상관없음 (F3a a5, F3b a3 둘 다 이 화면으로) |
| F3d 협상 종료, 상대 쪽 | 빌려준 사람 | 이유를 적지 않는 끝남만(상대가 서명 전에 그만둠이나 안전 멈춤, 답을 기다리던 제안 없이 24시간 지남). 거절당한 사람은 F3f. 역할과 상관없음 |
| F3f 협상 종료, 이유별 | 빌려준 사람 | 글자는 같음. 「역제안 거둠」(s3)은 거둔 사람에게만, 첫 제안을 거뒀으면 「역제안」→「제안」 |
| F4n 차용증 보기 | 둘 다 같음 | 없음 |
| F4o 송금 기록 | 빌려준 사람 | 보낸 돈과 받은 돈 낱말. 피그마에 빌린 사람 쪽이 없어 받는 사람 말로 그림(4.4.11, 글자는 팀 확인. 송금 내역 조회 API-TR-06은 당사자 기준) |
| F6f 영수증 | 빌린 사람 | 「갚았어요」→「받았어요」 |
| F9e 끝난 약속 상세 | 빌려준 사람 | 「받은 돈」→「갚은 돈」 |
| 7d 변경 완료 | 빌린 사람 | 「갚을 날」→「받을 날」, 「냈어요」→「받았어요」 |
| 7n 새 차용증 보기 | 둘 다 같음 | 낸 회차 말(「냈어요」, 「받았어요」)만 |

### 3-4. 피그마에 두 쪽이 다 그려진 화면은 파일을 나눈다
- **F9c 완납:** 구역 1은 빌려준 사람(「모두 받았어요」), 구역 2는 「하린님 쪽, 다 갚았어요」. → `done/lender/F9cPaidOffLender.tsx`, `done/borrower/F9cPaidOffBorrower.tsx`. 완납 확인서 카드는 `done/shared/parts/PaidOffCertificate.tsx`로 같이 쓴다.
- **F5a / F5c 약속 상세:** 회차 목록, 상대 머리 부분이 같다. → `contract/shared/parts/`에 빼고 두 화면이 같이 쓴다.

### 3-5. 같은 화면의 다른 예시는 파일 하나
- **F6a와 F6g:** 둘 다 「앱으로 갚기」. 「2-2회차 3만원」과 「2회차 10만원」 예시일 뿐 → `F6aRepay/` 하나. 알림창 번호도 a1~a9로 같다(12.15 기준).
- **F5b와 F6e:** 둘 다 「갚은 돈 들어옴」, 구역 모양이 같고 회차 번호만 다름 → `F5bMoneyIn.tsx` 하나.
- **F9a와 F9b:** 둘 다 알림함. 피그마의 「받을 약속 / 갚을 약속」 두 칸을 12-28 사용자 결정으로 한 목록으로 바꿈(피그마도 12-28 에 같이 바뀜) → `F9Inbox.tsx` 하나.

---

## 4. 화면별 파일 표 (전부)

- 경로는 모두 `src/features/` 아래.
- 「알림창」은 피그마 섹션 안 알림창 번호. 있으면 같은 이름의 `.dialogs.tsx`를 만든다.
- 「새 판」은 12.10 흰 배경 새 판 섹션 번호. 있으면 **새 판 기준**으로 만든다.
- 「큰 화면」은 5-2절 기준(구역 4개 이상, 또는 알림창 10개 넘음). 표에 「큰 화면」이 있으면 파일 대신 폴더 하나로 만든다.
- 「주인」은 아래 4-0절 주인 표 기준(코드는 다른 멤버가 쓰고, 주인이 검토).

### 4-0. 주인 표 (12.15 조정)

| 범위 | 주인 | 근거 |
|---|---|---|
| `auth/`, `home/`, `calendar/`, `inbox/`, `contract/`, `repay/`, `overdue/`, `done/`, `me/` | 탁유진 | 저장소 README 표 그대로 |
| `helper/` (AI 화면 F5d, 7j~7m) | 탁유진 | 12.22 조정. AI 화면은 탁유진이 디자인과 구현을 모두 맡기로 함 |
| `connect/`, `negotiate/`, `sign/`, `fund/`, `change/` | 진성민 | 저장소 README 표 그대로 |
| `src/ui/` 전부 (`theme.ts`, `roleColors.ts`, `roleText.ts`, `RoleRoute`, `useStepScroll`, 8절 부품, `sign/`) | 진성민 | 12.15 조정. README와 `src/ui/README.md`도 같이 고침 |
| 문서 (이 문서, `docs/` 전부(`docs/design-tokens.md` 포함), README 폴더 표, AGENTS.md) | 진성민 | 12.15 조정 |
| `src/api/<영역>.ts` | 7-1절 | 저장소 README 표 |
| `assets/`, `src/lib/` | 탁유진 | 저장소 README 표 그대로 |

- 코드는 다른 멤버가 쓰고 주인이 검토한다. README 「폴더와 주인」 문장도 같은 규칙이다.

### 4-1. 가입, 로그인 `auth/` (주인 탁유진)

| 피그마 | 화면 | 파일 | 알림창 | 새 판 |
|---|---|---|---|---|
| F1a | 시작, 가입과 로그인 고르기 | `auth/F1aStart.tsx` | a1 | 1648:29 |
| F1b | 가입, 아이디부터 본인인증까지 | `auth/F1bSignup/` (큰 화면) | a1~a8 | 1648:87 |
| F1c | 주계좌 등록 (등록된 계좌가 없으면 s1 앞에 계좌 등록, 화면 없음. 12.18 결정) | `auth/F1cMainAccount.tsx` | a2, a3 | 1648:445 |
| F1d | PIN 정하고 가입 끝 | `auth/F1dSetPin.tsx` | a1~a4 (a3 = 카카오톡 연동) | 1681:43 |
| F1g | 아이디로 로그인 | `auth/F1gLoginWithId.tsx` | - | 1649:462 |
| F1h | 계정 찾기, 아이디 확인 | `auth/F1hFindAccount/F1hFindAccount.tsx` | a1~a3 | 1649:540 |
| F1h 이어서 | 새 비밀번호 설정 | `auth/F1hFindAccount/F1hNewPassword.tsx` | a1, a2 (따로 `F1hNewPassword.dialogs.tsx`) | 1649:816 |
| F1i | PIN 확인 | 화면 아님 → 부품 `auth/F1iConfirmPin/` (송금, 갚기 화면이 그림) | a1, a2 | 1649:1028 |
| F1j | PIN 다시 정하기 | `auth/F1jResetPin/` (큰 화면) | a2, a3 (a1 인증번호는 포트원 창으로 바뀌어 없음) | 1681:181 |
| F1l | 본인인증 창 (12.19 부터 F1b s4 와 F1h 는 포트원 창을 바로 연다(`src/lib/identity.ts`). 이 화면은 4.2.18 에서 다른 화면이 본인인증을 부를 때 쓴다) | `auth/F1lVerify.tsx` (창으로 띄움) | a1~a3 | - |
| F1m | 약관 원문 | `auth/F1mTerms.tsx` | - | - |

- 로그인 전 화면이라 역할 폴더가 없다.
- 화면 이동(4.1.3): `auth/parts/FirstScreen`(앱을 켰을 때 첫 화면), `MemberGate`(로그인 없이 회원 화면 막기), `SessionEndWatcher`(로그인 끝, 4.1.4), `RealtimeWatcher`(실시간 연결을 잇고 끊을 때, 4.1.5). 첫 화면과 로그인 없이 여는 화면 목록은 `auth/hooks/entry.ts`(테스트 있음), 쌓인 화면을 걷고 가기는 `auth/hooks/restartAt.ts`, 로그인 뒤 가려던 화면으로 돌아가기는 `auth/hooks/returnPath.ts`(테스트 있음). 규칙은 [frontend.md](frontend.md) 「첫 화면과 로그인 문」.
- F1a 알림창: a1 「아직 연결 안 됐어요」(카카오로 로그인했는데 연결된 아이디가 없을 때, F-USR-02), 피그마 a2 「다른 기기에서 로그인해서 로그아웃되었어요」는 띄우지 않는다(F-USR-14, F-NTF-05, 12-28).
- F1b a8은 본인인증 결과 확인 실패다(12.11 추가, F-USR-05).
- F1b 폴더: `F1bSignup.tsx`(구역 고르기와 API), `F1bSignup.dialogs.tsx`(a1~a8), `parts/AccountStep`(s1), `TermsStep`(s2), `GuideStep`(s3), `DoneStep`(s5). s4 는 F1h 의 `IdentityPlate` 를 머리줄만 바꿔 쓰고, 「본인인증 하기」로 포트원 창을 연다(12.19 결정). `signupMemory.ts` 는 가입 요청 토큰을 앱 메모리에 30분까지 두어, 화면을 나갔다 와서 같은 아이디로 가입하면 s2 부터 잇는다(기기에 저장하지 않음).
- 「카카오톡 연동하시겠어요?」는 피그마 F1d 알림창 a3이다 → `F1dSetPin.dialogs.tsx`의 `A3KakaoLink`(12.09 결정, 문구는 시안 v2).
- F1c, F1d 조각: `auth/parts/SignupAccountTile`(계좌 타일), `BankConsentTile`(은행 연결 동의), `PinStepPlates`(PIN 판 둘), `SignupDoneTile`(가입 완료 타일), 모양 `SignupFinishParts.styles`. F1m 원문의 글과 읽는 순서는 `src/domain/terms.ts`, 읽은 약관을 F1b, F1c 로 돌려주는 것은 `auth/hooks/termsReading`(메모리 표)와 `useTermsReading`(두 화면이 같이 쓰는 훅). F1c 에서 고른 계좌와 동의는 `auth/hooks/signupDraft`(메모리 표)로 F1d 에 넘긴다. 가입을 멈춘 뒤(기한 지남, 세션 바뀜) 갈 곳 고르기는 `auth/hooks/expiredSignup`(테스트 있음), 토스트와 이동은 `auth/hooks/leaveSignup`(F1c, F1d 같이 씀). F1c 앞의 계좌 등록 보내기는 `auth/hooks/useSignupRegistration`(12.28). PIN 을 보낼 주소 확인은 `lib/secureTransport`.
- 목업 테스트 인증 창(12.19 사용자 결정): `auth/parts/TestIdentityWindow`(창, 모양 `.styles`), `CarrierSelect`(통신사), `CodeCells`(인증번호 6칸, 모양 `.styles`). 칸 글 다듬기와 검사는 `src/domain/identityForm.ts`(테스트 있음), 열고 닫기는 `src/lib/testIdentity.ts`(테스트 있음). 창 자리는 `app/_layout.tsx` 에 하나 두어 F1b, F1h, F1j 가 같이 쓴다. 목업 모드에서 포트원 키가 없을 때 열린다([frontend.md](frontend.md) 「목업과 시험」).
- F1h는 피그마 섹션이 둘(아이디 확인, 새 비밀번호)이라 알림창 번호가 겹친다. 그래서 폴더 하나에 화면 파일 둘, 알림창 파일 둘로 나눈다.
- F1k(12.04판 비밀번호 재설정)는 12.10 새 판 「F1h 이어서」와 같은 일이다(본인인증 → 아이디 확인 → 새 비밀번호, 같은 알림창 문구). **F1h 새 판 하나로 만든다.** 로그인 화면(F1g)의 「아이디 찾기」, 「비밀번호 재설정」도 F1h로 간다.
- F1k가 없어져 피그마에서 F1k로 그은 화살표(F10d 「지금 비밀번호가 기억 안 나요」, a1 「비밀번호 다시 설정」, F1b a4)는 모두 F1h s1(계정 찾기 처음)으로 간다. F1h 이어서 a2 의 「아이디 입력하기」(옛 F1k s1)는 빼고 「아이디가 기억 안 나요」 하나만 둔다(12.17 탁유진 결정).
- F1h 에서 이어서로 넘기는 재설정 토큰은 주소에 싣지 않고 메모리 표(`F1hFindAccount/hooks/resetTicket.ts`, 5분)로 넘긴다. 새로고침하면 없어져 이어서 a2 가 뜬다.
- 휴대폰 앱 포트원 본인인증 창(12.22): `auth/parts/PortOneIdentityWindow.tsx`(포트원 React Native SDK 웹뷰를 화면 전체 창으로, 모양 `.styles`, 시험 `.test.ts`)와 `PortOneIdentityWindow.web.tsx`(웹은 빈 자리, 웹 번들에 웹뷰를 넣지 않으려고 `portone.ts`, `portone.web.ts` 처럼 플랫폼으로 나눔). 열고 닫기와 결과 읽기, 아이패드 User-Agent, 테스트 채널 스위치 `PORTONE_TEST_CHANNEL`(웹과 앱이 같이 봄)은 `src/lib/portoneWindow.ts`, SDK 와 웹뷰 로그 끄기는 `src/lib/quietPortOneLogs.ts`(둘 다 테스트 있음). 창 자리는 테스트 인증 창 옆, `app/_layout.tsx` 에 하나. 두 창의 겉 틀은 `auth/parts/IdentityWindowFrame`(iOS, 웹은 Modal, 안드로이드는 앱 화면 위를 덮는 View, 시험 `.test.ts`), 지금 창이 열려 있는지는 `src/lib/identityWindowOpen.ts`(12.30). F1h 화면과 창 자리를 같이 그리는 시험용 부품은 `auth/parts/testing/F1hWithPortOneProbe.tsx`(테스트 전용).
- F1h 부분: `parts/IdentityPlate`(s1 본인인증 판, 포트원 창 안내와 「본인인증 완료」), `FoundPlates`(s2, s3), `PassChip`, `PasswordRules`(규칙 알약 4개).
- F1m은 구역 4개지만 약관 종류마다 같은 모양이라 작은 화면이다(5-2절).
- F1b, F1j는 구역 4개 이상이라 큰 화면(폴더)이다.
- PIN 묶음(12.19, 4.2.8, 4.2.9, 4.2.16): F1i 는 `auth/F1iConfirmPin/`(`F1iConfirmPin.tsx`, `.dialogs` a1 a2, `.styles`, `parts/SendSummaryPlate` 보내는 돈 판, 갚기 모양(`stepPlate`, 12.20 F6a s3)의 보낼 돈 카드 `parts/SendMoneyCard`, 갚기 모양 a1 의 틀린 횟수 막대 `parts/WrongTries`), 지금 PIN 판은 `auth/parts/PinCheckPlate`(F1i, F10g 같이 씀), 새 PIN 판 둘은 F1d 의 `PinStepPlates` 를 번호와 안내만 바꿔 쓴다. 틀린 횟수, 오류 나누기, 위 제목 고르기(`confirmPinTitle`)는 `domain/pinCheck.ts`(테스트 있음), API 는 `api/pin.ts`, 목업은 `api/mock/fixtures/pin.ts`(테스트 있음). 개발 시험 화면 `app/dev/pin-confirm.tsx` → `src/dev/PinConfirmTrial.tsx`.
- **F1c 계좌 등록 단계 (12.18 결정, 12.28 만듦, API-TR-11 `purpose=SIGNUP`):** s1 「주계좌 불러오기」 앞에 있고 따로 된 화면은 없다(피그마 F1c 「들어오면 → 계좌 등록(화면 없음) → s1, 등록이 안 되면 → a3」. 12.15 의 s0 프레임은 피그마에서 지워짐). 들어오면 후보(API-USR-06)를 먼저 읽고, 0개일 때만 저절로 한 번 보낸 뒤 다시 읽는다. **모의 모드는 화면 없이 바로 s1**(API-TR-11이 `authorizeUrl` 을 null 로 답함), 테스트베드는 금융결제원 계좌 등록 화면(시스템 브라우저 `openAuthSessionAsync`, 앱 안 웹뷰 아님, 12.18 백엔드 답) → 결과를 받아 s1. 실패하면 a3 「계좌를 등록하지 못했어요」. 등록 함수, 실패 나누기, 은행 화면 자리는 F10b 와 같이 쓴다(`api/account.ts`, `domain/me.ts` `registerFailure`, `lib/testbedRegistration.ts`). 자세한 동작은 [frontend.md](frontend.md) 「가입 마무리(F1c, F1d) 기준」. F10b 도 「주계좌 바꾸기」가 계좌 등록(API-TR-11 `CHANGE`)부터 부른다(명세 v0.6.35, 12.18).
  - 실제 연동 때는 `expo-web-browser`와 돌아올 딥링크 `baroborrow://openbanking/result`, 빈 경로 `app/openbanking/result.tsx` 가 필요하다(테스트베드 P7). 지금 `package.json`에 없다.

### 4-2. 홈 `home/`, 캘린더 `calendar/`, 알림함 `inbox/`

| 피그마 | 화면 | 파일 | 새 판 | 주인 |
|---|---|---|---|---|
| F1e | 홈, 약속 없음 | `home/shared/F1eHomeEmpty.tsx` | 1681:807 | 탁유진 |
| F1f | 홈, 약속 있음 | `home/shared/F1fHome.tsx` | 1649:209 | 탁유진 |
| F5f | 상환 캘린더 | `calendar/shared/F5fCalendar.tsx` | - | 탁유진 |
| F9a, F9b | 알림함 (받을 약속, 갚을 약속, 내 계정 한 목록) | `inbox/shared/F9Inbox.tsx` | 2353:51, 2357:51 | 탁유진 |

- 홈 주소 파일은 목록이 비면 F1e, 있으면 F1f를 그린다.
- 홈 카드 한 장은 `home/shared/parts/ContractCard.tsx`. 카드 안 금액 색은 `roleColors`(8-2절)로 받을 돈 파랑, 갚을 돈 살구.
- F5f(14번 묶음, 12.23): 달, 고른 날, 읽기는 `calendar/shared/hooks/useCalendarMonth.ts`, 조각은 `calendar/shared/parts/`(`MonthTile` 달력 타일, `PromiseTile` 그날 약속 한 건, `CalendarFailed` 못 불러옴, `CalendarArrow` ‹ ›). 글과 고르는 규칙은 `src/domain/calendar.ts`(테스트 있음), 한 달 칸 나누기는 공통 `src/ui/calendarMonth.ts`. 기준은 [frontend.md](frontend.md) 「상환 캘린더(F5f) 기준」.
- F9a, F9b(16번 묶음, 12.23. 한 목록 12.28): 목록과 고른 칩은 `inbox/shared/hooks/useInboxView.ts`, 알림 카드는 `parts/NoticeCard`, 알림을 눌러 여는 일은 `useOpenNotice.ts`, 알림창은 `F9Inbox.dialogs.tsx`.
- 12.16 만듦(1번 묶음): 데이터 `home/shared/useHome.ts`(계약 목록 + 금액 요약 `src/api/repay.ts`), 카드 글과 셈 `src/domain/homeCards.ts`, 목록과 요약을 한 짝으로 바꾸는 규칙 `src/domain/homePair.ts`(12.17), 홈 안 조각 `home/shared/parts/`(`HomeHeader`, `BorrowButton`, `KindFilter`, `NameSlot` + `usePillPhase`, `ContractCard`, `HomeState`, 당겨서 새로 읽기 `useHomeRefresh`(12.17)). 기준과 숫자 세는 법은 [frontend.md](frontend.md) 「홈(F1e, F1f) 기준」.
- 홈의 움직임(12.28): 주 버튼 노란 상자의 돌아가는 단어는 `home/shared/parts/useWordRoll.ts`, 이름 알약과 같이 쓰는 「동작 줄이기」 읽기는 `useReduceMotion.ts`.

### 4-3. 연결 `connect/` (주인 진성민)

| 피그마 | 화면 | 쪽 | 파일 | 알림창 |
|---|---|---|---|---|
| F2a s1 | 역할과 방식 고르기 | starter | `connect/starter/F2aChoose.tsx` | a0 |
| F2a s2~s5 | QR 띄우기, 상대 확인 기다림, 연결됨 | starter (빌려주는 사람) | `connect/starter/F2aShowQr/` (큰 화면) | a1~a4 |
| F2b | 아이디로 초대 보내기 | starter | `connect/starter/F2bInviteById/` (큰 화면, 흐름 둘) | a1, a1b, a2~a5 |
| F2c | 초대 열기 | joiner | `connect/joiner/F2cOpenInvite/` (큰 화면, 로그인 전과 뒤) | a1~a4 |
| F2d | QR 찍고 확인 | joiner (빌리는 사람) | `connect/joiner/F2dScanQr/` (큰 화면) | a1~a4 |
| F2e | 연결 안 됨 | shared | `connect/shared/F2eNotConnected/` | - |

- 상대 확인 카드(이름, 휴대폰 뒤 4자리)는 F2a, F2c, F2d가 같이 쓴다 → `connect/shared/parts/PeerConfirmCard.tsx`.
- F2a(4.3.1)로 만든 것: `starter/F2aChoose.tsx`(+ `.styles.ts`, a0 은 `shared/A0NoMainAccount.tsx`), `starter/parts/MethodCard.tsx`(대면, 비대면 카드), `starter/F2aShowQr/`(`F2aShowQr.tsx` 구역 고르기와 띠, `S2ShowQr`~`S5Connected`, `F2aShowQr.dialogs.tsx` a1~a4, `parts/QrPlate`, `hooks/connectStage.ts` 상태 → 구역 순수 함수와 테스트), `shared/parts/PeerConfirmCard.tsx`, `shared/parts/ConnectIcons.tsx`(바꾸기, 연필, 종, 은행, 집 그림), `shared/connectErrors.ts`(실패 토스트), `shared/connectSteps.ts`(진행바 칸). 부름말 「하린」은 `src/domain/people.ts` `callName`, 「연결 18:40」은 `src/domain/remaining.ts` `formatTimeOfDay`.
- F2d, F2e(4.3.4, 4.3.9)로 만든 것: `joiner/F2dScanQr/`(`F2dScanQr.tsx` 구역 고르기와 띠, 뒤로 가로채기, `S1ScanQr`~`S4Connected`, `F2dScanQr.dialogs.tsx` a1~a4, `parts/ScanFrame`(카메라 네모, 권한 없음 판), `hooks/scanStage.ts` 상태 → 구역, 찍기 잠금 순수 함수와 테스트), `shared/F2eNotConnected/`(`F2eNotConnected.tsx`, `hooks/notConnectedView.ts` 주소 값(`reason`, `by`, `scanned`) → 구역과 글, 테스트), F2a 와 같이 쓰려고 옮긴 `shared/parts/PulseAvatar.tsx`(펄스 링)와 `shared/arrival.ts`(도착 띠 규칙, 테스트), 새로 만든 `shared/connectedTime.ts`(「연결 18:40」 시각 규칙 connectedAt 만, 없으면 줄 숨김, 테스트), `src/dev/MockQrInput.tsx`(개발 모드 목업 QR 값).
- 연결 화면이 같이 쓰는 규칙(4.3.1 고침): `shared/entryRead.ts`(못 읽은 채 돌아온 화면 잠금, 협상 F3a, F3b 도 씀), `shared/useEntryGate.ts`(연결 화면용 훅), `shared/goNegotiate.ts`(협상으로 갈 때 홈까지 돌아간 뒤 열기). 화면을 node 테스트에서 실제 목업으로 돌려 보는 도우미는 `shared/testing/renderScreen.ts`(테스트 전용, 앱은 불러오지 않음).
- F2b(4.3.2)로 만든 것: `starter/F2bInviteById/`(`F2bInviteById.tsx` 주소 값으로 흐름 고르기, `FindFlow.tsx` s1 찾기와 보내기, `WaitFlow.tsx` s2, s3 다시 읽기와 거두기, `S1FindById`, `S2WaitInvite`, `.dialogs.tsx` a1, a1b, a2~a5 와 「보냈는지 모름」(흐름마다 창 하나), `hooks/inviteForm.ts` 칸 규칙과 실패 나누기, 주소 값 읽기, `hooks/inviteStage.ts` 상태 → 구역, 남은 시간. 둘 다 테스트), `inviteFlow.test.ts` 실제 화면을 목업으로 돌림). 구역은 3개지만 흐름이 둘이라 폴더로 나눴다. F2c 와 같이 쓰려고 `shared/parts/NonFaceCard.tsx`(비대면 연파랑 카드), `shared/parts/ConnectedCard.tsx`(연결됨 판, F2b s3).
- F2c(4.3.3)로 만든 것: `joiner/F2cOpenInvite/`(`F2cOpenInvite.tsx` 로그인했는지 보고 흐름 고르기, `LoginFlow.tsx` s1, s1b, `OpenFlow.tsx` s2, s3 다시 읽기와 받기, 거절, `S1LoginFirst`, `S2ConfirmInvite`, `InviteMessage` 불러오는 중과 없는 약속, `.dialogs.tsx` a1~a4 와 a0(창 하나), `hooks/openStage.ts` 초대 조회와 상세 → 구역 순수 함수와 테스트, `hooks/openSession.ts` 열 때의 로그인 상태(토큰을 못 지운 세션, 가입을 덜 마친 세션), `openFlow.test.ts` 실제 화면을 목업으로 돌림). 같이 쓰려고 `shared/parts/MyAccountRow.tsx`(내 주계좌 줄, F2a s4, F2d s2 에서 옮김), `shared/useLastShown.ts`(닫히는 동안 알림창 글 붙잡기, F2b 에서 옮김), `PeerConfirmCard` 의 연파랑 `tone` 과 「내 역할」 줄.
- F2a 는 피그마 12.10 틀(판 머리줄 `StepCard header`, 하단 고정 영역 = `Page footer`, 대면 금색, 비대면 연파랑)로 그린다. 색과 크기는 `design-tokens.md` 7-2절.
- F2c 구역: s1 로그인 전 안내, s1b 로그인하고 초대 열기, s2 초대 확인, s3 연결됨(기능명세 F-CTR-08). 초대는 링크가 없고 카카오톡과 알림함으로만 온다(API-CTR-04, 1차에는 휴대폰 푸시 없음). 로그인 전에는 API를 부르지 않는다(API-CTR-12). 보낸 사람 이름 일부는 카카오톡 글에만 있어 화면에는 아직 없다(`src/api/MISSING.md`).

### 4-4. 협상 `negotiate/` (주인 진성민)

| 피그마 | 화면 | 쪽 | 파일 | 알림창 |
|---|---|---|---|---|
| F3a | 먼저 제안, 역제안 받음 | borrower | `negotiate/borrower/F3aPropose/` (큰 화면) | a1, a2, a2b, a3, a3b, a4~a9 |
| F3b | 제안 받고 답함, 역제안 | lender | `negotiate/lender/F3bRespond/` (큰 화면) | a1~a10 |
| F3c | 협상 종료, 내가 끝냄 | shared (거절했거나 답하지 않은 사람) | `negotiate/shared/F3cIEnded.tsx` | - |
| F3d | 협상 종료, 상대 쪽 | shared (이유를 적지 않을 때) | `negotiate/shared/F3dPeerEnded.tsx` | - |
| F3e | 협상 기록 | shared | `negotiate/shared/F3eHistory.tsx` | a1 |
| F3f | 협상 종료, 이유별 | shared | `negotiate/shared/F3fEndedReason.tsx`, s3 는 `F3fWithdrawn.tsx` | - |

- 12.07 결정: 빌리는 사람이 먼저 제안, 빌려주는 사람이 역제안(5번까지). 피그마 F3a(하린님이 도윤님에게 먼저 제안)와 같다.
- F3c, F3d, F3f는 역할이 아니라 **끝난 이유와 누가 끝냈는지**로 고른다(`shared/hooks/endedView.ts`). 빌린 사람(F3a a5)도 빌려준 사람(F3b a3)도 거절할 수 있고, 거절한 사람은 F3c, 거절당한 사람은 F3f를 본다.
- F3c의 r3 상태 화면(12.10)은 같은 파일 안 상태로 처리한다. r2(서명 전 그만둠)와 F3d의 d2(상대가 24시간 답하지 않음), d3는 12.16 F3f 그림이 있어 F3f로 그린다. d2 글은 답을 기다리던 제안이 없었을 때만 F3d로 남는다.
- 조건 카드(금액, 회차, 날짜)는 F3a, F3b가 같이 쓴다 → `negotiate/shared/parts/OfferTiles.tsx`(처음 이름 `TermsCard`, 4.3.5에서 타일 여러 개로 나눠 이 이름으로 만듦).
- F3a, F3b 본화면은 디자인이 끝났고 알림창은 아직 손보는 중이다. 알림창 번호는 피그마가 바뀌면 따라간다.
- F3a, F3b(4.3.5, 4.3.6)로 만든 것: 주소 파일은 `shared/NegotiateRoute.tsx`(상세로 F3a, F3b, 끝남, 다른 주소를 고름) 하나를 부른다. `borrower/F3aPropose/`(`F3aPropose.tsx` 구역 고르기와 띠, `S1Write`(s1, 거둔 뒤 다시 쓰기), `S2Sent`(s2, s5 글만 다름), `S3Received`, `S4Counter`, `.dialogs.tsx` a1~a9 + 역제안 다 씀, 5번 넘김), `lender/F3bRespond/`(`S1Received`(s1, s4), `S2Counter`(s2, 거둔 뒤 다시 쓰기), `S3CounterSent`, `.dialogs.tsx` a1~a10 + 5번 넘김). 구역 파일의 모양은 화면 `.styles.ts` 하나를 같이 쓴다.
- 같이 쓰는 것 `shared/`: `hooks/useNegotiateFlow.ts`(띠, 서명으로, 끝남, 요청과 실패 알림창. 그리는 중 판정은 `hooks/negotiateFlowRules.ts`: 보낸 제안 붙잡기, 끝났을 때 알림창 하나만, 확인창이 연 때의 제안과 같은지), `hooks/useOfferDialog.ts`(확인창을 제안에 묶기), `hooks/negotiateStage.ts`(상세 → write, sent, received, waiting 구역, 다시 읽기 간격, 띠 규칙. 연결 공통 `connect/shared/arrival.ts` 를 씀), `hooks/offerForm.ts`(조건 쓰기 칸 상태, 다시 쓸 때 채울 조건 `refillTerms`), `hooks/termsDiff.ts`(직전 제안과 바뀐 칸), `hooks/negotiateText.ts`(알림창 글), `hooks/negotiateErrors.ts`(실패 나누기). 순수 함수는 모두 node 테스트가 있다. `parts/OfferTiles.tsx`(남은 시간, 협상 횟수, 보낸 말, 값 줄, 바뀐 칸, 회차 목록, 보낸 제안 요약. 4-4 표의 `TermsCard` 자리), `parts/NegotiatePlates.tsx`(받은 제안, 보낸 제안, 기다림 판), `parts/OfferForm.tsx`(빌릴 돈, 기한 달력, 회차 수, 회차 고치기), `parts/WriteOffer.tsx`(쓰기 구역 전체), `parts/MessageField.tsx`(보낼 말), `parts/UnreadNotice.tsx`(요청 뒤 다시 읽지 못함).
- F3f(4.3.12)로 만든 것: 진입 파일 `shared/F3fEndedReason.tsx` 는 F3c, F3d 와 같은 틀에 이유 타일과 끝난 때 줄을 더한 것이다. s1 내 제안에 상대가 24시간 답하지 않음, s2 역제안 5번 넘김(이유 타일 없음), 상대가 거절, 상대가 연결 끊음, 내가 「모르는 사람이에요」로 끊음, 내가 서명 전에 그만둠(진행바 3 서명). 피그마 변형 「하린님이 그만뒀어요」는 만들지 않고 F3d d1 로 보인다. s3 역제안 거둠은 끝난 것이 아니라 협상 화면 안 구역 `shared/F3fWithdrawn.tsx` 이고, F3a, F3b 의 쓰기 구역 앞에 나온다(보일지는 `hooks/negotiateStage.ts` `withdrawnByMe`). 행 타일 그림은 `shared/parts/NegotiateIcons.tsx`, 실제 화면을 목업으로 돌리는 테스트는 `shared/endedScreen.test.ts`.
- F3c, F3d(4.3.7, 4.3.8)로 만든 것: 진입 파일 `shared/F3cIEnded.tsx`, `shared/F3dPeerEnded.tsx` 는 같은 틀 `shared/parts/EndedFrame.tsx`(12.16 머리 말풍선, 확인 타일, 지우는 날, 「마지막 조건 보기 ›」, 「홈으로」)를 쓰고, 글과 어느 파일인지는 `shared/hooks/endedView.ts` 표(끝난 이유 × 누가, node 테스트)가 고른다(사용자 12.17 결정 4). 화면을 열어 둔 채 지우는 때가 되면 바로 바뀌게 하는 시계는 F3e 와 같이 쓰는 `shared/hooks/usePurgeNow.ts` 다. F3c = r1 내가 거절, r3 상대 제안에 내가 24시간 답하지 않음. F3d = d1 상대의 안전 멈춤과 서명 전 그만둠(이유 숨김. 그만둠만 이유를 보이면 안전 멈춤을 짐작할 수 있어 둘이 똑같이 보임, 기능명세 F-CTR-15, API v0.6.46 부터 서버도 상대에게 둘 다 `QUIT` 으로 줌), d2 24시간이 지났는데 답을 기다리던 제안이 없었을 때(첫 제안 전, 거둔 뒤, 합의를 푼 뒤. 누구인지 적지 않음). 그 밖의 이유는 F3f(아래). 내 안전 멈춤은 `sign`(F4b, F4m)으로 보낸다.
- F3e(4.3.11)로 만든 것: 진입 파일 `shared/F3eHistory.tsx`(상세와 기록 읽기, 다른 단계면 맞는 주소로, a1), 대화 판과 마지막 조건 카드 `shared/parts/HistoryTalk.tsx`, 글과 줄 규칙 `shared/hooks/historyView.ts`(node 테스트). 피그마가 대화 모양이라 `OfferTiles` 대신 따로 둔다. 끝난 협상(F3c, F3d, F3f 에서)과 맺은 약속(F4n 에서)은 계약 상태로 고른다. F4n 의 「협상 기록 ›」는 4.4.10 에서 이 주소로 잇는다.
- 역제안 쓰는 중(F3a s4, F3b s2)은 주소가 아니라 화면 안 상태다. 협상 횟수는 서버 `counterRemaining` 을 그대로 「N번 남음」으로 보인다(피그마 「1 / 5」, 「역제안 보내기 3/5」 대신, 사용자 12.17 결정 1).

### 4-5. 서명 `sign/` (주인 진성민)

| 피그마 | 화면 | 쪽 | 파일 | 알림창 |
|---|---|---|---|---|
| F4a | 서명 전 안전 확인 (질문 3개, 앱이 확인한 것, 알아둘 것) | lender | `sign/lender/F4aSafetyCheck.tsx` (본문은 `sign/shared/SafetyCheck/`) | a1, a2 |
| F4b | 안전 확인 멈춤, 협상을 끝냈어요와 도움받을 곳 | lender | `sign/lender/F4bSafetyStop.tsx` | - |
| F4c | 요약본, 원문 읽고 서명 (대면, 비대면), 상대 서명 기다림과 체결(대면) | lender | `sign/lender/F4cReadAndSign/` (본문은 `sign/shared/ReadAndSign/`) | a1~a3, 서명 저장 실패 |
| F4h | 안전 확인, 요약본, 원문, 서명 (7구역) | borrower | `sign/borrower/F4hSafetyToSign/` (본문은 F4a, F4c 와 같은 shared) | a1~a4 |
| F4m | 안전 확인 멈춤, 도움받을 곳 | borrower | `sign/borrower/F4mSafetyStop.tsx` | - |
| F4e | 서명 진행 (비대면), 상대 서명 기다림 | lender | `sign/lender/F4eSignProgress.tsx` | a1 |
| F4n | 차용증 보기 (서명본) | shared | `sign/shared/F4nDocument/` (큰 화면) | a1 |

- 빌린 사람은 안전 확인부터 서명, 상대 서명 기다림까지가 **한 흐름(F4h)** 이고 바로 F4i(돈 받기)로 간다. 빌려준 사람은 **대면과 비대면 모두 안전 확인(F4a) → 원문 읽고 서명(F4c, 본인인증 포함)** 이다. 그 뒤 대면은 F4c s3(상대 서명 기다림)과 s4(체결), 비대면은 **F4e에서 상대 서명을 기다리고** 송금(F4f)으로 간다. F4e는 「내 서명을 마쳤어요」에서 시작하므로 원문 읽기와 서명은 늘 F4c에서 한다(12.12 피그마 연결 고침, F4c 제목 「대면, 비대면」).
- F4a는 12.15에 새 모양이 됐다(본문 1848:1650). s1~s3 질문 3개, s4 앱이 확인한 것, s5 서명 전에 알아둘 것. s3의 「앱이 확인한 것 ›」, 「알아둘 것 3가지 ›」 링크가 s4, s5로 간다. 수달은 없다.
- F4b는 12.15에 새 모양이 됐다(본문 1856:2007). 수달, 두 줄 제목 「서명을 멈추고 협상을 끝냈어요」, 「하린님에게는 이유를 알리지 않아요」, 경찰 112와 금융감독원 1332 번호 행, 「홈으로」. 법률 조항 자리는 뺐다. F4m도 12.15에 같은 모양이 됐다(본문 1878:1453, 상대 이름만 다름).
- F4a, F4b(4.4.1, 4.4.2)로 만든 것: 주소 파일은 `shared/SignRoute.tsx` 하나를 부른다(상세로 F4a, F4b, F4c, F4e, F4h, F4m, 다른 주소를 고름). `shared/SafetyCheck/`(s1~s5 한 긴 화면. `lender/F4aSafetyCheck.tsx` 가 질문과 글을 넘김), `lender/F4bSafetyStop.tsx`, (4.4.3(1/2, PR #75) 에서 `lender/F4cPlaceholder.tsx` 를 지우고 `lender/F4cReadAndSign/` 로 바꿈. 4.4.6 에서 본문을 `shared/ReadAndSign/ReadAndSign.tsx` 로 옮김: s1 요약, s2 원문, 서명 전 「약속 취소」. a2 글은 F4a 것을 씀. 4.4.3(2/2) 에서 s2 손서명과 필수 체크(`shared/parts/SignPlate.tsx`, 손서명칸 `src/ui/sign/SignaturePad.tsx`), s5 본인 확인(같은 파일, 판은 `shared/parts/SignSteps.tsx` `VerifyPlate`), 서명 저장 흐름 `shared/hooks/useSignSubmit.ts`(판단은 `signSubmit.ts`, 화면이 사라질 때 연 인증 창 닫기는 `identityWindowHold.ts`), `shared/ReadAndSign/SignWait.tsx` s3 상대 서명 기다림, `F4cSigned.tsx` s4 체결(판은 `SignSteps.tsx` `SignWaitBody`, `SignDonePlate`. F4e 가 같은 판을 씀), `shared/parts/SignDialogs.tsx` 멈춤, 약속 취소, 다시 협상, 본인 확인 알림창, `shared/parts/SignSaveFailed.tsx` 서명 저장 실패(F4h 도 씀), 서명 기록 글 `src/domain/signRecord.ts`, multipart 본문 `src/lib/multipart.ts` 를 더함. 원문과 지문은 `shared/hooks/useOriginalDocument.ts`, `originalState.ts`, 요약은 `shared/parts/SummaryCard.tsx`, 원문 종이는 `src/ui/sign/SignDocument.tsx`, 원문 표기는 `src/domain/originalPaper.ts`, 지문 계산은 `src/lib/sha256.ts`). 같이 쓰는 것 `shared/`: `hooks/signStage.ts`(상세 → 화면, 다시 읽기 간격, 넘길 곳), `hooks/useSafetyFlow.ts`(고른 답, 알림창, 요청과 실패 안내), `hooks/signErrors.ts`, `parts/SafetyQuestionPlate.tsx`(질문 판), `parts/SafetyFacts.tsx`(앱이 확인한 것, 알아둘 것), `parts/SafetyStopBody.tsx`, `parts/PeerEnded.tsx`(서명 단계를 보는 도중 상대가 끝냄, `SignRoute` 가 띄움), `parts/SignIcons.tsx`. 질문 문장과 답 규칙은 `src/domain/safetyQuestions.ts`. 
- F4e(4.4.4)로 만든 것: `lender/F4eSignProgress.tsx` 가 `lender/F4cReadAndSign/F4cSigned.tsx`(s3 기다림, s4 체결)에 앱바 제목 「서명 진행」, a1 글, 늦은 취소 안내를 넘긴다. a1 글은 F4h a2(s6)와 같아 `shared/parts/SignDialogs.tsx` `cancelAfterSignCopy` 를 같이 쓴다. 시험은 `lender/F4eSignProgress.test.ts`.
- F4h(4.4.6)로 만든 것: `borrower/F4hSafetyToSign/`(`F4hSafetyToSign.tsx` 가 구역마다 `shared/SafetyCheck`, `shared/ReadAndSign` 에 빌리는 사람의 질문과 글을 넘김, `.copy.ts` a1, 서명 전 a2 글), `shared/hooks/repayPlanText.ts`(질문 3 아래 갚는 일정 한 줄), `shared/signScreen.ts`(서명 화면들이 같이 받는 값), 시험 도우미 `shared/testing/signing.ts`.
- F4m(4.4.9)으로 만든 것: `borrower/F4mSafetyStop.tsx`(틀만. 본문은 F4b 와 같은 `shared/parts/SafetyStopBody.tsx`), 시험 `borrower/F4mSafetyStop.test.ts`. `SignRoute` 가 상세의 내 역할로 F4b 와 F4m 을 고른다.
- F4n(4.4.10)으로 만든 것: `shared/F4nDocument/`(`F4nDocument.tsx` 차용증 보기, `F4nPdfViewer.tsx` 뷰어 s4, `.dialogs.tsx` a1 과 내려받기 실패, 아직 서명 전), `parts/PaperCard.tsx`, `parts/RecordCard.tsx`, `parts/PaperButton.tsx`, `hooks/signedPdf.ts`(받는 순서), `useSignedPaper`, `usePaperPdf`, `useSavePaper`, 글 `src/domain/signedPaper.ts`, 앱 안 PDF `src/ui/PdfView.tsx`(iOS, `.android.tsx`, `.web.tsx`), 안드로이드 임시 파일 `src/lib/pdfTempFile.android.ts`(시작은 `app/_layout.tsx`), 파일로 넘기기 `src/lib/pdfFile.ts`. 「송금 기록 ›」 줄은 F4o(4.4.11)로 간다. 보는 사이 송금이 도착하거나 돌아오면 다시 읽는다. 새 차용증(7n, 4.6.12)도 이 폴더를 이어 쓴다: 읽기, 내려받기, 볼 수 없음은 `F4nDocument.tsx` 가 맡고 모양만 `change/shared/R7nNewDocument.tsx`.
- 같이 쓰는 조각: 요약본 카드 `sign/shared/parts/SummaryCard.tsx`, 멈춤 화면 본문 `sign/shared/parts/SafetyStopBody.tsx`(F4b, F4m). 원문과 서명칸은 이미 정해진 `ui/sign/SignDocument`.

### 4-6. 대여 송금 `fund/` (주인 진성민)

| 피그마 | 화면 | 쪽 | 파일 | 알림창 |
|---|---|---|---|---|
| F4f | 대여 송금 | lender | `fund/lender/F4fSendMoney/` (큰 화면) | a1~a13 (a4, a9 없음) |
| F4o | 송금 기록 | shared | `fund/shared/F4oTransferLog.tsx` | - |
| F4i | 돈 받기, 송금 기다림 | borrower | `fund/borrower/F4iWaitMoney.tsx`(s3 차용증은 `borrower/parts/WaitPaper`) | a1~a6, a9 |
| F4j | 돈 받았어요 | borrower | `fund/borrower/F4jMoneyReceived.tsx` | - |

- F4f 알림창 a11 「확인하고 있어요」(12.12), a12 「은행 연결이 잠시 안 돼요」(PIN 직후), a13 「보내는 계좌와 받는 계좌가 같아요」(송금 결과 실패로 옴)가 더해졌다(12.15). a9는 12.12에 지웠다(자동 취소). a3 의 「점검 끝나면 알려 주기」는 1차에서 뺐다(12.22, API-TR-07).
- F4o는 송금 내역 조회(API-TR-06)가 당사자 기준이라 두 사람이 다 볼 수 있게 `shared/`에 둔다(12.12 리뷰 제안). 빌린 사람 쪽 글자는 3-3절.

### 4-7. 약속 상세 `contract/` (주인 탁유진)

| 피그마 | 화면 | 쪽 | 파일 | 알림창 |
|---|---|---|---|---|
| F5a | 받을 약속 상세와 영수증 | lender | `contract/lender/F5aLenderDetail.tsx` | - |
| F5c | 갚을 약속 상세 | borrower | `contract/borrower/F5cBorrowerDetail.tsx` | a1, a2 |

- 같이 쓰는 조각(`contract/shared/parts/`, 12.21 4.5.1): `PeerHeader`(약속 카드: 이름 알약 또는 연체 알약, 남은 돈, 회차 막대, 작은 상태 알약), `InstallmentLedger`(회차 원장), `NextDueTile`(다음 받을 날, 다음에 갚을 날), `StateTile`(노란 상태 타일 「확인 중」, 「변경 요청 중」, 연체의 갚을 날과 답), `LinkTile`(차용증, 상환 일정 도우미), `DetailPlate`(판 하나로 묶음). 흰 타일 면은 `tile.styles.ts`. 화면이 보일 때마다 회차나 날짜 알림을 새로 읽는 훅 `contract/shared/hooks/useRereadOnFocus.ts` 는 연체 화면(F8b, F8d)도 같이 쓴다. 날짜 알림을 못 읽었을 때의 「다시 불러오기」 타일은 `done/shared/parts/ClosedParts` 의 `RetryTile`.
- 들어옴(F5b, F6e, 4.5.2)도 이 조각을 쓴다: `PeerHeader` 에 막대 아래 글(`barNotes`)과 끝난 약속의 「완납」 알약, `NextDueTile` 에 아래 한 줄(`note`), `LinkTile` 은 영수증 줄로, `DetailFallback` 은 빈 틀 `frame="moneyIn"`(판 둘). 약속 카드 읽기 도구 글은 `shared/peerHeaderLabel.ts`(숨긴 막대 아래 글을 막대 순서대로 넣음, 7칸 이상이면 뺌, 테스트 있음). 막대 아래 글을 칸 폭에 맞추는 규칙(7칸 이상이면 뺌, 회차와 금액 사이에서만 줄바꿈, 9 까지 줄임)은 `src/domain/barNotes.ts`(테스트 있음), 그리기는 `src/ui/InstallmentBar`. 들어옴 값 훅은 시험용 부품 `repay/lender/hooks/testing/MoneyInProbe`(화면처럼 약속을 읽어 훅을 부름)로 돌려 보는 테스트(`useMoneyInData.test.ts`: 들어올 때 회차 새로 읽기, 본문 코드 없는 403, 404, 500, 완납 기다리기)가 있다.
- 좁은 화면(폭 320 등)에서 잘리면 안 되는 한 줄 글은 `parts/FitText`(배율 셈 `fitScale.ts`, 테스트 있음)로 그린다: 약속 카드 큰 금액(`PeerHeader`), 문서 번호(`LinkTile code`, 「L-20261119-0042-2」, 「R-20270228-0002」). 칸이 모자랄 때만 글자를 줄이고 390 폭은 피그마 크기 그대로다. 회차 원장 날짜 줄과 `LinkTile` 설명 줄은 낱말 사이에서만 줄을 바꾼다(`textWrap`).
- 화면 고르기는 `contract/shared/ContractDetailRoute.tsx`, 빈 틀과 a1, a2 는 `contract/shared/DetailFallback.tsx`(영수증도 같이 씀), 값은 `contract/shared/hooks/useDetailData.ts`, 가는 곳은 `useDetailLinks.ts`.
- F5c 아래 고정 버튼 둘과 못 누르는 이유 글은 `borrower/parts/BorrowerFooter`(갚기 확인 중이면 가운데 한 줄, 아니면 갚기 이유는 오른쪽 버튼 위). F5c s2(도우미 켜기 동의), s3(기억한 답)는 같은 화면 안 구역이다(`borrower/parts/HelperConsent`, `HelperMemory`). s3 은 도우미 줄 아래 「기억한 답 ›」(도우미가 켜져 있을 때만)로 열고, 주소 값 `section=memory` 로도 열린다(`/contract/42?section=memory`). s3 「고치기」는 `borrower/parts/MemoryEditSheet`(「1208 프론트」에 없는 창, 피그마 「성미니 작업실~」 2647:65, 모양은 7j s2 보낼 말 시트, 틀은 `helper/shared/parts/BottomSheet`)를 연다. 알림창 a3, a4 는 `F5cBorrowerDetail.dialogs.tsx`. 갚기 버튼 글은 늘 한 줄이고 좁은 화면(360, 375)이나 긴 금액이면 글자만 줄인다(`Button` 의 `renderLabel` + `shared/parts/FitText`, 배율 셈 `shared/fitScale.ts`, 테스트 있음. 약속 카드 큰 금액과 문서 번호도 같은 부품, 4.5.2 들어옴에서 가져옴). s3 은 이 약속 상대(빌려준 사람)의 기억한 답만 보인다(`domain/contractDetail` `peerMemories`). 지우기 대기열(요청마다 실패 처리, 이미 지워진 답, 도우미를 끄면 취소)은 `borrower/hooks/memoryDeleteQueue.ts`(테스트 있음), 훅은 `useMemoryDelete`(s3 구역이나 화면을 떠나면 바로 보냄, 시험용 부품 `hooks/testing/MemoryDeleteProbe` 로 돌려 보는 테스트 있음). 상세 다시 읽기(갚기 확인 중 5초, 확인 뒤 영수증 번호 기다림 3초 10번)는 `shared/hooks/detailPoll.ts`(테스트 있음). 영수증 번호가 오거나 한도에 닿거나 읽기가 실패하면 기다리던 회차를 놓아 같은 화면에서 이어 낸 다음 회차도 기다리고, 한도 뒤 늦게 온 번호도 문서 목록을 한 번 다시 읽는다(`receiptWaitOver`, `receiptArrived`, 시험용 부품 `hooks/testing/DetailProbe` 로 돌려 보는 테스트 있음). 볼 수 없음(403, 404)이면 예전 값이 있어도 a2 를 먼저 그린다(`src/domain/cannotSee.ts`, `RoleRoute`, `useDetailData` 의 `blocked`).
- F5a s2~s4는 회차별 영수증 예시다. 앱에서는 영수증 주소(`/contract/[id]/receipt/[no]`, F6f 와 같은 화면)로 연다. 그래서 F5a 파일은 s1 만 그린다. 빌려준 사람 영수증은 피그마 F5a 대로 앱바 「받을 약속」에 말풍선이 없고, 갚은 사람(F6f)만 앱바 「영수증」과 말풍선이 있다(12.21 결정).
- 연체 날짜 빨강: 빌려준 사람(F5a b1)은 막대, 「다음 받을 날」, 회차 원장 세 곳, 빌린 사람도 세 곳(12.20 F6g b2 피그마, `LATE_DATE_RED_IN_TILES`). 「지남」은 회색. 12.19 F5c b2 의 막대 날짜만 빨강(12.21 결정)은 F6g b2 로 바꿨다.
- 약속 상세와 영수증은 알림이나 주소로 바로 들어와도 앱바 뒤로 버튼이 있다. 돌아갈 곳이 없으면 상세는 홈, 영수증은 그 약속 상세로 간다. 알림함에서 연 영수증, 협상 종료, 안전 확인 멈춤(`?from=inbox`)은 알림함으로 간다(뒤의 둘은 `src/lib/useInboxBack.ts`). 도우미(F5d, 7j, 7k, 7l)도 `?from=inbox` 면 「닫기」와 앱바 뒤로가 알림함이다(같은 하단 탭 묶음이라 `F5dHelper` 가 주소로 옮긴다).

### 4-8. 갚기, 들어옴, 영수증 `repay/` (주인 탁유진)

| 피그마 | 화면 | 쪽 | 파일 | 알림창 |
|---|---|---|---|---|
| F6a + F6g | 앱으로 갚기 (회차 하나) | borrower | `repay/borrower/F6aRepay/` (큰 화면) | a1~a9 |
| F6b | 한 번에 갚기 | borrower | `repay/borrower/F6aRepay/` (F6a 와 같은 화면, 글만 다른 갈래) | a1~a10 |
| F5b + F6e | 갚은 돈 들어옴, 회차 다 받음 | lender | `repay/lender/F5bMoneyIn.tsx` | a1, a2(`DetailFallback`) |
| F6f | 영수증 | shared | `repay/shared/F6fReceipt.tsx` | a1, a2(`DetailFallback`), a3 |

- 영수증은 F5a(빌려준 사람)와 F6f(빌린 사람)에서 다 연다 → shared. 주소 `/contract/[id]/receipt/[no]`, `no` 는 회차 이름(「1」, 「2-1」). 그 회차 영수증은 문서 목록(API-DOC-02)에서 찾고, 목록에 아직 없으면 그 회차의 영수증 번호(`receiptDocumentId`, 대체된 회차는 빼고)로 문서(API-DOC-03)를 바로 읽는다(`receiptGate.ts` `receiptIdOf`, `receiptFound`). 캐시 목록에 없으면 문서 목록과 회차 목록을 한 번씩 다시 읽고(인터넷이 끊기면 a1), 그래도 없고 그 약속에 있는 회차면 알림창 「아직 영수증이 없어요」(피그마에 없는 화면, 12-21 사용자 결정 가안 글, a3 과 함께 `F6fReceipt.dialogs.tsx`). 회차 이름이 없거나 그 약속에 없는 회차(대체된 회차 포함)인 잘못된 주소는 a2. 무엇을 그릴지 고르는 규칙은 `shared/receiptGate.ts`(테스트 있음), 화면을 목업으로 돌려 보는 테스트는 `shared/F6fReceipt.test.ts`. 「PDF 저장」을 누른 뒤 여는 순서(웹은 누른 때 새 창 먼저, 막히면 a3)는 `hooks/receiptPdfOpen.ts`(테스트 있음), 토스트 「영수증 PDF를 열었어요」.
- F6a와 F6b의 「보낼 돈 확인」 카드는 `repay/shared/parts/SendSummary.tsx`.
- 영수증 본문(번호, 금액, 표, 갚은 뒤 남은 돈)은 F5a s2~s4, F6a s6, F6g s6, F6f가 같이 쓴다 → `repay/shared/parts/ReceiptCard.tsx`(12.21 4.5.1). 1차 영수증에는 이자, 지연손해금, 원금 줄과 계좌가 없다(12.20 결정). 「PDF 저장」은 카드 밖 아래 고정 버튼이고 `repay/shared/hooks/useReceiptPdf.ts` 가 맡는다: PDF 를 만드는 중(`GENERATING`)이면 흐린 「PDF 만드는 중」(12.18 F5a b4)으로 3초마다 10번까지 다시 읽고(`usePdfMaking.ts`, 끝난 약속 문서도 같이 씀. 주소를 받은 때를 재는 `usePdfReceived.ts`, 여는 사이 약속을 볼 수 없게 됐는지 지켜보는 `watchDenied.ts` 도 같이 씀. 멈추면 버튼이 풀리고 누르면 다시 읽음), 다 되면 받은 주소를 연다(1차, 실제 저장 방식은 팀 확인, `src/api/MISSING.md`).
- F5b, F6e 들어옴(4.5.2)은 화면 하나다. 주소 `/contract/[id]/received` 의 화면 고르기(빌린 사람, 상환 전 약속은 약속 상세로)까지 `F5bMoneyIn.tsx` 에 있다. 값은 `repay/lender/hooks/useMoneyInData.ts`(이번에 받은 회차, 영수증 찾기, 영수증을 기다리는 3초 다시 읽기), 글과 고르기는 `src/domain/moneyIn.ts`(테스트 있음), 「이번에 받은 돈」 카드는 `repay/lender/parts/MoneyInCard.tsx`. 금액 묶음과 표 줄은 영수증 카드와 같아 `repay/shared/parts/ReceiptBody.tsx`(`ReceiptAmount`, `ReceiptRows`)로 빼서 `ReceiptCard` 와 같이 쓴다. 피그마 F6e 구역 2(영수증)는 따로 그리지 않고 「영수증 보기 ›」로 F6f 화면을 연다.
- 알림창 추가: F6a, F6g는 a8 「보내는 계좌와 받는 계좌가 같아요」, a9 「은행 연결이 잠시 안 돼요」(12.15). a7 「확인하고 있어요」는 12.20 판에서 알림창이 아니라 화면이다(`A7Checking.tsx`). F6b(12.20 판)는 F6a 와 같은 a1~a9 에 a10 「이미 다 갚은 약속이에요」가 더 있다. 알림창은 PIN 직후에 뜬다. 「확인」 뒤에 가는 구역은 12.20 판 화살표대로 s2(a5 만 s1)이고 F6b 도 같다. a10 은 「끝난 약속 보기」 → F9e, 「홈으로」 → 홈.
- F6b 한 번에 갚기(11번 묶음)는 따로 파일을 만들지 않고 F6a 화면(`repay/borrower/F6aRepay/`, 같은 주소 `/contract/[id]/repay`)이 그린다. 살아 있는(대체되지 않은) 회차가 하나인 약속이면 한 번에 갚는 약속이다(`domain/contractDetail.ts` `isOneShot`, 서버 회차 목록으로 판단). 단계, 요청번호, 결과 모름 처리, 시도 기억은 F6a 와 같고 다른 곳은 글(`domain/repay.ts`, `domain/contractDetail.ts` 의 oneShot 갈래), s4 의 「약속 끝」 판과 「홈으로」(뒤로도 홈), a10(INSTALLMENT_NOT_PAYABLE 이 오면 약속을 다시 읽어 완납이면 a10, 아니면 공통 알림창), s5 는 F6f 영수증 화면이 「완납 영수증」과 「끝난 약속 보기」로 그린다. 약속 상세 F5c(s1, b1, b2)도 같은 갈래 글을 쓴다. F9e 로 가는 길(`/contract/[id]/done`)은 홈을 거쳐 연다(`useDetailLinks.ts` `goDone`).
- F6a, F6g 앱으로 갚기(10번 묶음)는 화면 하나다(`repay/borrower/F6aRepay/`): `F6aRepay.tsx`(주소 `/contract/[id]/repay` 의 역할 고르기와 단계별로 그릴 것), `hooks/useRepayFlow.ts`(단계, 보내기 잠금, 결과 확인, 알림창 닫은 뒤 갈 곳), `S2Confirm.tsx`(s2), s3 은 F1i 부품, `A7Checking.tsx`(a7 화면), `S4Done.tsx`(s4), `F6aRepay.dialogs.tsx`(알림창), 조각 `parts/CheckingSteps`(a7 세로 단계), `parts/SentMoneyCard`(s4 「이번에 보낸 돈」, `ReceiptBody` 를 씀), `parts/NextTurnTile`(「다음은 3회차」), 모양은 `F6aRepay.styles.ts` 와 조각별 `.styles.ts`. 보내기와 결과 확인 순서는 `src/domain/repayFlow.ts`, 글은 `src/domain/repay.ts`(둘 다 테스트 있음), 끝나지 않은 갚기 시도(요청번호, 답을 기다리는 보내기 수, 다시 보내기를 썼는지, 송금 번호, 끝났는지, 승인 토큰은 넣지 않음)는 화면을 떠나도 남게 `src/store/repayAttempts.ts` 메모리에 둔다(다시 들어오면 a7 에서 조회로만 따라감, PR #69), 화면을 목업으로 돌려 보는 테스트는 `F6aRepay.test.ts`. 알림창은 5-3절 「A번호 + 뜻」 하나씩이 아니라 `RepayAlertSheet` 하나가 알림 종류(a3, a4, a5, a6, a8, a9, a10, 공통. a10 은 F6b 만)로 글을 고른다: 모두 「제목, 본문, 확인」 같은 모양이고, 피그마에 없는 막힘을 공통 알림창 하나로 모으기로 해서(12-21 사용자 결정) 글은 `domain/repay.ts` `repayAlertText` 한 곳에 둔다. 목업은 `api/mock/fixtures/repayStory.ts`(이야기 약속 1046~1052, 갚기 처리, 테스트 있음).

### 4-9. 연체 `overdue/` (주인 탁유진)

| 피그마 | 화면 | 쪽 | 파일 | 알림창 |
|---|---|---|---|---|
| F8b | 연체 안내, 사정 알리기 | borrower | `overdue/borrower/F8bOverdueNotice/` (큰 화면: 구역 `S1Notice` ~ `S4Sent`, `B2Cleared`, `hooks/useNotifySend.ts`) | a1 확인, a2 보내기 실패, a3 불러오지 못함(`DetailFallback`) |
| F8d | 사정 알림 받기 | lender | `overdue/lender/F8dReasonReceived.tsx` (+ `.dialogs.tsx`, `parts/`) | a1 거절 확인, a2 답 보내기 실패, a3 불러오지 못함(`DetailFallback`) |

- 주소 `/contract/[id]/overdue` 의 역할 고르기는 `overdue/OverdueScreen.tsx`. 두 화면이 같이 쓰는 부품(알림 조각, 작은 연체 알약, 큰 날짜 타일, 정보 줄, 보낸 말 상자)과 가는 곳은 `overdue/shared/`. 상태 b1~b4(F8b), b1~b3(F8d)는 docs/frontend.md 「연체 화면(F8b, F8d) 기준」. 결과를 확인하지 못한 날짜 알림 보내기(보내기 전 알림 번호, 보낸 값)는 화면을 떠나도 남게 `src/store/overdueNoteAttempts.ts` 메모리에 둔다(PR #81).

### 4-10. 완납, 끝난 약속 `done/` (주인 탁유진)

| 피그마 | 화면 | 쪽 | 파일 |
|---|---|---|---|
| F9c 구역 1 | 완납 (모두 받았어요) | lender | `done/lender/F9cPaidOffLender.tsx` |
| F9c 구역 2 | 완납 (다 갚았어요) | borrower | `done/borrower/F9cPaidOffBorrower.tsx` |
| F9d | 끝난 약속 목록 | shared | `done/shared/F9dClosedList.tsx` (+ `.styles.ts`, `parts/DateBox`) |
| F9e | 끝난 약속 상세 | shared | `done/shared/F9eClosedDetail.tsx` |

- 같이 쓰는 조각: `done/shared/parts/PaidOffCertificate.tsx`(완납 확인서와 거래 내역 증명서 미리보기), `parts/PaidOffPlates.tsx`(F9c 요약 판, 확인서 판, 증명서 판), `parts/ClosedCard.tsx`(끝난 약속 카드), `parts/DocumentRows.tsx`(문서 줄과 「보기 ›」), `parts/EndedRecord.tsx`(취소, 협상 종료 띠와 기록 타일), `parts/ClosedParts.tsx`(아래 고정 버튼, 글자 버튼, 흰 PDF 버튼 52 와 묶음, 기다림 타일, 문서 읽는 중과 읽지 못함 타일, 글 + 「다시 불러오기」 타일 `RetryTile`, 아래 안내 글), `parts/DateBox.tsx`(F9d 흰 51 날짜 칸과 아이디 찾기 칸, 공통 Field 와 모양이 달라 따로 둠). 알림창은 `done/shared/F9Closed.dialogs.tsx`(PDF 저장, 받기 실패), 불러오는 중과 불러오지 못함, 볼 수 없음은 `done/shared/ClosedFallback.tsx`.
- 주소 `/contract/[id]/done` 의 화면 고르기는 `done/shared/DoneRoute.tsx`(13번). 주소 값 `view=paid` 이고 약속이 완납(`COMPLETED`)이고 살아 있는 회차가 2개 이상이면 F9c(역할로 lender, borrower), 아니면 F9e. 진행 중인 약속은 약속 상세로(연 뒤 약속을 한 번 새로 읽은 다음에만. 완납 약속의 안 낸 회차가 남은 옛 캐시로도 그리지 않고 새로 읽는다), 연결 단계에서 끊긴 약속(`CONNECT_*`, `INVITE_*`)은 홈으로 보낸다(`domain/closed.ts` `doneScreen`). F9d 주소는 `/(tabs)/me/closed`.
- 화면 동작: `done/shared/hooks/useClosedData`(약속, 회차, 문서 목록과 두 사람 이름, 아이디), `usePaidOffDocs`(완납 확인서, 증명서 읽기와 미리보기 값), `useSeenRead`(볼 수 없음이 온 읽기는 새로 성공할 때까지 옛 내용을 감춤. 약속, 회차, 문서 목록, 두 문서가 같이 씀. 차용증 보기 F4n 도 약속, 문서 목록, 차용증에 씀), `useClosedPdf`(확인서, 증명서 PDF 열기와 만드는 중, 실패), `useSignedPdf`(차용증 판 PDF 열기, API-DOC-01), `useClosedLinks`(가는 곳), `useClosedDevState`(개발 모드 목업 상황 고르기와 캐시 비우기, 주소 파일이 씀). 화면을 목업으로 돌려 보는 테스트는 `DoneRoute.test.ts`(화면 모습, PDF), `donePdfGuard.test.ts`(열면 안 되는 PDF 주소), `doneWaiting.test.ts`(늦게 오는 문서와 영수증), `donePreviewReread.test.ts`(확인서, 증명서 다시 읽기), `doneReread.test.ts`(약속, 회차, 문서 목록 다시 읽기)로 나눠 동시에 돌리고(같이 쓰는 준비 코드는 `testing/doneScreen.ts`), `hooks/useClosedDevState.test.ts`. 끝난 약속 목록을 화면이 보일 때마다 새로 읽는 훅은 `hooks/useRereadClosedLists`(F9d, F10a 가 같이 씀). 글과 계산은 `src/domain/closed.ts`.
- F9e는 s1 완납한 약속, s2 취소된 약속, b1 한 번에 갚은 약속, b2 협상 종료(원문을 지움)다(12.20 판 2370:52). 문서 줄은 문서 목록 조회(API-DOC-02)에 있는 것만 그린다(차용증 원문, 예전 차용증, 완납 확인서, 거래 내역 증명서). 완납 확인서와 증명서 「보기 ›」는 그 자리에서 미리보기를 펼치고(피그마 메모 「F9c s2, s3 문서 모양」), 차용증 「보기 ›」는 그 판 PDF 를 연다(b3 뷰어는 아직 없음, `src/api/MISSING.md` 「끝난 약속」).
- 완납 뒤 영수증, 완납 확인서, 거래 내역 증명서는 F9c 와 끝난 약속 상세에서 받는다(기능명세 F-TR-11, F-TR-24). 끝난 약속에서 연 영수증(`receipt/[no]?from=paid|closed`)은 뒤로(앱바, 안드로이드, 불러오는 중에도)와 오른쪽 버튼이 연 화면으로 돌아간다. 빈 틀의 앱바 뒤로는 `DetailFallback` 의 선택 값 `onBack`(없으면 홈).

### 4-11. 갚는 중 변경 `change/` (주인 진성민)

| 피그마 | 화면 | 쪽 | 파일 | 알림창 |
|---|---|---|---|---|
| 7a | 변경 요청 보내기 | borrower | `change/borrower/R7aSendRequest/` (큰 화면: `S1Edit`, `S2Confirm`, 보낸 뒤 `R7aWaiting`) | a1~a6 |
| 7c | 거절 결과와 다시 제안 | borrower | `change/borrower/R7cRejected.tsx` | a1~a3 |
| 7h | 날짜 미뤄 주기, 나눠 받기 제안 받기 | borrower | `change/borrower/R7hOfferReceived/` (흐름은 `change/shared/respond/`) | a1~a4 |
| 7o | 회차 직접 고치기 | borrower | `change/borrower/R7oEditInstallments.tsx` | a1, a2 |
| 7b | 받은 변경 제안에 답하기 | lender | `change/lender/R7bRespond/` (흐름은 `change/shared/respond/RespondChange.tsx`: `S1Proposal`, `S2Reason`) | a1, a3~a7 |
| 7e | 다시 온 제안 받기 | lender | `change/lender/R7eResent/` (흐름은 `change/shared/respond/`) | a1~a3 |
| 7f | 조건 바꿔 주기 요청 | lender | `change/lender/R7fOffer.tsx` (고치기와 확인은 `R7aSendRequest/`) | a1~a5 |
| 7p | 빌려준 사람이 일정 바꿔 주기 | lender | `change/lender/R7pLenderChange/` (큰 화면) | a1~a4 |
| 7d | 변경 완료 | shared | `change/shared/R7dChanged.tsx` (s2 약속 문서 `R7dPapers.tsx`) | - |
| 7n | 새 차용증 보기 | shared | `change/shared/R7nNewDocument.tsx` | a1 |

- 피그마 7d, 7n 제목은 「변경 합의서」지만 화면 글자는 이미 「새 차용증」이다(기능명세 v0.15부터 합의서 없음). 코드 이름도 `NewDocument`.
- 바뀌기 전 / 후 회차 비교 카드는 `change/shared/parts/BeforeAfter.tsx`(7a, 7b, 7d, 7e, 7h, 7n).
- 7a와 7b는 12.12에 새 차용증 서명 구역이 늘었다(7a s4b 원문 읽기, s4c 본인인증과 서명 / 7b s3b 원문 읽기, s3c 본인인증과 서명). 7b는 구역 5개라 큰 화면이다.
- 7a~7f, 7h 는 12.16 판으로 만들었다(4.6.1~4.6.7). 받은 제안 셋(7b, 7e, 7h)은 두 역할이 같은 규칙이라 `change/shared/respond/` 의 흐름을 같이 쓰고, 7f 는 7a 의 화면을 쓴다. 7p(4.6.14)는 `R7pLenderChange.tsx`(기다림과 서명), `R7pRejected.tsx`(거절 결과), `SentHead.tsx` 이고, 보낸 뒤의 규칙은 7a 의 `R7aWaiting.tsx` 와 함께 `change/shared/hooks/useSentChange.ts` 를 쓴다. 보내는 쪽 갈래는 `change/borrower/SendChangeRoute.tsx`, 받는 쪽 갈래는 7m 과 같이 쓰는 `change/shared/ReceivedChangeRoute.tsx`. 읽기, 답, 서명은 7m 의 훅(`useReceivedData`, `useReceivedAnswer`, `useChangeSign`)과 `SignNewPaper`, 셈과 글은 `src/domain/changeRequest.ts`(테스트 있음). 7o(4.6.13)는 `R7oEditInstallments.tsx` 이고 7a 화면(7f 도 같은 화면) 안에서 열린다. 셈과 글은 `src/domain/directEdit.ts`(테스트 있음), 날짜와 금액 칸은 7a 와 같이 `change/shared/parts/EditBoxes.tsx`. 7n(4.6.12)의 셈은 `src/domain/changedPapers.ts`. 자세한 기준은 [연동 가이드](frontend.md) 「갚는 중 변경(7a~7f, 7h, 7p) 기준」, 「회차 직접 고치기(7o) 기준」, 「새 차용증 보기(7n) 기준」.

### 4-12. 도우미 `helper/` (주인 탁유진)

| 피그마 | 화면 | 쪽 | 파일 | 알림창 |
|---|---|---|---|---|
| F5d | 상환 일정 도우미 | borrower | `helper/borrower/F5dHelper/` (큰 화면, s1~s5 와 상태 b1~b8, b11~b13. 약속 하나일 때) | a1~a12 |
| 7j | 상환 일정 조정안 보내기 (묶음 조정) | borrower | `helper/borrower/R7jBundleSend/` (큰 화면, 구역 3개: s1, s2 보낼 말 시트, s6 다른 안 시트) | a1~a7 |
| 7k | 묶음 조정 진행 상황 | borrower | `helper/borrower/R7kBundleProgress/` (구역 3개) | a1~a4, a6 |
| 7l | 묶음 조정이 취소됨 | borrower | `helper/borrower/R7lBundleCanceled/` (구역 3개) | - |
| 7m | 묶음 조정 요청 받기 | lender | `helper/lender/R7mBundleReceived/` (큰 화면: `S1Request`, `S1Signed`, `S2RejectSheet`, `SignNewPaper` 안의 `S4Paper`. s4b, s4c 는 `helper/shared/parts/PaperRead`, `PaperVerify`) | a1~a8 |
| - | 묶음 서명(피그마 그림 없음, 7k 메모) | borrower | `helper/borrower/BatchSign/` (`BatchList` 장 목록, `BatchRead` 원문 한 장, 본인 확인은 `helper/shared/parts/PaperVerify`) | 7m, 7k 의 글을 같이 씀 |

- 도우미는 빌린 사람 기능이다(기능명세 F-AI-01). 빌린 약속이 없는 사람이 탭을 누르면 F5d b3 「도우미가 챙길 약속이 없어요」(`F5dHelper/B3Empty.tsx`, 12.22 피그마 b3. 따로 두려던 `helper/shared/HelperEmpty.tsx` 는 만들지 않음).
- F5d 는 12.22 판(2444:71)으로 만들었다(15번 묶음). 화면은 `S1Pick`~`S5Sent`, `B1Consent`, `B2Fine`, `B3Empty`, `B8Sign`, 알림창은 `F5dHelper.dialogs.tsx`, 읽기와 요청은 `hooks/useHelperData`, `useHelperActions`, 들어온 주소 값은 `hooks/useHelperEntry`. 화면 고르기와 글은 `src/domain/helper.ts`(테스트 있음). 자세한 기준은 [연동 가이드](frontend.md) 「도우미 화면(F5d) 기준」.
- 7j, 7k, 7l 은 12.16 판(1258:43296, 1258:43809, 1258:44258)으로 만들었다(17번 묶음). 새 주소는 없고 `/(tabs)/helper` 안에서 `F5dHelper.tsx` 가 고른다. 약속이 두 개 이상이면 늘 이 셋이고, F5d 의 b9, b10 은 앱에 없다(12.24 결정). 같이 쓰는 것은 `helper/borrower/parts/`(`BundlePage` 앱바 틀과 머리 말풍선, `bundleDialogCopy` 알림창 글)와 7m 도 쓰는 `helper/shared/parts/`(`BundleParts` 사람 알약과 상태 칩, 회차 줄기, `BottomSheet` 아래 시트), 글과 상태는 `src/domain/helperBundle.ts`(테스트 있음), 하단 탭 숨기기는 `src/ui/tabBarHidden.ts`. 자세한 기준은 [연동 가이드](frontend.md) 「묶음 조정(7j, 7k, 7l) 기준」.
- 7m 은 12.16 판(1258:13851)으로 만들었다(18번 묶음). 주소는 7b 와 같은 `/contract/[id]/change/review` 이고 `change/shared/ReceivedChangeRoute.tsx` 가 요청의 `batchId` 로 7m 과 7b 를 고른다. 화면 고르기와 글은 `src/domain/bundleReceived.ts`(테스트 있음), 읽기와 요청은 `hooks/useReceivedData`, `useReceivedAnswer`, 원문은 `helper/shared/hooks/useChangePaper`, 서명은 `helper/lender/R7mBundleReceived/hooks/useChangeSign`(속은 `helper/shared/hooks/usePaperSign`). 7a 와 7b 도 `parts/ReceivedParts.tsx` 의 화면 틀과 위 훅, `SignNewPaper` 를 같이 쓴다. 자세한 기준은 [연동 가이드](frontend.md) 「묶음 조정 요청 받기(7m) 기준」.
- 묶음 서명은 27번에서 만들었다. 주소 `/change-batch/[batchId]/sign`. 읽기는 `hooks/useBatchSignData`, 서명은 7m 과 같이 쓰는 `helper/shared/hooks/usePaperSign`, 판단과 글은 `src/domain/bundleSign.ts`(테스트 있음). 자세한 기준은 [연동 가이드](frontend.md) 「묶음 서명(27번) 기준」.
- F5d 도우미는 만든다. 근거: 기능명세 v0.25 F-AI-01~05 포함(필수), WBS 4.5.4. 정해지지 않은 것은 미정 사항 F-AI-01~04.
- 7j~7m 묶음 조정은 만든다. 12.15 오후에 9절(지금 만들지 않음)에서 이 표로 옮겼다. 근거: F-AI-06 포함, 2순위, API-CTR-34~37 확정, WBS 4.6.8~4.6.11에 있음. 미정 사항 F-AI-06(묶음 번호, 기한)만 남음 → 01-07 전에 정함.
- `helper/` 주인은 탁유진이다(7j~7m 포함). 12.22 조정: AI 화면은 탁유진이 디자인과 구현을 모두 맡기로 했다(12.15 조정에서는 진성민). WBS 4.5.4(F5d)와 4.6.8~4.6.11(7j~7m) 담당 칸도 12.22 에 탁유진으로 맞췄다. 구역 수와 알림창은 피그마 「1208 프론트」 12.12 상태 기준.

### 4-13. 내 정보 `me/` (주인 탁유진)

| 피그마 | 화면 | 파일 | 알림창 | 새 판 |
|---|---|---|---|---|
| F10a | 내 정보 | `me/F10aMe.tsx` | - | 1649:29 |
| F10b | 계좌 관리 (계좌 등록 API-TR-11, 12.18) | `me/F10bAccount.tsx` | a1, a2 | 1649:140, a2 2194:624 |
| F10c | 카카오 연결 (끊기 없음) | `me/F10cKakao.tsx` | a1, a2 | 1649:408 |
| F10d | 비밀번호 바꾸기 | `me/F10dPassword.tsx` | a1 | 1649:674 |
| F10f | 회원 탈퇴 | `me/F10fWithdraw/` (큰 화면) | a1, a2 | 1649:1149 |
| F10g | PIN 바꾸기 | `me/F10gPin.tsx` (+ `.dialogs`, `.styles`) | a1, a2 는 F1i 것을 씀, a2 쓸 수 없는 번호, a3 서로 다름 | 1681:435 |
| F10h | 알림 설정 (켜기, 끄기만) | `me/F10hNotifications.tsx` | - | - |

- **F10b 계좌 등록 단계 (명세 v0.6.35, 12.18 백엔드 요청으로 12.16 「등록 없음」 결정을 바꿈):** 「주계좌 바꾸기」 → 계좌 등록(API-TR-11 `purpose=CHANGE`) → s2 새 계좌(API-USR-06 `purpose=CHANGE`, 새 계좌는 등록 뒤에만 생김) → a1 「주계좌를 바꿀까요?」 → API-USR-07. 등록 응답에 `authorizeUrl` 이 없으면(MOCK) 바로 s2, 있으면(TESTBED) 금융결제원 화면과 API-TR-12 결과 받기(`lib/testbedRegistration.ts`, P7 에서 채움). 등록 실패는 a2 「계좌를 등록하지 못했어요 / 다시 시도해 주세요」 뒤 s1 에 머문다(피그마 a2 2194:624, 12.18 진성민님이 더함, 모양은 F1c 알림창과 같음). a2 는 503, 500, 네트워크 오류, 시간 초과, 결과 FAILED, TESTBED 인데 `authorizeUrl` 없음, 400(코드만 로그)일 때. 401 은 로그인으로, `SESSION_REPLACED` 는 로그인 첫 화면 a2 로(`domain/me.ts` `registerFailure`). 이때 보낸 세션의 토큰을 지우고(지웠으면 불러온 값, 캐시도), 이동이 끝날 때까지 버튼을 잠가 둔다(`me/hooks/registerSession.ts`). 보낸 뒤 로그아웃하거나 다른 계정으로 로그인했으면 그 세션은 이미 제 화면에 있으므로 성공, 실패, 401 어느 결과로도 화면, 토큰, 값을 건드리지 않는다. 등록 뒤 새 계좌 목록을 다 읽을 때까지 「주계좌 바꾸기」를 잠근다(PR #39 코드레빗). 금융결제원 화면을 그냥 닫으면 알림창 없이 그 자리. 후보가 없으면 s2 에 「바꿀 수 있는 다른 본인 계좌가 없어요」 한 줄(12.17 결정). PIN 은 묻지 않는다.
- **12.17 만듦(2번 묶음, 탁유진):** F10a, F10b, F10c 와 화면 안 조각 `me/parts/`(`MePlate`, `MenuRow`, `ProfileCard`, `AccountCard`, `MeIcons`), 글 고르기 `src/domain/me.ts`, 카카오 인증 받기 `src/lib/kakao.ts`(실제 SDK 는 4.1.8 에서 붙였고 서버가 `accessToken` 을 받을 때까지 꺼 둠). 「상환 알림」은 F10a 줄 안 스위치(API-NTF-05, 06). 로그아웃은 확인 창 「로그아웃할까요?」 뒤 API-USR-13. 세부 화면(F10b, F10c 등)에서는 하단 탭을 숨긴다(`ui/tabBarVisibility.ts`).
- **12.23 만듦(14번 묶음, 탁유진):** F10h. F10a 「상환 알림」 줄은 `me/parts/AlertRow`, 켜고 끄기는 두 화면이 `me/hooks/useRepaymentAlert` 하나로, 알림 날 그림은 `me/parts/AlertDays`.
- **12.17 만듦(4번 묶음, 탁유진):** F10d, F10f. 두 화면이 같은 「지금 비밀번호 확인」(API-USR-24)을 `me/hooks/usePasswordCheck.ts` 로 같이 쓰고, 비밀번호 칸은 `me/parts/PasswordInput`, 초록 체크 한 줄은 `me/parts/OkLine`. 규칙 셈과 탈퇴 단계는 `src/domain/accountManage.ts`. F10f 는 큰 화면이라 폴더(`F10fWithdraw.tsx` 가 단계를 고르고 `S1Guide`~`S4Done`, 알림창 `F10fWithdraw.dialogs.tsx`, 조각 `parts/BlockingRow`, `parts/ConsentCheck`). 규칙 알약은 F1h 부품(`auth/F1hFindAccount/parts/PasswordRules`)을 가져다 쓰고 F10d 모양은 `look="solid"` 로 고른다(같은 주인, 같은 규칙이라 복사하지 않음). 피그마에 맞추려고 공통 부품에 작은 선택값을 더했다: `BubbleHeader` `otterSide`, `Field` `right`, `Marks` `EyeMark`(주인 진성민, PR 에 적음).
- F10e 휴대폰 번호 바꾸기는 9절(지금 만들지 않음)에 적었다.

---

## 5. 화면 하나 안의 구성

피그마 「읽는 법」: 한 흐름 = 세로로 긴 화면 하나. 왼쪽 초록 글자 s1, s2 … = 구역. 버튼을 누르면 다음 구역으로 자동 스크롤. 오른쪽 = 알림창 a1, a2 ….

### 5-1. 작은 화면 (구역 1~3개) = 파일 2~3개
```
repay/lender/
  F5bMoneyIn.tsx            화면 (구역을 위에서 아래로)
  F5bMoneyIn.styles.ts      모양
```

### 5-2. 큰 화면 (구역 4개 이상, 또는 알림창 10개 넘음, 표에 「큰 화면」) = 폴더 하나
```
repay/borrower/F6aRepay/
  F6aRepay.tsx              구역을 순서대로 붙이기만 함 (주소 파일이 이걸 불러옴)
  F6aRepay.styles.ts
  F6aRepay.dialogs.tsx      알림창 a1~a9
  S1Installment.tsx         피그마 s1 구역
  S1Installment.styles.ts
  S2Confirm.tsx             피그마 s2 구역
  S2Confirm.styles.ts
  S3Result.tsx              피그마 s3 구역
  S3Result.styles.ts
```
- 폴더 안 대표 파일 이름은 폴더 이름과 같게(`F6aRepay/F6aRepay.tsx`). `index.tsx`로 하지 않는다. 검색하면 이름이 바로 보인다.
- 구역 수는 피그마 긴 화면의 구역 라벨(s1, s2, s3b …)로 센다. 같은 모양의 예시 구역(F1m 약관 종류, F5a 회차별 영수증)은 하나로 센다.
- 이 기준으로 큰 화면인 것: F1b, F1j, F2aShowQr, F2b(흐름 둘), F2c, F2d, F3a, F3b, F4a, F4c, F4f(알림창), F4h, F4n, F5d, F6a, F8b, F10f, 7a, 7b, 7e, 7h, 7j, 7m, 7p. 4절 표에도 모두 적었다.

### 5-3. 알림창 파일
```tsx
// F6aRepay.dialogs.tsx
// 모양은 ui/Sheet 하나로. 이 파일에는 문구와 버튼만 쓴다.
export function A1InsufficientBalance(props: DialogProps) { … }
export function A2DailyLimit(props: DialogProps) { … }
```
- 이름: `A번호` + 뜻(영어). 피그마 번호와 같게 해서, 번호가 비어 있으면(예: a4 없음) 코드도 비운다.

### 5-4. 파일 맨 위 한 줄
```tsx
// F6a 앱으로 갚기, 피그마 1208 프론트 1258:8508, 빌린 사람 화면, 주인 탁유진
```
- 큰 화면의 구역 파일은 `// F6a s2 보낼 돈 확인` 처럼 구역 번호까지.
- 가운데 점 기호는 쓰지 않는다(팀 규칙). 쉼표로 나눈다.

---

## 6. 이름 짓는 규칙

| 무엇 | 규칙 | 예 |
|---|---|---|
| 기능 폴더 | 영어 소문자 한 단어 | `repay`, `change` |
| 역할 폴더 | `lender` `borrower` `shared` (연결만 `starter` `joiner`) | |
| F 화면 | `F번호` + 뜻(영어, 대문자 시작) | `F5aLenderDetail` |
| ⑦ 화면 | `R7번호` + 뜻 (숫자로 시작하는 이름은 못 씀, R = 갚는 중) | `R7aSendRequest` |
| 구역 | `S번호` + 뜻 | `S2Confirm` |
| 알림창 | `A번호` + 뜻 | `A1InsufficientBalance` |
| 모양 파일 | 화면 이름 + `.styles.ts`, 안에서 `export const styles` | `F5aLenderDetail.styles.ts` |
| 알림창 파일 | 화면 이름 + `.dialogs.tsx` | `F6aRepay.dialogs.tsx` |
| 같이 쓰는 조각 | 뜻만 (번호 없음), `shared/parts/` | `InstallmentLedger` |
| 화면 동작 | `use` + 뜻, `hooks/` | `useRepayFlow` |
| 내보내기 | 이름 붙은 내보내기(`export function`). 기본 내보내기는 `app/` 주소 파일만 | |

---

## 7. 데이터, 상태, 문구는 어디에

### 7-1. 서버 데이터 = `src/api/<영역>.ts`
- 지금 있는 `src/api/contract.ts` 모양을 그대로 따른다: 함수(`getContract`) + 키(`contractKeys`) + 훅(`useContract`) + 목업 분기. 목업 데이터는 `src/api/mock/fixtures/<영역>.ts`.
- 경로와 응답 모양은 API 명세서 초안 v0.6.15를 따른다(`/api/v1` 아래, 번호 API-USR, API-CTR, API-DOC, API-TR, API-NTF, API-AI).
- 파일과 주인(README):

| 파일 | 주인 | 지금 |
|---|---|---|
| `client.ts`, `contract.ts` | 진성민 | 있음. `client.ts` 의 토큰 만료 뒤 다시 보내기는 탁유진(4.1.4) |
| `connect.ts` | 진성민 | 있음(#13). 연결 API-CTR-04~14 |
| `connectRefresh.ts` | 진성민 | 있음(#13). 연결 훅이 요청을 마친 뒤 다시 읽을 것과 받거나 거절한 초대 표시 |
| `user.ts` | 진성민 | getMe(API-USR-19), 주계좌 후보와 바꾸기(API-USR-06, 07), 카카오 연동(API-USR-15). 06, 07, 15 는 12.17 내 정보 묶음에서 탁유진이 더함 |
| `repay.ts` | 탁유진 | 홈 금액 요약 getSummary, useHomeData(API-TR-01, 12.16), 갚기 repayInstallment(API-TR-04), 송금 상태 getTransfer(API-TR-05), 개발 목업 갚기 결과 고르기 setRepayDevState(12.21 10번). 서버에 아직 없어 목업 |
| `auth.ts`(+ `findLoginIdStep.ts`), `account.ts`(계좌 등록 API-TR-11, API-TR-12 포함), `notice.ts` | 탁유진 | auth.ts 는 로그인과 로그아웃(API-USR-13, 12.17), notice.ts 는 알림 설정(API-NTF-05, 06, 12.17)만 있음. account.ts 는 계좌 등록 시작(API-TR-11, 12.18)만 있음(API-TR-12 는 서버가 받아 앱 딥링크로 돌려보내므로 앱이 부르지 않음) |
| `pin.ts` | 탁유진 | 있음(12.19). PIN 확인 API-USR-09, 다시 정하기 10, 바꾸기 23 과 훅 |
| `document.ts`(차용증과 영수증 문서 API-DOC-01~04) | 진성민 | 있음(4.5.1 탁유진이 DOC-02, 03 먼저, 4.4.3 에서 DOC-01 서명 전 원문) |
| `negotiate.ts` | 진성민 | 있음(4.3.5). 협상 API-CTR-15~19 와 훅 |
| `assistant.ts`(도우미 API-AI) | 탁유진 | 있음(4.5.3 약속 상세 F5c s2, s3 에서 탁유진이 먼저 만듦). 12.22 조정으로 주인도 탁유진. 도우미 실행 API-AI-03~08 은 15번 F5d 에서 더함. 서버에 아직 없어 목업 |
| `change.ts`(갚는 중 변경 API-CTR-29, 30, 33, 34, 35, 37) | 진성민 | 15번 F5d 가 쓰는 만큼 탁유진이 먼저 만듦(보내기, 거두기, 이력, 묶음). 답하기와 서명은 18번(7m)과 4.6.1~4.6.3(7a, 7b, 7c)에서 더함. 서버에 아직 없어 목업 |
| `fund.ts` | 진성민 | 있음(4.4.5). 대여 송금 API-CTR-23, 요청 번호로 결과 API-TR-13, 송금 전 취소 API-CTR-24~27 |

- 차용증과 영수증 문서(API-DOC-01~04)는 서명(진성민)과 영수증, 끝난 약속(탁유진)이 같이 쓴다. 파일은 `document.ts` 하나, 주인은 진성민(12.15 조정).
- 기능 폴더 안에서 `fetch`, `request`를 부르지 않는다. 늘 `src/api`의 훅을 쓴다.

### 7-2. 화면 동작 = `features/<기능>/hooks/`
- 「지금 몇 번째 구역인지」, 「입력값」, 「버튼 잠금」처럼 그 화면에서만 쓰는 상태.
- 예: `repay/borrower/F6aRepay/hooks/useRepayFlow.ts` (구역 이동, 보내기 중 잠금, 결과 모르면 조회로 넘어가기).
- 구역 자동 스크롤은 모든 화면이 같이 쓰므로 `src/ui/useStepScroll.ts` 하나.

### 7-3. 역할에 따라 바뀌는 글자 = `src/ui/roleText.ts`
```ts
// 보는 사람 기준 낱말. 화면마다 따로 쓰지 않는다 (12.21 4.5.1 에서 만듦, 약속 상세와 영수증 낱말을 더함)
export const roleText = {
  lender: { money: '받을 돈', day: '받는 날', done: '다 받았어요', peerAction: '갚았어요', next: '다음 받을 날', account: '받는 곳', ... },
  borrower: { money: '갚을 돈', day: '갚는 날', done: '다 갚았어요', peerAction: '받았어요', next: '다음에 갚을 날', account: '보내는 곳', ... },
} as const satisfies Record<Role, Record<string, string>>;
```
- 화면 고유 문장(「하린님에게서 1번째로 10만원 들어왔어요」)은 화면 파일에 그대로 쓴다. 따로 문구 파일로 빼지 않는다(피그마와 대조하기 쉽게).

### 7-4. 계산 = `src/domain/`
- 회차 나누기, 합계 확인 같은 계산은 지금 있는 `schedule.ts`처럼 `src/domain/`에. 화면 파일 안에 계산 함수를 두지 않는다.
- 단, 금액, 상태, 남은 횟수처럼 **서버가 주는 값은 앱이 계산하지 않는다**(AGENTS.md).

### 7-5. 테스트
- 지금 `npm test`는 `src/**/*.test.ts`(TypeScript 파일)만 돈다. 화면(`.tsx`) 테스트 도구는 아직 없다.
- 그래서 테스트는 **계산(`domain`), 서버 호출(`api`), 목업 데이터(`api/mock/fixtures`)** 옆에 `이름.test.ts`로 둔다. React Native를 불러오지 않는 훅의 순수 함수만 `hooks` 옆에, `lib`의 순수 파일(`session.ts`, `webSessionStorage.ts`, `oneAtATime.ts`)만 `lib` 옆에 둘 수 있다.
- node 테스트는 `@/` 별칭을 못 읽는다. 테스트하는 파일과 테스트 파일은 **상대 경로 + `.ts` 확장자**로 불러온다(지금 `schedule.ts`가 `../types/index.ts`로 쓰는 것처럼).
- 화면은 PR에 피그마 그림과 웹 목업 그림을 나란히 붙여 확인한다(CONTRIBUTING).

---

## 8. 같이 쓰는 부품 `src/ui/`

주인은 진성민이다(4-0절, 12.15 조정). 부품을 쓰다가 고칠 곳이 생기면 다른 멤버가 고치고 진성민이 검토한다. 4.1.2(#16)로 `Page`, `RoundBackButton`, `StepProgress`, `StepCard`, `Button`, `Sheet`, `toast`(+`ToastHost`), `Card`, `Row`(+`RowPill`), `NoticeBar`, `Field`, `Avatar`, `ProfilePill`, `Segmented`, `Otter`, `ContextBand`, `InfoPill`, `CountdownRow`, `Highlight`, `Choice`, `InstallmentList`, `SumRow`가 있다. 4.3.1(#21, 진성민)로 `BubbleHeader`를 더했다. 12.16 0번 묶음(탁유진)으로 `PinPad`, `PinDots`(+`usePinInput`), `Toggle`, `AccountChip`을, 1번 묶음(홈, 탁유진)으로 `StatusPill`, `MoneyTile`, `TabBar`(+`TabIcon`), `roleColors`, `Toggle size="sm"`을 더했다. 나머지는 아직 없다. props는 [frontend.md](frontend.md) 「공통 부품」 표에 있다.

12.15 1차 묶음(4.1.2, #16). 이후 화면(F2~F7) 작업에서 계속 바뀔 수 있음. 바뀌면 이 표와 갤러리(`/dev/ui`, `src/dev/UiGallery.tsx`)를 같이 고친다.

### 8-1. 부품 목록
모두 `이름.tsx` + `이름.styles.ts` 짝. 피그마에서 여러 섹션에 반복되는 것만 골랐다.

| 부품 | 피그마에서 | 쓰는 곳 |
|---|---|---|
| `Page` | 위 뒤로 버튼 + 제목 + 진행바 자리 (+ 아래 고정 영역, 선택) | 탭 아닌 모든 화면 |
| `StepCard` | 판 = 구역 하나. 12.15 결은 머리줄(「1 / 5」) 없음, 옛 머리줄은 `header`로만. `header.index` 가 없으면 배지 없이 이름만(12.19 F5b 「받은 돈」, 4.5.2) | 거의 모든 흐름 화면 |
| `BottomBar` | 「하단 고정 영역 (구역 N)」. 12.15 결은 주 버튼을 판 아래 흐름에 두어 따로 만들지 않고 `Page footer`로 대신한다 | 만들지 않음 |
| `NoticeBar` | 도착 띠: 어두운 띠 + 「바로 보기 ›」 (12.15 추가) | 상대 행동이 도착한 화면(F2a, F3, F4h) |
| `Button` | 큰 주 버튼, 흰 버튼, 글자 버튼 (`kind`로 고름) | 전부 |
| `RoundBackButton` | 원형 뒤로 | `Page` 안 |
| `Sheet` | 알림창 (ConfirmSheet) | 모든 `.dialogs.tsx` |
| `toast` | 어두운 띠 두 줄 토스트, 되돌리기와 「PDF 보기」 (F7b a6, F7d). 그리는 곳 `ToastHost` | 내 정보 결과, 거절 보냄, PDF 준비 등 |
| `PinPad` | PIN 숫자판, 숫자 섞기, 5번 틀리면 잠김. 12.10 판은 점(`PinDots`)이 카드 안, 숫자판(`PinPad`)이 화면 맨 아래라 나눴고 입력 상태는 `usePinInput` 하나(12.16). `PinSheet` 는 만들지 않는다: F1i 12.10 은 알림창이 아닌 화면이라 `auth/F1iConfirmPin/` 부품으로 만들었다(12.19) | 송금, 갚기, PIN 바꾸기 |
| `BubbleHeader` | 머리 말풍선: 수달 + 말풍선(첫 줄 설명 / 사람 / 없음 + 큰 문장, 자동 높이). 옛 12.10 틀과 12.16 새 머리를 속성으로 고름. `accent` 로 큰 문장 안 한 곳을 올리브로(F5b 금액, 4.5.2), `otterCrop` 으로 수달을 칸에 맞춰 잘라 그림(F5b 지갑 수달, 4.5.2) | F2a s1, 새 머리 화면 |
| `Otter` `{pose, place}` | 수달 자리, 말풍선 없음. 큰 문장 오른쪽에서 판 윗선에 걸침, 또는 끝 화면 가운데. 포즈 35개, 그림 파일은 `assets/otter` 32장(목록은 `src/ui/README.md`) | 입력 화면, 끝 화면 |
| `Avatar` | 이름 첫 글자 원 32, 36, 44 | 사람 알약, 맥락 띠, 서명 줄 |
| `ProfilePill` | 이름 첫 글자 원 + 이름 알약 + 옆 Jua 문장 | 협상, 서명, 변경(입력 화면 맥락) |
| `ContextBand` | 맥락 띠: 폭 전체 띠 + 이름 원 44 + 이름 + 한 줄 + 태그 (F4a) | 판단 화면(F4a, F4f, F4h) |
| `InfoPill` | 정보 알약 「변경 3번 남음」 (F7a, F7b) | 7번 |
| `Segmented` | 고르기 탭 「나는 빌려줘요 / 나는 빌려요」 | F2a, 7a |
| `CountdownRow` | 남은 시간 행 「23시간 55분 남았어요」 | F4f, F4i, 7번, F2a QR |
| `Highlight` | 형광 밑줄 | F4a, F4f, F4h |
| `InstallmentList` | 회차마다 칸, 노랑 줄기, 「둘로 나눠요」, 회색 글자 「냈어요」, 거절된 안 회색 줄기와 줄 그은 금액. F3a, F3b 는 받은 제안 회차 목록만 협상 안 `OfferTiles` 로 그리고 이 부품은 쓰지 않음 | F4c, F4j, 7번 |
| `SumRow` | 합계 줄 「남은 돈 / ✓ 그대로예요 / 20만 원」. F3a 합계는 `InstallmentEditor` 안 한 줄로 그림 | 7번 |
| `InstallmentEditor` | 회차 고치기 타일: 회차별 금액(눌러서 고침) + 합계 한 줄 + 「초기화」, 잠근 회차. `src/ui/InstallmentEditor.tsx`(12.17 4.3.5). 7o 는 회차마다 날짜도 고쳐 쓰지 않는다 | F3a s1, s4, F3b s2 |
| `CountStepper` | 수 고르기 줄 「몇 번에 나눠 갚을까요 / − 3회 +」. `src/ui/CountStepper.tsx`(12.17 4.3.5) | F3a s1, s4, F3b s2 |
| `DateSheet` | 날짜 고르기 알림창(앱 안 달력, 달 계산 `calendarMonth.ts`). `src/ui/DateSheet.tsx`(12.17 4.3.5, 결정 2) | F3a, F3b 갚을 기한, 7o |
| `StatusPill` | 「연체 \| 12일」「상환 중 \| D-17」「서명 대기」 두 칸 또는 한 칸 알약(12.10 F1f, 12.16) | 홈 카드, 상세 |
| `MoneyTile` | 받을 돈(파랑) / 갚을 돈(살구) 타일(12.10 F1f, 12.16) | 홈, 캘린더, 상세 |
| `Money` | 「30만원」 표기, 영수증은 아래 작게 「100,000원」 | 전부 |
| `InstallmentBar` | 회차 막대 (낸 것 초록, 이번 차례 노랑 테두리, 날짜 위). `{bars, notes?}`(값은 `domain/contractDetail` `detailBars`, 막대 아래 글 `notes` 는 들어옴 F5b, F6e 는 나눈 회차가 있을 때만 `domain/moneyIn` `splitBarNotes`, 빌린 사람 약속 상세 F5c 와 갚기 s4 는 늘 `installmentBarNotes`). 홈 카드 막대는 홈 안(`ContractCard`)에 따로 그렸다(12.16). 12.21 4.5.1, `notes` 는 4.5.2 | 상세, 갚기, 들어옴 |
| `AccountChip` | 「내 주계좌」 칩. 돈이 들어가는 쪽은 짙은 칩(12.10 F1i, 12.16) | 송금, 갚기, 내 정보 |
| `StepProgress` | 위 「1 연결 2 협상 3 서명 4 송금」 | 연결부터 송금까지 |
| `TabBar` | 하단 4탭 v2, 화면 위에 떠 있는 판. 아이콘은 `TabIcons.tsx`. 탭 화면은 `useTabBarSpace()` 만큼 아래를 비움(12.10 F1f, 12.16) | `app/(tabs)/_layout.tsx` |
| `Empty` | 빈 목록 (「아직 약속이 없어요」) | 홈, 알림함, 끝난 약속 |
| `LoadingScreen`, `ErrorScreen` | 불러오는 중, 실패 | 전부 |
| `Card`, `Row`, `Badge`, `Note`, `Field`, `Choice`, `Toggle` | 흰 타일, 행 타일 안 줄, 배지, 노랑 안내 상자, 입력칸, 고르기 칩, 켜기 끄기(`Toggle` 은 12.10 F10a, 12.16). `Badge` 는 12.21 4.5.1: 28 높이 알약 「영수증 ›」「이번 차례」「예정」「보기 ›」, `{label, tone?:'soft'\|'due'\|'quiet'\|'white', onPress?}` | 전부 |
| `DashedLine` | 가로 점선 1.5 #E2E4D4(회차 원장, 영수증 표 줄 사이). 12.21 4.5.1 | 상세, 영수증 |
| `RoleRoute` | 역할 고르기 (3-1절). 12.21 4.5.1 | 역할 주소 파일 전부 |
| `useStepScroll` | 다음 구역으로 자동 스크롤 | 흐름 화면 전부 |

- 이름과 props는 [frontend.md](frontend.md) 「공통 부품」 표가 기준이다. 표에 없는 부품을 만들면 그 표와 이 목록에 같이 더한다.
- 서명 부품 `ui/sign/SignDocument`, `ChangeQuota`는 이름과 모양이 정해져 있다(진성민, [frontend.md](frontend.md) 「공통 부품」). `SignDocument` 는 원문 종이(4.4.3(1/2, PR #75)), 손서명칸은 `ui/sign/SignaturePad`(4.4.3(2/2))다. 필수 체크와 포트원 인증은 화면 쪽(`sign/shared/parts/SignPlate`, `hooks/useSignSubmit`)에 둔다. `ChangeQuota` 파일은 아직 없다. `ChangeQuota` 짧은 표시는 `InfoPill`, 회차 칸과 합계는 `InstallmentList`, `SumRow`를 쓴다. `InstallmentEditor` 는 F3a(4.3.5)가 먼저 써서 `ui/sign/` 이 아니라 `src/ui/InstallmentEditor.tsx` 로 만들었다.
- 4.1.2에서 빼고 화면 작업 때 만드는 것: `Money`, `Empty`, `LoadingScreen`, `ErrorScreen`, `Note`, `useStepScroll`. (`PinPad`, `AccountChip`, `Toggle` 은 12.16 0번 묶음, `MoneyTile`, `TabBar`, `StatusPill` 은 1번 묶음, `InstallmentBar`, `Badge`, `DashedLine`, `RoleRoute`, `roleText` 는 12.21 4.5.1 로 만듦. 금액 글은 부품 `Money` 대신 `src/domain/money.ts` 계산으로 둠. `LoadingScreen`, `ErrorScreen` 은 3-1절대로 화면마다 `fallback` 으로 대신할 수 있음)

### 8-2. 역할 색 = `src/ui/roleColors.ts`
12.16 만듦(1번 묶음), 아래 모양 그대로. 고정 모양 파일(`*.styles.ts`)은 같은 토큰을 직접 쓰고, 글자 색처럼 그릴 때 역할로 고르는 값만 여기서 꺼낸다(`MoneyTile`).
```ts
import type { Role } from '@/types';
import { colors, gradients, shadow } from './theme';

/** 보는 사람 기준: 빌려줬으면 받을 돈(파랑), 빌렸으면 갚을 돈(살구) */
export const roleColors = {
  lender: { text: colors.lend, tile: gradients.lend, shadow: shadow.lendTile },
  borrower: { text: colors.repay, tile: gradients.repay, shadow: shadow.repayTile },
} satisfies Record<Role, unknown>;
```
- 방향 색은 요약 타일, 상태 알약, 금액 타일 배경, 상환 캘린더 점과 약속 타일(12.23 결정)에만 쓴다(디자인 규칙). 화면 전체를 칠하지 않는다.

---

## 9. 지금 만들지 않는 화면

| 피그마 | 이유 | 근거 |
|---|---|---|
| F10c 「끊기」 부분 | 카카오 연결 끊기 빠짐 | 기능명세 v0.15 |
| F2f 모르는 사람 신고 (「모르는 사람이에요」) | 신고는 넣지 않는 쪽(가안). 모르는 사람이면 거절과 연결 끊기만 | 기능명세 v0.25 미정 사항 F-CTR-08 |
| F10e 휴대폰 번호 바꾸기 | 기능명세 v0.25 F-USR-12 제외, API v0.6.15(12-15 갱신분)에서 휴대폰 변경 API 삭제(API-USR-20 없음). 요구사항 USR-12 포함, WBS 4.2.14 할 일과 다름 → 팀 합의 대기 | 기능명세 v0.25 F-USR-12, API v0.6.15(12-15 갱신분) 「API 목록」 |
| 피그마 「없앤 화면」 카드에 적힌 화면 전부 | 다른 화면 상태로 합쳐짐 | 피그마 각 묶음 끝 노란 카드 |
| F1k 비밀번호 재설정 (12.04판) | 12.10 새 판 「F1h 이어서」와 같은 일. F1h로 하나만 만든다 | 피그마 F1k, F1h 이어서 비교 |
| F4g, F4k, F5g, F6c, F6d, F6h, F8a, F8c, 7g, 7i | 12.07 회의에서 지운 흐름 (앱 밖 송금, 일부 납부, 상환 요청, 감액 등) | 피그마 「12.07 회의 반영」 |

- F10e가 들어오기로 정해지면 `me/F10ePhone/`(구역 4개, 큰 화면), 주소 `app/(tabs)/me/phone.tsx`로 만든다. 지금은 기능명세 v0.25 F-USR-12 제외, API v0.6.15(12-15 갱신분)에서 휴대폰 변경 API 삭제(API-USR-20 없음). 요구사항 USR-12 포함, WBS 4.2.14 할 일과 다름 → 팀 합의 대기.

---

## 10. 새로 만들 주소 파일 목록

지금 저장소에 있는 주소 파일은 그대로 두고, 아래만 더한다.

| 주소 파일 | 그리는 화면 |
|---|---|
| `app/+not-found.tsx` | 화면 없음. 없는 주소를 첫 진입 `app/index.tsx` 로 보낸다(4.1.3) |
| `app/+native-intent.ts` | 화면 없음. 밖에서 들어온 주소를 거른다. 카카오에서 돌아온 주소는 화면으로 열지 않는다(4.1.8, 탁유진) |
| `app/(auth)/signup.tsx` | F1b |
| `app/(auth)/account.tsx` | F1c |
| `app/(auth)/pin.tsx` | F1d |
| `app/(auth)/terms.tsx` | F1m (주소 값 `code` = 약관 종류. F1b 약관 「›」, F1c 은행 연결 동의) |
| `app/(auth)/login-id.tsx` | F1g |
| `app/(auth)/find.tsx` | F1h |
| `app/(auth)/new-password.tsx` | F1h 이어서 |
| `app/(auth)/reset-pin.tsx` | F1j |
| `app/(auth)/verify.tsx` (창) | F1l |
| `app/(tabs)/me/account.tsx` | F10b |
| `app/(tabs)/me/kakao.tsx` | F10c |
| `app/(tabs)/me/password.tsx` | F10d |
| `app/(tabs)/me/withdraw.tsx` | F10f |
| `app/(tabs)/me/pin.tsx` | F10g |
| `app/(tabs)/me/notifications.tsx` | F10h (주소 값 `contractId` = 들어온 약속 상세 F5c) |
| `app/(tabs)/inbox.tsx` | F9a, F9b. 홈 종으로 연다. 하단 탭은 보이지만 칸은 없다(12.23 결정) |
| `app/connect/qr.tsx` | F2a s2~ (starter) |
| `app/connect/invite.tsx` | F2b |
| `app/connect/open/[contractId].tsx` | F2c [^f2c] |
| `app/connect/scan.tsx` | F2d |
| `app/connect/failed.tsx` | F2e |
| `app/contract/[id]/sign/document.tsx` | F4n (갚는 중 새 차용증이면 7n). 진성민 폴더 |
| `app/contract/[id]/negotiate/history.tsx` | F3e. 진성민 폴더 |
| `app/contract/[id]/fund/transfers.tsx` | F4o (두 역할). 진성민 폴더 |
| `app/change-batch/[batchId]/sign.tsx` | 묶음 서명(27번, 빌린 사람). 탁유진 |

[^f2c]: 확정판(12.12)은 `open/[inviteId]`였다. API 명세서 초안 v0.6.15에서 초대 조회는 약속 번호로 부른다: API-CTR-12 `GET /api/v1/contracts/{contractId}/invite`, 수락 API-CTR-13 `.../invite/accept`, 거절 API-CTR-14 `.../invite/decline`. 따로 된 초대 번호는 없고 초대는 링크 없이 카카오톡과 알림함으로만 온다(API-CTR-04, 1차에는 휴대폰 푸시 없음). 저장소 `src/api/connect.ts`도 `contractId`로 부른다. 그래서 주소 이름도 `[contractId]`로 맞춘다(12.15 확정).

- **주소 없이 같은 주소 안 상태로 그리는 화면:** F3c, F3d, F3f(`negotiate` 안 끝남 상태), F4b, F4m(`sign` 안 멈춤 상태), 7c(`change` 안 거절 결과), 7d(`change`, `change/review` 안 완료 상태), 7e(`change/review` 안 다시 온 제안), 7p(`change` 안 빌려준 사람 진행 상태), 7o(7a, 7f 화면 안에서 열림).
- **계좌 등록 결과로 돌아오는 주소(F1c, F10b, 12.18 백엔드와 정함):** `baroborrow://openbanking/result?result=SUCCESS|FAILED`(app.json scheme). 금융결제원 → API-TR-12 → 서버가 이 주소로 302. 여는 방법은 앱 안 웹뷰가 아니라 `expo-web-browser` 의 `openAuthSessionAsync(authorizeUrl, 'baroborrow://openbanking/result')`. 이 주소로 앱이 열릴 때 「없는 화면」이 뜨지 않게 결과만 받고 돌려보내는 빈 경로 `app/openbanking/result.tsx` 를 테스트베드(P7) 때 더한다. 모의 모드에는 필요 없다. 그 파일이 생기기 전에는 없는 주소라 첫 진입으로 간다(`app/+not-found.tsx`).
- `/(auth)/login`(F1a 시작)과 `/(auth)/login-id`(F1g 아이디로 로그인)는 이름이 비슷하지만 다른 화면이다.
- 지금 있는 주소가 그리는 화면: `/(auth)/login` F1a(다른 기기 로그인으로 끊기면 주소 값 `reason=replaced` 가 붙지만 안내창은 없음), `/(auth)/signup` F1b, `/(auth)/account` F1c, `/(auth)/pin` F1d, `/(auth)/terms` F1m, `/(tabs)/home` F1e 또는 F1f, `/(tabs)/calendar` F5f, `/(tabs)/helper` F5d 또는 7j, 7k, 7l(약속이 두 개 이상인 요청안), `/(tabs)/me` F10a, `/(tabs)/me/notifications` F10h, `/(tabs)/me/closed` F9d, `/connect` F2a s1, `/connect/qr` F2a s2~s5, `/connect/invite` F2b s1~s3, `/connect/open/[contractId]` F2c s1~s3, `/connect/scan` F2d s1~s4, `/connect/failed` F2e, `/contract/[id]` F5a 또는 F5c, `negotiate` F3a 또는 F3b (끝나면 F3c, F3d, F3f), `sign` F4a, F4c, F4e 또는 F4h (멈추면 F4b, F4m), `fund` F4f 또는 F4i(보는 도중 도착하면 F4j), `fund/transfers` F4o, `repay` F6a 또는 F6b, `received` F5b 또는 F6e(빌린 사람이면 약속 상세로), `overdue` F8b 또는 F8d, `receipt/[no]` F6f, `done` F9c 또는 F9e, `change` 7a 또는 7f (이어서 7c, 7d, 7p), `change/review` 7m(묶음 요청) 또는 7b, 7h (이어서 7e, 7d).

---

## 11. 화면 하나 만들 때 확인표

- [ ] 4절 표의 파일 이름, 위치, 역할 폴더 그대로인가 (「큰 화면」이면 폴더로)
- [ ] 12.10 새 판이 있으면 새 판 기준으로 만들었나
- [ ] 화면 / 모양 / 알림창 파일이 나뉘었나 (`.styles.ts`, `.dialogs.tsx`)
- [ ] 파일 맨 위에 피그마 번호, 노드 id, 역할, 주인을 적었나
- [ ] 색과 글자 크기를 `theme.ts`에서만 가져왔나 (`#`, 숫자 글자 크기 없음)
- [ ] 받을 돈, 갚을 돈 색과 낱말을 `roleColors`, `roleText`에서 가져왔나
- [ ] 서버 데이터는 `src/api` 훅으로만 불렀나 (API 명세서 초안 v0.6.15 번호를 PR에 적었나)
- [ ] 두 역할 화면에 같은 덩어리가 있으면 `shared/parts/`로 뺐나
- [ ] 피그마의 알림창 번호가 모두 `A번호`로 있나
- [ ] 불러오는 중, 빈 목록, 실패, 확인 중 상태를 devState로 열어 봤나
- [ ] 9절의 만들지 않는 화면이 들어가지 않았나
- [ ] `npm run check` 통과

---

## 12. 한 장 요약

```
src/features/
  auth/             F1aStart  F1bSignup/  F1cMainAccount  F1dSetPin  F1gLoginWithId
                    F1hFindAccount/ (F1hFindAccount  F1hNewPassword)  F1jResetPin/  F1lVerify  F1mTerms
  home/shared/      F1eHomeEmpty  F1fHome  parts/ContractCard
  calendar/shared/  F5fCalendar  hooks/useCalendarMonth  parts/ (MonthTile  PromiseTile  CalendarFailed  CalendarArrow)
  inbox/shared/     F9Inbox (F9a F9b)  hooks/ (useInboxView  useOpenNotice)
                    parts/ (HeadOtter  CategoryChips  NoticeCard  EmptyTile  TextButton  InboxSkeleton)
  connect/
    starter/        F2aChoose  F2aShowQr/  F2bInviteById/
    joiner/         F2cOpenInvite/  F2dScanQr/
    shared/         F2eNotConnected  parts/PeerConfirmCard
  negotiate/
    lender/         F3bRespond/
    borrower/       F3aPropose/
    shared/         F3cIEnded  F3dPeerEnded  F3eHistory  F3fEndedReason  F3fWithdrawn  parts/OfferTiles
  sign/
    lender/         F4aSafetyCheck  F4bSafetyStop  F4cReadAndSign/  F4eSignProgress
    borrower/       F4hSafetyToSign/  F4mSafetyStop
    shared/         SafetyCheck/  ReadAndSign/  F4nDocument/  parts/SummaryCard  parts/SafetyStopBody
  fund/
    lender/         F4fSendMoney/
    borrower/       F4iWaitMoney  F4jMoneyReceived  hooks/useWaitCancel  parts/WaitPaper
    shared/         FundRoute(주소에서 F4f, F4i 고르기)  CancelAnswer.dialogs(F4f a7, a8 = F4i a3, a4)  parts/FundTiles  parts/NoContract  hooks/fundStage  hooks/cancelResult  hooks/repaySplit  F4oTransferLog
  contract/
    lender/         F5aLenderDetail
    borrower/       F5cBorrowerDetail  hooks/useMemoryDelete  hooks/memoryDeleteQueue  parts/MemoryEditSheet
    shared/         ContractDetailRoute  DetailFallback  hooks/useDetailData  hooks/detailPoll  hooks/useDetailLinks  hooks/useRereadOnFocus
    shared/parts/   PeerHeader  InstallmentLedger  NextDueTile  StateTile  LinkTile  DetailPlate
  repay/
    lender/         F5bMoneyIn (F5b F6e)  hooks/useMoneyInData  parts/MoneyInCard
    borrower/       F6aRepay/ (F6a F6g F6b, hooks/useRepayFlow  parts/CheckingSteps  parts/SentMoneyCard  parts/NextTurnTile)
    shared/         F6fReceipt  hooks/useReceiptPdf  parts/SendSummary  parts/ReceiptCard  parts/ReceiptBody
  overdue/          OverdueScreen
    lender/         F8dReasonReceived  parts/CompareTile  parts/OlderNoteRow  parts/SettledBand
    borrower/       F8bOverdueNotice/ (hooks/useNotifySend  parts/OptionTile  parts/OweTile  parts/NotifyForm)
    shared/         useOverdueLinks  parts/NoticeChip  parts/SmallOverduePill  parts/BigDateTile  parts/InfoRow  parts/MessageBox
  done/
    lender/         F9cPaidOffLender
    borrower/       F9cPaidOffBorrower
    shared/         DoneRoute  F9dClosedList  F9eClosedDetail  ClosedFallback  hooks/useClosedData  hooks/usePaidOffDocs  hooks/useClosedPdf  hooks/useSignedPdf  hooks/useClosedLinks  hooks/useRereadClosedLists  hooks/useClosedDevState  parts/PaidOffCertificate  parts/PaidOffPlates  parts/ClosedCard  parts/DocumentRows  parts/EndedRecord  parts/ClosedParts  parts/DateBox
  change/
    lender/         R7bRespond/  R7eResent/  R7fOffer  R7pLenderChange/
    borrower/       SendChangeRoute  R7aSendRequest/  R7cRejected  R7hOfferReceived/  R7oEditInstallments
    shared/         ReceivedChangeRoute  R7dChanged  R7dPapers  R7nNewDocument  respond/ (RespondChange  S1Proposal  S2Reason)  parts/BeforeAfter  parts/EditBoxes  parts/PlacesCard  parts/RepayingRow
  helper/
    lender/         R7mBundleReceived/
    borrower/       F5dHelper/  R7jBundleSend/  R7kBundleProgress/  R7lBundleCanceled/  BatchSign/  hooks/useReadyAt  parts/
    shared/         hooks/usePaperSign  hooks/savedPaper  hooks/usePaperScroll  hooks/useChangePaper  parts/BundleParts  parts/BottomSheet  parts/PaperRead  parts/PaperVerify  mobileWebPortOne
  me/               F10aMe  F10bAccount  F10cKakao  F10dPassword  F10fWithdraw/  F10gPin  F10hNotifications

src/ui/   theme.ts  roleColors.ts  roleText.ts  RoleRoute  useStepScroll  Page  StepCard  NoticeBar
          Button  Card  Row(+RowPill)  Badge  Note  Field  Choice  Toggle  Money  Empty  RoundBackButton
          Sheet  toast(+ToastHost)  PinPad  Otter  Avatar  ProfilePill  StatusPill  MoneyTile
          Segmented  ContextBand  InfoPill  CountdownRow  Highlight  InstallmentList  SumRow
          InstallmentEditor  CountStepper  DateSheet
          InstallmentBar  AccountChip  StepProgress  TabBar  LoadingScreen  ErrorScreen
          sign/ (SignDocument  ChangeQuota)
          (지금 있는 것: theme.ts, Page, RoundBackButton, BubbleHeader, StepProgress(+stepStates.ts), StepCard, Button,
           Card, Row(+RowPill), Sheet, toast(+ToastHost, toastTiming.ts), NoticeBar, Field(+fieldCount.ts),
           Avatar, ProfilePill, Segmented, Otter, ContextBand, InfoPill, CountdownRow(+useNow.ts), Highlight,
           Choice(+choiceState.ts), InstallmentList, SumRow, Marks.tsx, textWrap.ts,
           PinDots, PinPad(+usePinInput.ts, pinInput.ts), Toggle, AccountChip(+accountChipLabel.ts),
           StatusPill, MoneyTile, TabBar(+TabIcons.tsx), roleColors.ts, InstallmentEditor, CountStepper,
           DateSheet(+calendarMonth.ts), InstallmentBar, Badge, DashedLine, RoleRoute, roleText.ts, 테스트. 나머지는 만들 것.
           BottomBar 는 만들지 않음, 8-1절)

화면 하나 = 화면.tsx + 화면.styles.ts (+ 화면.dialogs.tsx)
큰 화면   = 폴더 하나 (대표 파일 + 구역 S1, S2 … + 알림창)
```
