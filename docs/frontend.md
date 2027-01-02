# 사용자 앱 구현과 백엔드 연동

사용자 앱은 **목업으로 먼저 만들고 나중에 실제 API에 연결한다.** 화면 기준은 피그마 「1208 프론트」, 기능 기준은 [요구사항](requirements.md)이다.

## 기술과 실행

| 항목 | 정한 것 |
| --- | --- |
| 런타임 | Expo SDK 58, React Native 0.88, TypeScript(`.tsx`) |
| 라우팅 | expo-router(파일 하나 = 화면 하나) |
| 서버 상태 | TanStack Query. 목업에서 실제 API로 바꿔도 화면 코드는 그대로다 |
| 앱 상태 | zustand 작은 스토어. 지금은 `devState`(예외 상태 스위치)와 토스트(`src/ui/toast.ts`)가 있다. 로그인 세션(기기 번호, 토큰)은 zustand 가 아니라 `src/lib/session.ts`(탁유진)가 들고 있다 |
| 실행 | 화면 개발은 웹(`expo start --web`). 카카오 로그인과 안드로이드 앱 안 PDF 보기(`PdfView`, 아래 「안드로이드 PDF 보기 확인」)는 개발 빌드(`expo-dev-client`)에서 확인한다. 포트원 본인인증 창은 Expo Go(`npx expo start --go`)에서도 된다(아래 「휴대폰 앱에서 포트원 창 확인」). 개발 빌드는 `npx expo run:android`(로컬, Android Studio 필요)와 EAS(`eas.json` 의 `development`) 둘 다 된다. 만드는 차례는 아래 「카카오」 |
| 검사 | `npm run check`(typecheck · lint · test). PR마다 `app-check` 워크플로가 같은 검사와 Expo 웹 빌드(`npm run build:web`)를 돌린다 |
| 글꼴 · 그림 | Noto Sans KR(400·500·700·900), Jua, Do Hyeon. 수달·아이콘은 `assets/`. 값은 [디자인 토큰](design-tokens.md) |

설치·실행·빌드 명령과 환경 변수 예시는 [README](../README.md)에 있다.

## 폴더 구조

화면 파일 하나하나의 이름과 위치는 [앱 폴더와 파일 나누기](structure.md)에 있다.

```
app/                          expo-router 화면 (파일 = 화면)
  _layout.tsx                 앱 뿌리. 로그인 없이 회원 화면을 못 열게 하는 문(gateScreen)도 여기서 건다
  index.tsx, +not-found.tsx   첫 화면 고르기, 없는 주소는 첫 화면으로 (「첫 화면과 로그인 문」)
  (auth)/                     F1a~F1m 로그인, 가입, PIN 설정, 계정 찾기
  (tabs)/_layout.tsx          하단 탭 4개: 홈, 도우미, 캘린더, 내 정보
  (tabs)/home.tsx             F1e, F1f
  (tabs)/helper.tsx           F5d 상환 일정 도우미, 7j~7m 묶음 조정
  (tabs)/calendar.tsx         F5f
  (tabs)/inbox.tsx            F9a, F9b 알림함(하단 탭 칸은 없음, 홈 종으로 연다)
  (tabs)/me/…                 F10a~F10h, closed.tsx = F9d 끝난 약속 보기(임시 위치)
  connect/…                   F2a~F2e 상대 연결 (F2f 신고는 넣지 않는 쪽(가안))
  contract/[id]/index.tsx     F5a(빌려준 사람), F5c(빌린 사람) 약속 상세
  contract/[id]/negotiate/…   F3a~F3f 협상
  contract/[id]/sign/…        F4a, F4b, F4c, F4e, F4h, F4m 서명, sign/document = F4n 차용증 보기(갚는 중 새 차용증이면 7n)
  contract/[id]/fund/…        F4f, F4i, F4j, F4o 대여 송금
  contract/[id]/repay/…       F6a, F6b, F6f, F6g 갚기
  contract/[id]/received.tsx  F5b, F6e 갚은 돈이 들어옴(빌려준 사람)
  contract/[id]/overdue/…     F8b, F8d 연체
  contract/[id]/change/…      7a~7f, 7h, 7o, 7p 갚는 중 변경 (7n은 sign/document, index.tsx = 보내는 쪽 7a, 7c, review.tsx = 받는 쪽 7b 또는 7m(묶음 요청), 7j~7l 묶음 조정은 (tabs)/helper, structure.md 4-12절)
  contract/[id]/receipt/[no]  회차 영수증 (F5a s2~s4, F6f)
  contract/[id]/done.tsx      F9c, F9e 완납
src/
  features/                   진짜 화면, 기능과 역할 폴더별 (structure.md). 지금은 auth/(F1g, F1h), connect/(F2a~F2e), home/(F1e, F1f), calendar/(F5f), inbox/(F9a, F9b), me/(F10a~F10d, F10f), negotiate/(F3a~F3f), sign/(F4a, F4b, F4c 요약, 원문, 손서명, 본인 확인, 상대 기다림, 체결, F4e 비대면 상대 기다림, 체결, F4h, F4m), fund/(F4f, F4i, F4j, F4o)가 있음
  ui/                         공통 부품
  ui/sign/                    서명 원문 종이 SignDocument, 손서명칸 SignaturePad, 남은 횟수 표시 ChangeQuota(아직 없음). 회차 편집표 InstallmentEditor 는 F3a 가 먼저 써서 ui/ 에 있음
  types/                      도메인 타입
  api/client.ts               API 함수 층 (Gateway 주소, 인증, 오류, 토큰이 만료되면 재발급 뒤 한 번 다시 보내기)
  api/connectRefresh.ts       연결 요청 뒤 다시 읽기, 받거나 거절한 초대 표시
  api/<기능>.ts               contract, connect(있음), negotiate(협상 API-CTR-15~19 있음, 진성민), sign(안전 확인 API-CTR-20, 서명 전 그만두기 있음, 진성민), user(내 정보 API-USR-19, 주계좌 후보와 바꾸기 API-USR-06, 07, 카카오 연동 API-USR-15 있음, 진성민). auth(로그인, 로그아웃, 계정 찾기 API-USR-16~18, 비밀번호 확인과 바꾸기, 탈퇴 API-USR-24, 21, 22 있음, 탁유진). repay(홈 금액 요약 getSummary, useHomeData API-TR-01, 갚기 repayInstallment API-TR-04, 송금 상태 getTransfer API-TR-05 있음, 탁유진). notice(상환 알림 설정 API-NTF-05, 06만 있음, 탁유진). fund(대여 송금 API-CTR-23, 요청 번호로 송금 결과 API-TR-13, 송금 전 취소 API-CTR-24~27 있음, 진성민). change, helper, account는 구현 예정(아직 없음)
  api/mock/                   목업 틀(mockCall, mockFail)
  api/mock/fixtures/          목업 데이터
  api/MISSING.md              API 명세에 없어서 목업에 먼저 만든 것
  lib/kakao.ts                카카오 인증 받기 (목업은 고정 값, 실제 SDK 는 붙였고 꺼 둠)
  lib/session.ts              기기 번호(X-Device-Id)와 로그인 토큰, 가입 대기 표시를 들고 있음(저장소는 바꿔 끼움, node 테스트 있음)
  lib/sessionSetup.ts         저장소 고르기(휴대폰 expo-secure-store, 웹은 기기 번호만 localStorage, 토큰은 메모리. 브라우저가 저장소를 막으면 메모리)와 앱 시작 연결(installSession)
  lib/tokenRefresh.ts         토큰 재발급(API-USR-12, 한 번에 하나, node 테스트 있음)
  lib/sessionEnd.ts           로그인이 끝났을 때 할 일 한 곳(node 테스트 있음). 화면 쪽은 features/auth/parts/SessionEndWatcher.tsx
  lib/realtime.ts             실시간 연결(STOMP 웹소켓) 잇기와 다시 잇기(node 테스트 있음). 언제 잇는지는 features/auth/parts/RealtimeWatcher.tsx
  lib/usePreventRemove.ts     뒤로 가기 가로채기. expo-router 것 대신 이것을 쓴다(로그인이 끝나 돌아갈 때는 막지 않음)
  lib/oneAtATime.ts           같은 일을 앱 전체에서 한 번에 하나만(로그인이 요청부터 토큰 저장까지 씀, node 테스트 있음)
  lib/webSessionStorage.ts    웹 미리 보기 저장소(기기 번호만 localStorage, 막히면 메모리, node 테스트 있음)
  lib/useNavigateOnce.ts      화면 이동 한 번만(카드, 버튼 연타로 같은 화면이 두 번 쌓이지 않게. 화면에 돌아오면 풀림)
  lib/useSingleFlight.ts      요청 버튼 두 번 누르기 막기(ref 로 바로 잠그고 요청이 끝나면 풂, F2a 가 씀. 12.17 connect/shared 에서 옮김)
  lib/useNearEnd.ts           목록 끝 가까이 내렸는지(다음 쪽 이어 읽기. 알림함과 끝난 약속 목록 F9d 가 씀, 12.29 inbox/shared 에서 옮김)
  store/devState.ts           예외 상태 스위치
  dev/                        DEV 패널(DevStatePanel.tsx), 화면 자리 표시(ScreenPlaceholder.tsx), 부품 갤러리(UiGallery.tsx, 주소 app/dev/ui.tsx), F2d 목업 QR 값 입력(MockQrInput.tsx), F1i 시험 화면(PinConfirmTrial.tsx, 주소 app/dev/pin-confirm.tsx)
assets/                       brand · otter · avatar · icons (목록은 assets/README.md)
```

- 파일마다 맡은 사람이 있다. 코드는 다른 멤버가 쓰고 주인이 검토한다([structure.md](structure.md) 4-0절). 남이 맡은 파일을 고쳤으면 PR 본문에 고친 파일과 이유를 적는다.
- 공통 파일(`app/_layout.tsx`, `package.json`, `app.json`)에 패키지를 더하면 PR 제목에 `[deps]`를 붙인다.
- 알림함은 `app/(tabs)/inbox.tsx` 이고 홈 오른쪽 위 종에서 연다. 하단 탭에는 칸이 없다(12.23 결정).

## 화면 하나를 맡았을 때

예를 들어 **F6a 앱으로 갚기(F-TR-04)**를 맡으면, 먼저 [요구사항](requirements.md)에서 역할이 빌린 사람인지 확인한다. 시작 화면은 약속 상세(F5c)다. 서버가 준 이번 회차 번호와 금액, 내 주계좌 칩을 보여 준다. 금액 입력칸은 없다. 회차 금액을 한 번에 갚는다. `PinPad`에 6자리가 다 들어가면 바로 요청을 보낸다. 보내는 동안은 처리 중을 표시하고 버튼을 잠근다. 성공하면 빌린 사람에게 「다 갚았어요」(s4)와 영수증(F6f)을, 빌려준 사람에게 갚은 돈이 들어온 화면(F6e, `contract/[id]/received`)을 보여 준다. 결과를 모르면 다시 보내지 않고 송금 상태부터 조회한다. 실제 구현과 규칙은 아래 「갚기 화면(F6a, F6g)」.

화면에는 입력·표시·이동을, `src/api/client.ts`에는 Gateway 주소·인증·오류 처리를, `src/api/<기능>.ts`에는 계약·회차·버전과 서버 응답 변환을 둔다. 두 사람이 한 흐름을 확인할 때는 한 명이 사용자 행동을, 다른 한 명이 그 행동을 받은 상대 화면을 검증한다.

## 공통 부품

12.15 1차 묶음(4.1.2, #16). 이후 화면(F2~F7) 작업에서 계속 바뀔 수 있음. 바뀌면 이 표와 갤러리(`/dev/ui`, `src/dev/UiGallery.tsx`)를 같이 고친다.

| 부품 | 모양(props) | 쓰는 곳 |
| --- | --- | --- |
| `Button` | `{label, onPress, kind?:'primary'\|'white'\|'text', danger?, disabled?, busy?, faded?, compact?, icon?, accessibilityHint?, renderLabel?}`. 기본 `primary`(큰 주 버튼 58). `white` = 흰 입체 버튼, `text` = 밑줄 글자 버튼. `danger`는 `white`, `text` 글자를 빨강으로(「약속 취소」, 「연결 끊기」). `busy`면 도는 표시를 보이고 잠근다(아래 「화면 규칙」). `faded`면 잠그고 평소 모양을 40% 흐리게(못 누르는 이유 글을 버튼 위에 같이 보일 때, 12.18 F5a b2, 12.19 F5c 갚기). `compact`는 두 버튼을 나란히 둘 때의 좁은 흰 버튼(글 Bold 15, 12.19 F5c 「일정 바꾸기 요청」, 12.20 F6f 「PDF 저장」). `renderLabel(style)`은 글을 쓰는 화면이 버튼 글 모양을 받아 직접 그린다(좁은 화면에서 한 줄을 지키려고 글자만 줄일 때, F5c 「2-2회차 3만원 갚기」 + `FitText`. 읽기 도구 글은 `label`). 화면 좌우 여백 20(`layout.bottomButtonX`)은 쓰는 화면이 준다 | 전부 |
| `Page` | `{title, onBack?, progress?, children, footer?, scroll?, scrollRef?}`. 앱바 = `RoundBackButton` + 제목(하려는 일 짧게). `progress`에 `StepProgress`. 12.15 결은 주 버튼을 판 바로 아래 흐름(`children`)에 두고, `footer`(아래 고정)는 꼭 필요한 화면만. `onBack`이 없으면 돌아갈 화면이 있을 때만 뒤로 버튼을 보인다. 키보드가 뜨면 본문과 `footer`를 키보드 위로 올리고, 스크롤을 끌면 키보드가 내려간다 | 탭 아닌 모든 화면 |
| `StepProgress` | `{steps: string[], current: number}`. 라벨은 흐름마다 넘긴다(번호는 부품이 붙임). `current`는 0부터, 칸 수 이상이면 모두 끝. 예: `['연결','협상','서명','송금']`, F7a `['고치기','확인','답 기다림','새 차용증']` | 연결부터 송금까지, 7번 |
| `StepCard`(판) | `{children, label?, title?, checked?, header?:{index, total, title, done?, strong?, mark?}}`. `header.strong` = 번호 배지를 올리브 면 + Bold 13 으로(F1m). `header.mark` = 이름 바로 옆 표시(예: F5d 「AI 도우미」). 구역 하나 = 판 하나, 안에 흰 타일 1~3개. 12.15 결은 머리줄이 없다. `label` = 판 머리 글(14 Bold), `title` = 판 제목(Jua 22) + `checked`면 제목 왼쪽 체크 원. `header`는 옛 머리줄(배지, 구역 이름, 「n / N」)이고 F2a~F2d 12.10 틀에만 쓴다. `header.index` 를 주지 않으면 배지와 「n / N」 없이 이름(Jua 17)만 그리고 줄 높이는 배지 자리 24 그대로다(12.19 F5b 2235:1276 「받은 돈」, 4.5.2) | 흐름 화면 전부 |
| `Card`(흰 타일) | `{children, divided?, padded?}`. `divided`면 안의 줄 사이에 1px 선 | 전부 |
| `Row`(행 타일 안 줄) | `{title, sub?, subMark?(sub 안에서 형광 밑줄을 칠 낱말), icon?, tone?:'default'\|'warn', right?:'check'\|'wait'\|'chevron'\|'x'\|ReactNode, onPress?}`. `Card` 안에 넣는다. `check` 끝남, `wait` 기다림(점 3개), `chevron` 「›」 이동, `x` 멈춤. 큰 값은 `right`에 직접, 「내 차례」 알약은 `right={<RowPill label="내 차례" />}` | 서명 상태, 앱이 확인한 것, 남은 시간 등 |
| `NoticeBar`(도착 띠) | `{text, onPress, actionLabel?, icon?, progress?, tone?:'gold'\|'blue'}`. 어두운 띠 + 「바로 보기 ›」(기본). 띠 전체를 누른다. `progress`(0~1)는 아래 줄. `tone='blue'` 는 비대면 계약(F2b, F2c)의 연파랑 | 아래 「화면 사이 이동」의 「바로 보기」 띠(F2a, F2b, F3, F4h) |
| `Field`(입력칸) | `{label?, value, onChangeText, placeholder?, multiline?, maxLength?, showCount?, error?, help?, disabled?, inputProps?, right?}`. `right` 는 칸 오른쪽 안 작은 버튼(비밀번호 보기 눈, 12.17 탁유진 더함). 면 #F6F7EF + 1.5 테두리, 입력 중 올리브 테두리(웹 브라우저 포커스 테두리는 없앰), 오류 빨강과 아래 글. 여러 줄은 한 줄 높이에서 시작해 글이 늘면 칸도 늘어난다. `showCount`면 「28 / 100」. 글자 수와 자르기는 코드 포인트 단위(`fieldCount.ts`, TextInput `maxLength`는 쓰지 않음) | F1, F2b 아이디, F2c, F7a, F7b 보낼 말 |
| `Avatar` | `{name, size?:'sm'\|'md'\|'lg'}`. 이름 첫 글자 원 32, 36, 44. 사진은 쓰지 않는다 | 사람 알약, 맥락 띠, 서명 줄 |
| `ProfilePill`(사람 알약) | `{name, after?, right?}`. 흰 알약 42 + 이름 원 32 + 이름 17 Bold, 옆에 Jua 21 문장(`after`, 「님에게 먼저 제안해요」), 오른쪽 끝(`right`, 정보 알약 등) | 입력 화면 맥락(F3a, F4c, F4e, F7a, F7b) |
| `ContextBand`(맥락 띠) | `{name, line?, tag?}`. 화면 폭 전체 띠 + 이름 원 44(부름말 첫 글자 「하」) + 이름 + 한 줄 + 오른쪽 테두리 태그. 판 밖 위에 한 번 | 판단 화면 맥락(F4a, F4f, F4h) |
| `InfoPill`(정보 알약) | `{text, strong?}`. 흰 테두리 알약 30, `strong` 낱말만 굵은 숫자. 예: `text="변경 3번 남음" strong="3번"` | F7a, F7b(아래 `ChangeQuota` 짧은 표시) |
| `Segmented`(고르기 탭) | `{options:{value,label}[], value, onChange, accessibilityLabel?}`. 바닥 #ECEBE3 + 켜진 칸 흰 입체. 읽기 도구는 radiogroup / radio(Choice 와 같음) | F2a s1 「나는 빌려줘요 / 나는 빌려요」, F7a 「회차 나누기 / 날짜 미루기」 |
| `Choice`(고르기 칩) | `{options:{value,label,disabled?}[], selected: T[], onChange, multiple?, required?, columns?:1\|2, title?, hint?}`. 흰 타일(`Card padded`) 안에 넣는다. `title`, `hint`를 주면 같은 타일 안 칩 위에 머리(「거절 이유」 / 「고르지 않아도 돼요」). 2열 칩 46, 고른 칩은 주 버튼 그라데 + 흰 체크. 기본은 하나만, 다시 누르면 비움 | F7b s2 거절 이유 |
| `CountdownRow`(남은 시간 행) | `{deadline, note?, tone?:'default'\|'warn', clock?, expiredTitle?, now?}`. 행 타일 + 시계 칩. 「23시간 55분 남았어요 / 2월 11일 20:14까지 {note}」, `clock`이면 「2:59 남았어요」. 기한은 서버 값을 글로만 바꾼다(`src/domain/remaining.ts`, 한국 시간). 기한이 비었거나 날짜가 아니면 「남은 시간을 알 수 없어요」(화면이 멈추지 않음). `now`는 갤러리처럼 시각을 고정할 때만. 둘째 줄은 낱말 중간에서 끊지 않는다(웹, iOS. 안드로이드는 화면에서 줄을 나눈다, `src/ui/textWrap.ts`). F7은 노랑을 새 일정에 써서 기본 칩, F4f 송금 기한은 `warn` | F4f, F4i, F7a s3, F7b s1, F2a QR |
| `Highlight`(형광 밑줄) | `<Text>` 안에 `<Highlight>자동으로 취소</Highlight>`. 경고 상자 대신 봐야 할 낱말에만. 웹은 글자 아래만, 앱은 글자 상자 전체를 칠한다 | F4a s3, F4f, F4h |
| `InstallmentList`(회차 목록 칸) | `{items: ScheduleItem[]}`. 회차마다 흰 칸 하나. 항목 = `{key, name, date, amount, paid?, tone?:'default'\|'change'\|'keep', badge?:{label, tone:'split'\|'rejected'\|'change'}, strike?, children?, childTone?:'new'\|'rejected'}`. 나뉜 회차는 칸 안 노랑 줄기와 「둘로 나눠요」 배지, 낸 회차는 금액 자리에 꼬리표 없는 회색 글자(「냈어요」, 받은 쪽 「받았어요」), 지운 금액 줄 긋기, 살구 칸 = 바꾸려는 회차. 거절된 안(`childTone: 'rejected'`, F7c)은 흰 칸 그대로, 맨 위 회차 이름 살구 글자, 회색 줄기, 나뉜 회차 금액 줄 긋기. 읽기 도구는 「지운 금액」, 「거절된 안」을 붙여 읽는다. API 회차를 칸으로 묶는 건 `src/domain/installmentGroups.ts`의 `groupInstallments` | F3a, F4c s1, F4j, F7a, F7b, F7c, F7d |
| `SumRow`(합계 줄) | `{label, amount, ok, okText?, badText?}`. 「남은 돈 / ✓ 그대로예요 / 20만 원」 형식, 체크는 원 없는 체크(시안 svg 16, 선 3). 상태 칸 : 금액 칸 = 124 : 110(피그마 F7a s3, `size.sumState`, `size.sumAmount`). 안 맞으면 빨강 칸, 글(「1만 원 모자라요」, 「1만 원 넘어요」)은 잘리지 않게 상태 칸이 글 폭만큼 넓어진다. 맞는지는 서버 값이나 `isBalanced`, `balanceGap`(`src/domain/schedule.ts`) | F7a, F7b, F3a 합계 |
| `Badge`(작은 배지) | `{label, tone?:'soft'\|'due'\|'quiet'\|'white', onPress?, accessibilityLabel?}`. 28 높이 알약, 좌우 11, Bold 13. `soft` = 올리브 연한 면(「영수증 ›」, 「보기 ›」), `due` = 노랑(「이번 차례」, 「확인 중」), `quiet` = 회색(「예정」, 영수증 번호), `white` = 흰 면(파인 줄 안 「내 주계좌」). `onPress` 가 있으면 누르는 자리를 넓힌다(12.18 F5a, 12.21 4.5.1). 회차 고치기 배지는 `InstallmentList`, 테두리 태그는 `ContextBand` 안에 있다 | F5a, F5c, F6f |
| `PdfView`(앱 안 PDF) | `{bytes, label, hideToolbar?, onError}`. 받은 PDF 바이트를 그린다(주소는 받지 않음). 부모가 높이를 정한다. iOS 는 `PdfView.tsx`(웹뷰), 안드로이드는 `PdfView.android.tsx`(`react-native-pdf-renderer`), 웹은 `PdfView.web.tsx`(브라우저). `canShowPdf()`(`src/lib/pdfFile.ts`)가 false(휴대폰 웹, 그리는 부품이 없는 안드로이드 앱)면 그리지 말고 안내를 보인다. 앱에서 그리지 못하면 `onError` 를 부른다: 부모는 그 바이트를 다시 넘기지 말고 새로 받아 넘긴다. `hideToolbar` 는 브라우저 도구 줄을 숨기는 요청일 뿐 막는 장치가 아니다(웹만). | F4n |
| `DashedLine`(점선) | props 없음. 가로 점선 1.5 #E2E4D4, 읽기 도구에서 숨김(12.18 F5a 2204:103, 12.21 4.5.1) | 회차 원장, 영수증 표 |
| `Note`, `Money`, `Empty` | 아직 없음. 4.1.2 범위 밖(#16)이라 쓰는 화면 작업 때 만들고 props를 이 표에 적는다 | 전부 |
| `Toggle`(켜기 끄기) | `{value, onValueChange, accessibilityLabel, disabled?, size?:'md'\|'sm'}`. 바닥 50x30 알약 + 흰 손잡이 24(12.10 F10a 「상환 알림」). `size="sm"` = 34x20 + 손잡이 16, 꺼짐 `#CBCABC`(12.10 F1f 「완납 포함」), 누르는 범위는 md 와 같게 44 이상. 켜짐은 올리브 그라데, 꺼짐은 크기와 상관없이 `#CBCABC`(12.18 F10h). 줄 글은 화면이 옆에 두고, 읽기 도구 이름은 꼭 받는다(switch + aria-checked). 서버에 저장하는 동안은 화면이 `disabled`(35% 흐림). 누르는 범위는 바닥을 감싼 44 이상의 누름 칸(hitSlop 은 웹에서 안 먹어서 쓰지 않음, 음수 바깥 여백이라 놓인 자리는 바닥 크기) | F10a 상환 알림, F1f 완납 포함 |
| `Sheet`(알림창) | `{visible, title, body: string \| ReactNode, tone?:'confirm'\|'warn'\|'done', tag?: string \| null, primary:{label,onPress,danger?,busy?}, secondary?:{label,onPress,danger?,busy?}, tertiary?:{label,onPress,danger?,busy?}, onClose, otter?: OtterPose}`. `danger` 는 주 버튼이면 면이 빨강, 보조 버튼이면 글자만 빨강(7o a1 「버리고 나가기」). 머리 글은 `tone`이 정한다: `confirm` 「확인」(기본), `warn` 「예외」, `done`은 머리 글 없음. `tag`를 주면 그 글을 먼저 쓴다(F2 「되돌리기」, 「거절」, 「시간 지남」, 「열 수 없음」), `null`이면 머리 글 없음. 캐릭터 없음(12.10 결정). 다만 `otter` 를 주면 카드 위로 수달이 고개를 내민다(12.20 갚기 F6a, F6g 알림창과 갚기 모양 F1i a1, a2 만 `peekSweat`, 12.21). 버튼 3개는 F1g a1(`tertiary`). 버튼이 하나면 카드 아래 여백이 8 대신 16이다(부품이 알아서 함). 덮개를 누르거나 안드로이드 뒤로, 웹 Esc면 `onClose`. 버튼 하나라도 `busy` 면 닫히지 않고 모든 버튼이 잠기며, 도는 표시는 요청을 보낸 버튼에 붙는다(예: 거절 확인창 「거절하고 끝내기」는 `secondary.busy`). 열려 있는 동안 토스트는 알림창 위에 뜬다. 큰 글자나 작은 화면에서는 카드가 화면 안에 머물고 머리, 본문, 버튼이 함께 스크롤된다. 읽기 도구 범위는 덮개와 토스트까지(iOS accessibilityViewIsModal) | 전부. `danger`는 F10f a1, F8d a1, F5c a2 |
| `toast(msg, {sub?, action?, undo?})` | 어두운 띠 두 줄(F7b a6). 2초, 누를 것(`action` 「PDF 보기」, `undo` 「되돌리기」)이 있으면 4초. 한 번에 하나. 그리는 곳은 `app/_layout.tsx`의 `ToastHost`. 알림창(RN Modal)이 열려 있으면 Modal 이 앱을 덮어서, `Sheet`가 Modal 안에 둔 `ToastHost`가 대신 그린다(알림창 위에 보임). iOS 는 읽기 도구에 읽어 준다 | 전부. 되돌리기는 F5c s4 「지우기」, F7b a6, F7d PDF 준비 |
| `usePinInput` + `PinDots` + `PinPad`(PIN) | 12.10 피그마는 점이 화면 카드 안, 숫자판이 화면 맨 아래 하나라서 셋으로 나눴다(처음 표의 `PinPad` 하나 `{onComplete, tries, onForgot, summary}` 에서 바꿈). `const pin = usePinInput(onComplete, length = 6)` → `{filled, length, done, press, erase, clear}`. `onComplete` 는 `useCallback` 으로 감싸 넘긴다. 6자리가 차면 `onComplete(pin)` 을 한 번만 부르고(「입력」 버튼 없음) 들고 있던 숫자를 비운다. `done` 인 동안(clear 전까지) `PinPad` 는 키를 잠근다. 틀렸거나 「한 번 더」로 넘어갈 때, 화면을 떠날 때(스택은 뒤 화면을 살려 둔다) 화면이 `clear()`. 누른 숫자는 ref 에만 두고 화면 상태, 로그에 남기지 않는다(계산 `pinInput.ts`). `PinDots` `{filled, length?, tries?:{used, max}}` = 점 6개 + 틀린 횟수 막대와 「틀린 횟수 0/5, 5번 틀리면 잠겨요」(값은 서버 `pinFailedCount`), 담는 카드는 화면이 준다. `PinPad` `{input, disabled?, lockedText?, topHint?, bottomHint?}` = 화면 폭 전체 판 + 아래 안전 영역 여백. 숫자 10개는 열 때마다 섞고(crypto, 없으면 Math.random) 「재배열」로 다시 섞는다, 「지우기」. `lockedText`(F1i 「보내는 동안 숫자판은 잠겨요」)면 35% 흐림 + 어두운 알약. 「PIN을 잊었어요」 → F1j 버튼과 PIN 화면 배치(`Page` 아래 고정)는 PIN 화면 작업 때 | F1d, F1i, F1j, F10g, F4f, F6 |
| `AccountChip`(계좌 칩) | `{owner:'me', account?} \| {owner:'peer', peerName}` + `destination?`. 「내 주계좌」, `account`(화면이 `useMe().primaryAccount` 를 넘김)를 주면 「내 주계좌 모의은행 110-***-482910」(서버가 가린 번호 그대로), 「하린님 주계좌」(상대는 번호를 받지 않음). 처음 표의 `showMasked` 는 부품이 API 를 부르지 않게 `account` 로 바꿈. 12.10 F1i 모양: 돈이 들어가는 쪽(`destination`)은 짙은 올리브 + 흰 글자, 나머지 연한 올리브. 12.08 F5a, F5c, F6a 의 회색 칩(테두리, 글자 12)과 다르다(진성민 확인). 사이 화살표는 화면이 그린다 | F1c, F1d s3, F1i, F5a, F5c, F8b, F10a. F10b는 계좌 카드(따로) |
| `StatusPill`(상태 알약) | `{role, tone:'repaying'\|'overdue'\|'waiting'\|'done', front, back?}`. 118x46, 두께 없이 1.5 테두리. 두 칸(「연체 \| 12일」, 「상환 중 \| D-17」) 또는 한 칸(「서명 대기」, 「변경 요청 중」, 「완납」). 색은 보는 사람 기준 받을 파랑, 갚을 살구(`statusPill` 토큰). 갚을 연체 앞칸은 진한 살구 `#C9672A`(12.16 결정). 글은 화면이 정한다(`src/domain/homeCards.ts` `pillOf`). 읽기 도구 글은 감싼 카드가 준다 | F1f 약속 카드(이름 알약과 번갈아) |
| `MoneyTile`(받을 돈, 갚을 돈) | `{role, won, count, onPress?, accessibilityHint?}`. 아이콘 26 + 「받을 돈」 + 오른쪽 「약속 2건」, 아래 큰 금액 「39」 + 「만 원」(`src/domain/money.ts` `moneyParts`). 161x87 | F1f |
| `TabBar` + `TabIcon`(하단 탭) | `app/(tabs)/_layout.tsx` 의 `tabBar` 로만 쓴다. 화면 위에 떠 있는 흰 판 358x64(12.10 F1f 1649:347), 칸 86x54, 선택 칸은 올리브 알약 54x28 + 글자 `#4E5738`. 아이콘은 `TabIcon`(react-native-svg, assets 의 `tab-v2-*.svg` 는 겹친 svg 라 RN 에서 어긋나 같은 선을 다시 그림). 판이 화면 위에 떠 있으므로 탭 화면은 `useTabBarSpace()` 만큼 아래를 비운다 | 탭 화면 4개 |
| `InstallmentBar`(회차 막대) | `{bars: BarView[], notes?: Record<칸 key, 글>}`(값은 `src/domain/contractDetail.ts` `detailBars`). 막대 8, 사이 4, 날짜 Bold 12 위 6. 낸 회차 초록, 이번 차례 노랑 테두리, 연체는 날짜만 빨강(디자인 규칙 3.6). `notes` = 막대 아래 4 에 회차 금액 「2-1회 7만원」(Medium 10 / 12 #5B6150, 이번 차례 #B7791F, 칸이 좁으면 낱말 사이에서 줄바꿈). 들어옴(F5b, F6e)은 나눈 회차가 있는 약속만 넘기고(12.20 F6e 2321:334~337, `src/domain/moneyIn.ts` `splitBarNotes`, 4.5.2), 빌린 사람 약속 상세(F5c)와 갚기 s4 는 늘 넘긴다(12.20 F6a s1, s4, F6g, `installmentBarNotes`, 10번). 넘기지 않으면 예전 모양 그대로. 읽기 도구에서 숨기고 감싼 카드가 한 번에 읽는다(12.18 F5a 2204:59, 12.21 4.5.1). 홈 카드 막대는 상태 글이 다르고 누르지 않아 홈 안(`features/home/shared/parts/ContractCard.tsx`)에 따로 그렸다 | F5a, F5c, F5b, 갚기 s4(F5c, s4, F6e 는 `notes`) |
| `RoleRoute`(역할 고르기) | `{query, lender, borrower, fallback}`. `query` = `useContract` 결과, 성공이면 `contract.me` 로 둘 중 하나, 불러오는 중이거나 실패면 `fallback({error, onRetry, retrying})`(`error` null = 불러오는 중). 읽기 꺼짐(번호가 잘못됨)은 `CONTRACT_NOT_FOUND` 로 넘긴다([structure.md](structure.md) 3-1절, 12.21 4.5.1) | 역할 주소 전부 |
| `roleText`(역할 낱말) | `roleText[role].money`, `.next`(「다음 받을 날」, 「다음에 갚을 날」), `.account`(「받는 곳」, 「보내는 곳」), `.receiptDue` 등. 보는 사람 기준 낱말을 화면마다 따로 쓰지 않는다([structure.md](structure.md) 7-3절, 12.21 4.5.1) | 상세, 영수증, 뒤 묶음 |
| `BubbleHeader`(머리 말풍선) | `{title, lead?:{kind:'note', text} \| {kind:'person', name, text}, foot?(큰 문장 아래 작은 줄), otter, otterWidth?, titleSize?:'md'\|'sm', overlap?, otterSide?:'left'\|'right', accent?, otterCrop?:{width, height, imageWidth}, otterTop?}`. `otterSide='right'` 는 말풍선 왼쪽, 수달 오른쪽, 꼬리 모서리도 오른쪽(12.10 F10d, 12.17 탁유진 더함). `accent` 는 큰 문장 안에서 올리브(#4E5738)로 칠할 글 한 곳(처음 나오는 곳, 12.19 F5b 2235:1273 금액 「7만원」, 4.5.2). `otterCrop` 은 수달을 칸에 맞춰 잘라 그림: 그림을 폭 `imageWidth` 로 그려 칸 `width`×`height` 의 왼쪽 위에 맞추고 칸 밖은 자르며, 칸 위끝은 말풍선 위끝보다 8 위, 칸 아래끝은 아래 판 위끝(판까지 띄우지 않음), 말풍선 옆에 사이 8 로 붙는다(12.19 F5b 2235:1274, 12.20 F6e 2321:63 지갑 수달 CROP, 칸 122×120 그림 150, 4.5.2). 그림자는 그리지 않는다. `otterTop` 은 수달 위끝을 말풍선 위끝보다 그만큼 아래에 둔다(12.16 7k, 7l 은 8). 기본값 = 피그마 「머리 말풍선 (12.16)」 새 규격: 수달 128×124 + 말풍선 폭 224(큰 문장 196, Jua 21), 모서리 18/18/18/6, 안쪽 11/14/13/14, 사이 4, 자동 높이, 수달은 머리 아래쪽에 붙고 판과 겹치지 않음(아래 판까지 16). 첫 줄은 이름이 있으면 사람 줄(이름 원 22 + 이름 Bold 13 남색 + 뒤 글 Bold 12 올리브), 이름이 없으면 작은 라벨 줄(Bold 12 올리브), 또는 없음. `titleSize='sm'`(Jua 18), `overlap`(수달이 판에 걸침)은 옛 12.10 틀용이고 지금 쓰는 화면은 없다 | F2a s1(피그마 1961:327), 새 머리 화면(F3a, F4c 등) |
| `Otter`(수달 자리) | `{pose: OtterPose, place?:'side'\|'center', width?}`. 말풍선 없음. `side` = 큰 문장 오른쪽, 판 윗선에 걸쳐 판 앞(감싼 줄에 `zIndex`), `center` = 끝 화면 가운데. `pose`는 35개(그림 파일 32장, 옛 이름 `peekHome`, `sad`, `pinky`는 `peek`, `comfort`, `pinkyFull` 파일을 함께 씀) 중 하나: `peek`, `peekHome`, `peekSweat`, `comfort`, `sad`, `pinkyFull`, `pinky`, `handshake`, `handshakeFlat`, `paper`, `paperMagnifier`, `phone`, `document`, `glassesRead`, `handsUp`, `wave`, `wallet`, `magnifier`, `card`, `chin`, `scratchSweat`, `coin`, `bell`, `bellHalf`, `calendar`, `calendarMoney`, `dash`, `kakao`, `profile`, `laptopId`, `laptopPassword`, `bankbook`, `pin`, `findId`(그림과 쓰인 흐름은 `src/ui/README.md`). `bankbook`, `pin`, `findId`(위, 아래, 오른쪽)와 `pinkyFull`, `pinky`(아래)는 원본 그림이 잘려 있어(`CROPPED_POSES`) 판 뒤에 걸치는 자리에만 쓴다 | 입력 화면(큰 문장 옆), 끝 화면 |
| `SignDocument`, `SignaturePad` | 원문 종이 `{contractNo, terms, content, signers}`(`src/ui/sign/SignDocument.tsx`, 조항 글은 서버가 준 `content` 를 그대로, 요약 카드는 `sign/shared/parts/SummaryCard.tsx`). 손서명칸 `SignaturePad` `{label, initialStrokes?, onCommit, onDrawingChange?, disabled?}`(`src/ui/sign/SignaturePad.tsx`, 4.4.3(2/2). 새 패키지 없이 PanResponder + react-native-svg. 선은 부품 안 ref 에 쌓고 손가락을 뗄 때 `onCommit`, ref 의 `toPngBase64()` 로 투명 PNG). 손서명칸과 필수 체크 2개(「원문 제1~5조를 다 읽고 이해했어요」, 「전자서명으로 도장을 대신하는 데 동의해요」, 피그마 F4c 1860:2153)를 한 타일에 둔 판은 `sign/shared/parts/SignPlate.tsx`, 「인증하고 서명하기」와 포트원 인증은 화면(`sign/shared/ReadAndSign/`)과 `sign/shared/hooks/useSignSubmit.ts`. 「고칠 곳이 있어요, 다시 협상」(a3)도 화면이 그린다. 아직 없는 것: 새 차용증(7번) = 요약 카드 + 「원문 보고 서명하기」 한 단계, 대체하는 차용증, 지금까지 거래, 바뀌는 내용 전/후, 서명 상태(그때 이 부품들을 다시 씀) | F4c, F4h, 7번 새 차용증, 7k s3 |
| `InstallmentEditor`(회차 고치기 타일) | `{lines:{key, name, date, amount, locked?}[], total, onChangeAmount(key, amount), okText, title?, hint?, onReset?, disabled?}`. 12.17 F3a(4.3.5)에서 만듦. 맞는지는 `balanceGap`(`src/domain/schedule.ts`). 흰 타일 하나 안에 머리 「회차별 금액」 + 알약 「눌러서 고칠 수 있어요」, 회차 줄(회차 이름, 날짜, 금액), 합계 줄(피그마 F3a s1 그대로 한 줄 「합계 / 30만 원, 빌릴 돈과 같아요 / 맞음」 연두 칩, 안 맞으면 「25만 원, 5만 원 모자라요」 빨강 글자 + 「다름」 칩. F7 `SumRow` 는 글이 길어 360 폭에서 꺾여 쓰지 않음), 「↻ 초기화」. 금액을 누르면 그 자리에 숫자 칸(원 단위)이 열리고 쓰는 대로 `onChangeAmount` 로 넘겨 합계 줄과 보내기 검사가 같은 금액을 본다(칸을 벗어나거나 완료는 칸만 닫음, 「초기화」는 열린 칸도 닫음). 날짜와 회차 수는 화면이 정해 넘긴다(협상은 `src/domain/schedule.ts` `scheduleFromDue`, 「초기화」는 `respread`). 합계가 안 맞을 때 보내기 막기와 알림창(F3a a1, F3b a7)은 화면이. 7o 는 회차마다 날짜도 고쳐 이 부품을 쓰지 않는다. 처음 표의 `InstallmentList` 칸 모양은 피그마 F3a 회차별 금액 타일(한 타일 안 줄)과 달라 쓰지 않았다 | F3a, F3b |
| `CountStepper`(수 고르기 줄) | `{label, hint?, value, min, max, unit?, onChange, disabled?}`. 흰 타일(`Card`) 안에 넣는다. 「−」 수 「+」, 끝에 닿으면 그쪽 버튼이 흐려지고 막힌다. 읽기 도구는 adjustable 로 올리고 내린다 | F3a s1, s4 「몇 번에 나눠 갚을까요」, F3b s2 「몇 번에 나눠 받을까요」 |
| `DateSheet`(날짜 고르기) | `{visible, title, value, min, max?, note?, confirmLabel?, onPick, onClose}`. 새 의존성 없이 앱 안에서 그린 달력(12.17 결정 2, 웹 같음). `Sheet` 안에 달 넘기기 줄(‹ 2027년 4월 ›)과 일~토 7칸 격자, min~max 밖의 날은 흐리고 누를 수 없다. 고른 날은 올리브 원, 「이날로 정하기」를 눌러야 `onPick`. 달 계산은 `src/ui/calendarMonth.ts`(node 테스트 있음) | F3a, F3b 갚을 기한, 7o 날짜 |
| `ChangeQuota` | 짧은 표시 「변경 3번 남음」은 `InfoPill`로 그린다(12.15 F7a, F7b). 아래 긴 표시와 미리보기는 아직 없음(4.1.2 범위 밖). `{used, by?, preview?:'send'\|'withdraw', contracts?}`. 피그마 표시: 「변경 요청 남은 횟수 \| 3번 (약속마다 3번까지)」, 「2번 (3번 중 1번 씀)」, 「2번 (도윤님 요청으로 1번 씀)」, 「보내면 변경 요청 1번을 써요. 남은 횟수 2번」, 「더 바꿀 수 없어요」, 7j는 약속별(`contracts`). 나누기 한도는 「남은 나누기 N번(두 사람 공용, 다 쓰면 미루기만)」. 나누기 한도(split) 전달은 다음 타입 PR(시트 v0.18 F-CTR-27: 변경 3번 + 변경 하나 안에서 요청 3번, 수락 때만 변경 1번) | F5c, F6a, 7번, F5d. F5a s1에는 이 줄이 없다 |

- 영수증 화면 상태(F6f, F5a s2~s4, PR #61 리뷰): 약속, 문서 목록, 회차, 영수증 문서 읽기 가운데 하나라도 볼 수 없음(403 `NOT_PARTY`, 404 `CONTRACT_NOT_FOUND`, `DOCUMENT_NOT_FOUND`, 그리고 응답 본문에 코드가 없어 `src/api/client.ts` 가 만든 `HTTP_403`, `HTTP_404`. 코드가 있는 다른 403 은 넣지 않음)으로 끝나면 예전 값이 남아 있어도 a2 「이 약속을 볼 수 없어요」를 먼저 보인다(약속 상세 F5a, F5c 도 같음, `src/domain/cannotSee.ts`). 「PDF 저장」을 누른 뒤 영수증을 다시 읽는 사이에 약속 전체가 볼 수 없음이 되면 주소를 열지 않고 준비한 새 창을 닫는다(`watchDenied.ts`, PR #83 코드래빗). 캐시의 문서 목록에 그 회차 영수증이 없으면 문서 목록과 회차 목록을 한 번씩 다시 읽고(그동안 빈 틀, 인터넷이 끊겨 실패하면 a1 「약속을 불러오지 못했어요」), 목록에 아직 없어도 그 회차에 영수증 번호(API-TR-03 `receiptDocumentId`, 대체된 회차는 빼고)가 있으면 그 문서(API-DOC-03)를 바로 읽어 영수증을 그린다(순서 「2 / 2」는 목록 끝에 붙여 셈. 들어옴 F5b 가 그 번호로 「영수증 보기 ›」를 보인 뒤 목록이 늦을 때, PR #65 코드래빗. 그 문서 읽기가 볼 수 없음이면 a2, 그 밖의 실패는 a1. 읽은 문서가 그 회차 영수증(종류 `RECEIPT`, 같은 회차 이름)이 아니면 번호가 없는 것과 같이 보고, 어느 약속의 문서인지는 대조하지 못함, `src/api/MISSING.md`). 다시 읽어도 없고 영수증 번호도 없으며 그 약속에 있는 회차면(아직 안 갚은 회차 등) a2 대신 알림창 「아직 영수증이 없어요」 / 「다 갚은 회차만 영수증을 볼 수 있어요.」 / 「약속 보기」(→ 그 약속 상세. 피그마에 없는 화면, 12-21 사용자 결정 가안 글, `F6fReceipt.dialogs.tsx`). 회차 이름이 없거나 그 약속 회차 목록에 없는 회차(대체된 회차 포함)면 a2(회차 목록에 대체된 회차 `SUPERSEDED` 가 와도 없는 회차로 본다, `receiptGate.ts`). 「PDF 저장」은 주소를 열기만 하므로 열었을 때 토스트 「영수증 PDF를 열었어요」(피그마는 저장했어요, 12-21 사용자 결정으로 열었어요). 웹은 누른 때 빈 새 창을 먼저 열고 주소를 읽은 뒤 그 창으로 보낸다(창이 막히거나 그사이 사용자가 창을 닫으면 a3, 성공 토스트 없음). 주소 나이는 받은 때부터 지난 시간으로 잰다(명세 5분, 폰 시계와 서버 시각을 바로 비교하지 않음).
- 영수증 화면(`contract/[id]/receipt/[no]`)에는 이자 줄이 없다(12-20 결정, 명세 1174). 지연손해금, 원금 줄과 계좌도 넣지 않는다. 화면은 거래번호 하나와 이름 + 아이디까지, 출금과 입금 거래번호 두 개는 PDF 에만(12.20 F6f 메모).
- 갚은 돈 들어옴(`contract/[id]/received`, F5b, F6e, 4.5.2): 빌려준 사람만 그린다(빌린 사람, 상환 전 약속, 다 받은 회차가 없는 약속은 약속 상세 주소로 바꿔 감). 이번에 받은 회차는 회차 목록(API-TR-03)에서 `PAID` 중 `paidAt` 이 가장 늦은 것이다(`src/domain/moneyIn.ts` `latestPaid`, 받는 쪽 전용 값은 명세에 없어 `src/api/MISSING.md`). 받은 날, 금액, 남은 돈, 다음 회차는 서버 값 그대로이고, 늦게 받았어도 「원래 받을 날」과 「받은 날」 두 날짜만 다르게 보인다(연체 표시, 빨강, 「늦었어요」 없음). 영수증 줄은 그 회차의 `receiptDocumentId` 로 읽은 문서(API-DOC-03), 없으면 문서 목록(API-DOC-02)에서 회차 이름으로 찾고, 둘 다 없으면(또는 영수증 문서 읽기가 실패했고 목록에도 없으면) 그리지 않은 채 화면이 보이는 동안만 3초마다 회차, 문서 목록, 영수증 문서를 다시 읽는다. 다시 읽기는 화면을 연 뒤 10번(약 30초)까지이고, 읽기가 하나라도 실패하면(403, 404 포함) 바로 멈추며 영수증 줄 없이 그대로 둔다(`src/domain/moneyIn.ts` `receiptPollOn`). 회차나 문서 목록 다시 읽기가 볼 수 없음(403, 404, 본문 코드 없는 `HTTP_403`, `HTTP_404` 포함, `src/domain/cannotSee.ts` 한 목록)으로 실패하면 예전 화면을 두지 않고 a2 를 먼저 띄운다. 회차는 화면에 들어올 때마다 꼭 새로 읽고(`refetchOnMount: 'always'`, 전역 staleTime 30초 안에 약속 상세에서 넘어와도), 이 화면을 연 뒤 받은 회차로만 이번에 받은 회차와 「받은 회차 없음 → 약속 상세」를 정한다(새로 받았는지는 받은 시각이 아니라 성공 횟수 `dataUpdateCount` 로 본다. 같은 밀리초에 캐시를 넣고 다시 읽어도 빈 틀에 머물지 않게). 그 전에는 빈 틀이고, 새로 읽기가 실패하면(30초가 지난 캐시로 들어와 500 이 와도) 옛 금액 대신 a1 이다(PR #65 코드래빗, 진성민). 새로 받은 회차가 모두 다 받음(`PAID`)인데 약속이 아직 상환 중(`REPAYING`)이면(서버가 EVT-09 로 약속을 따로 바꾸는 사이), 화면이 보이는 동안 약속(API-CTR-02)을 조건이 처음 맞을 때 바로 한 번, 그 뒤 3초마다 다시 읽어 완납(`COMPLETED`)이 되면 알약을 「완납」으로 바꾸고 멈춘다. 완납 판정은 약속 상태 그대로이고, 화면을 연 뒤 10번(약 30초)까지, 약속 읽기가 실패하면(볼 수 없음 포함) 바로 멈춘다(`src/domain/moneyIn.ts` `completePollOn`). 막대 아래 글은 회차가 7칸 이상이면 빼고(다음 받을 날 타일에 같은 회차와 금액), 6칸까지는 칸에 안 들어가면 회차와 금액 사이에서만 줄을 바꾸고, 그래도 넓으면 글자를 9 까지 줄이거나 그 칸 글을 뺀다(`src/domain/barNotes.ts`, 390 폭은 피그마대로 한 줄). 영수증 표의 이름(「보낸 사람」)은 줄지 않고 값(긴 아이디)만 줄을 바꾼다. 머리 수달은 지갑 수달을 잘라 그린다(`BubbleHeader otterCrop`). PDF 를 만드는 중이어도 「영수증 보기 ›」는 늘 열린다. 감사 인사, 재촉, 입금 기록 고치기, 이자와 지연손해금 줄, 계좌번호는 없다. 피그마 F6e 의 단계 배지와 「1 / 2」, 구역 2(영수증)는 그리지 않는다(영수증은 F6f 화면으로 연다).

부품의 크기, 둥글기, 그림자, 상태별 색은 [디자인 토큰](design-tokens.md) 「부품 실측」 표를 따른다. 개발 모드에서 `/dev/ui`(웹 `http://localhost:8081/dev/ui`)를 열면 만든 부품을 상태별로 한 화면에서 본다(`src/dev/UiGallery.tsx`, 배포 빌드에서는 홈으로 감).

화면 문구는 공유 시안 v2 데이터 문구를 그대로 쓴다. 피그마 1208은 12.09에 탁유진이 계좌 용어를 「주계좌」로 모두 바꿨다. 공유 시안 v2 데이터 문구에 남은 「대표계좌」만 「주계좌」로 바꿔 쓴다(12.09 팀 확정). 카카오 a1도 아래 카카오 절을 따른다.

## 도메인 타입

`src/types/`가 기준이다. 바꾸면 PR 제목에 `[types]`를 붙인다. 서버가 주는 모양은 API 명세 초안 v0.6.15 「공통 데이터 정의」, 「코드 정의」의 이름과 값(대문자 코드)을 그대로 쓴다. 아래는 화면에서 자주 쓰는 칸만 줄인 것이고 전체와 주석은 `src/types/index.ts`에 있다.

```ts
type Role = 'lender' | 'borrower';          // 앱 역할. RoleRoute, roleText 의 열쇠
type PartyRole = 'LENDER' | 'BORROWER';     // 서버 역할(myRole, requesterRole, turnRole). toRole() 로 바꾼다

type Installment = {                        // API-TR-03 회차 한 줄
  installmentId: number;
  label: string;                            // '1', '2', '2-1', '2-2' (나눈 회차는 하이픈)
  dueDate: string;                          // 'YYYY-MM-DD'
  amount: number;                           // 원
  status: 'SCHEDULED' | 'PAID' | 'OVERDUE' | 'SUPERSEDED';
  overdueDays: number;
  paidAt?: string | null;
  payable: boolean;                         // 지금 갚을 수 있으면 true. 갚기 버튼은 이 값으로 켠다
  receiptDocumentId?: number | null;        // 영수증이 있으면. 서버는 주지 않고(명세 v0.6.88), 앱이 문서 목록(API-DOC-02)에서 채움(getInstallments)
};

type ContractDetail = {                     // API-CTR-02. 회차는 없고 API-TR-03 에서 따로 받는다
  contractId: number;
  contractNo: string | null;                // 'L-20261119-0042-2' (새 차용증이면 끝 번호 증가). 합의 전이면 null
  method: 'QR' | 'INVITE';
  status: ContractStatus;                   // 아래 「상태는 서버가 확정한다」 표
  endReason: EndReason | null;
  myRole: PartyRole;
  myAction: MyAction;                       // 지금 할 일. 화면은 이 값으로 고른다
  version: number;
  peer: Peer | null;                        // 상대 계좌는 오지 않는다
  pendingCancel: CancelRequest | null;
  pendingChange: ChangeRequest | null;      // 열린 변경 요청
  changeLimits?: ChangeLimits | null;       // 남은 변경 횟수(상환 중일 때). 앱은 계산하지 않는다
  // 협상, 서명, 송금 칸(turnRole, latestOffer, document, concludedAt 등)은 src/types 참고
};

type Contract = ContractDetail & { me: Role };  // getContract() 가 돌려주는 모양

type ChangeLimits = {
  changesUsed: number; changesMax: number;          // 수락된 변경 / 3
  requestsInCurrent: number; requestsMax: number;   // 지금 변경 안 요청(거둔 것 포함) / 3
  splitsUsed: number; splitsMax: number;            // 수락된 회차 나누기 / 3
};

type ChangeRequest = {
  changeId: number; changeGroupId: number; requestNo: number;  // requestNo 는 변경 하나 안에서 1~3
  type: 'SPLIT' | 'POSTPONE';
  requesterRole: PartyRole;
  before: ScheduleItem[];                   // {label, dueDate, amount}. 요청 때 안 끝난 회차 전부
  after: ScheduleItem[];
  message?: string;
  status: 'PENDING' | 'ACCEPTED' | 'APPLIED' | 'REJECTED' | 'WITHDRAWN' | 'EXPIRED';
  expiresAt: string;                        // 답 기한(보낸 뒤 24시간)
  rejectReasonCode?: 'MORE_INSTALLMENTS' | 'DATE' | 'AMOUNT' | 'OTHER' | null;
};
```

- 목록(API-CTR-01)은 `ContractCard`(`peerName`, `amount`, `installmentCount`, `myAction`, `changePending` 등)의 `items`와 `nextCursor`, `totalCount`다.
- 오류는 언제나 `ApiError` `{code, message, status, fieldErrors?, details?, traceId?}`로 던진다. v0.5의 `nextAction`은 없어졌다.
- 명세에 null 규칙이 없어 앱이 `null`로 가정한 칸은 `src/api/MISSING.md` 「백엔드와 맞출 것」에 있다.

## 목업

- 화면은 `src/api/*.ts` 함수만 부른다. 예: `getContract(contractId)`, `listContracts(scope)`, `getInstallments(contractId)`(있음), `sendChangeRequest(id, req)`(`change.ts`, 구현 예정, 아직 없음), `repayInstallment(installmentId, { approvalToken, amount }, idempotencyKey)`, `getTransfer(transferId)`(`repay.ts`, 10번 묶음, 서버 없음이라 목업). 대여 송금(API-CTR-23), 갚기(API-TR-04) 본문은 v0.6.15 기준 `approvalToken`(API-TR-04는 `amount`도)이고 `Idempotency-Key` 헤더를 보낸다.
- 함수 안은 `EXPO_PUBLIC_USE_MOCK=1`이면 `src/api/mock/`, 아니면 실제 호출이다. 실제 호출은 `request<T>(명세 Path)`이고 앞의 `/api/v1`은 `client.ts`가 붙인다. 응답이 명세 모양 그대로라 지금 있는 함수는 변환 없이 연다(`getContract`만 앱 역할 `me`를 붙인다).
- 목업 지연은 300ms로 통일한다(로딩 화면 확인용).
- 명세에 없는 것은 목업에 먼저 만들고 `src/api/MISSING.md`에 한 줄씩 적는다. 백엔드에 넘길 목록이다. 예: 찍은 뒤 연결 단계의 시간 제한, QR 값 모양.
- **예외 상태 스위치(`devState`)**: 개발 모드에서만 화면 오른쪽 아래 작은 버튼으로 연다. 패널에는 묶음 제목 없이 스위치 76개가 `DEV_FLAG_LABELS` 순서대로 한 줄씩 나열된다. 76개 중 앞 19개는 네트워크 오류, 약속 없음(빈 목록, F1e 홈), 연체(2-2회차가 `OVERDUE`, 계약은 `REPAYING` 그대로), 변경 요청 답 기다림(`pendingChange`. 연체, 오늘 갚는 날, 갚기 확인 중을 같이 켜면 요청의 바꾸기 전 2-2회차 날짜도 회차 원장과 같은 날, `postponeRequestFor`), 거절됨(변경 요청, 7c. 열린 요청 없이 `requestsInCurrent` 1, 거절된 요청은 변경 이력용 목업 `rejectedRequest`), 변경 3번 다 씀(`changesUsed` = `changesMax`), 오늘 갚는 날(F5c b1, 2-2회차 기한이 목업 오늘), 갚기 확인 중(F5a b3, F5c b3, `pendingRepayment` 가 `CONFIRMING`), 볼 수 없는 약속(F5a, F5c, F6f a2, `NOT_PARTY`), 영수증 PDF 만드는 중(F5a b4, F6f b2, `GENERATING`), 영수증 PDF 실패(F6f a3), 도우미 꺼짐(F5c s2, 도우미 목업 `src/api/mock/fixtures/assistant.ts`), 만료됨(변경 요청, 만료된 요청은 `expiredRequest`), 잔액 부족(F4f a2, F6a a3, 대여 송금 목업 `src/api/mock/fixtures/fund.ts` 와 갚기 목업 `repayStory.ts` 가 읽음), 대여 송금(F4f) 넷인 하루 이체 한도(`fundDailyLimit`, a5), 모의은행 점검(`fundMaintenance`, a3), 은행 연결 안 됨(`fundUnavailable`, a12), 취소 요청 응답 못 받음(`cancelReplyLost`), 그리고 카카오 미연동 로그인(a1, `KAKAO_NOT_LINKED`)이다. 만료됨은 지금 목업에서 읽는 곳이 없다(변경 PR 에서 연결). 패널 레이블 끝에 「(목업 없음)」으로 보인다. 카카오 미연동 로그인은 가입 목업(`src/api/mock/fixtures/signup.ts`)이 읽는다. 목업 카카오 로그인은 카카오 연동(F10c, 가입 뒤 a3)에 성공한 아이디로 들어간다(처음은 박도윤). 가입 대기인지는 아이디 로그인, 내 정보와 같은 기준이라, 그 아이디가 가입 중이거나 「주계좌 없음」을 켠 박도윤이 가입을 마치기 전이면 F1c. 다음 4개는 로그인(F1g, `src/api/mock/fixtures/auth.ts`) 스위치다: 다른 기기 로그인 끊음(`replacedOtherDevice` true, 토스트), 다른 기기에서 로그인됨(`sessionReplaced`)과 로그인 끝남(`sessionEnded`, 둘은 `src/api/mock/index.ts`, 아래 「토큰 재발급과 로그인 끝」), 로그인 너무 많이 시도(`RATE_LIMITED`). 목업 로그인 계정은 아이디 `doyun_park`, 비밀번호 `barobaro1!`(시험 값)이고 「주계좌 없음」을 켜면 PENDING 으로 로그인돼 F1c 로 간다. 켠 채 가입을 마치면 새로 고치기 전까지 약속을 시작할 수 있어요. 알림창을 다시 보려면 새로 고친 뒤 스위치를 다시 켜 주세요. 「주계좌 없음」부터 뒤 11개가 연결(F2, `src/api/mock/fixtures/connect.ts`) 스위치다: 주계좌 없음(`noMainAccount`, F2a a0), QR 만료(F2a a1, F2d a1), 이미 쓴 QR, 내 QR 찍음(F2d a1), 상대가 아니라고 함(F2a a2, F2d a3), 없는 아이디(F2b a1), 초대 만료(F2b a4, F2c a1), 초대 거둬짐(F2c a4), 초대 거절당함(F2b a5), 내 초대 아님(F2c a2, 초대 조회, 수락, 거절만 바꾸고 계약 상세는 그대로), 초대 응답 못 받음(`inviteReplyLost`, F2b 보내기와 거두기, F2c 받기와 거절이 서버에서는 되고 응답만 `TIMEOUT`). 연결 목업은 실제 시계로 3분이 지나면 끝나고, 패널의 「연결 목업 처음으로」로 다시 연다(연결에서 협상 목업으로 옮겨 간 계약도 함께 지움). 찍은 QR 값은 목업이 띄운 값이 아니어도 한 번만 쓰여서(F-CTR-05), 같은 값을 다시 찍어 보려면 이 버튼을 누른다. 그다음 4개는 협상(F3) 스위치다: 내용 바뀜, 합의 못 마침, 거둘 수 없음, 역제안 5번 다 씀(아래 「협상 목업」). 그다음 12개는 서명(F4) 스위치다(아래 「서명 목업」). 그다음 4개는 차용증 보기(F4n) 스위치다(아래 「차용증 목업」). 그다음 6개는 내 정보(F10, `src/api/mock/fixtures/user.ts`) 스위치다: 바꿀 계좌 없음(`noAccountCandidates`, F10b s2 안내 한 줄), 계좌 등록 실패(`accountRegisterFail`, F10b a2, F1c a3), 이미 다른 아이디의 카카오(`kakaoAlreadyLinked`, F10c a2), 상환 알림 못 읽음(`alertReadFail`), 저장 못 함(`alertSaveFail`), 날 없음(`alertNoDays`, 셋 다 F10h). 주계좌 바꾸기, 계좌 등록, 카카오 연결은 목업 안에 아이디마다 남아서(`userMock`) 페이지를 새로 열면 처음으로 돌아간다. 그다음 4개는 알림함(F9a, F9b, `src/api/mock/fixtures/inbox.ts`) 스위치다: 이하린 알림함(`inboxBorrower`), 알림 하나도 없음(`inboxEmpty`), 알림함 못 읽음(`inboxReadFail`), 모두 읽음 못 함(`inboxReadAllFail`). 그다음 2개는 본인인증과 계정 찾기(`src/lib/identity.ts`, `src/api/mock/fixtures/auth.ts`) 스위치다: 본인인증 창 실패(`identityFailed`, F1b a2, F1h 토스트), 가입한 아이디 없음(`accountNotFound`, F1h a3). 목업 본인인증은 테스트 인증 창(포트원 키가 있으면 포트원 테스트 창)을 마친 뒤 목업이 받는다(아래 「목업과 시험」). 비밀번호를 바꾸면 목업 로그인 비밀번호도 바뀌고(`authMock`), 페이지를 새로 열면 `barobaro1!` 로 돌아간다. 그다음 6개는 가입(F1b, `src/api/mock/fixtures/signup.ts`) 스위치다: 이미 쓰는 아이디(`loginIdTaken`, a5), 만 19세 미만(`signupUnderage`, a3), 이미 가입한 사람(`signupDuplicate`, a4), 진행하던 가입 있음(`signupResume`, a7), 본인인증 결과 모름(`signupResultUnknown`, a8. 가입 요청마다 처음 한 번만 503 이고 「다시 확인하기」는 성공해서, 웹에서 a8 이 개발 버튼을 가려도 넘어간다), 가입 시간 지남(`signupExpired`, 그 가입 요청과 잡은 아이디를 푼다). 본인인증까지 마친 아이디는 목업에 가입 계정으로 남아(`authMock.pending`) 그 아이디와 비밀번호로 로그인하면 가입 완료 전에는 F1c 로, 완료 뒤에는 홈으로 간다(페이지를 새로 열면 사라짐). 그다음 3개는 가입 마무리(F1c, F1d, `src/api/mock/fixtures/user.ts`) 스위치다: 은행 답이 늦음(`bankSlow`, F1c a2), 가입 때 등록된 계좌 없음(`signupNoAccount`, F1c 계좌 등록. 아래 「가입 마무리」의 예외 스위치), 가입 마치기 실패(`signupFinishFail`, F1d a4). 마지막 1개는 PIN 잠김(`pinLocked`, `src/api/mock/fixtures/pin.ts`, 5번 틀린 것으로 봄 → F1i a2, F10g 잠김 창. F1j 로 새 PIN 을 정하면 풀림)이다. 목업 PIN 은 가입을 마친 박도윤 기준 `258036`(시험 값)이고, 바꾸거나 다시 정한 PIN 은 페이지를 새로 열 때까지 남는다. 가입 대기 계정(「주계좌 없음」 박도윤, 가입 완료 전인 가입자)은 PIN 을 정하기 전이라 PIN 확인과 다시 정하기(F1j, 「PIN 잠김」을 켜도)가 `PIN_NOT_SET` 으로 거절되고(토스트 「PIN을 아직 정하지 않았어요. 가입을 마쳐 주세요.」), 가입 완료(F1d) 뒤에는 그때 정한 PIN 으로 확인된다. 시안의 「예외 보기」 버튼은 앱에 넣지 않는다.
- DEV 패널 「상대 한 단계(연결)」: 가장 최근에 만든 연결 목업(`latestConnectId`)에서 상대가 할 일을 한 단계 한다. F2a 는 띄운 QR → 하린이 찍음 → 하린이 맞아요 → (내가 맞아요 뒤) 하린이 조건 보냄(`RESPOND_OFFER`, `latestOffer`). 할 일이 없으면 토스트 「지금은 상대가 할 일이 없어요」. QR 값이 30초를 넘겼으면 목업이 `JOIN_EXPIRED` 로 막는다(화면이 2초 전에 새 값을 받으므로 보통은 통과). F2d 는 찍은 QR → (내가 맞아요 뒤) 도윤이 맞아요(`NEGOTIATING`, s4). F2b 는 보낸 초대 → 하린이 받음(`NEGOTIATING`, s3) → (내가 빌려주는 사람이면) 하린이 조건 보냄. F2c 는 내가 빌려주는 사람인 초대(`/connect/open/7002`)를 받은 뒤 하린이 조건 보냄.
- **협상 목업(F3a, F3b, `src/api/mock/fixtures/negotiate.ts`)**: 연결 목업이 협상 중(`NEGOTIATING`)으로 만든 계약은 협상 요청이나 상대 흉내가 처음 닿을 때 협상 목업으로 옮겨 오고, 그 뒤로는 협상 목업이 상세(API-CTR-02)를 준다(옮기기 전에는 연결 목업 값 + 남은 역제안 5). 주소로 바로 여는 시작 번호: `/contract/3001/negotiate` F3a s1(첫 제안 쓰기), `3002` F3b s1(1차 제안 받음), `3003` F3a s3(도윤님 역제안 받음), `3004` F3b s4(3차 제안 받음), `3005` F3f s3(박도윤이 역제안을 거둔 뒤), `3006` F3f s3(이하린이 첫 제안을 거둔 뒤), `3101`~`3109` 끝난 협상(F3c = `3101` 내가 거절, `3103` 내 차례에 24시간 / F3f = `3102` 내가 서명 전 그만둠, `3104` 하린님 거절, `3105` 하린님 차례에 24시간, `3106` 5번 넘김, `3107` 내가 「모르는 사람이에요」로 끊음, `3108` 하린님이 끊음 / F3d d1 = `3109` 하린님이 서명 전에 그만둠, 안전 멈춤과 같은 화면). 시작 번호는 홈 목록에 올리지 않는다. 시각은 실제 시계라 답 기한 24시간이 지나면 읽을 때 `EXPIRED` 로 끝난다. 협상 스위치 4개: 내용 바뀜(`negotiateConflict`, 제안, 거두기, 합의, 거절이 `VERSION_CONFLICT` → F3a a6, F3b a9), 합의 못 마침(`agreeUnavailable`, 합의가 503 → F3a a7, F3b a10), 거둘 수 없음(`offerNotWithdrawable`, 거두기가 `INVALID_STATE` → a6, a9), 역제안 5번 다 씀(`counterUsedUp`, `counterRemaining` 0 → 「역제안」 막힘, F3b a1. 그래도 보내면 `COUNTER_LIMIT_EXCEEDED` 와 계약 파기. 서명 단계 상세에도 0 이라 F4c, F4h 「다시 협상」이 막히고 F4h s1 안내가 바뀜). DEV 패널 「상대 한 단계(협상)」는 마지막으로 연 협상 계약에서 상대가 할 일을 한다(내 제안을 기다리면 상대가 역제안, 남은 수 0 이면 합의 / 상대 첫 제안 전이면 하린 1차 제안). 그 아래 작은 버튼 「합의」, 「거절」, 「거둠」(내가 답할 상대 제안을 상대가 거둠), 「24시간」(답 기한 지남). 「협상 목업 처음으로」는 협상 목업과 시작 번호를 처음으로 되돌린다. 페이지를 새로 열어도 처음으로 돌아간다.
- 협상 화면 다시 읽기: 실시간 소식(RT-06, 07)이 끊길 때를 대비해 내 `myAction` 이 `WAIT_OFFER` 일 때만 5초마다 상세를 다시 읽는다(`src/features/negotiate/shared/hooks/negotiateStage.ts`). 그 밖(내 차례, 끝남)은 멈추므로 상대가 그사이 움직이면 누른 요청이 409 로 막혀 「내용이 바뀌었어요」 → 「다시 불러오기」(상세를 다시 읽고 서버 구역으로 바로 넘김). 협상 요청(`src/api/negotiate.ts` 훅)은 성공, 실패 모두 상세와 목록, 협상 기록을 다시 읽고 그동안 버튼을 잠근다(응답에 새 version 이 없음, MISSING.md M2). 그 다시 읽기까지 실패하면 옛 조건으로 이어서 누르지 못하게 「불러오지 못했어요」 → 「다시 불러오기」, 「홈으로」만 둔다(쓰던 조건은 남김). 못 읽은 채, 또는 요청을 보내는 중에 나갔다 캐시로 다시 들어오면 첫 다시 읽기가 끝날 때까지 바꾸는 동작(쓰기, 보내기, 거두기, 합의, 거절, 모르는 사람)을 요청 중처럼 잠그고(`entryHeld`, 앱 뒤로와 「홈에서 기다리기」는 그대로), 읽으면 풀고 또 실패하면 같은 안내를 띄운다. 무효화되지 않은 성공 상세로 들어오면 잠그지 않는다. F3a a6, F3b a9 는 처음엔 「다시 불러오기」 하나(피그마)이고 읽기에 실패했을 때만 「홈으로」가 붙는다. 409 뒤 이미 다시 읽었으면 또 읽지 않고 닫는다. 이 알림창들이 뜨면 열어 둔 확인창, 금액 창, 달력은 닫힌다. 요청은 `networkMode: 'always'` 라 오프라인에서 누른 합의가 나중에 저절로 나가지 않는다. 결과를 모르는 실패(`isResultUnknown`: 네트워크, 시간 초과, `HTTP_504`)는 다시 보내지 않고 다시 읽은 상태를 보인다.
- **서명 목업(F4a, F4b, F4c, F4e, F4h, F4m, `src/api/mock/fixtures/sign.ts`, `original.ts`)**: 계약 상태는 협상 목업 저장소가 이어서 들고 있다(협상에서 합의하면 그 계약이 안전 확인으로 이어짐). 주소로 바로 여는 시작 번호(`signSeeds.ts`, 박도윤 쪽): `/contract/4001/sign` F4a(처음 맺는 약속), `4002` F4a 질문 없음(전에 맺은 적 있는 상대), `4003` 앱이 확인하지 못한 줄, `4004` F4b(이미 멈춘 협상), `4005` F4c(안전 확인을 이미 통과함), `4006` F4e s1(비대면 계약, 내 서명을 마치고 기다림), `4007` 비대면 계약의 F4c(안전 확인을 이미 통과함, 서명하면 F4e). 이하린 쪽: `4011` F4h s1(처음 맺는 약속), `4012` F4h 질문 없음, `4014` F4m(이미 멈춘 협상), `4015` F4h s2(안전 확인을 이미 통과함). 목업의 내 정보는 늘 박도윤이라 빌리는 사람 쪽에서는 원문과 서명 줄의 내 이름을 이하린으로 둔다(`src/api/sign.ts` `useMyName`). 스위치: 안전 확인 응답 못 받음(`safetyReplyLost`, 서버는 저장하고 응답만 `TIMEOUT`), 이미 안전 확인에 답함(`safetyAnswered`, 다른 기기에서 먼저 통과한 것으로 보고 `SAFETY_ALREADY_ANSWERED`), 합의안 바뀜(`signOfferChanged`, 안전 확인이나 다시 협상이 닿기 직전에 새로 합의한 것으로 두어 `VERSION_CONFLICT`. 켜 두면 보낼 때마다 또 바뀜), 원문 만드는 중(`originalGenerating`), 원문 지문 다름(`originalHashMismatch`), 원문 받기 실패(`originalFetchFail`), 다시 협상 응답 못 받음(`reopenReplyLost`). 서명(API-CTR-22) 스위치: 서명 저장 못 함(`signUnavailable`, 503, 저장 안 함), 서명 지문 다름(`signHashMismatch`, `HASH_MISMATCH`), 서명 본인 아님(`signIdentityMismatch`, `IDENTITY_MISMATCH`), 서명 응답 못 받음(`signReplyLost`, 서버는 저장하고 응답만 `TIMEOUT`), 서명 요청 사라짐(`signRequestLost`, 서버에 닿지 않고 `TIMEOUT`). 포트원 인증 실패는 기존 「본인인증 창 실패」(`identityFailed`). 목업 서명은 둘째 서명이면 `CONCLUDED`(송금 기한 +24시간)로 바꾸고, 저장에 쓴 인증 ID 는 다시 받지 않는다(`IDENTITY_MISMATCH`). 원문 목업(`original.ts`)은 진짜 PDF 대신 원문 글과 조건을 이은 바이트를 주고, 지문은 그 바이트의 SHA-256 이다. DEV 패널의 「그만둠」, 「다시 협상」, 「새 합의」, 「서명」은 지금 보는(없으면 마지막으로 연) 계약에서 서명 단계 상대가 할 일이다(내가 먼저 서명했으면 「서명」으로 체결. 「새 합의」는 합의를 풀고 갚을 기한을 바꾼 새 제안에 다시 합의한 것까지 한 번에 해, 보는 도중 합의안이 바뀐 때를 본다). 「협상 목업 처음으로」가 서명 번호도 되돌린다.
- **대여 송금 목업(F4f, `src/api/mock/fixtures/fund.ts`, `fundStory.ts`)**: 계약 상태는 협상 목업 저장소가 이어서 들고 있다(서명까지 마친 계약도 그대로 보낼 수 있음). 주소로 바로 여는 시작 번호(박도윤이 이하린에게 30만 원, `FUND_SEED_IDS`): `/contract/4021/fund` s1 → s4, `4022` s1b(내가 취소를 요청함), `4023` a7(상대가 취소를 요청함), `4024` 확인 중(결과가 오지 않음, 반환 보류도 이 모습), `4025` 40초 뒤 자동 취소, `4026` 이미 자동 취소됨, `4027` 은행 답이 12초 걸림(a11 → s4), `4028` a6(돌려받음), `4029` a13(같은 계좌), `4030` 받는 계좌 정지, `4031` 접수됐는데 응답만 못 받음, `4032` 요청이 두 번 다 닿지 않음(3분 20초 뒤 못 보냄), `4033` 첫 요청만 닿지 않음(다시 보내 s4), `4034` 접수됐는데 503(확인 중 → s4). 스위치: 잔액 부족(`insufficientBalance`, a2), 한도(`fundDailyLimit`, a5), 은행 점검(`fundMaintenance`, a3), 은행 연결(`fundUnavailable`, a12), 취소 응답 못 받음(`cancelReplyLost`), PIN 잠김(`pinLocked`). DEV 패널의 「취소 요청」, 「거둠」, 「동의」, 「거절」은 상대가, 「24시간」, 「도착」, 「반환」은 시간과 은행이 할 일이다. 「협상 목업 처음으로」가 송금 번호와 열어 둔 화면의 보내기 잠금도 되돌린다. 빌리는 이하린 쪽(F4i, F4j)은 `/contract/4041/fund` s1(DEV 「보내기」를 누르면 보내는 중 → F4j), `4042` s2(내가 취소를 요청함), `4043` a3(상대가 취소를 요청함), `4044` 보내는 중(결과가 오지 않음), `4045` 40초 뒤 자동 취소(a9), `4046` 이미 도착함(약속 상세로).
- **차용증 목업(F4n, `src/api/mock/fixtures/signedPaper.ts`)**: 송금 전은 `/contract/3201/sign/document`(맺은 약속, 내려받기 잠김)나 서명 목업에서 체결까지 간 약속, 상환 중은 `1042`(회차를 나눈 새 차용증, `?pdf=1` 이 대체된 판), 취소된 약속 `1305`, 다 갚은 약속 `1306`, 도우미 이야기 약속 `1071`, `1072`, 묶음 조정 요청을 받은 약속 `1081`(새 일정이 적용된 뒤의 두 판은 `/contract/1081/change/review?devState=7m-applied&requestId=8101` 을 연 뒤 앱 안에서). 수락됐지만 새 차용증 서명 전은 `/(tabs)/helper?devState=b8` 을 연 뒤 앱 안에서 `1071` 의 차용증 보기(다른 약속은 내가 빌린 약속만 `contractId` 를 같이 줌, 예: `42`). PDF 바이트는 목업이 만들고 「목업 문서」라고 적혀 있다. 앱 목업의 「내려받기」는 열리지 않는 예시 주소를 연다. 스위치 넷: 차용증 PDF 만드는 중(`signedPdfMaking`), 받기 실패(`signedPdfFail`), 주소 만료(`signedPdfExpired`, 첫 받기만 403), PDF가 원문과 다름(`signedPdfBroken`, `DOCUMENT_INTEGRITY_FAILED`).
- **서명 단계 요청(안전 확인, 서명 전 그만두기, 다시 협상, 서명)은 되돌릴 수 없다.** 결과를 모르면 저절로 다시 보내지 않고 상세부터 다시 읽는다. 요청 중인지(`useSignSending`)와 요청 뒤 다시 읽지 못했는지(`useSignUnread`)는 쿼리 저장소에 있어 화면을 나갔다 와도 버튼이 잠겨 있다. 두 요청은 상세만 기다리고 홈 목록은 기다리지 않는다. 고른 답은 화면 안에만 있고, 보낼 때도 `sealOnce` 로 감싸 요청 기록에 남기지 않는다. 안전 확인(API-CTR-20)과 다시 협상(API-CTR-21)에는 사용자가 보고 답한 합의안의 번호(`offerId` = `latestOffer.offerId`)를 싣는다. 지금 합의안과 다르면 서버가 `VERSION_CONFLICT` 로 거절한다(API 명세 v0.6.59. `version` 은 상대가 서명해도 바뀌어 쓰지 않음). 보는 도중 합의안이 바뀌면 답과 알림창을 지우고 새 조건으로 처음부터 그린다. 보내기 직전에 번호를 새로 읽어 바꾸지 않는다(옛 답이 새 합의에 적용됨). 빌리는 사람의 「잘 모르겠어요」는 서버에 남기지 않기로 해, 앞 질문의 「네」로 멈출 때도 싣지 않는다. 서명 단계(`SIGNING`) 동안은 내 차례여도 5초마다 상세를 다시 읽는다(두 사람이 각자 진행해서 상대가 먼저 그만둘 수 있음, `src/features/sign/shared/hooks/signStage.ts`).
- **서명 전 원문(F4c, API-DOC-01)**: 요약(s1)은 원문 조건 `terms` 로만 그린다(상세의 `latestOffer` 가 아님). F4c 를 열면 PDF 바이트를 받아 앱이 SHA-256 을 계산하고(`src/lib/sha256.ts`. 웹은 `crypto.subtle`, 앱은 `expo-crypto` 의 `digest` 로 기기에서 계산. JS 계산은 목업 지문과 대조용) 서버 `docHash`(대소문자 무시)와 같을 때만 원문 종이를 보인다(`src/features/sign/shared/hooks/useOriginalDocument.ts`, `originalState.ts`). 다르면 요약을 흐리게 하고 「다시 받기」. 이 확인은 「받은 PDF = 서버 원문」까지이고, 화면 글(`content`, `terms`)이 그 PDF 와 같은지는 서버가 같은 원본에서 만들어 보장해야 한다(MISSING.md 「원문 글」). PDF 받기는 30초 제한이 있고, 실패하면 원문을 한 번 새로 읽어 새 주소로 한 번 더 받는다. 바이트는 계산 뒤 버리고 주소와 지문은 로그에 남기지 않는다. 원문 쿼리 키는 합의한 제안 번호마다 따로 두고 화면이 없으면 바로 지워(gcTime 0) 다시 합의한 뒤 옛 원문을 그리지 않는다. 종이 글은 서버가 준 `content` 를 그대로 그린다(앱 가안, MISSING.md).
- **서명 저장(F4c s2 → s5, F4h s3 → s4, API-CTR-22, 4.4.3(2/2), 4.4.6)**: 두 역할이 같은 화면(`sign/shared/ReadAndSign/`)을 쓴다. 아래 번호는 F4c 기준이고 F4h 는 a1 이 a3, s5 가 s4, s3 이 s6 이며 체결(s4) 대신 F4i 로 간다. 비대면 계약의 빌려주는 사람은 s3, s4 대신 F4e s1, s2 다. 원문 지문이 확인되고(위), 원문 종이 끝이 화면에 들어오도록 내리고(`reachedEnd`, 여유 24), 손서명칸에 그리고(선 길이 24 이상), 필수 확인 2개를 모두 체크해야 「인증하고 서명하기」가 켜진다(`src/features/sign/shared/hooks/signSubmit.ts` `canSign`). 누르면 서명 그림을 PNG 로 만들어 메모리에만 두고 s5 「서명 저장 전에 본인 확인해요」로 바꿔 그린다. 「본인 확인하기」는 이미 있는 포트원 인증(`src/lib/identity.ts` `startIdentityVerification`, 인증 ID 는 앱이 만든 UUID)을 열고, 마치면 multipart(`version`, `signImage` PNG, `docHash`, `consents` JSON, `identityVerificationId`)로 서명을 보낸다(`src/api/sign.ts` `submitSignature`. 본문 바이트는 `src/lib/multipart.ts` 가 만들고 앱은 `expo/fetch` 로 보냄. 응답 대기 20초). 인증 창 자리는 앱 뿌리 `app/_layout.tsx` 하나(로그인 묶음 밖인 서명 화면도 열어야 해서 옮김). 실패: 인증 실패, 취소, `IDENTITY_MISMATCH` → a1 「본인 확인이 안 됐어요」(「다시 인증하기」는 알림창만 닫고 s5 로. 닫히는 알림창 위에 인증 창을 바로 열면 iOS 가 보이지 않아서). 503(본문 코드 없는 503 포함) → 「지금 서명을 마치지 못했어요」, 「다시 시도」는 같은 그림, 지문, 확인, 인증 ID 를 다시 보낸다(team-hub 업무 「[앱] F4c, F4h 서명 저장 실패 알림창 추가」). 응답 없음, 504(본문 코드가 `UPSTREAM_UNAVAILABLE` 이어도), 본문 코드 없는 다른 5xx, 409 `REQUEST_IN_PROGRESS` 는 다시 보내지 않고 상세를 읽고 2초 뒤 다시 읽어(처리 중은 세 번까지), 내 서명이 있으면 s3, 체결이면 s4, 없으면 같은 알림창. 다시 읽기가 실패하면 「불러오지 못했어요」. `HASH_MISMATCH` 는 원문을 다시 받고 읽기부터(서명과 체크를 비움). 앱으로 돌아와 다시 읽은 원문의 서버 지문이 바뀌어 있어도 같다: 끝까지 읽음, 서명, 체크를 비우고 「원문이 바뀌었어요」를 알린다. 인증 창이 떠 있으면 이 화면이 연 창을 닫고 그 결과로 서명을 보내지 않는다. 이미 서명 저장을 보냈으면 결과를 기다려, 저장됐으면 그대로 넘어가고 저장되지 않았으면 「다시 시도」 대신 읽기부터 다시 한다(`useSignSubmit.ts` `originalChanged`). `CONSENT_REQUIRED` 는 체크를 다시. 이미 저장됐는데 다시 보내도 서버가 `INVALID_STATE`(옛 이름 `ALREADY_SIGNED`) 와 「인증 한 건은 서명 한 번」으로 막는다(멱등 키 없음). 모바일 웹(포트원 키가 있을 때)은 인증 앱을 다녀오면 화면이 새로 열려 서명이 지워지므로 서명을 지원하지 않는다(버튼을 끄고 「휴대폰 웹에서는 서명할 수 없어요. 앱에서 해 주세요」). 안드로이드 뒤로는 s5 에서 s2 로. 손서명칸에 그리는 동안은 본문 스크롤을 멈춘다. 선 좌표는 칸 폭이 아니라 폭 320 기준(`viewBox`, `src/ui/sign/signatureStrokes.ts` `PAD_VIEW_WIDTH`)이라 서명한 뒤 칸 폭이 바뀌어도(데스크톱 웹 창 줄이기, 기기 돌리기) 서명 전체가 칸 안에 보인다. 인증 창이 열린 채 서명 화면이 사라지면(같은 주소에서 「약속을 찾을 수 없어요」로 바뀜 등) 그 화면이 연 창만 닫는다(`identityWindowHold.ts`, 웹 PC 포트원 창은 SDK 창이라 닫지 못하고 결과만 버림). 스크롤이 없을 만큼 화면이 크면 원문 자리를 잰 때 끝까지 읽은 것으로 본다. 그림과 인증 ID 는 요청 기록에도 남기지 않는다(`sealOnce`).
- 협상 기록(F3e)은 상세(API-CTR-02)를 읽은 뒤 기록(API-CTR-17)을 읽는다. 협상 중에 읽어 둔 기록에는 마지막 답이 빠져 있을 수 있어 쿼리 키를 따로 둔다(`useOfferRecord`, 끝난 협상과 맺은 약속 둘로 나눔. 맺은 약속의 상태가 바뀌어도 다시 부르지 않음). 상대가 거둔 제안, 끝난 이유, 누가 끝냈는지는 화면에 넣지 않는다(F-CTR-12, F-CTR-15). `offersPurgeAt` 이 지났으면 기록을 부르지 않고 a1 을 띄우고, 화면을 열어 둔 채 지나도 a1 로 바꾼다. 마지막 조건 카드는 거두지 않은 마지막 제안으로만 그린다(서버 `finalTerms` 는 상대가 거둔 조건일 수 있어 쓰지 않음, MISSING.md). 갚는 중에 조건을 바꿔 끝 번호가 늘어난 약속(`…-0042-2`)은 합의한 조건 옆에 차용증 번호를 붙이지 않는다. 다른 화면으로는 F3e 에 들어온 뒤 한 번 읽은 상세로만 보내고(캐시가 새것이어도 한 번 읽음), 읽지 못하면 「불러오지 못했어요」를 보인다. 목업으로 볼 때는 끝난 협상 번호에 `/history` 를 붙이고(`/contract/3104/negotiate/history`), 기록 확인용 번호가 따로 있다: `3201` 맺은 약속, `3202` 거둔 역제안(상대가 거둔 제안도 있지만 보이지 않음), `3203` a1 기록 지워짐, `3204` 회차마다 다른 금액과 다음 날 끝남, `3205` 오간 제안 없음, `3206` 12회차, `3207` 내가 거둔 제안만. 기본 약속 `42`, `1042`(조건을 바꾼 뒤라 번호 없음)와 홈의 `1043`, `1044`(한 번에 합의)도 기록이 열린다.
- 협상 확인창(합의, 거절, 거두기, 연결 끊기)은 연 때의 제안 번호, version, 구역에 묶인다(`useOfferDialog.ts`). 여는 동안 상대가 제안을 거두고 새로 보내면 창이 닫히고 토스트 「하린님이 새 제안을 보냈어요」가 뜬다. 「다시 합의」도 합의하려던 제안이 그대로일 때만 보인다.
- 받은 제안의 바뀐 표시: 빌릴 돈, 기한, 첫 날, 회차 수는 위 칸, 회차별 금액이나 중간 날짜만 바뀐 것은 그 회차 줄에 이전 값 줄 긋기 + →(`termsDiff.ts` `changedLines`). 기한이나 빌릴 돈이 바뀌어 같이 달라진 줄은 표시하지 않는다.
- 협상 날짜 글은 제안을 보낸 날(쓰는 중이면 오늘)부터 1년 안이면 「4월 30일」, 그보다 멀면 「2028년 4월 30일」로 해를 붙인다. 바뀐 두 날은 해가 다르거나 멀면 「2027.04.30 → 2028.04.30」(`negotiateText.ts`).
- F2d 목업 QR 값: 개발 모드(`__DEV__`)에서만 s1 판 아래에 「목업 QR 값」 칸과 「이 값으로 찍기」가 보인다(`src/dev/MockQrInput.tsx`, 실제 빌드에는 그려지지 않음). 웹과 카메라 없는 기기에서 찍기를 확인하는 길이다. 기본값 `mock-qr-doyun-1` 은 박도윤이 띄운 QR 로 받고, F2a 에서 띄운 값(`mock-qr-5001-…`)을 넣으면 a1(내 QR), 같은 값을 다시 찍으면 「맞아요」 전에는 처음 연결로 돌아가고(명세 v0.6.74), 그 뒤에는 a1. 내 QR 과 이미 쓴 QR 의 코드는 명세 v0.6.77 에서 `JOIN_EXPIRED` 로 합쳐졌다. 목업도 `JOIN_EXPIRED` 로 답하고, 화면은 옛 코드(`SELF_SCAN`, `JOIN_ALREADY_USED`)도 a1 로 받는다. 찍은 연결은 이하린 시점이라 박도윤 시점 홈 목록에는 올리지 않는다.
- 연결 화면은 `useContract(contractId, { refetchInterval })` 로 상세를 다시 읽는다. 실시간 소식(4.1.5)이 끊길 때를 대비해 그대로 둔다. 간격은 지금 상세로 정한다(F2a: 연결 중 3초, 연결 뒤 조건 기다림 5초, 그 밖 멈춤, `src/features/connect/starter/F2aShowQr/hooks/connectStage.ts` / F2d: 상대 확인 중 3초, 연결됨과 끝남은 멈춤, `src/features/connect/joiner/F2dScanQr/hooks/scanStage.ts`). QR 값은 `useQrToken`(`src/api/connect.ts`)이 끝나기 2초 전에 새로 받고, 이 시각과 3분 막대는 서버 시계로 잰다(받은 QR 로 서버와 폰 시계 차이를 어림, F-CTR-05). QR 받기가 실패하면 1, 2, 4초 뒤 다시 해 보고 멈춘 뒤 「다시 받기」를 보인다. 다시 읽기는 화면이 보일 때만 돌고, 앱이 백그라운드면 멈춘다(`app/_layout.tsx` 가 AppState 를 TanStack Query focusManager 에 이어 줌, 공통 파일).
- F2a s2 에서 서버가 아직 QR 을 기다리는 동안(WAITING_PEER) 화면을 떠나는 이동(앱 뒤로 버튼, 「비대면 계약으로 바꾸기」, 앱의 안드로이드 뒤로와 iOS 밀기)은 QR 계약을 먼저 닫고(API-CTR-10) 이어 한다. 앱은 `usePreventRemove` 로 가로채고, 웹은 가로채지 않는다(「사이트에서 나갈까요?」 창이 뜨므로). 웹 브라우저 뒤로로 화면이 사라지면 그때 상세를 다시 읽어 아직 `WAITING_PEER` 일 때만 닫고(다시 읽기나 닫기가 실패하면 그대로 두고 3분 뒤 서버가 끝냄), 웹 새로고침은 닫지 않는다(3분 뒤 서버가 끝냄). 상대가 이미 찍은 뒤(도착 띠 3초 포함)에는 확인 없이 끊지 않는다: 띠 중 뒤로는 서버 구역으로 넘기고, 끊기는 s3 「연결 끊기」(a4)로만. 끊기 직전에도 상세를 한 번 다시 읽어 아직 `WAITING_PEER` 일 때만 끊는다(다시 읽기 3초 사이 상대가 찍은 경우). 끊기 요청에는 다시 읽은 상세의 `version` 을 싣고(API v0.6.30), 다시 읽은 뒤 끊기 요청이 닿기 전 아주 짧은 사이에 상대가 찍었으면 서버가 `VERSION_CONFLICT`(409)로 막으므로 앱은 상세를 다시 읽어 다음 구역으로 넘긴다. 다시 읽기에서 없음, 당사자 아님(404, 403)이 오면 앞서 읽은 상세가 있어도 「약속을 찾을 수 없어요」로 바꾼다. 웹 브라우저 뒤로를 띠 중에 누르면 가로채지 못해 화면은 s1 로 가지만 연결은 끊지 않고 남는다(홈에서 다시 들어옴). 화면이 스스로 떠나는 이동(F2e, 약속 상세, a1 새 QR 등)은 가로채기를 끄고 보낸다. a1 「새 QR 만들기」가 주계좌 없음으로 실패하면 `/connect?noAccount=1` 로 돌아가 a0 을 바로 연다.
- F2d 찍기: 카메라(`expo-camera`, QR 만)는 s1 을 보는 중이고 화면이 보이고 앱이 앞에 있고, 찍기를 보내는 중이 아니고 a1 이 닫혀 있을 때만 켠다. 읽은 값은 빈 값을 버리고, 쓸 수 없다고 답을 받은 값(a1)은 그 화면에서 다시 보내지 않고, 같은 값은 응답을 받은 때부터 2초 동안 무시한 뒤 `useSingleFlight` 로 한 번만 보낸다(`scanStage.ts` `scanDecision`). 찍기를 보내는 중에는 앱 뒤로 버튼, 앱의 안드로이드 뒤로와 iOS 밀기를 무시한다(서버에는 붙었는데 앱이 계약 번호를 잃지 않게, 웹 브라우저 뒤로는 막지 않음). 성공한 뒤 첫 상세 읽기가 실패하면 s1 자리에 「불러오지 못했어요」와 「다시 불러오기」. 찍기 성공부터 첫 상세를 읽을 때까지(읽는 중, 첫 읽기 실패 판)는 앱 뒤로 버튼, 앱의 안드로이드 뒤로와 iOS 밀기로 떠나지 않는다(떠나면 서버에는 붙은 연결이 남고 앱은 계약 번호를 잃으므로). 이때 뒤로는 실패 판이면 다시 불러오기, 읽는 중이면 무시. 찍기 응답을 받은 때부터 3분이 지나면(연결은 QR 을 연 때부터 3분이라 이미 끝남) 놓아 주어 방식 고르기로 나간다(`scanStage.ts` `holdsBeforeFirstRead`). 경과는 응답을 받은 폰 시각(`connectKeys.scan` 캐시의 `receivedAt`)부터 폰 시계로 잰다(서버 시각 `joinedAt` 과 폰 시각을 바로 비교하지 않음). 웹 브라우저 뒤로는 결정 2대로 막지 않는다. 성공하면 응답을 `connectKeys.scan` 캐시에 넣고 주소에는 계약 번호만 붙인다(토큰은 주소에 넣지 않음). 카메라 권한이 없으면 같은 판 안에 「카메라 허용하기」 또는 「설정 열기」. 웹에서 권한 창을 닫으면 상태가 다시 「아직 묻지 않음」으로 오므로, 한 번 묻고 답을 받은 뒤에는 그때도 「카메라 허용하기」를 보인다(`scanStage.ts` `cameraPermissionView`). 설정에 다녀와 앱이 다시 앞으로 오면 권한을 다시 읽는다(`ScanFrame.tsx`, 안드로이드는 화면을 나갔다 오지 않아도 카메라가 켜짐). s2 「내 주계좌」는 내 정보(API-USR-19 `useMe`)로만 그린다(찍기 응답에는 없음, 명세 v0.6.74). 아직 못 읽었거나 실패했으면 F2a s4, F2c s2 와 같게 줄을 숨기고 「맞아요」는 그대로 둔다. 상대만 확인하는 단계이고, 주계좌가 없으면 찍기가 `ONBOARDING_INCOMPLETE` 로 막힌다. 목업 내 정보는 박도윤이라 이하린 화면인 F2d 에도 박도윤 주계좌가 보인다.
- F2d 뒤로: 상대가 이미 붙은 뒤(s2, s3)에는 확인 없이 끊지 않는다. 앱 뒤로 버튼, 앱의 안드로이드 뒤로와 iOS 밀기는 a4 「연결을 끊을까요?」를 열고 「끊기」만 API-CTR-10(`version` 실음)을 부른다. 웹은 가로채지 않고 웹 브라우저 뒤로로 화면이 사라져도 끊지 않는다(연결은 남고 같은 주소를 다시 열면 같은 구역). 띠 중 뒤로는 끊지 않고 다음 구역으로 넘긴다. 「맞아요」 요청이 도는 동안은 a4 를 열지 않는다(요청은 한 번에 하나라 그사이 「끊기」가 무시되지 않게). s1 뒤로는 방식 고르기, s4 뒤로는 홈. 「약속을 찾을 수 없어요」 판(404, 403)은 a4 가 없어 가로채지 않는다(앱 뒤로 버튼과 「처음으로」는 방식 고르기).
- 끝난 연결: 내가 끝냈으면(F2a a3, a4, F2d a2, a4, 다른 기기) F2e. 상대가 끝냄은 보는 도중이면 그 자리 알림창(F2a a2 / F2d a3), 화면을 열었을 때 이미 끝나 있었으면 F2e. 3분 지남: 명세상 연결은 QR 을 처음 연 때부터 3분 뒤 만료이고(API-CTR-05) 상대가 찍은 뒤(`PEER_JOINED`, `PEER_CONFIRMED`)에도 같은 `expiresAt` 이 있다(v0.6.30 `ContractDetail.expiresAt`). F2a 는 찍기 전(s2)을 보는 도중이면 a1 「QR은 3분 안에 찍어야 해요」, 찍힌 뒤(s3, s4)를 보는 도중이거나 열었을 때 이미 끝나 있었으면 F2e s3(a1 글이 찍힌 뒤에는 맞지 않아서, `connectStage.ts` `expiredBeforeScan`). 상대가 만료 직전에 찍으면 다시 읽기(3초) 사이에 `PEER_JOINED` 를 건너뛰고 끝난 상세가 올 수 있으므로, 마지막으로 본 구역이 s2 여도 끝난 상세에 `joinedAt` 이 있으면 찍힌 뒤로 보고 F2e s3 으로 간다. F2d 는 만료 알림창이 없어 보는 도중(s2, s3)이어도 F2e s3. 알림창을 열 수 없는 끝난 상태에서는 F2d 가 뒤로를 가로채지 않는다. F2e s3 라벨 줄은 찍기 전 만료(F2a 를 열었을 때 이미 지났고 찍힌 적 없음)만 「QR은 3분 안에 찍어야 해요」이고, QR 을 찍은 뒤 만료(F2d 쪽 만료 전부, F2a 에서 찍힌 뒤 만료)는 「연결을 마치기 전에 3분이 지났어요」다(사용자 12.17 결정, 큰 문장과 버튼은 같음). F2a 는 상세에 `joinedAt` 이 있으면(보던 구역이 s2 여도) 찍힌 뒤로 보고, 없으면 보던 구역이 s3, s4 일 때 찍힌 뒤로 본다(`connectStage.ts` `expiredAfterScan`). F2e 로 갈 때 주소 값은 `contractId`, `reason`(endReason), `by`(`ME`, `PEER`), 찍은 뒤 3분 지남이면 `scanned=1` 이고 상대 이름은 넣지 않는다(새로고침해도 같은 라벨 줄). F2e 는 API 를 부르지 않고 들어오는 화면이 읽어 둔 상세 캐시에서 이름을 꺼내며, 없으면(새로고침, 다른 기기) 이름 없는 라벨 줄(「상대가 아니라고 했어요」 등)로 그린다.
- 못 읽은 채 돌아온 연결 화면(F2a, F2b, F2c, F2d): 다시 읽기에 실패한 채, 또는 요청을 보내는 중에 나갔다 돌아오면(상세가 무효화만 되고 다시 읽히지 않음) 캐시에 남은 옛 구역이 보이므로, 첫 다시 읽기가 끝날 때까지 바꾸는 버튼(맞아요, 아니에요, 연결 끊기, 거두기)를 잠그고, 실패하면 「불러오지 못했어요」와 「다시 불러오기」로 바꾼다. F2d 는 잠긴 동안 뒤로를 누르면 끊기 확인창 대신 토스트 「불러오는 중이에요」(`src/features/connect/shared/entryRead.ts` `entryGate`, `useEntryGate.ts`). 연결되면 다시 읽기 간격에 저절로 풀린다. 상세 읽기는 `networkMode: 'always'` 라 인터넷이 끊겨도 멈추지 않고 실패로 끝난다. F2a s2 에서 앱 뒤로를 눌렀는데 QR 을 닫지 못하면 안내하고 나간다(3분 뒤 서버가 끝냄). 상태가 바뀌어 막힌 409(`INVALID_STATE`, `VERSION_CONFLICT`)는 나가지 않고 다시 읽은 구역으로 넘긴다. 「비대면 계약으로 바꾸기」는 닫지 못하면 그대로 있는다.
- F2b 찾기와 보내기: 보내는 아이디는 칸의 글이 아니라 찾은 그 아이디다. 찾은 뒤 아이디를 고치면 찾은 사람을 지우고 「초대 보내기」를 잠근다. 찾는 중에 고치면 앞 결과와 알림창을 버린다(`F2bInviteById/hooks/inviteForm.ts`). 앞뒤 빈칸과 앞의 @ 만 떼고 다른 형식은 서버가 판단한다. 아이디와 이름은 주소에 넣지 않고, 다시 초대하기는 앞 계약 번호(`again`)로 읽어 둔 상세에서 아이디를 꺼낸다. 보내기가 시간 초과, 연결 끊김, 500, 504, 본문에 코드가 없는 5xx 면 저절로 다시 보내지 않고 「초대를 보냈는지 확인하지 못했어요」를 띄운다(`UPSTREAM_UNAVAILABLE` 은 서버 글 토스트). 「닫기」면 아이디 글은 남기고 찾은 사람을 지워 찾기부터 다시 한다. 「홈에서 확인하기」로 갔는데 홈의 목록이나 금액 요약을 새로 읽지 못하면 토스트 「새로 불러오지 못했어요」.
- F2b 기다림과 끝남: 상세를 기다림 3초, 조건 기다림 5초마다 다시 읽는다(`hooks/inviteStage.ts`). 남은 시간은 `expiresAt` 을 폰 시계로 재되 3:00 을 넘기지 않고, 0 이 되면 한 번 바로 다시 읽는다. 끝났는지는 서버 답으로만 정한다. 보는 도중 만료, 거절이면 a4, a5, 열었을 때 이미 끝났으면 F2e(캐시에 기다림이 남아 있어도 들어와 처음 새로 읽은 상태로 정함), 내가 거뒀으면 홈. 받기 전 상대 이름은 서버가 준 가린 이름(「이하*님」), 띠부터 실명이다. 초대는 상대가 수락하기 전까지 거둘 수 있고(열어 본 것은 상관없음), 거두기에 지금 상세의 `version` 을 싣는다. 그사이 상대가 받아 409 면 확인창만 닫고 다시 읽은 상태(띠 → s3)로 넘긴다. 거두기가 실패하고 다시 읽기도 실패하면 새로 읽을 때까지 「불러오지 못했어요」로 두어 또 거두지 못하게 한다.
- F2c 초대 열기: 로그인하지 않았으면 s1, s1b(초대 API 를 부르지 않음). 로그인은 F1g 와 같은 함수(`useLogin`, `loginForm.ts`)를 쓰고, 끝나면 홈으로 가지 않고 같은 주소의 s2 로 잇는다(가입을 덜 마친 계정은 F1c). 받기 전에는 초대 조회(API-CTR-12)를 3초마다 다시 읽고, 받거나 거절한 뒤나 `INVALID_STATE` 면 계약 상세(API-CTR-02)로 구역을 고른다(`F2cOpenInvite/hooks/openStage.ts`). 받은 적이 없는데 상세가 `NOT_PARTY` 면 거절한 초대다(서버는 받지 않은 사람을 당사자로 보지 않음). 끝난 초대는 열 때든 보는 도중이든 a1(시간 지남), a2(내게 온 초대가 아님), a4(보낸 사람이 거둠)이고 모두 홈으로 간다. 초대를 읽기 전에 끝났으면 이름 없이 「보낸 사람」으로 쓴다. 내가 거절한 초대는 홈 + 토스트 「초대를 거절했어요」. 받기, 거절의 응답을 못 받으면 다시 보내지 않고 초대를 다시 읽고, 그것도 실패하면 읽을 때까지 「불러오지 못했어요」. 로그인이 풀리면(401) 토큰을 지우고 s1, 다른 기기 로그인(`SESSION_REPLACED`)이면 F1a(안내창 없음). 받기, 거절 뒤에는 홈 목록과 금액 요약도 다시 읽지만 기다리지 않는다(`refreshAfterConnectChange` `waitFor`). 「불러오지 못했어요」로 바뀌거나 다른 기기에서 처리해 상세를 읽는 동안에는 열려 있던 확인창을 닫고 다시 띄우지 않는다. 받기, 거절을 보내고 나갔다 바로 다시 열면 그 요청이 끝나고 초대를 다시 읽을 때까지 버튼을 잠근다(`useInviteReplying`). 받은 뒤 상세가 `NOT_PARTY`, `CONTRACT_NOT_FOUND` 면 연결됨 대신 「약속을 찾을 수 없어요」. 401 뒤 기기에서 토큰을 못 지웠으면 다시 열 때 초대를 읽지 않고 지우기를 다시 하고, 웹에서 로그인하는 중에 화면을 닫은 가입을 덜 마친 계정은 다시 열면 F1c 로 보낸다(`F2cOpenInvite/hooks/openSession.ts`).
- 「연결 18:40」 시각: F2a, F2d 모두 명세의 `connectedAt`(두 사람 확인이 끝나 협상 중이 된 시각, API v0.6.30) 하나만 보인다(`src/features/connect/shared/connectedTime.ts`, 12.17 결정 「connectedAt 하나로」). `connectedAt` 이 null 인 협상 전(`PEER_JOINED`, `PEER_CONFIRMED`, F2a s3, F2d s3)에는 줄을 숨기고 `joinedAt` 으로 대신하지 않는다. 그래서 F2a s5, F2d s4 에만 보인다(피그마 s3 의 시각 줄은 이 결정으로 뺌).
- 기본 목업 데이터: 이하린(빌린 사람) ↔ 박도윤(빌려준 사람), 30만원 3회(1/31, 2/28, 3/31 각 10만원). 1회차 완납. 2회차를 2-1회차(7만원 2/28), 2-2회차(3만원 3/5)로 나눴다(변경 1번 씀, 남은 2번). 2-1회차 완납. 오늘 = 2027-03-01(12.20 피그마 F5a, F5c, F6f 날짜, 4.5.1 에서 2/19 에서 옮김). 차용증 번호 L-20261119-0042 → 새 차용증 L-20261119-0042-2, 영수증 R-20270131-0001, R-20270228-0002. 문서 목록과 영수증은 `src/api/mock/fixtures/document.ts`, 도우미는 `assistant.ts`.
- 들어옴 목업: `/contract/1042/received` = F6e(2-1회차 7만원, 나눈 회차라 막대 아래 글과 「2회차를 2-1회차, 2-2회차로 나눴어요」), `/contract/1043/received` = F5b 모양(최민재 1회차 3만원. 2회차가 연체라 약속 카드와 다음 받을 날은 F5a 연체 규칙대로), `/contract/42/received` = 빌린 사람이라 약속 상세(F5c)로. devState 「네트워크 오류」는 a1, 「볼 수 없는 약속」은 a2(1042), 「영수증 PDF 만드는 중」이어도 영수증 줄은 그대로다.
- 갚기 목업(10번 묶음, `src/api/mock/fixtures/repayStory.ts`): 기본 목업(42, 1042, 1043)과 따로 이야기 약속 넷을 둔다(11번 F6b 셋은 아래 줄). 날짜와 회차를 피그마에 맞추려고 약속마다 「오늘」이 다르다(`repayStoryToday`, `appToday(now, contractId)`). `1046` = F6a(오늘 3/5, 2-2회차 3만원 갚는 날), `1047` = F6g(오늘 2/28, 나누지 않은 2회차 10만원), `1048` = F6g b1(오늘 2/26, 상환일 전), `1049` = F6g b2(오늘 3/1, 2회차 연체 1일). 세 사람은 기본 목업과 같다(이하린이 빌린 사람, 박도윤이 빌려준 사람). 상대로 보이는 박도윤의 아이디는 피그마대로 `doyun99`(`doyunAsPeer`, 영수증 목업도 같음)이고, 목업 로그인 키 `doyun_park`(`people.ts` `DOYUN`)와는 따로다(F2, F3 화면의 상대 아이디도 `doyun99`). 갚은 결과(송금, 회차 PAID, 영수증 문서)는 목업 안에 남아 약속 상세, 영수증, 문서 목록이 같이 바뀌고 페이지를 새로 열면 처음으로 돌아간다. 갚기 결과를 고르는 주소 값 `devState`(개발 모드 목업만): `done`(기본, 1.2초 확인 중, 2.4초 완료), `a3` 잔액 부족, `a4` 은행 점검, `a5` 앞의 갚기 처리 중, `a6` 돈이 돌아옴(3초), `a7` 늦게 완료(11초, 5초부터 a7 화면), `a7-returned` 늦게 돌아옴(11초, a7 뒤 a6), `held` 끝나지 않음(a7 에 머묾), `a8` 같은 계좌, `a9` 서버가 받지 않고 503 `UPSTREAM_UNAVAILABLE`(a7 에서 조회하다 1분쯤 뒤 공통 알림창), `common` 피그마에 없는 막힘(하루 이체 한도, 공통 알림창), `suspended` 보낸 뒤 계좌 정지로 실패(공통 알림창), `paid` 이미 갚은 회차(공통 알림창, 「확인」 뒤 약속 상세), `a10` 다른 기기에서 먼저 다 갚음(회차 PAID, 약속 완납, 이번 요청은 `INSTALLMENT_NOT_PAYABLE`. 한 번에 갚는 약속이면 F6b a10, 아니면 공통 알림창), `lost` 처리는 됐는데 응답을 잃음(조회로 이어 감), `lost-503` 처리는 됐는데 첫 답이 503 `UPSTREAM_UNAVAILABLE`(조회로 이어 감), `unsent` 보내기 전에 끊김(같은 요청번호로 한 번 다시 보냄), `a2` PIN 잠김(F1i a2, 「PIN 잠김」 스위치와 같음). 값은 다음 갚기 요청 하나에 쓰이고 그 약속의 결과가 남는 동안 유지된다. 이미 진행 중인 갚기(확인 중)는 기본 목업 `42` 에 「갚기 확인 중」 스위치를 켜고 `/contract/42/repay` 로 본다(a7 부터, 끄면 약속 상세로).
- 한 번에 갚기 목업(11번 묶음, 같은 파일): 박도윤(목업 로그인 사용자)이 빌린 쪽, 상대 정유나(`yuna_jung`), 차용증 L-20261203-0021(12월 3일 서명), 12/17 한 번에 5만원. `1050` = F6b s1(오늘 12/17, 갚는 날), `1051` = F6b b1(오늘 12/14, 상환일 전 D-3), `1052` = F6b b2(오늘 12/18, 연체 1일). 갚기 주소는 `/contract/1050/repay`, 상세는 `/contract/1050`(b1 `/contract/1051`, b2 `/contract/1052`, b2 에서도 갚을 수 있어 `/contract/1052/repay` 가 열린다). 알림창은 `/contract/1050/repay?devState=a3` 처럼 F6a 와 같은 값으로 연다(a1 은 틀린 PIN, a2 는 `?devState=a2`, a7 은 `?devState=a7`, a10 은 `?devState=a10`). 보낸 시각은 한국 19:20, 거래번호 T-20261217-0214, 영수증 R-20261217-0005(피그마 가안 값). 갚으면 회차가 바로 PAID 가 되고 약속은 1.5초 뒤 완납(`COMPLETED`, EVT-09 가 늦게 오는 모습)이라 s4 「약속 끝」 판은 그 뒤에 나온다. 완납 영수증(s5)은 `/contract/1050/receipt/1`. 완납이 된 뒤 상세 주소는 끝난 약속(`/contract/1050/done`, F9e)으로 간다. 이때부터 문서 목록에 완납 확인서(P-20261203-0021)와 거래 내역 증명서(H-20261203-0021)가 있고, 내용은 그 약속의 회차, 영수증, 송금에서 만든다. 서명한 차용증도 문서 목록에 있는 판마다 열린다.
- 상환 캘린더 목업(14번 묶음, `src/api/mock/fixtures/calendar.ts`): `/calendar` 는 목업 오늘(2027-03-01)의 달로 열린다. 「이전 달」 세 번이면 피그마 달 2026년 12월(s1 12/6, s2 12/17, e1 은 점 없는 날), 「다음 달」 두 번이면 약속 없는 2027년 5월(e2, 「약속 없음」 스위치면 모든 달), e3 은 「네트워크 오류」 스위치를 켜고 아직 안 본 달로 넘긴다(본 달은 앞 값이 그대로 보임). 11월, 12월만 피그마 날짜로 따로 적었고 나머지 달은 약속 목업 회차에서 만든다.
- 7번 화면 회차 번호: 피그마 7a~7p에는 「2회차」, 「2-2회차」로 적혀 있지만 앱은 `2-1`, `2-2` 규칙으로 만든다. 기본 목업은 이미 나눈 뒤라서, 7a~7f, 7h 는 나누기 전(남은 변경 3번) 이야기 약속 1091(빌린 사람), 1092(빌려준 사람)를 따로 쓴다(`src/api/mock/fixtures/changeStory.ts`, 아래 「갚는 중 변경(7a, 7b, 7c) 기준」).

## API 층과 기준 문서

- **현재 기준 API 문서는 [API 명세서 초안 v0.6.15 시트](https://docs.google.com/spreadsheets/d/1nfnk0jAO105-nyPKWJTR9U83tyCmRBeI0baBh3F-f0k)(2026-12-14)다.** 함수 이름과 응답 모양은 v0.6.15 「API 목록」, 「API 상세」, 「공통 데이터 정의」, 「코드 정의」를 따른다. 예전 [v0.5 시트](https://docs.google.com/spreadsheets/d/1PXlOaxmVe7pISnPr6hHHe0gc74AbD7DFpw2nIo9Uw-I)(2026-11-30)는 쓰지 않는다.
- API ID는 서비스별이다: `API-USR-*`(user), `API-CTR-*`(contract, 연결부터 변경까지), `API-TR-*`(trade, 송금·갚기·회차), `API-DOC-*`(문서). v0.5의 `API-CONTRACT-*`, `API-PAYMENT-*`, `API-USER-*` 번호는 쓰지 않는다.
- 모든 경로는 gateway의 `/api/v1` 아래다. 함수에는 명세의 Path(예: `/me/contracts`)만 넘긴다.
- 12-07에 뺀 기능(1원 인증, 직접 체크, 상환 요청, 일부 납부)은 v0.6.15에 없다. 부르지 않는다.
- v0.6.15에 없는 것은 `src/api/MISSING.md`에 적는다. 확인 날짜와 기준 문서를 PR에 남긴다.

## 상태는 서버가 확정한다

약속 상태, 회차, 남은 돈, 문서 버전, 남은 변경 횟수, 송금 결과는 서버 응답으로만 바꾼다. 화면은 계산하지 않고 받은 값을 보여 준다. 앱 타입은 서버 값(대문자 코드)을 그대로 쓰고, 앱 역할 `me`만 `src/api/` 한 곳에서 붙인다.

| 서버 `status` (v0.6.15 코드 정의) | 화면 표시 | 뜻 |
| --- | --- | --- |
| `WAITING_PEER` | 연결 대기 | QR을 열었거나 초대를 보냄. 3분 지나면 끝 |
| `PEER_JOINED`, `PEER_CONFIRMED` | 상대 확인 중 | 상대가 QR을 찍음 / 찍은 사람이 맞아요, 띄운 사람 확인을 기다림 |
| `NEGOTIATING` | 협상 중 | 연결됨. 첫 제안은 빌리는 사람 |
| `SIGNING` | 서명 대기 | 합의해 원문이 생김 |
| `CONCLUDED` | 송금 대기 | 두 사람 서명. 24시간 안에 송금이 없으면 `CANCELLED`(`UNSENT_24H`) |
| `DISBURSING` | 보내는 중 | 송금 시작. 이때는 취소할 수 없음 |
| `REPAYING` | 상환 중 | 연체는 회차 상태(`OVERDUE`)라 계약은 그대로 `REPAYING`. 열린 변경 요청은 `pendingChange` |
| `COMPLETED` | 완납 | |
| `CANCELLED` | 취소됨 | 서명 뒤 송금 전에 취소. 연결 단계에서 끊긴 것도 이 값이고 `endReason`(`CONNECT_*`, `INVITE_*`)으로 나눔 |
| `ENDED` | 협상 종료 | 서명 전에 끝남(계약 파기 `COUNTER_LIMIT` 포함). 원문과 기록은 30일 뒤 삭제 |

- 「대체됨」은 회차 상태 `SUPERSEDED`와 문서 버전 상태로 온다. 회차 조회(API-TR-03)는 기본으로 대체된 회차를 빼고 준다.
- 지금 할 일은 서버의 `myAction`(예: `CONFIRM_PEER`, `PROPOSE`, `SIGN`, `SEND_MONEY`, `REPAY`, `RESPOND_CHANGE`, `SIGN_CHANGE`, `NONE`)으로 정한다. 둘이 겹칠 때의 순서는 명세에 없어 `MISSING.md`에 적었다.

## 화면 경계 검증표

| 단계 | 화면이 확인할 것 | 동료가 재현할 예 |
| --- | --- | --- |
| 가입, 주계좌 | 약관 3개(서비스 이용, 개인정보, 전자서명 방식, 12.18 결정) → 포트원 본인인증 → 주계좌 하나 고르기(1원 인증 없음) → PIN 6자리(자동 진행). 계정별 데이터 분리 | 로그아웃 뒤 뒤로 가기와 앱 복귀로 직전 사용자의 약속이 보이는지. PIN 5번 틀림 → 잠김 → 본인인증 뒤 재설정 |
| 연결 | 대면은 빌려주는 사람이 띄운 QR을 빌리는 사람이 찍고 차례로 확인. 비대면은 아이디 초대(3분) → 연 사람만 확인 | 같은 QR 재사용·만료, 초대를 다른 계정으로 열기, 수락하기 전 초대 거두기, 확인 기다리는 중 연결 끊기 |
| 협상 | 빌리는 사람이 먼저 제안. 회차별 금액 합계 = 원금. 역제안 남은 횟수(두 사람 합쳐 5번). 지금 답할 사람 | 이전 제안을 열어 둔 기기에서 수락 → 최신 조건 다시 보여 주기. 5번 초과 → 계약 파기 화면. 24시간 무응답 → 협상 종료 |
| 서명 | 처음 맺는 상대면 안전 질문 → 요약 → 「원문 보고 서명하기」 → 원문 끝까지 내림 → 서명칸·필수 체크 → 포트원. 먼저 끝낸 쪽은 기다림 | 체크 하나 빼면 버튼이 꺼져 있는지. 한 명만 서명하면 기다림, 둘 다 하면 체결 화면(문서번호, 각자 서명 시각) |
| 대여 송금 | 차용증 금액, 내 주계좌 칩, PIN 6자리. 잔액 부족·한도·점검 안내. 송금 전 합의 취소(답하기 전에는 거둘 수 있음), 24시간이 지나면 자동 취소 | 송금과 취소가 겹치면 서버가 정한 한 결과를 양쪽에 표시. 결과 모름 → 확인 중 → 조회로 정리. 빌린 사람 화면은 「송금 기다리는 중」 |
| 갚기 | 회차 금액 한 번에(금액 입력 없음), 빌려준 사람 주계좌로. 다 갚은 회차만 영수증. 계좌 없는 영수증 | 버튼 연타로 두 번 안 나가는지. 앞의 갚기가 확인 중이면 새 갚기가 거절되는지. 다 갚은 회차가 안 눌리는지(강조 방향은 `InstallmentBar` 팀 확인) |
| 변경 | 회차 나누기·날짜 미루기만. 열린 요청 하나, 남은 변경 횟수, 24시간 답 기한. 남은 나누기 횟수(두 사람 공용). 수락 → 새 차용증(새 문서번호) → 수락한 쪽 먼저 서명 | 한쪽만 새 차용증에 서명하면 기존 일정 유지. 두 서명 뒤 새 일정과 「대체됨」 이전 차용증을 각각 열기. 3번 다 쓰면 보내기 막힘. 나누기 한도를 다 쓰면 날짜 미루기만. 같은 조건 다시 보내기 막힘 |
| 연체 · 완납 · 알림 | 상환일 다음 날 연체 표시와 알림. 연체 중 갚기. 사정 알리기 → 빌려준 사람 「알겠어요」/「거절하기」. 완납 확인서. 알림은 관련 화면으로 이동만 | 연체 회차를 갚은 뒤 표시가 풀리는지. 상환 알림 누르면 F5c로 가는지. 알림 끄기 뒤 상환 예정 알림이 카카오톡과 알림함으로 안 오는지(1차에는 휴대폰 푸시 없음) |

## 화면 사이 이동

피그마 1208 버튼 글자와 연결 주석 기준이다. 연결은 QR을 띄운 쪽이 아니라 **역할**(빌려주는 사람 / 빌리는 사람)로 나뉜다.

| 어디서 | 무엇을 누르면 | 어디로 | 넘기는 값 |
| --- | --- | --- | --- |
| 앱 켜기, 없는 주소 | 자동 | 로그인 없으면 `/(auth)/login`, 가입 대기면 `/(auth)/account`, 그 밖은 `/(tabs)/home` | 없음, 저장된 로그인만 봄 |
| F1 로그인 끝 | 자동 | `/(tabs)/home`, 가입 대기면 `/(auth)/account`, 로그인 문이 막았던 화면이 있으면 그 화면(4.1.6, 「첫 화면과 로그인 문」) | 없음, 세션에 토큰과 가입 대기 표시. 가입 기한이 지난 계정이면 토스트 뒤 `/(auth)/signup` |
| F1c 들어옴 | 자동(등록된 계좌가 없을 때만) | 계좌 등록(API-TR-11, 화면 없음) 뒤 같은 화면 s1. 안 되면 a3, 「다시 하기」는 후보를 다시 읽고 없으면 계좌 등록 다시 | 없음 |
| F1e·F1f 홈 | 「+ 가족한테 돈 빌리기」 | `/connect` (F2a) | 없음 |
| F1f 홈 | 「내 정보」 · 종 | `/(tabs)/me` (F10a) · `/(tabs)/inbox` (F9a, F9b) | 없음 |
| F1f 홈 약속 카드 | 카드 전체(받을 약속, 갚을 약속, 연체, 서명 대기 등) | `/contract/[id]` (F5a, F5c). 연결 단계 카드(연결 대기, 상대 확인 중)는 그 연결 화면: 띄운 QR `/connect/qr` (F2a), 찍은 QR `/connect/scan` (F2d), 보낸 초대 `/connect/invite` (F2b s2), 받은 초대 `/connect/open/[contractId]` (F2c). 고르는 법은 `src/domain/homeCards.ts` `cardDestination`. 12.10 F1f 카드에는 「한 번에 갚기」 버튼이 없다 | `id`, `contractId` |
| F1f 홈 돈 타일 | 받을 돈, 갚을 돈 | 같은 화면, 아래 「내 약속」을 그쪽만 보이고 그 자리로 내림(12.16 결정) | 없음 |
| F2a s1 방식 고르기 | 「나는 빌려줘요」 + 대면 카드 | 계약 생성(API-CTR-04) 뒤 `/connect/qr` (F2a s2) | `contractId` |
| F2a s1 방식 고르기 | 「나는 빌려요」 + 대면 카드(단계 글 「상대 QR을 내가 찍어요」) | `/connect/scan` (F2d, 찍는 쪽이 스스로 스캐너를 연다. 기능명세 미정 F-CTR-05 가안) | 없음 |
| F2a s1 방식 고르기 | 비대면 카드 | `/connect/invite` (F2b) | `role`(`LENDER`, `BORROWER`) |
| F2a s2 QR 띄우기 | 「비대면 계약으로 바꾸기 ›」 · 뒤로 | 열린 QR 계약을 닫고(API-CTR-10) `/connect/invite` · `/connect` (s1) | `role=LENDER` · 없음 |
| F2a a1 3분이 지났어요 | 「새 QR 만들기」 · 「비대면 계약으로 바꾸기」 · 닫기 | 새 `/connect/qr` · `/connect/invite` · `/connect` (s1) | `contractId` · `role=LENDER` · 없음 |
| F2a a2 연결이 끊겼어요 | 「홈으로」 | `/(tabs)/home` | 없음 |
| F2a a3, a4 (내가 「아니에요」, 「연결 끊기」) | 주 버튼 | `/connect/failed` (F2e s1, s1 변형) | `contractId`, `reason`, `by=ME` |
| F2a a0 주계좌 없음 | 「주계좌 등록하기」 | F1c `/(auth)/account`(가입 대기 `Me.nextStep=ACCOUNT`, #19 주소) | 없음 |
| F2a s5 연결됨, 빌려주는 사람 | 「홈에서 기다리기」(피그마 F2a 12.10) | `/(tabs)/home` | 없음 |
| F2b s1 아이디로 찾기 | 「초대 보내기」 → a2 「보내기」(API-CTR-04) | 같은 주소 `/connect/invite` (s2, replace) | `contractId` |
| F2b s1 아이디로 찾기 | 뒤로 | 앞 화면. 바로 열었으면 `/connect` (F2a s1) | 없음 |
| F2b 보냈는지 모름 | 「홈에서 확인하기」 / 「닫기」 | `/(tabs)/home` (목록을 새로 읽음) / 같은 화면 s1 | 없음 |
| F2b s2 초대 보냄, 기다림 | 「홈에서 기다리기」, 뒤로(앱 뒤로 버튼, 앱의 안드로이드 뒤로와 iOS 밀기) | `/(tabs)/home`. 초대는 거두지 않음. 홈의 연결 대기 카드로 돌아옴. 단 상대가 받은 띠가 떠 있는 동안의 뒤로는 같은 화면 s3 | 없음 |
| F2b s2 초대 보냄, 기다림 | 「보낸 초대 거두기」 → a3 「거두기」(API-CTR-10) | `/(tabs)/home` + 토스트 「보낸 초대를 거뒀어요」 | 없음 |
| F2b a4 시간 지남, a5 받지 않음 | 「다시 초대하기」 / 「홈으로」, 닫기 | `/connect/invite` (아이디를 채운 s1) / `/(tabs)/home` | `role`, `again`(앞 계약 번호) / 없음 |
| F2b s3 연결됨, 빌려주는 사람 | 「홈에서 기다리기」 | `/(tabs)/home` | 없음 |
| 위와 같음 | 조건이 오면 「하린님이 조건을 보냈어요」 띠 + 버튼 「바로 보기」 | `/contract/[id]/negotiate` (F3b s1) | `id` |
| F2d s1 QR 찍기 | 찍기 성공(API-CTR-06) | 같은 화면 `/connect/scan?contractId=` (띠 「도윤님 QR을 찍었어요」 뒤 s2) | `contractId` |
| F2d s1 QR 찍기 | 찍기가 주계좌 없음(403) | `/connect?noAccount=1` (F2a s1 a0) | `noAccount` |
| F2d a1 이 QR은 쓸 수 없어요 | 「다시 찍기」 | 같은 화면 s1 (카메라 다시 켬) | 없음 |
| F2d s2, s3 (빌리는 사람) | 「아니에요」 → a2 「연결 끊기」 / 「연결 끊기」, 뒤로 → a4 「끊기」 | `/connect/failed` (F2e s1, s1 변형) | `contractId`, `reason`, `by=ME` |
| F2d a3 연결이 끊겼어요 | 「홈으로」 | `/(tabs)/home` | 없음 |
| F2c s1 로그인 전 초대 안내 | 「로그인하기」 / 뒤로 | 같은 화면 s1b / 앞 화면, 없으면 `/(auth)/login` (F1a) | 없음 |
| F2c s1b 로그인하고 초대 열기 | 「로그인하고 초대 열기」(API-USR-11) / 「아이디 찾기」, 「비밀번호 재설정」 | 같은 주소의 s2(가입을 덜 마친 계정은 `/(auth)/account` F1c) / `/(auth)/find` (F1h) | 없음 |
| F2c s2 초대 확인 | 「맞아요, 시작할게요」(API-CTR-13) / 뒤로(앱 뒤로 버튼, 앱의 안드로이드 뒤로와 iOS 밀기) | 같은 주소의 s3 / `/(tabs)/home`. 초대는 거절하지 않음 | 없음 |
| F2c s2 초대 확인 | 「제 상대가 아니에요」 → a3 「거절하기」(API-CTR-14) | `/(tabs)/home` + 토스트 「초대를 거절했어요」 | 없음 |
| F2c a1 시간 지남, a2 내게 온 초대가 아님, a4 보낸 사람이 거둠 | 「홈으로」, 닫기 | `/(tabs)/home` | 없음 |
| F2c s3 연결됨, 빌려주는 사람 | 「홈에서 기다리기」 / 조건이 오면 「하린님이 조건을 보냈어요」 띠 + 「바로 보기」 | `/(tabs)/home` / `/contract/[id]/negotiate` (F3b s1) | 없음 / `id` |
| F2b s3(빌리는 사람이 보낸 초대), F2c s3, F2d s4 연결됨, 빌리는 사람 | 「조건 쓰기」 | `/contract/[id]/negotiate` (F3a s1) | `id` |
| F2e 연결 안 됨 | 「다시 연결하기」 / 「다시 초대하기」 / 「홈으로」, 뒤로(앱 뒤로 버튼, 앱의 안드로이드 뒤로와 iOS 밀기. 웹 브라우저 뒤로는 가로채지 않음) | `/connect` (F2a s1) / `/connect/invite` (아이디를 채운 F2b s1, 읽어 둔 상세가 없으면 `/connect`) / `/(tabs)/home` | 없음 / `role`, `again`(읽어 둔 상세의 내 역할과 그 번호) / 없음 |
| F3a, F3b 협상, 이어지는 서명 | 뒤로(앱 뒤로 버튼, 안드로이드 뒤로와 iOS 밀기) | 연 곳. 연결 화면(F2a, F2b, F2c, F2d)에서 넘어왔으면 `/(tabs)/home`(그 화면들이 홈까지 돌아간 뒤 협상을 엶, `connect/shared/goNegotiate.ts`. F2c 에서 로그인했으면 아래의 로그인 전 화면까지 비움. F2a, F2b, F2d 를 보는 사이 협상을 이미 지난 약속의 약속 상세도 같음. 방식 고르기 `/connect` 가 아래에 남아 약속을 하나 더 만들지 않게). 예외: 로그인한 채 연 F2c 가 이미 나아간 협상이라 저절로 넘어갔으면 F2c 를 연 곳(알림함 등). 역제안 쓰기, 다시 쓰기의 뒤로는 앞 구역 | 없음 |
| F3a, F3b 협상(`/contract/[id]/negotiate`) | 주소로 열기 | 상세로 고름: 협상 중이면 내 역할로 F3a(빌리는 사람) 또는 F3b(빌려주는 사람), 끝났으면 협상 종료, 합의됨(`SIGNING`)이면 `/contract/[id]/sign`, 아직 연결 단계면 `/connect/qr` / `/connect/scan`(QR) 또는 `/connect/invite`(초대. 받기 전인 초대는 상세를 볼 수 없어(`NOT_PARTY`) 「약속을 찾을 수 없어요」다. 캐시에 남은 연결 전 상세면 새로 읽을 때까지 옮기지 않고, 못 읽으면 「불러오지 못했어요」), 서명 뒤 단계면 `/contract/[id]`. 내 안전 멈춤(`SAFETY_STOP`)으로 끝났으면 `/contract/[id]/sign`(F4b, F4m) | `id` |
| F3a s1, F3b s2 조건 쓰기 | 「제안 보내기」 / 「역제안 보내기」 | 알림창 a2 / a2b(F3b a4) 「보내기」 → API-CTR-15 → 같은 주소(F3a s2, s5, F3b s3). 합계가 안 맞으면 a1(F3b a7), 남은 역제안 0 이면 「역제안을 5번 다 썼어요」 | - |
| F3a s3, F3b s1, s4 받은 제안 | 「역제안」 / 「고치지 않고 돌아가기」(앱 뒤로 같음) | 같은 화면 안 상태 F3a s4, F3b s2 / 받은 제안으로 | - |
| F3a s3, F3b s1, s4 받은 제안 | 「이 조건으로 합의」 → 「합의」 | API-CTR-18 뒤 `/contract/[id]/sign`(replace). 503 이면 F3a a7, F3b a10 「다시 합의」 | `id` |
| F3a s3, F3b s1, s4 받은 제안 | 「거절하기」 → 「거절하고 끝내기」 / 「모르는 사람이에요」 → 「연결 끊기」 | API-CTR-19 REJECTED / PEER_DENIED 뒤 같은 주소의 협상 종료(F2e 로 보내지 않음, 사용자 12.17 결정 5) | - |
| F3a s2, s5, F3b s3 답 기다림 | 「홈에서 기다리기」 / 「보낸 제안 거두기」 | `/(tabs)/home` / a3, a3b(F3b a6) → API-CTR-16 뒤 같은 주소의 F3f s3(토스트 「역제안을 거뒀어요」) | 없음 / - |
| F3f s3 역제안 거둠, 다시 내 차례(협상 화면 안) | 「역제안 다시 쓰기」(첫 제안이면 「제안 다시 쓰기」) / 「홈으로」 | 같은 주소의 쓰기 칸(거둔 조건을 채움, 앱 뒤로는 다시 s3) / `/(tabs)/home`. 다시 열어도 s3. 남은 역제안 0 이면 s3 없이 막힌 쓰기 칸 | - / 없음 |
| F3f 협상 종료, 이유별(같은 주소 안 끝남 상태) | 「마지막 조건 보기 ›」 / 「홈으로」, 앱 뒤로 | F3c, F3d 와 같음(아래 줄). 지우는 때(`offersPurgeAt`)가 지나면 「협상 기록이 지워졌어요」로 바뀌고 「마지막 조건 보기 ›」와 이유 타일의 「…에 보낸 역제안」이 없어짐(F3c, F3d 도 같음) | `id` / 없음 |
| F3a s2, s5, F3b s3 답 기다림 | 상대가 답하면 자동(띠 「도윤님이 역제안을 보냈어요」, 「하린님이 다시 제안했어요」, 「도윤님이 합의했어요」 + 「바로 보기」, 3초) | 받은 제안 구역 / 합의면 `/contract/[id]/sign`(F4h, F4a) | `id` |
| F3a, F3b 보는 중 협상이 끝남 | a8 「끝난 이유 보기」 / 「홈으로」 | 같은 주소의 협상 종료 / `/(tabs)/home` | 없음 |
| F3c, F3d 협상 종료(같은 주소 안 끝남 상태) | 「마지막 조건 보기 ›」 / 「홈으로」, 앱 뒤로 | `/contract/[id]/negotiate/history` (F3e) / `/(tabs)/home`. 알림함에서 연 것(`?from=inbox`)은 앱 뒤로와 안드로이드 뒤로가 알림함(쌓인 알림함으로 돌아가고, 주소로 바로 열었으면 알림함을 엶. 12.24 결정), 「홈으로」는 그대로 홈. 「다시 연결하기」는 없음(F-CTR-14) | `id` / 없음 |
| F3e 협상 기록, 끝난 협상 | 「홈으로」 / 앱 뒤로 | `/(tabs)/home` / 열었던 협상 종료(주소로 바로 열었으면 `/contract/[id]/negotiate`) | 없음 / `id` |
| F3e 협상 기록, 맺은 약속(F4n 에서 엶) | 「차용증으로 돌아가기」, 앱 뒤로 | 열었던 화면(주소로 바로 열었으면 `/contract/[id]`) | `id` |
| F4n 차용증 보기 | 「PDF 보기」, 토스트 「PDF 보기」 | `/contract/[id]/sign/document?pdf=판번호` (F4n s4 뷰어) | `id`, `pdf` |
| F4n 차용증 보기 | 「협상 기록 ›」, 앱 뒤로 | `/contract/[id]/negotiate/history` (F3e), 열었던 화면(주소로 바로 열었으면 `/contract/[id]`) | `id` |
| F4n s4 PDF 뷰어 | ✕, 뒤로 | 열었던 화면(주소로 바로 열었으면 `/contract/[id]/sign/document`) | `id` |
| F3e a1 협상 기록이 지워졌어요 | 「홈으로」 / 창 밖, 뒤로 | `/(tabs)/home` / 열었던 화면 | 없음 |
| F3e 협상 기록 | 기록이 없는 단계의 주소로 열기 | 상세를 새로 읽은 뒤 자동: 협상 중과 연결 단계 `/contract/[id]/negotiate`, 합의됨 `/contract/[id]/sign`, 연결이 끊긴 약속 `/contract/[id]` | `id` |
| F4a, F4b, F4c, F4e, F4h, F4m 서명(`/contract/[id]/sign`) | 주소로 열기 | 상세로 고름: 안전 확인 전이면 F4a, 통과했으면 F4c, 내가 안전 확인에서 멈췄으면 F4b, 내 서명 뒤면 대면 계약은 F4c s3, 비대면 계약은 F4e s1. 빌리는 사람은 이 셋이 모두 F4h(s1, s2, s6)이고 멈췄으면 F4m 이다. 다시 협상 중이거나 끝난 협상이면 `/contract/[id]/negotiate`, 두 사람 서명 뒤에 새로 열면 `/contract/[id]`(빌려주는 사람이 보는 도중 체결되면 넘기지 않고 대면은 F4c s4, 비대면은 F4e s2, `concludedHere`. 빌리는 사람이 보는 도중 체결되면 `/contract/[id]/fund`, `concludedToFund`) | `id` |
| F4f 대여 송금(`/contract/[id]/fund`) | 주소로 열기 | 상세로 고름(`fundStage`): 송금 대기면 s1, 내 취소 요청이 열려 있으면 s1b, 상대 요청이면 a7, 처리 중이면 확인 중. 빌리는 사람은 F4i 를 같은 방법으로 고른다(s1, s2, a3, 보내는 중). 새로 열었을 때 이미 도착, 취소됐거나 서명 전이면 `/contract/[id]`. 보는 도중 도착하면 s4(빌리는 사람은 F4j), 취소되면 「약속이 취소됐어요」 | `id` |
| F4a 안전 확인 | 「서명하기」(세 질문에 모두 「아니요」) | API-CTR-20 PASS 뒤 같은 주소의 F4c | - |
| F4a 안전 확인 | 「네」 → a1 「멈추기」 / 「답 다시 고르기」 | API-CTR-20 STOPPED 뒤 같은 주소의 F4b / 그 답을 비우고 그대로 | - |
| F4a 안전 확인 | 「약속 취소」 → a2 「약속 취소」 | API-CTR-19 QUIT 뒤 `/contract/[id]/negotiate`(협상 종료) | `id` |
| F4a 안전 확인, 그 뒤 서명 화면 보는 중 | 상대가 그만둠(상대의 안전 멈춤도 같음) / 상대가 합의를 풂 | 보던 화면 위에 알림창 「협상이 끝났어요」 → 「끝난 이유 보기」 `/contract/[id]/negotiate` 또는 「홈으로」 / 토스트 「하린님이 합의를 풀었어요」와 함께 `/contract/[id]/negotiate` | `id` |
| F4a, F4c, F4h 보는 중 | 합의안이 다른 것으로 바뀜(다시 읽어 앎, 또는 요청이 `VERSION_CONFLICT` 로 거절됨) | 같은 주소에서 안전 확인부터, 고른 답과 알림창은 지움. 토스트 「그사이 내용이 바뀌었어요 / 조건을 다시 확인해 주세요」. 요청 중이면 끝난 뒤에 띄운다. 그 요청이 「멈추기」였으면 대신 「아직 멈추지 않았어요 / 그사이 내용이 바뀌었어요. 다시 확인해 주세요」(다른 기기에서 새 합의안의 안전 확인이나 서명까지 마쳐 「멈추기」가 없는 화면이면 둘째 줄이 「멈추려면 약속을 취소해 주세요」). 멈춤 알림창(a1)이 떠 있다가 저절로 닫힌 때도 같은 글. 「약속 취소」였으면 서버가 거절한 때 「약속을 취소하지 못했어요 / 그사이 내용이 바뀌었어요」, 시간 초과, 연결 끊김, 본문 코드 없는 5xx, `INTERNAL_ERROR`, `UPSTREAM_UNAVAILABLE` 로 결과를 모를 때 「응답을 받지 못했어요 / 그사이 내용이 바뀌었어요」(그만두기에는 합의안 번호가 없어 늦게 처리될 수 있음). 상대가 합의를 풀어 되지 않았으면(멈춤 알림창이 떠 있는 사이 풀린 때도) 둘째 줄이 「하린님이 합의를 풀었어요」이고 협상 화면으로(이 기기가 보낸 다시 협상의 기록이 남아 있으면 누가 풀었는지 말하지 않고 「지금 상태를 다시 불러왔어요」). 상대 서명을 기다리는 화면에서 다른 기기로 새 합의의 서명까지 마쳤으면 그 화면에 남고 알림창만 닫는다. 이미 끝난 협상이면 띄우지 않음 | - |
| F4c s1 차용증 요약 | 「원문 보고 서명하기」 | 같은 화면 아래 s2 원문을 펼치고 그 자리로 옮김 | - |
| F4c s1 | 「고칠 곳이 있어요, 다시 협상」 → a3 「고쳐서 다시 보내기」 / 「그대로 두기」 | API-CTR-21 뒤 `/contract/[id]/negotiate`(내 차례, 풀린 합의안의 조건을 칸에 채워 고쳐 쓰기. 내가 풀었으니 토스트 없음) / 그대로. 역제안을 5번 다 쓴 합의(`counterRemaining` 0)는 버튼이 꺼지고 「역제안을 5번 다 써서 다시 협상할 수 없어요」 | `id` |
| F4c(서명 전) | 「약속 취소」 → a2 「약속 취소」 | F4a 와 같음. 피그마는 내 서명 뒤(s3)에만 있지만 서명 전에도 둔다(다른 기기에서 통과한 사람에게 취소를 안내하므로) | `id` |
| F4c s2 원문 | 「인증하고 서명하기」(끝까지 내림, 손서명, 두 곳 체크 뒤 켜짐) | 같은 주소에서 s5 「서명 저장 전에 본인 확인해요」 | - |
| F4c s5 본인 확인 | 「본인 확인하기」 / 「원문으로 돌아가기」, 앱바 뒤로, 안드로이드 뒤로 | 포트원 인증 → API-CTR-22 → 다시 읽은 상세로 s3(첫 서명) 또는 s4(둘째 서명). 인증이 안 되면 a1 「다시 인증하기」(s5 로 돌아옴), 503 이면 「지금 서명을 마치지 못했어요」 「다시 시도」 / 「닫기」 / s2(서명과 체크는 그대로) | - |
| F4c s3 상대 서명 기다림(대면) | 「홈에서 기다리기」, 앱바 뒤로 / 「약속 취소」 → a2 「약속 그만두기」 / 「계속 기다리기」 | `/(tabs)/home` / API-CTR-19 QUIT 뒤 `/contract/[id]/negotiate` / 그대로. 상대가 서명하면 5초 다시 읽기로 s4 | `id` |
| F4e s1 상대 서명 기다림(비대면) | 「홈에서 기다리기」, 앱바 뒤로 / 「약속 취소」 → a1 「약속 취소하기」 / 「계속 기다리기」 | `/(tabs)/home` / API-CTR-19 QUIT 뒤 `/contract/[id]/negotiate` / 그대로. 상대가 서명하면 5초 다시 읽기로 s2. 취소하지 못했고 그사이 상대가 서명했으면 s2 와 토스트 「약속을 취소하지 못했어요 / 그사이 상대가 서명했어요」(바로 뒤 상세를 못 읽었으면 이 화면에서 다시 읽었을 때 알림. 다른 화면에 가려졌으면 돌아왔을 때 알리고, 화면을 나가면 알리지 않음. 요청 중에 나갔다 다시 열어도 같음) | `id` |
| F4b, F4m 안전 확인 멈춤 | 「홈으로」, 앱바 뒤로 | `/(tabs)/home`. 알림함에서 연 것(`?from=inbox`, 협상 주소가 넘김)은 앱바 뒤로와 안드로이드 뒤로가 알림함(F3c, F3d 와 같음, 12.24 결정), 「홈으로」는 그대로 홈 | 없음 |
| F4h s1 안전 확인, 빌린 사람 | 1, 2번 질문 「네」 → a1 「멈추기」 / 「답 다시 고르기」 | API-CTR-20 STOPPED 뒤 같은 주소의 F4m / 그 답을 비우고 그대로 | - |
| F4h s1 안전 확인, 빌린 사람 | 셋째 질문 「잘 모르겠어요」 → a4 「고쳐서 다시 보내기」(API-CTR-21) | `/contract/[id]/negotiate` (F3a, 풀린 합의안의 조건을 칸에 채움). 역제안을 5번 다 쓴 합의(`counterRemaining` 0)는 형광 줄 「3번 「잘 모르겠어요」면 다시 협상해요」를 빼고, a4 대신 「역제안을 5번 다 써서 다시 협상할 수 없어요. 갚을 자신이 없으면 서명하지 말고 약속을 취소해 주세요」를 「약속 취소」 바로 위에 보인다 | `id` |
| F4h s4 본인 확인, 빌린 사람 | 상대가 먼저 서명한 뒤 내 서명을 저장 | `/contract/[id]/fund` (띠 없이 토스트만) | `id` |
| F4h s6 상대 서명 기다림, 빌린 사람 | 「홈에서 기다리기」 | `/(tabs)/home` | 없음 |
| F4h s6 상대 서명 기다림, 빌린 사람 | 「약속 취소」 | 알림창 a2 | - |
| F4h s6 상대 서명 기다림, 빌린 사람 | 상대가 서명하면 자동(「도윤님이 서명했어요」 띠 + 버튼 「바로 보기」, 3초. 넘어가며 토스트 「차용증을 만들었어요 / 문서번호 …」) | `/contract/[id]/fund` (F4i s1 송금 기다림) | `id` |
| F4c s4 체결 · F4e s2 서명 끝, 빌려준 사람 | 「30만 원 보내러 가기」(피그마 1859:2119, 1864:115 띄어 씀. 12.18 새 판의 `moneyTight` 가 아님) | `/contract/[id]/fund` (F4f) | `id` |
| F4f a0 주계좌 없음 | 「주계좌 등록하기」 | F10b `/(tabs)/me/account`. 가입을 덜 마쳤으면(`Me.status=PENDING`) F1c `/(auth)/account` | 없음 |
| F4f s2 PIN | 「PIN을 잊었어요」 | F1j s1 (`(auth)`) | 없음 |
| F4f s1 「나중에 보낼게요」, 확인 중 「홈에서 기다리기」, s4 「홈으로」, 앱바 뒤로 | 누름 | `/(tabs)/home` | 없음 |
| F4f s4 도착 | 「보낸 기록 보기」 | `/contract/[id]/fund/transfers` (F4o) | `id` |
| F4f 약속이 취소됐어요 | 「끝난 약속 보기」 | `/contract/[id]/done` (F9e) | `id` |
| F4n 차용증 보기 | 「송금 기록 ›」(도착한 송금이 있을 때) | `/contract/[id]/fund/transfers` (F4o) | `id` |
| F4o | 앱바 뒤로 | 연 화면. 주소로 바로 열었으면 `/contract/[id]` | `id` |
| F4i 송금 기다림 | 「홈에서 기다리기」, 앱바 뒤로, a9 「홈으로」 | `/(tabs)/home` | 없음 |
| F4i s1 | 「차용증」 줄 / s3 「원문 보기」 / s3 앱바 뒤로, 안드로이드 뒤로 | 같은 주소의 s3 / `/contract/[id]/sign/document` (F4n) / s1 | `id` |
| F4i 보는 중 | 약속이 `REPAYING` 이 됨 | 자동: 같은 주소에서 F4j(취소 요청이 그 송금에 막혔으면 위에 a6) | - |
| F4j 돈 받았어요 | 「갚을 약속 보기」, F4i a6 「갚기 일정 보기」 | `/contract/[id]` (F5c s1) | `id` |
| F4j 돈 받았어요 | 「차용증」 줄 / 「홈으로」, 앱바 뒤로 | `/contract/[id]/sign/document` (F4n) / `/(tabs)/home` | `id` / 없음 |
| F5a 「차용증」 · F5c · F6a 「차용증 보기」 | 누름 | `/contract/[id]/sign/document` (F4n s1) | `id` |
| F5c 약속 상세 | 「일정 바꾸기 요청」 | `/contract/[id]/change` (7a) | `id` |
| F6a | 「일정 바꾸기 요청」(피그마 「날짜 바꾸기 요청」, ✎ 손호성 글자 통일) | `/contract/[id]/change` (7a s1) | `id` |
| F6a | 「새 차용증 보기」 | `/contract/[id]/sign/document` (7n s1, 갚는 중 새 차용증) | `id` |
| F5c s1 약속 상세(갚는 날) | 「2-2회차 3만원 갚기」 | `/contract/[id]/repay` (F6a s2, 같은 주소 안에서 s3 PIN, s4, a7 로 바뀜) | `id`(개발 목업은 `devState` 도) |
| F6a s2, a7, s4 | 「약속 상세로」, 앱바 뒤로, 안드로이드 뒤로 | `/contract/[id]` (F5c s1, 쌓인 화면에 있으면 그리로 돌아감 `dismissTo`) | `id` |
| F6a s3 PIN | 앱바 뒤로 | s2(같은 주소). 보내는 중에는 막힘 | - |
| F6a s4 | 「영수증 보기」 | `/contract/[id]/receipt/[no]` (s5, F6f 영수증 화면) | `id`, `no` |
| F6a 알림창 | a3, a4, a8, 공통 「확인」, a6 「다시 갚기」 | s2(회차를 새로 읽고, 새 PIN 으로) | - |
| F6a 알림창 | a5 「확인」, a6 「나중에 갚기」 | `/contract/[id]` (F5c s1) | `id` |
| F5a 약속 상세(빌려준 사람) | 「일정 바꾸자고 하기」 | `/contract/[id]/change` (7f) | `id` |
| 7f s2 | 「하린님께 보내기」 | 토스트 뒤 `/contract/[id]` (F5a s1) | `id` |
| F5a 약속 상세(연체, 받은 날짜 알림이 있을 때) | 연체 타일 「보기 ›」 | `/contract/[id]/overdue` (F8d) | `id` |
| F5c 약속 상세(연체) | 연체 타일 「어떻게 할까요? ›」 | `/contract/[id]/overdue` (F8b s1) | `id` |
| F5c 약속 상세 | 도우미 카드 「열기 ›」 | `/(tabs)/helper?contractId=[id]`. 도우미가 꺼져 있으면 F5c s3 켜기 동의 → 알림창 a1 「켜기」 → 도우미 | `contractId` |
| F5c s1 | 「기억한 답 ›」(도우미 카드 바로 아래, 도우미가 켜져 있을 때만) | 같은 주소에서 s3 기억한 답. 뒤로, 「약속 상세로」, 도우미를 끈 뒤에는 s1 | - |
| F5c s3 | 「고치기」 | 주소 그대로. 아래에서 올라오는 「기억한 답 고치기」 창(`MemoryEditSheet`, 「1208 프론트」에 없어 새로 지음, 피그마 「성미니 작업실~」 2647:65)에서 고쳐 API-AI-10 으로 저장한다. 빈칸, 200자 넘음, 처음과 같은 답이면 「이 답으로 저장」이 흐리다. 저장하면 창을 닫고 목록은 서버가 준 값으로 바뀐다. 실패하면 창과 적은 글을 그대로 두고 칸 아래 안내 글 자리에 빨간 글로 알리고, 글을 고치거나 다시 저장하면 원래 안내로 돌아온다(서버에는 저장됐을 수 있어 그 뒤에는 처음 답으로 되돌려 적어도 저장할 수 있다). 이미 지워진 답(`MEMORY_NOT_FOUND`)이면 창을 닫고 토스트로 알린다. 고친 것이 있는데 닫으면 「고친 답을 지울까요?」로 묻고, 저장하는 동안에는 닫히지 않는다 | - |
| F5d 말풍선 | 「닫기」 | 약속 상세에서 왔으면 `/contract/[id]`, 연체 화면에서 왔으면 `/contract/[id]/overdue`, 알림함에서 왔으면 약속 번호가 없어도 `/(tabs)/inbox`, 탭으로 열었으면 `/(tabs)/home` | `id` |
| F5d s3, a1, s4 | 「직접 채울게요」(살펴보기를 멈춘 뒤), 「고치기」 | `/contract/[id]/change` (7a). 7o 는 7a 안에서 열리고, 도우미의 안을 들고 바로 여는 길은 아직 없다 `// TODO(결정필요)` | `id` |
| F5d b8 | 「새 차용증 보고 서명하기」 | `/contract/[id]/change` (7a, 진성민 WBS 4.6.1). 상대가 서명했으니 바로 서명(s4)이 열린다 | `id` |
| F5d b8 | 새 차용증 줄 | 아직 눌리지 않는다. 새 차용증 보기(7n)는 두 사람이 서명한 판만 보여, 서명 전인 b8 에서는 옛 차용증이 열린다(MISSING.md) | - |
| 7k s3 | 「원문 보고 두 장 서명하기」 | 묶음을 새로 읽은 뒤 `/change-batch/[batchId]/sign`(묶음 서명, 27번). 한 장만 서명했으면 버튼은 「원문 보고 남은 한 장 서명하기」. 결과를 기다리는 갚기가 있으면 a3, 묶음이 끝났으면 가지 않고 7l | `batchId` |
| 7j s1, s6, a3 | 「직접 고치기」, 「날짜와 금액 직접 고치기」, 「다시 고치기」 | `/contract/[id]/change` (7a). 7o 로 바로 여는 길은 아직 없다 `// TODO(결정필요)` | 첫 약속 `id`(a3 은 서버가 짚은 막힌 약속, 모르면 첫 약속) |
| 7j, 7k, 7l | 앱바 뒤로, 안드로이드 뒤로 | F5d 「닫기」와 같음(들어온 약속 상세, 연체 화면, 알림함, 없으면 홈) | `id` |
| 7l | 「도우미에서 다시 짜기」 | 같은 주소, 약속 고르기(b7. 다시 요청 기한이 지났으면 s1) | - |
| F5d a7, 7j a2 | 「요청 보기」, 「보낸 요청 보기」, 「받은 요청 보기」 | 상대가 보낸 요청이면 `/contract/[id]/change/review` (7b), 내가 직접 보낸 것이거나 지금 요청안이 아직 보내기 전이면 `/contract/[id]/change`, 이 요청안을 보낸 것이면 그 자리(s5) | `id` |
| 하단 탭 「도우미」 | 누름 | `/(tabs)/helper` | 없음(약속 고르기부터) |
| 갚는 날 7, 5, 3, 1일 전 모자람 알림의 카카오톡(카카오톡에서 열기를 붙일 때 만든다. 1차에는 휴대폰 푸시 없음) | 누름 | `/(tabs)/helper?contractId=[id]` (F5d s1 약속 고르기, 그 약속이 체크된 채로) | `contractId` |
| F8b s2 연체 안내 | 「상환 일정 도우미」(12.20 판 방법 타일) | `/(tabs)/helper?contractId=[id]&from=overdue` | `contractId`, `from` |
| F8b s2 연체 안내 | 「지금 갚기」, 아래 「2회차 10만원 갚기」 | `/contract/[id]/repay` (F6g s2) | `id` |
| F8b s2 연체 안내 | 「회차 나누기 요청」, 「날짜 미루기 요청」 | `/contract/[id]/change?type=SPLIT\|POSTPONE` (7a, 종류를 미리 고름. 값이 없거나 다르면 회차 나누기) | `id`, `type` |
| F8b s3 사정 알리기 | 「일정 바꾸기 요청」 | `/contract/[id]/change` | `id` |
| F8b s4, b2 | 「홈으로」, 「약속 상세로」 | `/(tabs)/home` (`dismissTo`), `/contract/[id]` (F5c, 쌓인 화면에 있으면 그리로 돌아감 `dismissTo`) | `id` |
| F8d s1~s3, b2, b3 | 「약속 보기」, 「홈으로」 | `/contract/[id]` (F5a, 쌓인 화면에 있으면 그리로 돌아감 `dismissTo`), `/(tabs)/home` (`dismissTo`) | `id` |
| 7c 「지금 일정대로 갚기」 · 7h s3 · 7l | 누름 | `/contract/[id]` (F5c s1) | `id` |
| 7d 변경 완료 | 「약속 보기」, 「홈으로」 | `/contract/[id]`, `/(tabs)/home` | `id` |
| 7d 약속 문서 | 「PDF 보기」 | `/contract/[id]/sign/document?pdf=판번호` | `id`, `pdf` |
| 7p s2 · s5 | 「약속 보기」 | `/contract/[id]` (F5a s1) | `id` |
| F5b, F6e 갚은 돈이 들어옴 | 「영수증 보기 ›」, 「약속 보기」, 「홈으로」 | `/contract/[id]/receipt/[no]` (F6f 와 같은 영수증 화면, F5a s2~s4), `/contract/[id]` (F5a s1, 쌓인 화면에 있으면 그리로 돌아감), `/(tabs)/home` (쌓인 화면을 닫음). 앱바 뒤로는 연 화면, 돌아갈 곳이 없으면 그 약속 상세 | `id`, `no` |
| 7m 묶음 조정 요청 받기 | 「홈으로」, 「나중에 하기」, 「약속 보기」, 거절을 보낸 뒤, 새 일정으로 바뀐 뒤 | 앞의 둘은 `/(tabs)/home`, 나머지는 `/contract/[id]` (쌓인 화면에 있으면 그리로 돌아감). 앱바 뒤로는 연 화면, 돌아갈 곳이 없으면 그 약속 상세 | `id` |
| F9a, F9b 알림함 | 알림 한 줄 | 아래 「알림함(F9a, F9b) 기준」의 표. 누른 순간의 약속 상태로 고른다 | `id` 등 |
| F10a 내 정보 | 「끝난 약속 보기」 | `/(tabs)/me/closed` (F9d). 피그마 주석은 없고 화면 글자가 근거 | 없음 |
| 어디서든 | 「홈으로」 · 「홈에서 기다리기」 · 「나중에 하기」 | `/(tabs)/home` | 없음 |

- 알림함의 「변경 요청 만들어 드릴까요?」 진입은 12.08 확정안에서 없앴다. 「갚을 돈이 모자라요」 같은 도우미 알림(`ASSISTANT_*`)은 알림함에서 누르면 도우미로 가고, 알림에 약속 번호가 있으면 그 약속의 `contractId`를 같이 넘긴다(연결됨. 서버는 번호를 주지 않는다). 1차에는 휴대폰 푸시가 없고 카카오톡과 알림함으로 온다. 카카오톡을 눌러 같은 곳으로 가는 길은 아직 없고, 카카오톡에서 열기를 붙일 때 만든다. 번호가 있으면 도우미는 약속 고르기에서 그 약속을 미리 체크한다. `contractId`는 도우미 상태 조회에는 쓰지 않는다.
- 알림함은 회차와 금액을 표시한다(예: 「도윤님께 3만원, 2월 26일」). 연체 알림만은 연체가 생긴 사실만 적는다(F-NTF-03-2, 서버가 지킬 규칙이고 목업도 같은 글을 쓴다. 앱은 서버 글을 그대로 보여 준다). 카카오톡에는 금액과 세부 조건을 적지 않는다(F-NTF-03-1, F-NTF-04-1~4). 1차에는 휴대폰 푸시가 없다. 금액은 서버 글(`Notice.title`, `body`) 안에 들어 있고 따로 오는 칸은 없다.
- F5d 의 정본은 피그마 12.22 판 2444:71 이다(12.08 확정안 프레임과 12구역 판은 옛 것).
- 피그마 주석에 남은 F8c 연결(F1f, F5f, F10f, F9b 최민재)은 F5a로 읽는다. 1208에 없는 번호는 [요구사항](requirements.md) 「기준 문서」에 있다.
- 피그마 F6g 옛 알림창 「주계좌에 돈이 부족해요」의 「회차 나누기 요청」 버튼은 지운 것이다. 잔액 부족은 알림만 한다.
- 약속 상세 F5c는 `contract.changeLimits` 로 「변경 요청 남은 횟수 | 2번 (약속마다 3번까지)」 줄을 그린다(`ChangeQuota` 가 아직 없어 다음 회차 타일 안 파인 줄로, 글은 `src/domain/contractDetail.ts` `changeQuotaText`). `pendingChange` 는 노란 상태 타일 「변경 요청 중」과 버튼 흐림 이유로 쓴다. F5a s1에는 이 줄이 없다.

### 홈(F1e, F1f) 기준

피그마 「1208 프론트」 12.10 판 F1e(섹션 1681:807, 화면 1681:810), F1f(섹션 1649:209, 화면 1649:226 「s1 홈」)를 잰 값으로 만들었다(12.16, 탁유진). 예전 12.09 시안 v2(1397:448, 1397:518)는 옛 판이다. 파일은 `app/(tabs)/home.tsx`(고르기만) → `src/features/home/shared/F1eHomeEmpty.tsx`, `F1fHome.tsx`, `parts/`, 데이터는 `useHome.ts`.

- **데이터**: 카드 = 계약 목록(API-CTR-01, `ACTIVE`, 「완납 포함」이면 `includeCompleted`), 돈 타일과 회차 막대 = 금액 요약(API-TR-01 `/me/summary`, `src/api/repay.ts`). 둘을 같이 읽고, 처음 불러올 때 하나라도 실패하면 오류 판(「약속을 불러오지 못했어요」 + 「다시 불러오기」). 인사말 이름(`useMe`)을 못 읽은 채 끝났으면 「다시 불러오기」와 당기기가 이름도 같이 다시 읽는다(4.2.2). 목록이 비면 F1e. F1e, F1f 둘 다 아래로 당기면 다시 읽고, 실패하면 앞 값을 그대로 두고 토스트 「새로 불러오지 못했어요」. 목록과 요약은 둘 다 같은 조건으로 성공해 끝났을 때만 함께 바꾼다(`src/domain/homePair.ts`, 12.17). 한쪽만 새로 오거나 한쪽이 실패하면 앞 짝 그대로다. 「완납 포함」을 바꾸는 동안은 앞 짝을 보이고, 새로 읽기가 실패하면 스위치를 되돌리고 토스트 「완납 포함을 바꾸지 못했어요 / 잠시 뒤 다시 눌러 주세요」(글은 새로 지음). 빈 홈(F1e)에는 「완납 포함」이 없다(피그마 F1e 에 없음, 완납만 남은 약속은 F9d 끝난 약속에서 봄, 12.17 진성민 리뷰).
- **목록 다음 쪽**: 1차는 서버 기본 한 쪽만 그린다(`nextCursor` 를 아직 안 씀, `useHome.ts` TODO). 홈 약속은 보통 몇 건이라 미룸(12.17 진성민 리뷰에서 넘어가기로 함). 기본 쪽 크기를 넘는 사람이 생기면 더 보기를 정한다.
- **숨김**: 취소(`CANCELLED`), 끝남(`ENDED`) 카드는 홈에 안 보인다. 완납(`COMPLETED`)은 「완납 포함」을 켤 때만.
- **숫자 세는 법**: 말풍선 「약속 N건」 = 보이는 카드 수, 고르기 칸 「받을 약속 N」 = 역할별 카드 수, 돈 타일 「약속 N건」 = 남은 돈이 있는 요약 줄 수. 목업은 이하린, 최민재, 정유나, 김서준(12.16 홈용으로 더함)과 연결 목업 박도윤까지 5건이라 말풍선 5건, 3 / 2, 타일 2건 / 1건이다. 피그마는 카드 3장이라 3건, 2 / 1 이다.
- **변경 요청 중**(F-CTR-02, 12.17): 상환 중에 변경 요청이 열려 있으면(`changePending`) 상태 이름은 「변경 요청 중」. 알약 폭 118 에 뒤칸까지는 안 들어가서, 연체가 아니면 한 칸 「변경 요청 중」(상환 중 색, D-N 은 뺌), 연체면 「연체 \| 12일」을 그대로 두고 카드 읽기 글에 「연체 12일, 변경 요청 중」으로 같이 읽힌다. 피그마에 없는 모양이라 새로 지음(진성민 리뷰).
- **D-N**: 다음 갚는 날까지 남은 날(12.16 결정), 오늘이면 「오늘」. 앱이 한국 날짜로 센다(목업은 고정 오늘 2027-03-01). 연체는 서버의 `overdueDays` 로 「연체 | 12일」.
- **이름 알약 ↔ 상태 알약**: 같은 자리(118x46)에서 3초마다 아래에서 위로 바뀐다(0.45초). 홈이 보일 때만 돈다. 「동작 줄이기」를 켜면 멈추고, 연체 카드만 상태 알약을, 나머지는 이름 알약을 보인다. 연결 전이라 상대 이름이 없으면 상태 알약만.
- **회차 막대**: 낸 회차 초록, 연체 회차 날짜 빨강, 이번 차례 노란 테두리, 나머지 비움. 6회가 넘으면 날짜는 이번 차례와 연체만 쓴다. 상환 전 카드는 막대 대신 점선 한 줄.
- **금액 옆 글**: 상환 중 「남음」, 상환 전 「빌려줄 돈」 / 「빌릴 돈」(마지막 제안 금액), 금액이 아직 없으면 「금액 정하는 중」, 완납 「다 받았어요」 / 「다 갚았어요」. 피그마에 없는 상태라 새로 지은 글이다. 고르기 칸을 하나만 켜서 카드가 없으면 「받을 약속이 없어요」 / 「갚을 약속이 없어요」.
- **고르기 칸**: 처음엔 둘 다 켜짐. 마지막 하나는 끌 수 없다. 돈 타일을 누르면 그쪽 칸만 켜고 목록으로 내린다.
- **아래 가림**: 「+ 가족한테 돈 빌리기」 뒤로 흰색이 위에서 아래로 짙어지는 가림판(12.10 F1f)이 있어 목록이 버튼 밑으로 비치지 않는다. 가림판은 누름도 막는다.
- **하단 탭**: 화면 위에 떠 있는 판(아래 14, 홈 인디케이터가 34보다 크면 그만큼 더 올림). 탭 화면은 `useTabBarSpace()` 만큼 아래를 비운다.
- **종 숫자를 그리는 자리**(12.28): 숫자 동그라미는 종 버튼의 자식이 아니라 형제로 종 위에 그린다. iOS 는 `boxShadow` 의 안쪽 그림자(입체 부품의 윗변 흰 선)를 자식 위에 그려, 안에 넣으면 흰 선이 숫자 위를 지나간다(웹에서는 안 보임). 안쪽 그림자가 있는 부품의 가장자리에 걸치는 배지는 다 같다. 앱이 앞으로 돌아올 때도 수를 다시 읽는다.
- **종**: 누르면 알림함(`/(tabs)/inbox`). 안 읽은 알림이 1개 이상이면 오른쪽 위에 빨간 숫자 동그라미(API-NTF-02 `total`, 피그마 「알림 alert」 2549:65, 12.23. 두 자리부터 오른쪽으로 늘어나고 100부터 「99+」 인 것은 피그마에 없어 앱에서 정함), 읽기 도구는 「알림함, 안 읽은 알림 n개」. 홈으로 돌아올 때와 당겨서 새로 읽을 때 수를 다시 읽고, 못 읽으면 숫자만 없다.
- **돌아가는 단어**(12.28 결정, 예전에는 「가족」 고정): 「+ 가족한테 돈 빌리기」 노란 상자의 글자만 「가족 → 친구 → 지인」 순서로 2.5초마다 아래에서 위로 밀려 바뀌고(0.45초) 다시 「가족」으로 돌아온다. F1e, F1f 둘 다. 홈이 보일 때만 돌고, 「동작 줄이기」를 켜면 「가족」에서 멈춘다. 읽기 도구는 늘 「가족한테 돈 빌리기」로 읽는다. 시안의 단어는 「가족, 친구, 동료」다. 목록은 `parts/BorrowButton.tsx` `BORROW_WORDS`(상자 폭 때문에 두 글자만).

### 상환 캘린더(F5f) 기준

피그마 F5f 새 판 2301:138(14번 묶음). 하단 탭 `/(tabs)/calendar`. 데이터는 API-TR-02(`src/api/repay.ts` `useCalendar`), 규칙과 글은 `src/domain/calendar.ts`.

- **색으로 구분**(12.23 결정, 피그마는 올리브 점 하나와 흰 타일): 날짜 아래 점과 그날 약속 타일을 받을 약속은 파랑, 갚을 약속은 살구로 그린다(`roleColors`, 홈과 같은 색). 둘 다 있는 날은 점 두 개를 나란히(받을 것 먼저), 같은 방향은 여러 건이어도 점 하나. 읽기 도구에는 「받는 약속 있음」, 「갚는 약속 있음」, 「받는 약속, 갚는 약속 있음」. 탭으로 나누거나 색 설명 글을 두지 않는다.
- **합계 없음**(12.07 회의, 12.20 결정): 응답의 `receiveTotal`, `repayTotal` 은 그리지 않는다.
- **처음 고른 날**: 이번 달이면 오늘(약속이 있을 때) → 오늘 뒤 첫 약속 날 → 그 달 첫 약속 날, 다른 달이면 그 달 첫 약속 날. 약속 없는 달(e2)은 고른 날이 없다. 달을 넘기면 직접 누른 날은 비운다.
- **오늘**: 고르지 않은 오늘은 Bold 숫자와 얇은 올리브 테두리 원, 읽기 도구에는 「오늘」을 붙인다. 켜 둔 채 날이 바뀌면 1분 안에, 앱이나 화면으로 돌아오면 바로 따라간다(직접 넘긴 달과 누른 날은 그대로. 이번 달을 보다가 달이 바뀌면 새 달로).
- **말풍선 「n번 있어요」**는 약속 수가 아니라 약속이 있는 날짜 수(점 개수)다.
- **그날 약속**: 한 건에 타일 하나, 여러 건이면 쌓는다. 누르면 약속 상세. 낸 회차는 「받았어요」, 「갚았어요」, 밀린 회차는 「받을 날이 지났어요」, 「갚을 날이 지났어요」. 같은 약속의 밀린 회차는 덧줄로 붙이고 날짜만 빨강이다.
- **회차 이름**: 회차가 하나뿐인 약속은 이름을 뺀다(「5만원 갚을 날」). 회차 수는 약속 목록(API-CTR-01)에서 알고, 목록을 못 읽으면 이름을 그대로 둔다.
- **달 넘기기**: 달마다 따로 읽어 앞 달의 점과 약속이 새 달에 섞이지 않는다. 읽는 동안 날짜 숫자는 보이고 말풍선은 「약속 날을 불러오는 중이에요」, 그날 자리는 도는 표시다. 읽어 둔 달은 바로 보이며 다시 읽고, 실패해도 그 값을 둔다. 보일 값이 없으면 e3 「달력을 불러오지 못했어요」.
- **못 읽은 채 나갔다 오기**: e3 에는 달 넘기기가 없어서, 다른 달을 못 읽은 채 다른 탭이나 화면에 갔다 오면 이번 달로 다시 연다(보이던 값이 있으면 그 달 그대로).
- **이번 달로 돌아가기**: 다른 달을 못 읽은 e3 에만 「다시 불러오기」 아래 글자 버튼으로 둔다. 누르면 이번 달과 처음 고른 날로. 이번 달을 못 읽은 때는 없다. 피그마에 없는 버튼이다(PR #85 리뷰).
- **다시 읽기**: 탭으로 돌아오거나 상세에서 돌아올 때, 그리고 `contractKeys.all` 무효화(갚기, 변경)와 갚기 확인이 끝날 때(`useDetailData`).

### 알림함(F9a, F9b) 기준

피그마 F9a 2353:51, F9b 2357:51(12.20). 주소 `/(tabs)/inbox` 하나를 둘 다 보고, 홈 종으로 연다(12.23 결정). 하단 탭은 보이지만 칸이 없어 강조도 없다. 데이터는 API-NTF-01~04(`src/api/notice.ts`), 글과 묶음은 `src/domain/inbox.ts`, 가는 곳은 `src/domain/inboxOpen.ts`(둘 다 테스트 있음).

- **한 목록**: 피그마 12.20 은 「받을 약속 / 갚을 약속」 두 칸인데, 12-28 사용자 결정으로 한 목록 「내 알림」으로 바꿨다(기능명세 v0.39 F-NTF-02 도 같음). 피그마 F9a, F9b 도 12-28 에 한 목록으로 바뀌었다. PIN 잠김, 다른 휴대폰 로그인 알림은 약속과 관계가 없어 두 칸 어디에도 못 들어가기 때문이다. 알림 하나가 카드 하나이고, 어느 쪽인지는 카드 색과 알약이 말한다: 「받을 약속」 홈의 파랑, 「갚을 약속」 홈의 살구, 「내 계정」 흰색(`parts/NoticeCard`, 새 색 없음). 알약은 흰 바탕에 테두리만 쓴다(진한 파랑, 진한 살구로 채우면 홈의 연체 알약과 헷갈린다). 색만으로 나누지 않게 읽기 도구 글에도 알약 글을 넣는다. 안 읽은 알림은 점과 굵은 제목, 읽은 알림은 점 없이 보통 굵기이고 카드 색은 같다.
- **칩**: 「전체, 할 일, 상환, 변경」은 받을 약속과 갚을 약속 모두에 적용한다. 내 계정 알림은 분류가 없어 전체에만 보인다. 알림이 하나도 없으면 칩 줄을 뺀다.
- **읽기**: `tab` 을 안 보내면 받을 약속, 갚을 약속, 내 계정이 한 목록으로 온다(API 명세 v0.6.71). 서버 순서 그대로 그리고, 끝 가까이 내리면 다음 페이지를 읽는다. 새 알림이 와서 페이지가 밀리면 같은 알림이 두 번 올 수 있어 `notificationId` 로 한 번만 그린다. 읽어 둔 목록이 있으면 먼저 보이고 새로 읽는다.
- **다시 들어올 때**: 다른 하단 탭으로 옮기면 화면을 내려 다음에 처음부터 연다. 알림에서 연 약속 화면이나 새 PIN 설정(F1j)에서 돌아오면 칩과 스크롤이 그대로이고 목록과 안 읽은 수를 다시 읽는다. 당겨서 새로 읽을 때도 같다. 뒤로는 머리줄과 안드로이드 모두 홈이다.
- **묶음**: 「오늘 3월 2일(화)」, 「지난 알림」. 한국 날짜로 나누고, 켜 둔 채 자정이 지나면 따라 바뀐다. 제목과 설명은 서버 글 그대로 그리고, 회차 이름 「2-1회차」가 줄 끝에서 갈리지 않게만 한다(`keepTurnName`).
- **누른 순간의 값**: 약속, 회차, 내 정보는 누른 뒤에 새로 읽은 답만 쓴다. 이미 돌던 읽기는 버리고, 그 읽기를 기다리던 다른 화면은 오류 없이 새 답을 받는다(`useOpenNotice` `readNow`).
- **읽음**: 카드를 누르면 갈 화면이나 안내(알림창, 토스트)를 연 뒤 읽음(API-NTF-03)을 보내고 답을 기다리지 않는다(F-NTF-06). 연결이나 서버 오류로 약속, 송금, 꼭 볼 회차 가운데 하나를 못 읽었거나 여는 사이 떠났으면 안 읽음으로 남아 다시 누를 수 있다. 볼 수 없는 약속(403, 404, `cannotSeeError`)과 없는 송금(`TRANSFER_NOT_FOUND`)은 다시 해도 같아 읽음으로 바꾼다(안 그러면 홈 종 숫자가 남는다). 볼 수 없는 약속이면 약속 상세를 열고, 「이 약속을 볼 수 없어요」는 그 화면이 알린다(받은 초대 알림이면 초대 열기를 연다, 아래 표). 없는 송금은 두 길이다. 약속 번호가 있으면 송금이 없다고 따로 알리지 않고 지금 약속 상태에 맞는 화면이나 안내를 연 뒤 읽음으로 바꾼다. 약속 번호가 없으면 토스트 「이 알림은 열 수 없어요」를 띄운 뒤 읽음으로 바꾼다. 「모두 읽음」(API-NTF-04)은 고른 칩만(전체면 내 계정 알림까지), 성공한 뒤에 점을 지운다. 답을 기다리는 사이 이어 읽은 옛 페이지의 점도 지우고, 보낼 때 본 가장 최근 알림보다 뒤에 온 새 알림만 안 읽음으로 둔다. 안 읽은 수를 그 사이 새로 읽었으면 이미 뺀 수인지 알 수 없어 다시 읽고, 그것도 못 읽으면 수를 버리고 목록만으로 말한다(「새 알림이 있어요」, 홈 종은 숫자 없음). 읽음 전에 보낸 읽기는 멈춰 점을 되살리지 않고, 계정이 바뀌면 결과를 버린다. **한계**: 「모두 읽음」을 보낸 뒤 서버가 처리하기 전에 온 새 알림은 서버에서 읽음이 되어도, 그 사이 목록에 들어왔고 뒤이은 다시 읽기가 실패하면 점이 남는다. 당겨서 새로 읽거나 화면에 다시 와서 읽기가 되면 맞춰진다.
- **안 읽은 수를 못 읽음**: 다시 읽기(API-NTF-02)에 실패하면 앞에 읽은 수를 쓰지 않고 읽어 둔 목록으로 말한다. 목록에 안 읽은 알림이 있으면 「새 알림이 있어요」, 모두 읽음이고 다음 페이지가 없으면 「알림을 모두 읽었어요」, 다음 페이지가 더 있으면 거기 있을 수 있어 「반가워요 / 알림은 여기에 모여요」(피그마 b3 의 글)로 두고 「모두 읽음」은 누를 수 있다. 홈 종은 숫자가 없다.
- **실패**: 처음 읽기를 못 하면 a1 알림창, 보던 목록이 있으면 그대로 두고 토스트. 칩과 이어 읽기는 그 자리의 글자 버튼으로 다시 읽는다.

| 알림 | 가는 곳 |
|---|---|
| 내가 보낸 돈의 결과(`TRANSFER_RESULT`) | 갚기 성공이면 그 회차 영수증(`?from=inbox`), 갚기 처리 중이면 약속 상세. 대여 송금은 성공이든 처리 중이든 지금 약속 상태의 화면(`DISBURSING` 이면 `/contract/[id]/fund`, `REPAYING` 이면 약속 상세). 실패나 돌려받음이면 이유 알림창과 「약속 보기」. 은행이 돌려보낸 갚기(F6a a6)이고 그 회차가 지금 `payable` 이면 버튼이 「다시 갚기」(`/contract/[id]/repay`, 화면만 연다)와 「나중에 갚기」(약속 상세)이고, 덮개나 뒤로로 닫으면 알림함 그대로. 알림창은 지금도 그대로일 때만: 대여 송금은 약속이 아직 `CONCLUDED`, 갚기는 그 회차가 아직 안 갚은 채이고 다시 갚는 중이 아닐 때. 아니거나 약속, 회차를 못 읽었으면 지금 약속 상태의 화면 |
| `REPAID`, 빌려준 사람 | 마지막에 받은 회차의 알림이면 들어옴 `/contract/[id]/received`, 아니거나 회차를 못 읽었으면 약속 상세. 회차 목록(API-TR-03)의 `paidAt` 과 알림의 `createdAt` 을 견준다. 마지막에 받은 회차가 알림보다 1분 넘게 뒤면 약속 상세. 그 밖에는 받은 회차가 하나뿐이거나, 알림 앞뒤 1분(서버끼리 시계 차이) 안에 받은 회차가 딱 하나이고 그것이 마지막 회차일 때만 들어옴. 나머지(두 회차를 잇달아 받음, 여러 회차를 받은 뒤 늦게 온 알림)는 어느 회차인지 몰라 약속 상세 |
| `OVERDUE` | 약속 상세(빌린 사람 F5c, 빌려준 사람 F5a, F-NTF-03-2). 연체 안내 F8b 는 F5c 의 연체 타일에서 연다 |
| `OVERDUE_NOTE` / `OVERDUE_NOTE_ANSWERED` | 빌려준 사람 `/contract/[id]/overdue`(F8d) / 약속 상세 |
| 연결 단계, 협상, 서명, 송금 단계 약속 | 홈 카드와 같은 연결 화면, 그 단계 주소 |
| `CHANGE_*` | 열린 요청을 받았으면 `/contract/[id]/change/review?requestId=`(묶음이면 7m, 아니면 7b), 보냈으면 `/contract/[id]/change`(여러 약속을 묶은 요청 `batchId` 면 `/(tabs)/helper?contractId=&from=inbox`), 열린 요청이 없으면 약속 상세. `CHANGE_APPLIED` 는 회차, 문서 목록, 홈, 캘린더도 새로 읽게 한다 |
| `PEER_SIGNED`(갚는 중 약속) | 새 차용증에 내가 서명할 차례면(`myAction` `SIGN_CHANGE`, `pendingChange` 있음) 서명 화면(F-NTF-06): 내가 보낸 요청이면 `/contract/[id]/change`(7a, 7p), 받은 요청이면 `/contract/[id]/change/review?requestId=`(7b, 7e, 7h, 묶음이면 7m), 내가 빌린 약속에서 묶어 보낸 요청이면 `/change-batch/[batchId]/sign`(27번). 내 차례가 아니면 약속 상세. 요청과 묶음 번호는 새로 읽은 약속의 것만 쓰고 알림의 `link` 는 쓰지 않는다 |
| `CONNECT_INVITED`, 약속을 못 읽음 | 초대 열기 `/connect/open/[contractId]`(F2c). 초대는 받기 전에는 당사자가 아니라 약속 상세(API-CTR-02)가 `NOT_PARTY` 다. 초대 열기가 초대(API-CTR-12)를 직접 읽어 만료, 거둠, 내 초대 아님을 알리고, 이미 받은 초대면 지금 화면으로 넘긴다. 연결이나 서버 오류로 못 읽은 때도 같다(그 화면에 「다시 불러오기」가 있고, 알림은 안 읽음 그대로). 약속을 읽었으면 다른 알림처럼 지금 상태로 고른다 |
| `ASSISTANT_*` | `/(tabs)/helper?from=inbox`. 모자람, 요청안 다 됨, 만들지 못함, 물어볼 게 생김(`ASSISTANT_QUESTION`, F-NTF-08-7) 모두 같다. 서버는 약속 번호를 주지 않는다(`contractId` null, `link` ASSISTANT). 번호가 있으면 `contractId` 도 넘겨 미리 체크한다. 「닫기」는 알림함 |
| PIN 잠김(`PIN_LOCKED`) | 내 정보(API-USR-19)를 누른 뒤에 새로 읽어(이미 돌던 읽기는 잠기기 전의 답일 수 있어 버린다) 아직 잠겨 있으면 알림창 「PIN이 잠겨 있어요」 → `/(auth)/reset-pin`(F1j, 끝나거나 뒤로 가면 알림함). 풀렸으면 토스트 「지금은 PIN이 잠겨 있지 않아요」, 못 읽었으면 토스트와 안 읽음 그대로 |
| 다른 휴대폰 로그인(`SESSION_REPLACED`) | 알림창 「다른 휴대폰에서 로그인했어요」 → `/(tabs)/me/password`(F10d, `withAnchor`). 내 정보 탭으로 옮기는 것이라 뒤로는 내 정보, 바꾸고 나면 로그인 |
| `FULLY_PAID` | `/contract/[id]/done?view=paid`(F9c) |
| `ENDED`(협상 종료) | `/contract/[id]/negotiate?from=inbox`. 왜 끝났는지는 협상 종료 화면(F3c, F3d, F3f)에만 있다(F-CTR-14). 내가 안전 확인에서 멈춘 약속은 `/contract/[id]/sign?from=inbox`(F4b, F4m)로 바뀐다. 이 화면들의 뒤로는 알림함 |
| `CONTRACT_CANCELLED`, `CANCEL_ANSWERED`, `UNSENT_24H` | `/contract/[id]/done` |
| 이미 끝난 약속의 그 밖의 알림 | b4 알림창 「이 약속은 끝났어요」 → `/contract/[id]/done` |
| 연결에서 끊긴 약속 | 열지 않고 토스트(끝난 약속에도 없는 약속) |
| 그 밖, 모르는 종류, 약속을 못 읽음 | 약속 상세(연결, 서버 오류로 못 읽었으면 안 읽음 그대로). 약속 번호가 없으면 읽음만 |

예외 스위치: 「이하린 알림함(F9a)」, 「알림 하나도 없음(F9a b3, F9b b1)」, 「알림함 못 읽음(F9a a1)」, 「모두 읽음 못 함(F9a, F9b)」. b4 는 박도윤의 유나님 약속 지난 알림을 누르면 보인다. PIN 잠김 알림창은 「PIN 잠김(F1i a2, F10g)」을 켜고 박도윤의 PIN 알림을 누르면 보이고, 켜지 않으면 잠겨 있지 않다는 토스트가 나온다.

### 내 정보(F10a, F10b, F10c) 기준

피그마 「1208 프론트」 12.10 판 F10a(1649:29), F10b(1649:140), F10c(1649:408)를 잰 값으로 만들었다(12.17, 탁유진). 파일은 `app/(tabs)/me/index.tsx`, `account.tsx`, `kakao.tsx` → `src/features/me/F10aMe.tsx`, `F10bAccount.tsx`, `F10cKakao.tsx`, 조각은 `me/parts/`.

- **F10a 데이터**: 프로필과 주계좌 = API-USR-19(`useMe`), 「상환 알림」 = API-NTF-05, 06(`src/api/notice.ts`), 「끝난 약속 보기 n건」 = API-CTR-01 `CLOSED` 의 `totalCount`(화면이 보일 때마다 새로 읽음). 프로필을 못 읽으면 카드 안에 「다시 불러오기」.
- **상환 알림 스위치**(12.17 결정): 줄 안 스위치로 바로 켜고 끈다. 저장하는 동안 누른 값을 보이고 스위치를 잠근다. 실패하면 앞 값으로 돌아가고 토스트 「상환 알림을 바꾸지 못했어요 / 잠시 뒤 다시 눌러 주세요」. 설정을 못 읽으면 스위치 대신 「불러오지 못했어요」를 보이고 줄을 누르면 다시 읽는다. 며칠 전에 알릴지(`daysBefore`)는 서버가 정한 값이라 사용자가 바꾸지 않는다(API-NTF-06 은 `repaymentAlertEnabled` 만 받음). F10h 도 켜고 끄기만 한다. 저장이 되면 설정을 다시 읽고, 저장 전에 보낸 읽기가 늦게 와도 저장한 값을 덮지 않는다.
- **F10h 알림 설정**(12.18 시안 2188:3391): F10a 「상환 알림」 줄의 글 자리나 F5c 「상환 알림 설정은 내 정보에서」로 연다(F10a 스위치는 켜고 끄기만). 켜짐 값과 잠금은 두 화면이 같다(`me/hooks/useRepaymentAlert`, 저장 중에 화면을 옮겨도 같음). F10h 는 되면 토스트 「상환 알림을 켰어요」, 「상환 알림을 껐어요」. 「이렇게 알려요」의 날은 서버 `daysBefore` 를 먼 날부터 그리고, 빈 목록이거나 못 읽었으면 그 카드를 그리지 않는다. 꺼지면 카드만 흐리게. 뒤로 가면 들어온 화면으로: F5c 는 주소 값 `contractId` 를 넘겨 그 약속 상세로(아래에 F10a 가 깔려 있어도), 없으면 F10a. 약속 상세에서 왔을 때는 밀어서 뒤로를 끈다(밀면 아래 F10a 가 나와서). F10a 에서 왔으면 밀어서 뒤로가 된다. 「미리 보기」는 예시라 누르지 않는다. 피그마 「알림 누름 → F5c」는 실제로 온 알림을 눌렀을 때의 길이다. 1차에는 휴대폰 푸시가 없고 카카오톡과 알림함으로 온다. 알림함에서는 이어져 있고, 카카오톡은 카카오톡에서 열기를 붙일 때 만든다. 「약속 알림」은 늘 켜짐이고 끄는 API 가 없다. 예외 스위치: 상환 알림 못 읽음, 상환 알림 저장 못 함, 상환 알림 날 없음.
- **로그아웃**(12.17 결정): 확인 창 「로그아웃할까요?」 → API-USR-13 → 서버가 실패해도 이 기기 토큰은 지우고(`logoutAndClearTokens`) 쌓인 화면을 모두 걷은 뒤 F1a 로 간다(`returnToLogin`). 앱 캐시도 비운다. 토큰을 못 지우면 토스트를 보이고 머문다. 이때 메모리 토큰은 남겨 두어 다시 누르면 API-USR-13 을 토큰과 함께 다시 보낸다(`src/lib/session.ts` 는 저장소에서 먼저 지우고 된 뒤에 메모리를 지움).
- **F10b**: s1 지금 계좌 + 「주계좌 바꾸기」(주계좌가 없는 회원이면 「주계좌 등록하기」, 순서는 같음. a1 과 토스트, 실패 글도 「등록」으로 바뀌며 a1 을 연 때를 기준으로 한다. F4f a0 에서 온다) → 계좌 등록(API-TR-11 `CHANGE`, 버튼은 새 계좌 목록을 다 읽을 때까지 busy, 두 번 눌러도 한 번, 실패면 a2 「계좌를 등록하지 못했어요」 뒤 s1, 401 은 보낸 세션의 토큰을 지우고 로그인으로, 보낸 뒤 로그아웃이나 다른 계정 로그인이 있었으면 어느 결과로도 화면을 바꾸지 않음, 금융결제원 화면을 그냥 닫으면 그 자리) → 등록이 끝나면 후보(API-USR-06 `CHANGE`)를 새로 읽어 s2. 등록 응답에 `authorizeUrl` 이 있으면(TESTBED) 금융결제원 화면 자리(`src/lib/testbedRegistration.ts`, P7 에서 `openAuthSessionAsync` 로 채움, 돌아오는 주소 `baroborrow://openbanking/result`) → 「주계좌로 쓰기」 → a1 → API-USR-07 → F10a 로 돌아가 토스트 「주계좌를 바꿨어요」. s1 안내 「약속 n건은 그대로, 다음 돈부터 새 계좌로 오가요」의 n 은 API-CTR-01 `ACTIVE` 의 `totalCount`. 후보가 없으면 s2 에 「바꿀 수 있는 다른 본인 계좌가 없어요」 한 줄(12.17 결정). PIN 은 묻지 않는다. a1 은 연 순간 고른 계좌를 잡아 두고 그 계좌로 보낸다. 그 계좌가 다시 읽은 후보에서 빠지면 잡아 둔 계좌도 지우고 창을 닫고 토스트 「고른 계좌를 지금은 쓸 수 없어요 / 새 계좌를 다시 골라 주세요」(그 계좌가 목록에 다시 생겨도 창이 저절로 열리지 않는다). 응답을 못 받으면(`NETWORK_ERROR`, `TIMEOUT`) 지금 계좌를 다시 다 읽을 때까지 버튼을 잠그고(`useSetPrimaryAccount` 가 다시 읽기를 기다림), 읽은 주계좌가 고른 계좌면 바뀐 것으로(F10a, 「주계좌를 바꿨어요」), 아니면 「주계좌는 그대로예요 / 지금 계좌를 다시 불러왔어요」. 다시 읽기도 실패하면 「주계좌가 바뀌었는지 확인하지 못했어요 / 지금 계좌를 다시 불러와 주세요」를 띄우고, 「지금 계좌 다시 불러오기」가 될 때까지 「주계좌로 쓰기」를 막는다.
- **F10c**: 「카카오 계정 연결하기」 → 카카오 인증(`src/lib/kakao.ts`, 실제 모드는 꺼 둠) → a1 「이 카카오 계정을 연결할까요?」 → API-USR-15 → F10a 로 돌아가 토스트 「카카오를 연결했어요」. `KAKAO_ALREADY_LINKED` 면 a2. 끊기는 없다(기능명세 v0.15). 이미 연결돼 있으면 버튼 없이 연결된 모습만. 목업 모드에서는 판 위에 「테스트 연결, 실제 카카오 계정이 아니에요」.
- **하단 탭**: F10a 에만 보이고, 그 아래 세부 화면(F10b, F10c, F10d, F10f, F10g, F10h, F9d)에서는 숨긴다(`src/ui/tabBarVisibility.ts`). 내 정보 묶음 밖에서 세부 화면을 열 때는(F9c, F9e → F9d, F1d → F10c, F5c → F10h, F1h → F10d) 이동에 `{ withAnchor: true }` 를 준다. `app/(tabs)/me/_layout.tsx` 의 `anchor: 'index'` 와 둘 다 있어야 아래에 F10a 가 깔린다. 없으면 내 정보 탭을 연 적이 없을 때 탭에 그 화면만 남아 내 정보로 갈 수 없다(PR #83 리뷰, 시험 `me/meAnchor.test.ts`).
- **저장 요청과 세션**: 주계좌 바꾸기, 카카오 연동, 알림 저장은 보낼 때 세션 차례 번호(`sessionGeneration`, `src/lib/session.ts`)를 적고, 응답이 왔을 때 번호가 다르면(그사이 로그아웃이나 다른 계정 로그인) 캐시에 넣지 않는다. 번호는 토큰 저장, 지우기가 성공한 뒤에만 오른다(로그아웃이 실패하면 같은 세션이라 응답을 그대로 쓴다). 연결 요청(F2, `src/api/connect.ts` 훅)도 번호가 다르면 「받음」 표시와 다시 읽기를 하지 않는다. 모두 `networkMode: 'always'` 라 인터넷이 끊겨도 요청을 시작해 10초 제한과 오류 안내를 거친다.

### 계정 관리(F10d, F10f) 기준

피그마 「1208 프론트」 12.10 판 F10d(1649:674), F10f(1649:1149)를 보고 만들었다(12.17, 탁유진). 파일은 `app/(tabs)/me/password.tsx`, `withdraw.tsx` → `src/features/me/F10dPassword.tsx`, `src/features/me/F10fWithdraw/`.

- **지금 비밀번호 확인(두 화면 같음)**: 칸에 쓰고 확인을 누르면 API-USR-24(`purpose` 는 F10d `CHANGE_PASSWORD`, F10f `WITHDRAW`). 맞으면 서버가 준 확인 토큰(5분, 한 번, 용도에 묶임)을 화면 메모리에만 두고 다음 요청에 보낸다(주소, 저장소, 로그에 넣지 않음). 틀리면(`CURRENT_PASSWORD_MISMATCH`) F10d a1, F10f a2. 그 밖의 실패는 토스트. 확인은 `useSingleFlight` 로 한 번만 보내고, 빈 칸이면 보내지 않는다.
- **F10d 확인 시점**(12.17 결정): 판 1 칸 아래 「확인하기」(또는 키보드 「완료」)를 누를 때 확인한다. 되면 버튼 자리에 「확인됐어요」와 진행 막대 2단계. 지금 비밀번호를 고치면 받은 확인을 버린다. 보내기 직전에 확인한 지 4분 40초(5분에서 20초 여유)가 넘었으면 보내지 않고 토스트 「확인한 지 오래됐어요 / 지금 비밀번호를 다시 확인해 주세요」.
- **F10d 모양**(12.17 피그마 다시 맞춤): 머리는 말풍선 왼쪽, 수달 오른쪽. 비밀번호 칸 오른쪽에 눈 버튼(보기, 가리기, F10f s2 도 같음). 「지금 비밀번호가 기억 안 나요」는 밑줄 없는 Bold 15 올리브 글. 규칙 알약은 F1h 부품의 `look="solid"`(지키면 올리브 면 + 흰 글, 한 줄에 4개).
- **F10d 새 비밀번호**: 규칙은 F1h 와 같다. 지금 비밀번호와 같으면 칸 아래 빨간 글 「지금 비밀번호와 같아요」(12.17 결정). 「한 번 더」가 같으면 「같아요」, 다르면 「새 비밀번호와 달라요, 다시 입력해 주세요」. 「비밀번호 바꾸기」는 확인됨, 규칙 4개, 지금 것과 다름, 한 번 더 같음이 다 맞아야 켜진다. 그래도 서버가 `PASSWORD_POLICY`, `PASSWORD_SAME_AS_BEFORE`(같은 글) 면 새 비밀번호 칸, `PASSWORD_CONFIRM_MISMATCH` 면 한 번 더 칸 아래에 빨간 글을 보이고, 그 칸을 고치거나 다시 보내면 지운다.
- **F10d 보낸 뒤**: API-USR-21 이 되면(화면을 떠난 뒤라도) 이 기기 토큰과 캐시를 지운다(이 기기를 포함한 모든 세션이 끝남, 12.16 이우진 답. 명세 v0.28 은 아직 다른 기기만이라 MISSING.md). 완료 창 「비밀번호를 바꿨어요」 → 「로그인하기」 또는 닫기 → F1a. `VERIFICATION_TOKEN_INVALID` 면 확인을 버리고 다시 확인하게 한다. 응답을 못 받으면(`NETWORK_ERROR`, `TIMEOUT`, Gateway `HTTP_504`) 바뀌었을 수도 있어 같은 토큰으로 다시 보내지 않고 「비밀번호가 바뀌었는지 확인하지 못했어요」 + 처음 확인부터. 「지금 비밀번호가 기억 안 나요」와 a1 「비밀번호 다시 설정」은 F1h s1.
- **F10f 모양**(12.17 피그마 다시 맞춤): 머리 말풍선은 막혔을 때만 「아직 진행 중인 약속이 있어요」, 그 밖에는 단계대로(안내 「탈퇴하기 전에 확인해 주세요」, s2 「본인인지 확인할게요」, s3 「남는 기록을 확인해 주세요」, s4 「그동안 고마웠어요」, 12.18 PR29 리뷰). 수달은 노란 체크 배지 수달(`peek`). 약속 줄은 이름 원, 이름, 방향 알약(받을 돈 파랑, 갚을 돈 살구) + 상태 글(「상환 중」처럼 D-N 없이, 연체만 빨간 알약 「연체 12일」), 금액 Black 22. s3 보관 표는 크림 카드(금색 테두리), 동의 줄은 흰 줄 + 테두리, 네모 24.
- **F10f 단계**: s1 안내 → (0건) 「확인」 → a1 「정말 탈퇴할까요?」 → 「탈퇴하기」 → s2 본인 확인 → s3 보관 동의 → 「동의하고 탈퇴하기」(API-USR-22, `retentionConsent: true`) → s4 완료 → 「처음으로」(F1a). a1 「그대로 쓰기」와 s1 「그대로 쓰기」는 F10a.
- **F10f 막기**: s1 은 홈과 같은 데이터(API-CTR-01 `ACTIVE` + API-TR-01)와 같은 셈(`buildHomeCards`)으로 진행 중인 약속을 줄로 보이고, 줄을 누르면 홈 카드와 같은 곳으로 간다. 1건이라도 있으면 「탈퇴하기」를 끈다. 목록을 읽는 중이거나 못 읽었으면 막지도 열지도 않고 「다시 불러오기」. 이미 읽은 「0건」이 있어도 다시 읽는 중에는 열지 않는다(옛 값이 「있음」이면 막아 둔 채 읽는다). a1 을 연 채 다시 읽기가 시작되면 a1 을 닫고, a1 「탈퇴하기」도 그때 열린 상태일 때만 s2 로 간다. 서버가 그 사이 생긴 약속으로 `WITHDRAWAL_BLOCKED` 를 주면 확인을 버리고 목록을 다시 읽어 s1 로 돌아간다.
- **보내는 중 뒤로**(두 화면): 확인이나 바꾸기, 탈퇴를 보내는 동안 앱 뒤로 버튼은 듣지 않고, 안드로이드 뒤로와 iOS 밀기도 막는다(`usePreventRemove`, 성공 창과 로그인 이동을 놓치지 않게). F10f s4 에서 뒤로는 F1a. 웹 브라우저 뒤로는 가로채지 않는다(F2a 와 같은 까닭).
- **F10f 보관 동의**: 「보관하는 것 / 서명한 차용증, 거래 기록」, 「보관 기간 / 서명본은 10년」, 「바로 지우는 것 / 아이디, 카카오, 주계좌」. 10년은 피그마 값이고 근거는 팀 확인 중이라(MISSING.md) `src/domain/accountManage.ts` `RETENTION_YEARS` 한 곳에 둔다(12.17 결정). 체크해야 버튼이 켜진다.
- **F10f 보낸 뒤**: 되면 이 기기 토큰과 캐시를 지우고 s4. 다시 로그인하면 서버가 `ACCOUNT_WITHDRAWN`(401). 토큰이 거절되면 s2 로 돌아가 다시 확인, 응답을 못 받으면 같은 토큰으로 다시 보내지 않고 「탈퇴됐는지 확인하지 못했어요」 + s2. s3 에서 뒤로 가면 확인을 버리고 s2.
- **목업**: 목업 비밀번호는 F1g 로그인 목업과 같다(`src/api/mock/fixtures/auth.ts`). 바꾸면 목업 안에서 로그인 비밀번호도 바뀌고, 탈퇴하면 목업 로그인이 `ACCOUNT_WITHDRAWN` 이 된다(새로고침하면 처음으로). 탈퇴 열림은 DEV 스위치 「약속 없음(빈 목록)」으로 본다.

### 계정 찾기(F1h, F1h 이어서) 기준

- **흐름**: F1h s1 본인인증(「본인인증 하기」 → 포트원 창) → 마치면 바로 아이디 찾기 → s2 아이디 확인(가린 아이디, 가입한 날) → 「비밀번호도 재설정」 → s3 → 「새 비밀번호 설정」 → F1h 이어서 s1 새 비밀번호 → s2 재설정 완료 → 「로그인 화면」(F1g).
- **로그인한 채 왔을 때**(F10d, 주소 `from=change` 이고 지금 로그인도 있을 때, 목업은 주소만 봄, 4.2.2): 로그인과 회원가입을 열지 않는다. s2 「이 아이디로 로그인」, s3 「그냥 로그인할게요」가 「비밀번호 바꾸기로 돌아가기」가 되어 온 F10d 로 돌아가고, a3 은 「다시 확인하기」와 「비밀번호 바꾸기로 돌아가기」만 둔다(피그마에 없는 임시 문구, MISSING.md). `from` 은 F1h 이어서에도 넘긴다. 비밀번호를 새로 정한 뒤 로그인으로 가는 것은 같다(모든 로그인이 끝남).
- **본인인증**(12.19 결정, 12.17 의 화면 안 입력칸과 문자 6자리를 바꿈): 포트원 V2 본인인증 창이다(`src/lib/identity.ts`). 웹은 `@portone/browser-sdk/v2` 로 연다(`src/lib/portone.web.ts`). PC 는 화면 위 창이고 결과가 바로 온다. 모바일 웹은 PASS, 네이버, 토스 같은 인증 앱으로 갔다가 `redirectUrl`(지금 화면 주소)로 돌아오고, 화면이 주소의 결과(`identityVerificationId`, `code`)를 읽어 한 번만 잇는다(`src/lib/useIdentityReturn.ts`, StrictMode 두 번 실행도 막음). 결과는 본인인증 ID 와 거래 ID, 성공과 실패로 세어, 가입처럼 같은 ID 로 실패 뒤 다시 인증한 새 결과도 받는다. 화면이 받은 결과만 주소에서 지우고, 다른 요청을 보내는 중이라 받지 못한 결과는 주소에 놓아 두어 화면이 다시 열릴 때 받는다. 포트원 SDK 스크립트를 읽지 못하면 「본인인증 창을 열지 못했어요. 다시 해 주세요.」 뒤 다음 누름에서 새로 읽는다(`src/lib/retryOnFail.ts`). 모바일 웹에서 인증 앱으로 갔다가 인증하지 않고 브라우저 「뒤로」로 와 화면이 그대로 되살아나면(`pageshow` 의 `persisted`) 떠난 것으로 끝내 버튼이 다시 풀린다. PC 에서 창이 열린 채 화면을 떠났다가 인증을 마치면 가입(API-USR-05)과 아이디 찾기(API-USR-16, 17)를 보내지 않고, 떠난 뒤 온 아이디 찾기 응답은 재설정 표에 쓰지 않는다(`src/lib/useAliveRef.ts`). SDK 를 읽는 사이 화면이 되살아났으면 창을 새로 열지 않는다. 가입은 돌아온 주소의 결과도 창 응답처럼 화면의 토큰이 지금 가입 기억과 같을 때만 잇는다. 휴대폰 앱(iOS, Android)은 포트원 공식 React Native SDK(`@portone/react-native-sdk` 0.8.2 의 `IdentityVerification`, 웹뷰 `react-native-webview`)로 연다(12.22, 12.19 결정). `openPortOneIdentity`(`src/lib/portone.ts`)가 창 저장소(`src/lib/portoneWindow.ts`)로 화면 전체 창(`src/features/auth/parts/PortOneIdentityWindow.tsx`, 자리는 `app/_layout.tsx` 하나)을 열고, 웹뷰 안에서 웹과 같은 브라우저 SDK 가 창을 연다. 끝나면 SDK 가 `portone://blank?결과` 로 가는 것을 가로채 결과를 주므로 앱은 모바일 웹처럼 주소로 돌아오지 않고 결과가 바로 온다. 결과는 `code` 가 있거나(취소는 `pgMessage=cancel`), `transactionType` 이 본인인증이 아니거나, 돌아온 ID 가 연 ID 와 다르면 실패다(`toPortOneResult`). `message`, `pgMessage` 는 읽지 않는다. 앱 창의 머리는 원형 뒤로 + 「본인인증」, 그 아래 「테스트 채널, 실제 서비스 본인인증이 아니에요」(KG이니시스 테스트 창에도 「테스트용입니다」 띠가 있다). 이 글은 테스트 채널을 쓰는 동안 목업, 개발, 출시 빌드 모두 늘 보인다(기능명세 F-USR-05, PR #73 리뷰). 스위치는 `src/lib/portoneWindow.ts` 의 `PORTONE_TEST_CHANNEL` 하나로(웹도 같은 .env 테스트 채널이라 본인인증 판 글에 같이 씀), 실제 채널로 바꿀 때 `false` 로 바꾼다. 요청에는 `forceRedirect` 를 넣지 않는다. 브라우저 SDK 는 `forceRedirect: true` 이면 `redirectUrl` 이 `http://` 나 `https://` 로 시작해야 한다며 오류를 던지는데, RN SDK 는 `redirectUrl` 을 늘 `portone://blank` 로 넣어 창이 잠깐 떴다 「본인인증 창을 열지 못했어요」로 닫혔다(12.22 아이폰 Expo Go). 휴대폰과 태블릿은 포트원이 휴대폰으로 보아(기기 종류 mobile, tablet) 리디렉션 방식이라 넣지 않아도 `portone://blank` 로 돌아온다. 같은 브라우저 SDK 의 결제(`preparePayment`), 빌링키 발급, 빌링키 발급과 결제에도 같은 검사가 있어, 나중에 앱에서 결제창을 RN SDK 로 열 때도 `forceRedirect` 는 쓸 수 없다(PR #77 리뷰). 첫 인증 페이지가 뜰 때까지 「본인인증 창을 여는 중이에요」 가림판을 둔다. 원형 뒤로, 안드로이드 뒤로 버튼, 창을 연 화면을 떠남은 취소(「본인인증을 마치지 못했어요. 다시 해 주세요.」)다. 안드로이드 뒤로 버튼은 웹뷰 안에서 뒤로 가지 않고 창을 닫는다(인증 페이지는 단계마다 양식을 보내 뒤로 가면 만료 화면이나 첫 페이지로 가므로, 페이지 안 이전, 취소 버튼을 쓴다). iOS 밀어서 뒤로도 끈다. SDK 오류, 웹뷰가 페이지를 못 읽음(인터넷 끊김), 인증 페이지가 HTTP 오류 문서(400 이상, 본문서만, `onHttpError`)를 줌, 웹뷰 프로세스가 죽음, SDK 스크립트(cdn.portone.io)를 못 읽음은 「본인인증 창을 열지 못했어요. 다시 해 주세요.」. 스크립트를 못 읽었는지는 SDK 페이지를 다 읽을 때마다(안드로이드는 읽기 끝 주소가 `about:blank` 로 올 수 있어 그때도) 넣는 확인 스크립트가 문서 주소를 스스로 보고 알린다. 스크립트 읽기가 끝없이 늦으면 창을 연 뒤 15초에 확인 스크립트를 한 번 더 넣어, 그때도 스크립트가 없을 때만 같은 오류로 끝낸다(안드로이드가 읽기 끝을 `about:blank` 로만 알리고 인증 창이 이동 없이 페이지 안 창으로 뜨는 때 정상 인증을 끊지 않게. 확인 스크립트를 넣을 웹뷰 손잡이조차 없으면 바로 오류, 답이 없으면 창을 두고 뒤로 버튼으로 언제든 닫을 수 있다). 이 제한은 SDK 단계에만 걸고 인증 페이지로 넘어가면 끄므로, 인증 페이지에서 입력하거나 PASS 를 다녀오는 동안에는 끝나지 않는다. 가림판은 창을 연 뒤 4초면 걷는다. iOS 는 창(Modal)이 다 닫힌 뒤(`onDismiss`) 결과를 넘긴다. 닫히는 중에 F1b a2 같은 알림창(이것도 Modal)을 열면 iOS 가 보이지 않기 때문이다. `onDismiss` 가 오지 않아도 1.5초 뒤에는 넘긴다. 안드로이드는 바로 넘긴다. 아이패드 웹뷰는 데스크톱(맥)으로 보여 포트원이 리디렉션 대신 프로미스로 답하는데 RN SDK 는 그 길을 받지 않으므로, 아이패드만 아이폰 사파리 User-Agent 를 준다(`webViewUserAgent`). 창 자리가 없는 화면에서 부르면 버튼이 잠기지 않게 바로 끝난다. PASS, 카카오 같은 인증 앱은 SDK 가 `Linking.openURL`(안드로이드 `intent:` 는 앱 주소로 바꿈, 없으면 스토어)로 열고, 돌아오면 웹뷰가 그대로 있어 이어서 끝난다. 본인인증 요청에는 앱으로 돌아올 주소(`appScheme`)가 없어 인증 앱이 `baroborrow://` 로 앱을 여는 일은 없고, `/auth/identity-callback` 주소는 만들지 않는다. SDK 는 요청(본인인증 ID, 상점 ID, 채널 키)과 결과 주소를 `console.debug('[@portone/react-native-sdk]', ...)` 로 남겨, 창 자리가 있는 동안 그 앞머리 로그만 버린다. `react-native-webview` 도 페이지를 못 읽으면 `console.warn('Encountered an error loading page', nativeEvent)`(주소 포함)를, 허용 목록 밖 주소면 「Can't open url: 주소」, 「Error opening URL: 」를 남겨 창이 열린 동안 이 셋도 버린다(`onHttpError` 는 로그 없음). 다른 로그는 그대로다(`src/lib/quietPortOneLogs.ts`, 지우려면 창 파일의 해당 줄). 개발 모드(`__DEV__`)에서만 창이 끝난 까닭을 `console.info` 한 줄로 남긴다(`logPortOneEnd`, `src/lib/portoneWindow.ts`). 예: `[바로바로 포트원 창] 끝: sdk-error UnknownError`, `load-error -1009`, `http 503`, `process-gone`, `no-webview-timeout`, `no-host`(창 자리 없음), `no-keys`(키 없음), `cancel back`, `result ok`. 코드는 영문자와 밑줄, 숫자는 정수만 담고 그 밖은 `?` 라 본인인증 ID, 주소, 포트원 글, 상점 ID, 채널 키는 남지 않는다. 출시 빌드에서는 남기지 않는다. 로그는 기다리던 쪽에 결과를 실제로 넘길 때 한 줄만 쓴다(iOS 가 창이 닫히길 기다리는 사이 화면을 떠나거나 새 창이 열리거나 창 자리가 사라지면 그 취소 한 줄만 남음, PR #77 코드래빗). 안드로이드 logcat 같은 네이티브 로그는 JS 에서 거를 수 없다. 웹은 `PortOneIdentityWindow.web.tsx`(빈 자리)가 쓰여 웹뷰와 RN SDK 가 웹 번들에 들어가지 않는다. 계정 찾기와 새 PIN 의 본인인증 ID 는 지금 앱이 만든다(목업과 로컬 시험용). 웹은 `crypto.randomUUID()`, 휴대폰 앱은 JS 엔진(Hermes)에 그것이 없어 `expo-crypto` 의 기기 난수로 만든다(둘 다 없으면 시작하지 않음, `Math.random` 은 쓰지 않음). 실제 연동 전에 서버가 발급하는 방식으로 바꾼다(12.19 곽호윤 답, 발급 API 는 명세 v0.6.42 에도 없어 같이 정함). 창 결과는 서버가 포트원에 다시 물어 확정하므로 앱은 ID 만 넘긴다.
- **환경 변수**: `EXPO_PUBLIC_PORTONE_STORE_ID`, `EXPO_PUBLIC_PORTONE_CHANNEL_KEY`(공개 값, `.env.example`). 실제 API 모드에서 비면 「본인인증 설정이 아직 없어요.」. 목업 모드는 비면 테스트 인증 창, 다 있으면 진짜 포트원 테스트 창을 연다(아래 「목업과 시험」). 포트원 API Secret 은 백엔드에만 둔다.
- **목업과 시험**(12.19 사용자 결정, 「창 없이 바로 통과」를 바꿈): 목업 모드에서 포트원 상점 ID 와 채널 키가 비어 있으면 「본인인증 하기」가 앱 안 **테스트 인증 창**을 연다(`src/features/auth/parts/TestIdentityWindow.tsx`, 열고 닫기 `src/lib/testIdentity.ts`, 창 자리는 `app/_layout.tsx` 하나). 창 맨 위에 「테스트 인증 창, 실제 본인인증이 아니에요」(피그마 F1b s4), 칸은 12.19 전 앱 안 판과 같다(통신사, 이름, 생년월일, 휴대폰 + 「인증번호 받기」 → 6칸과 3분 막대, 「인증번호 다시 받기」). 칸에는 피그마 예시 값(박도윤)이 미리 들어 있고, 아무것도 보내지 않으며 아무 숫자 6자리면 「인증 완료」가 켜진다. 3분이 지나면 「인증 시간이 지났어요. 인증번호를 다시 받아 주세요.」. 「인증 완료」는 누른 순간의 시각으로 3분을 다시 재어, 막 지났으면 마치지 않고 이 안내를 보인다(`canFinishCode`). 「취소」, 뒤로, 안드로이드 뒤로 버튼, 웹 Esc 는 포트원 창 취소와 같다(F1b a2, F1h 토스트). 창을 연 화면을 떠나 주소가 바뀌어도(웹 「뒤로」 등) 취소로 닫는다. 창 이름은 「테스트 본인인증」(화면 읽기 프로그램용). 다시 열면 칸이 새로 시작한다. 키가 다 있으면 목업 모드도 진짜 포트원 테스트 창을 열고, 마친 뒤 서버 확인 대신 목업이 받는다(휴대폰 앱도 같다, 12.22). 이때 포트원 창이 돌려준 ID 를 목업에 적어 두어(`markMockIdentityVerified`) 찾기의 목업 API-USR-16 이 받는다. 「본인인증 창 실패」 스위치는 창을 마친 뒤에 본다. 모바일 웹에서 인증 앱을 다녀와 주소로 받은 결과도 다음 API 앞에서 같은 목업 처리를 거쳐(`acceptReturnedIdentity`), 스위치가 켜져 있으면 API-USR-05, 16 을 부르지 않고 창 실패와 같게 끝난다(실제 API 는 ID 를 그대로 넘김). 휴대폰 브라우저도 키가 있으면 가입(F1b), 계정 찾기(F1h) 모두 포트원 창을 연다(12.19 사용자 결정, PR #54 의 「휴대폰 브라우저 가입은 테스트 창」을 되돌림: 포트원 창이 뜨는 것을 휴대폰에서도 보는 것을 앞에 둠). 이때 목업 가입은 인증 앱을 다녀와 새 문서로 돌아오면 가입 요청 토큰도 목업의 요청 기억도 없어 「가입 정보가 사라졌어요. 처음부터 다시 해 주세요.」로 끝난다(끝까지 가 보려면 PC 화면이나 키를 비운 테스트 창으로). 계정 찾기는 앞 기억이 필요 없어 끝까지 간다. 휴대폰 브라우저 가입을 끝까지 잇는 것은 백엔드와 가입 요청 복구(아래 「모바일 웹 복귀」)를 정한 뒤다. 한 창이 열린 채 다른 화면이 또 열면 앞 창은 취소로 끝난다. 찾기에서 테스트 창을 마치면 ID 는 `mock-iv-번호`다. 판 위에는 「테스트 인증, 실제 본인인증이 아니에요」를 보인다. 개발 모드 「테스트 본인인증 통과」로 마친 때도 같은 글을 보이고, 그 뒤 서버 확인이 실패해 「본인인증 완료」로 남아도 글은 그대로다. 포트원 테스트 채널(`PORTONE_TEST_CHANNEL`, 웹과 앱이 같이 봄)이면 실제 API 모드에서도 포트원 창(웹, 앱)으로 마친 뒤(서버 확인 중 포함) 같은 글을 보인다(F1b s4, F1h s1, F1j s1 판 `IdentityPlate`, 기능명세 F-USR-05, PR #73 코드래빗). 개발 모드에서 실제 API 를 쓸 때만(`__DEV__` 이고 목업 아님) 「테스트 본인인증 통과」 버튼이 보이고, 창 없이 `test-<uuid>`(가입은 서버가 준 ID)를 서버에 바로 보낸다. user 백엔드는 로컬에서 Mock 을 켠 때만 이 값에 가짜 포트원 결과를 준다(가입은 서버가 묶은 ID 인지 확인, 12.19 곽호윤 답). 공용 개발 서버가 아직 없어 실제 포트원 창은 user 백엔드 로컬에 붙여 같이 본다.
- **휴대폰 앱에서 포트원 창 확인(Expo Go)**: SDK 는 웹뷰 말고 다른 네이티브 모듈이 없고 `react-native-webview` 14.0.1 과 `expo-crypto` 는 Expo Go(SDK 58)에 들어 있어 Expo Go 에서도 된다(카카오와 달리 개발 빌드가 필요 없음). `.env` 에 `EXPO_PUBLIC_PORTONE_STORE_ID`, `EXPO_PUBLIC_PORTONE_CHANNEL_KEY`(테스트 채널)를 넣고 `npx expo start --go`(이 저장소에는 `expo-dev-client` 가 있어 그냥 `npx expo start` 는 개발 빌드용 QR 을 띄운다. 켠 뒤 `s` 를 눌러 Expo Go 로 바꿔도 된다) → 휴대폰 Expo Go 로 QR → F1h 「본인인증 하기」. `.env` 를 바꾸면 `npx expo start --go --clear` 로 다시 켠다(공개 값이 번들에 들어가 있음). 키를 비우면 목업 모드는 앱 안 테스트 인증 창이 열린다. 이미 만든 개발 빌드(카카오 확인용 `expo-dev-client` 빌드)는 새 네이티브 부품(`react-native-webview`, `expo-crypto`)이 없으므로 `npx expo run:android`(또는 EAS)로 **다시 만들어야** 포트원 창이 열린다(Expo Go 는 다시 만들 필요 없음). 실기기에서 볼 것: PASS 같은 인증 앱으로 갔다가 돌아와 창이 이어지는지, 인증 앱이 없을 때 스토어로 가는지, 키보드가 입력칸을 가리지 않는지, 앱이 뒤에 있는 사이 기기가 앱을 끄면 창이 사라지는지(다시 「본인인증 하기」), 아이패드에서 리디렉션 방식으로 열리는지, 안드로이드 태블릿에서도 `portone://blank` 방식(리디렉션)으로 열리는지(아이폰 User-Agent 는 아이패드에만 준다), 안드로이드 태블릿과 아이패드에서 인증을 마치면 `portone://blank` 를 거쳐 창이 닫히고 결과가 오는지(포트원이 PC 로 보면 결과가 프로미스로만 와 창이 닫히지 않으므로 원형 뒤로로 닫아야 한다. 그때는 개발 모드 로그에 끝 줄이 없다). 안드로이드 웹뷰는 이동할 때마다 JS 에 묻고 0.25초 안에 답이 없으면 스스로 읽는다(`react-native-webview` 14.0.1 네이티브 상수, 바꿀 수 있는 설정이 없고 Expo Go 에서는 네이티브를 고칠 수 없음). 이때 인증 앱을 여는 `intent:` 주소를 웹뷰가 스스로 읽으면 「주소를 못 읽음」이 되어 창이 「본인인증 창을 열지 못했어요」로 닫힌다(인증 앱은 열릴 수 있음). JS 가 바쁠 때만 생기므로 실기기, 특히 개발 모드에서 PASS 를 여러 번 눌러 보고 확인한다.
- **API**: 「아이디 찾기」 한 번에 본인인증 확인(API-USR-16, `FIND_LOGIN_ID`)과 아이디 찾기(API-USR-17)를 이어 부른다(`useFindLoginId`). 확인 토큰은 화면에 두지 않는다. 창을 마친 본인인증 ID 는 화면에 두어(「본인인증 완료」), 그 뒤 API-USR-16 만 실패(인터넷 끊김, 503 등)하면 버튼이 「아이디 찾기」로 바뀌고 창 없이 같은 ID 로 API-USR-16 부터 다시 부른다. API-USR-16 은 성공했는데 API-USR-17 이 실패하거나 응답을 못 받으면 1회용 확인 토큰이 이미 쓰였을 수 있어 같은 ID 로 다시 부르지 않는다(`FIND_RESULT_UNKNOWN`, `src/api/findLoginIdStep.ts`, 토스트 「아이디를 찾지 못했어요. 본인인증부터 다시 해 주세요.」 뒤 창부터 새로, 12.19 곽호윤 답). 요청이 너무 많으면(`RATE_LIMITED`, 429) 같은 갈래로 가되 글은 「요청이 많아요. 잠시 뒤 본인인증부터 다시 해 주세요.」. `ACCOUNT_NOT_FOUND` 만 a3. 서버가 그 ID 를 받지 않으면(`IDENTITY_NOT_VERIFIED` 등) 토스트 「본인인증을 마치지 못했어요. 다시 해 주세요.」 뒤 「본인인증 하기」로 창부터 다시. 창 실패나 취소도 같은 토스트다. API-USR-17 이 준 재설정 토큰은 메모리 표로 F1h 이어서에 넘기고(주소, 저장소, 로그에 넣지 않음, 주소에는 그 표의 흐름 번호만), F1h 이어서는 그 흐름의 표만 읽고 지운다. 비밀번호 변경은 API-USR-18. 버튼과 키보드 「완료」를 같이 눌러도 `useSingleFlight` 로 한 번만 보낸다. 성공하면(화면을 떠난 뒤라도) 표를 지우고, 이 기기 로그인 정보와 불러온 값을 지운다(모든 기기 로그아웃).
- **예외: 재설정 뒤 로그인 정보 지우기 실패**: 이 흐름은 보통 로그인 전이라 지울 토큰이 없다. 남아 있어도 서버가 이미 그 계정의 세션을 끝냈으므로, 지우기가 실패해도 재설정은 성공으로 끝내고 비밀번호 요청은 다시 보내지 않는다(다음 요청이 401). 로그인한 채로 F10d 에서 들어와 다른 사람 계정을 재설정해도 이 기기 로그인은 풀리는데, 다시 로그인하면 되는 쪽이라 지금은 계정을 가려 지우지 않는다.
- **알림창**: F1h a3 가입한 아이디 없음(「회원가입」 → F1b, 「다시 확인하기」 → s1 창부터 다시). 피그마 a1 번호 틀림, a2 3분 지남은 문자 인증용이라 12.19 에 뺐다. 이어서 a1 지금 비밀번호와 같음(새 비밀번호 칸 비움), a2 본인인증 없이 들어옴(재설정 표가 없거나 5분 지남, 또는 서버가 토큰을 받지 않음, 「아이디가 기억 안 나요」 → F1h s1).
- **뒤로**(F1h 이어서): 보내는 중에는 앱 뒤로 버튼, 안드로이드 뒤로, iOS 밀기를 막는다(F10d 와 같음). s2 재설정 완료에서는 이 셋이 모두 「로그인 화면」과 같다. 웹 브라우저 뒤로는 가로채지 않고, s2 가 사라진 뒤 로그인으로 옮긴다.
- **비밀번호 규칙**: 8자 이상, 영문 소문자, 숫자, 특수문자(`src/domain/passwordRules.ts`). 알약 4개가 바로 초록이 되고, 「비밀번호 변경」을 눌렀을 때 어긋나면 칸과 알약이 빨강 + 첫 번째 빠진 규칙 한 줄. 다시 고치기 시작하면 빨강을 지운다. 확인 칸은 같으면 「똑같아요」, 다 쳤는데 다르면 「새 비밀번호와 달라요, 다시 입력해 주세요」.

### 시작과 가입(F1a, F1b) 기준

- **F1a 시작**: 로고, 악수하는 두 수달, 「아이디로 로그인」(F1g), 「카카오로 로그인」(API-USR-14, 연동됐으면 홈, `KAKAO_NOT_LINKED` 면 a1), 글자 줄 「아이디 찾기 | 비밀번호 재설정」(F1h), 「회원가입」(F1b). 카카오 노랑 버튼은 `src/features/auth/parts/KakaoLoginButton` 이다(F10c 와 합치면 `src/ui` 로 옮김). 피그마 a2 「다시 로그인해 주세요」는 띄우지 않는다(F-USR-14, 12-28). 세션 끝(SESSION_REPLACED)을 받은 곳은 전과 같이 주소 값 `reason=replaced` 를 붙여 보낸다(「토큰 재발급과 로그인 끝」).
- **F1b 흐름**: s1 아이디와 비밀번호 → 「약관 동의」 → a1 「doyun99로 정할까요?」 → 가입 시작(API-USR-02) → s2 약관(API-USR-03 목록, 필수 3개, 「모두 동의해요」) → 「본인인증하기」(API-USR-04, 본인인증 ID 받음) → s3 안내 → s4 본인인증(F1h 와 같은 판, 머리 「4 / 5」) → 「본인인증 하기」(포트원 창, 마치면 바로 API-USR-05) → s5 인증 완료 → 「주계좌 등록」(F1c). 한 번에 한 구역만 보이고, 뒤로 가기는 앞 구역으로 간다(s1 은 화면을 나감, s5 는 F1a).
- **아이디**: 4~20자 영문 소문자와 숫자(`src/domain/signup.ts`). 칸에서 나갈 때 API-USR-01 로 미리 보고 쓸 수 있으면 초록 「쓸 수 있는 아이디예요」. 「약관 동의」 때 아직 안 봤으면 그때 본다. 쓰는 중이면 a5.
- **비밀번호**: 규칙은 F1h 와 같다. 피그마대로 알약 2개(「8자 이상」, 「영문 소문자, 숫자, 특수문자 섞기」). 규칙에 안 맞으면 「약관 동의」 때 a6, 확인 칸이 다르면 칸 아래 빨강.
- **가입 요청 토큰**: API-USR-02 가 주는 토큰(30분)은 기기에 저장하지 않고 앱 메모리(`signupMemory.ts`, 30분 타이머, 로그인과 로그아웃 때 지움)에만 둔다. API-USR-04, 05 에 직접 싣는다. 가입 요청을 받은 뒤 s1 로 돌아오면 칸을 잠그고(잡은 아이디를 풀 API 가 없음) 「약관 동의」는 바로 s2 로 간다. API-USR-05 가 성공하면 가입 전용 토큰을 기기에 저장하고 F1c 로 간다.
- **본인인증**: s4 는 F1h 와 같은 포트원 창이다. 가입은 API-USR-04 가 준 본인인증 ID 로 창을 연다(`startIdentityVerification(presetId)`). 창 실패나 취소는 a2 「다시 인증하기」, 「취소」도 a2. 창을 마친 뒤 API-USR-05 만 실패(인터넷 끊김)하면 버튼이 「인증 완료」로 바뀌고 창 없이 API-USR-05 만 다시 부른다.
- **모바일 웹 복귀**(12.19 결정): 인증 앱을 다녀오면 페이지가 새로 열려 메모리의 가입 요청(토큰, 본인인증 ID)이 사라진다. 가입 요청 토큰은 계속 기기에 저장하지 않고(PR #36), 돌아왔을 때 메모리에 그 가입 요청이 살아 있으면 잇고, 없으면 토스트 「가입 정보가 사라졌어요. 처음부터 다시 해 주세요.」. 본인인증 ID 는 메모리(`signupMemory`)에도 두지 않아, 페이지가 새로 열리면 늘 이 안내가 뜬다. PC 처럼 창이 열린 채로 30분이 지나거나 세션이 바뀌면 창을 마쳐도 API-USR-05 를 보내지 않고 처음부터(가입 시간 지남 토스트). 실기기(iOS Safari, Android Chrome)에서 같은 탭으로 돌아오는지 먼저 확인하고, 백엔드와는 기존 가입 요청을 복구하는 쪽으로 정했다(12.19 곽호윤 답): 웹만 HttpOnly, Secure 쿠키에 짧은 복구 값을 두고 user 가 그 값으로 기존 가입 요청을 찾는다. 30분 만료는 늘리지 않고, 복구에 실패하면 아이디 잡힘이 언제 풀리는지 안내 문구를 같이 정한다(MISSING.md).
- **API-USR-05 결과**: 성공 s5, `resumeLoginId` 가 있으면 a7(가입 중인 아이디, 「이어서 가입하기」 → F1c), `IDENTITY_NOT_VERIFIED` a2, `UNDERAGE` a3(「확인」 → F1a), `DUPLICATE_IDENTITY` a4(`details.maskedLoginId`, 바깥이나 뒤로로 닫으면 F1a), `LOGIN_ID_TAKEN` a5, 결과 모름(`UPSTREAM_UNAVAILABLE`, 연결 끊김, 시간 초과, 502~504) a8. a8 「다시 확인하기」는 같은 ID 로 API-USR-05 만 다시 부르고 누르는 동안 잠근다. 「나중에 하기」 → F1a. `UNAUTHENTICATED` 는 앞 요청이 이미 성공했을 수 있어 토스트 뒤 F1g 로 보낸다(로그인하면 가입 대기 계정이 F1c 부터 이어감).
- **가입 시간 지남**(`SIGNUP_EXPIRED`, 12.18 결정): 토스트 「가입 시간이 지났어요, 처음부터 다시 해 주세요」 뒤 s1 처음부터(넣은 아이디, 비밀번호는 둠). a2 본문도 피그마 「7일」 대신 「30분 안에 안 하면 처음부터 다시 해야 해요」로 바꿨다(본인인증 전 가입 요청은 30분, 7일은 본인인증 뒤 가입 대기).
- **약관 줄 「›」와 F1m 원문**(12.18 시안 2176:1532): `/(auth)/terms?code=<약관 종류>` 로 간다. 한 화면에 약관 하나이고 순번은 늘 「n / 4」. F1b 는 누른 약관부터 4번까지, F1c 「은행 연결 동의」는 4번만 읽는다. 「다 읽었어요」를 체크해야 버튼이 켜지고, 마지막 「확인」을 누르면 들어온 화면으로 돌아가 읽은 줄이 저절로 체크된다(F1c 는 두 줄 모두, F1b 에서 4번을 읽어도 F1c 에는 넘기지 않음). 중간에 뒤로 가면 아무것도 체크하지 않는다. 읽은 것은 메모리로만 한 번 돌려주고(`auth/hooks/termsReading`, 열쇠 `termsId@version`), 버전이 바뀌었거나 세션이 바뀌었거나 가입을 처음부터 다시 하면 버린다. 동의를 보내는 것은 F1m 이 아니라 그대로 F1b(API-USR-04), F1c 와 F1d 다. 모르는 `code` 로 바로 열면 1번부터 읽기만 하고, 돌아갈 화면이 없으면 F1a. 글은 피그마 그대로이고 정식 약관 글은 확인이 필요하다(MISSING.md).
- **예외 스위치**: 본인인증 창 실패(a2), 이미 쓰는 아이디(a5), 만 19세 미만(a3), 이미 가입한 사람(a4), 진행하던 가입 있음(a7), 본인인증 결과 모름(a8), 가입 시간 지남, 카카오 미연동 로그인(F1a a1).

### 가입 마무리(F1c, F1d) 기준

- **F1c 흐름**: 계좌 등록(화면 없음, 등록된 계좌가 없을 때만) → s1 주계좌 불러오기(API-USR-06 `purpose=SIGNUP`, 「본인 명의」 계좌 타일) + 은행 연결 동의 2개(API-USR-03 `scope=OPENBANKING`, 「계좌 조회」, 「출금이체」, 「모두 동의」) → 「주계좌 등록」 → s4 주계좌 등록 끝 → 「PIN 설정」(F1d). 목업에서는 판 위에 「모의 은행 계좌예요, 실제 은행과 연결하지 않아요」.
- **F1c 계좌 등록**(API-TR-11 `purpose=SIGNUP`, 12.18 결정, `auth/hooks/useSignupRegistration.ts`): 들어오면 후보(API-USR-06)를 먼저 새로 읽고, 있으면 등록을 부르지 않는다(다시 로그인해 이어 하는 사람에게 은행 화면을 또 열지 않으려고). 0개면 로그인 하나에 한 번만 저절로 보내고(보내는 중에 화면이 닫혔다 다시 열려도 또 보내지 않고 「계좌 등록」 버튼), 그동안 계좌 자리는 불러오는 모양, 뒤로 가기, 「주계좌 등록」, 동의 체크는 잠긴다. 모의(`authorizeUrl` 없음)는 바로, 테스트베드는 은행 화면이 성공으로 닫히거나 그냥 닫힌 뒤 후보를 다시 읽어 s1. 그래도 0개면 계좌 자리에 「불러올 본인 명의 계좌가 없어요」와 「계좌 등록」 버튼이 남는다. 이 버튼과 a3 「다시 하기」는 후보부터 새로 읽어 있으면 s1, 0개일 때만 등록을 다시 보내고, 읽기가 실패하면 보내지 않고 「다시 불러오기」 자리로 간다(응답만 못 받고 서버에는 등록됐을 수 있어 조회부터). 「주계좌 등록」 때 다시 읽은 후보가 0개여도 같은 모양이고, 저절로 보내지 않는다. 실패는 F10b 와 같은 `registerFailure` 로 나눈다: a3 「계좌를 등록하지 못했어요」(503, 500, 연결 끊김, 시간 초과, 400, 은행 화면 FAILED, TESTBED 인데 주소 없음), 가입 기한 지남과 401 은 아래 a2 의 후보 읽기와 같은 길, `SESSION_REPLACED` 는 로그인 첫 화면 a2. 화면을 연 뒤 세션이 바뀌었으면 보내지 않고 지금 세션이 갈 곳으로 간다(`leaveForCurrentSession`). 보내는 사이 로그아웃, 다른 계정 로그인, 화면을 떠남이면 결과를 버린다. 약관 원문(F1m)이 위에 열려 있으면 저절로 보내기, 은행 화면, a3, 토스트와 이동은 돌아온 뒤에 한다. a2 와 a3 은 같이 뜨지 않는다(`accountDialog`).
- **가입 중 주계좌는 서버에 따로 저장하지 않는다**(명세 `Me.nextStep`, API-USR-07 은 ACTIVE 만). 「주계좌 등록」은 후보를 한 번 더 읽어 그 계좌가 아직 있는지만 보고, 고른 계좌와 동의를 메모리 표(`src/features/auth/hooks/signupDraft.ts`)에 둔다. F1d 가 가입 완료(API-USR-08)에 PIN 과 같이 보낸다. 앱을 다시 켜면 표가 없어 F1d 는 F1c 로 돌려보낸다.
- **F1c a2 「은행 답이 늦어요」**: 후보 읽기가 503, 연결 끊김, 시간 초과일 때(처음, 「주계좌 등록」 때). 「다시 하기」는 다시 읽는다. 후보 읽기는 인터넷이 끊겨도 요청을 시작해(`networkMode: 'always'`) 「주계좌 등록」이 잠긴 채 남지 않고 a2 로 간다. 가입 대기 기한 지남(`SIGNUP_EXPIRED`)은 토스트 뒤 로그인 정보를 지우고 F1a, 401 은 토스트 뒤 F1g(로그인하면 F1c 부터 이어감).
- **F1d 흐름**: s1 새 PIN(6자리가 차면 바로) → s2 한 번 더 → 같으면 가입 완료(API-USR-08 `PUT /me/pin`, `pin`, `pinConfirm`, `candidateId`, `consents`) → s3 가입 완료(만세 수달, 이름, 주계좌, PIN 설정) → 「홈으로」 → a3 카카오 연동 권유. 되면 일반 토큰을 저장하고 가입 화면들을 스택에서 지운다.
- **PIN 규칙**(`src/domain/pinRules.ts`, 기능명세 F-USR-08-2): 같은 숫자 3번 이어짐(111), 1씩 오르거나 내리는 숫자 3개(123, 987), 생년월일(월일 4자리가 들어감, 또는 6자리 생년월일). 앱이 먼저 a1 로 막고 서버도 `PIN_POLICY` 로 막는다. 생년월일은 내 정보(API-USR-19, 가입 대기도 됨)에서 읽고, 못 읽었으면 그 검사만 건너뛴다. PIN 은 ref 에만 두고, 마치거나 화면을 떠나거나 위에 다른 화면이 열리면(포커스를 잃으면) 지운다. 가려졌다 돌아오면 s1 부터 다시 받는다. 가입 완료 PIN 은 https 주소로만 보낸다(`src/lib/secureTransport.ts`). 실제 판은 https 만 되고, 개발 판(`__DEV__`)만 내 컴퓨터와 같은 공유기 안 주소의 http 도 된다. 아니면 요청을 만들기 전에 멈추고(`sendToSecureBase`, 가짜 fetch 로 확인하는 테스트 `secureTransport.request.test.ts`) a4.
- **F1d 알림창**: a1 쓸 수 없는 번호(「다시 설정하기」 → s1), a2 서로 다름(「다시 누르기」 → s2), a4 가입을 마치지 못함(서버가 못 마쳤다고 답한 503 등. 「다시 시도」는 같은 계좌와 PIN 으로 다시 보내고 누르는 동안 잠금, 「계좌부터 다시 고르기」 → F1c s1). 요청번호는 쓰지 않는다(명세: 서버가 한 번만 확정). 이미 마친 뒤 다시 보내면 401 이라 토스트 뒤 F1g(본문 코드가 없는 401 도 HTTP 상태로 같게 본다). 계좌나 동의가 서버와 안 맞으면(`ACCOUNT_NOT_CANDIDATE`, 옛 이름 `ACCOUNT_OWNER_MISMATCH`, `CONSENT_REQUIRED`) 토스트 「주계좌를 다시 골라 주세요」 뒤 F1c.
- **F1d 결과 모름**: 연결 끊김, 시간 초과, HTTP 502, 504 는 본문 코드와 상관없이(Gateway 가 `UPSTREAM_UNAVAILABLE` 을 실어도) 다시 보내지 않고 토스트 「가입이 끝났는지 확인하지 못했어요」 뒤 F1g 로 확인한다(`finishFailure(code, status)`).
- **가입과 세션이 바뀜**: 토큰 저장과 지우기(`src/lib/session.ts`)는 한 줄로 차례대로 한다. 가입 토큰(API-USR-05, 08)은 `saveTokensIf` 로, 보낼 때 적은 세션 차례 번호가 저장 순간에도 같을 때만 저장한다(아니면 `SIGNUP_SUPERSEDED`). 가입 기한 지남으로 토큰을 지울 때도 `clearTokensIf` 로 그 세션일 때만 지우고 F1a 로 간다(`auth/hooks/expiredSignup.ts`). 그사이 다른 계정으로 로그인했으면 그 토큰은 두고 토스트 「다른 계정으로 로그인해서 가입을 멈췄어요」 뒤 그 계정이 갈 곳(내 정보가 가입 대기면 F1c, 아니면 홈. 못 읽으면 홈), 그사이 로그아웃했으면 F1a. F1d 는 보낸 뒤 세션이 바뀌었으면 어떤 오류든 이전 가입의 오류로 새 세션의 화면을 옮기지 않고 같은 곳으로 간다(`auth/hooks/leaveSignup.ts`). F1b 가입 시작(API-USR-02)도 보낸 뒤 세션이 바뀌었으면 늦게 온 토큰과 비밀번호를 가입 기억에 다시 적지 않는다. F1c 표(`signupDraft`)는 만든 세션의 번호를 같이 두어, 세션이 바뀐 뒤 늦게 끝난 「주계좌 등록」은 표를 만들지 않고, F1d 는 보내기 직전에 표가 아직 지금 세션의 그 표인지 다시 본다.
- **숫자판**: 공통 부품 `PinPad`, `PinDots`, `usePinInput` 을 쓴다. 숫자판은 `Page` 아래에 화면 폭 전체로 붙인다(F1i, F10g 도 같은 배치).
- **F1i PIN 확인은 화면이 아니라 부품이다**(`src/features/auth/F1iConfirmPin/`, 12.19 결정). 송금(F4f), 갚기(F6a, F6g) 화면이 그려서 쓴다. 넘기는 값: `target`(`{purpose:'DISBURSE', contractId}` 또는 `{purpose:'REPAY', installmentId}`), `amount`, `peerName`, `onApproved(approval)`, `sending`, `onBack`. 6자리가 차면 API-USR-09 로 승인 토큰을 받아 `onApproved` 로 넘기고, 부르는 화면은 그 토큰을 본문 `approvalToken` 으로 실어 송금(API-CTR-23)이나 갚기(API-TR-04)를 보낸다. 보내는 동안 `sending` 을 켜면 「은행에 보내는 중이에요」와 숫자판 잠금이 보인다. 토큰은 `expiresAt` 20초 전부터 쓰지 않으므로, 부르는 화면은 `onApproved` 로 받은 때(`receivedAt = Date.now()`)를 적어 두고 보내기 직전에 `approvalAlive(expiresAt, receivedAt, Date.now())` 로 확인해 지났으면 F1i 를 다시 연다. 받은 때 남은 시간이 1분 30초보다 짧거나 10분 넘게 남았다고 나오면 휴대폰 시계가 어긋난 것으로 보고 `expiresAt` 대신 받은 뒤 지난 시간으로 잰다(가안 3분에서 20초를 뺀 2분 40초까지, `APPROVAL_TTL_GUESS_MS`, PR #52 코드레빗). 지난 시간은 넷째 값으로 넘길 수 있고(F10g 처럼 `src/lib/elapsedClock.ts` 의 두 시계 가운데 긴 쪽), 넘기지 않았는데 시계를 뒤로 돌려 음수면 끝난 것으로 본다. 시계가 맞는 범위(1분 30초에서 10분)에서도 `expiresAt` 20초 전과 함께, 받은 때 남은 시간에서 지난 시간을 뺀 값이 20초보다 큰지 본다(받은 뒤 기기 시계를 뒤로 돌려도 끝난 토큰을 쓰지 않게, PR #52 코드레빗). 그 뒤 서버가 `PIN_APPROVAL_INVALID` 로 거절하면 다시 연다. 틀리면 a1(틀린 횟수 n/5), 5번이면(PIN_LOCKED, 또는 남은 횟수 0 인 PIN_MISMATCH) a2(잠김 → 「새 PIN 설정」 F1j, 「홈으로」). 안드로이드 뒤로 키는 위 뒤로 버튼과 같게 `onBack` 을 부른다(확인 중, 보내는 중에는 막음). iOS 밀어서 뒤로는 부르는 화면의 주소를 통째로 닫으므로, F4f 처럼 같은 주소 안에서 앞 단계(s1)에서 F1i 로 넘어가는 화면은 그 단계를 지키려면 `swipeBack={false}` 를 넘긴다(F1i 가 그릴 때마다 `gestureEnabled` 를 다시 정해서, 부르는 화면이 따로 끄면 덮어써진다). 낮은 화면은 높이(안전 영역 제외)에 따라 줄인다: 900 아래 머리 말풍선 빼기, 790 아래 보내기 전 확인 판을 「하린님께」와 금액 한 줄로, 712 아래(360x640, 320x568 등) 그 판을 빼고 받는 사람과 금액을 위 제목(「하린님께 10만 원」)에 올리며 숫자판 위아래 회색 글도 뺀다(PIN 점, 틀린 횟수, 「은행에 보내는 중이에요」가 숫자판에 가리지 않게). 개발 모드 시험 화면은 `/dev/pin-confirm`(`src/dev/PinConfirmTrial.tsx`, 실제로 보내지 않음). 갚기(F6a, F6g)는 `stepPlate={index, total, cardLabel}` 를 넘겨 12.20 갚기 모양으로 그린다: 머리 「보내기 전 마지막 확인 / PIN을 입력해 주세요」, 판 「3 / 5 PIN 입력」 안 보내는 돈 카드(「2-2회차 갚기 / 3만원」, 받는 사람 알약, 내 주계좌 → 도윤님 주계좌) 위에 PIN 점. 낮은 화면은 900 아래 보내는 돈 카드를 빼고 받는 사람과 금액을 위 제목(「도윤님께 3만원」)에 올리며, 790 아래에서는 큰 제목도 뺀다(높이 기준과 위 제목 고르기는 `domain/pinCheck.ts` `confirmPinLayout`, `confirmPinTitle`, 테스트 있음)(위 제목 고르기는 `domain/pinCheck.ts` `confirmPinTitle`, 테스트 있음). 알림창 a1, a2 는 머리 글 없이 걱정 수달이 고개를 내밀고, a1 은 제목 아래 틀린 횟수 막대 5칸, 빨간 「틀린 횟수 2/5」, 「3번 더 틀리면⏎송금과 갚기가 잠겨요.」를 그린다(`parts/WrongTries`). 넘기지 않으면 12.10 모양 그대로(F4f, F10g 의 a1 도 글 모양 그대로).
- **F1j 새 PIN 설정**(`/(auth)/reset-pin?from=confirm|change`): s1 본인인증(포트원 창, API-USR-16 `RESET_PIN`, 로그인 필요) → s2 새 PIN → s3 한 번 더 → API-USR-10 → 끝 화면(만세 수달) → 「확인」. F1i 에서 왔으면 앞 화면(F1i)으로, F10g 에서 왔으면 내 정보(F10a)로 간다(12.19 결정). 알림창은 a2 쓸 수 없는 번호, a3 서로 다름. 인증 시간이 지나면(`VERIFICATION_TOKEN_INVALID`) 토스트 뒤 본인인증부터 다시. 모바일 웹은 포트원 창에서 돌아올 때 주소의 `from` 이 빠져 앞 화면(없으면 홈)으로 간다. 실제 API 에서 화면을 열 때(`MemberGate` 로 스스로 감싸, 확인하기 전에는 화면을 그리지 않음, 4.2.2)와 본인인증 확인(API-USR-16)을 보내기 직전에 로그인이 없으면 토스트 「로그인이 풀렸어요. 다시 로그인한 뒤 새 PIN을 정해 주세요.」 뒤 F1a 로그인으로 간다. 웹은 로그인 토큰을 메모리에만 두어서, 실제 API 의 모바일 웹은 인증 앱을 다녀오면 지금은 늘 이 안내가 뜬다(세션 복구는 MISSING.md). 로그인 묶음 화면이라 로그인 문이 막지 않아 스스로 본다. 목업은 주소로 바로 열 수 있어서 묻지 않고, 로그인 전을 박도윤으로 본다. `RESET_PIN` 요청은 로그인 토큰을 실어 PIN 요청처럼 https 주소로만 보낸다(`INSECURE_API_BASE`). 화면이 가려지면 확인 토큰과 본인인증 ID 를 버리고 본인인증부터 다시 받는다. 포트원 창이 열린 채 가려졌다가 창이 끝나도 확인을 보내지 않고 새 PIN 차례를 열지 않는다. 확인 토큰을 받은 뒤 흐른 시간(4분 40초)은 기기 시계와 앱 시계(`performance.now`) 가운데 긴 쪽으로 재서(`src/lib/elapsedClock.ts`), 기기 시계를 뒤로 돌려도 끝난 토큰을 보내지 않는다(PR #52 코드레빗). 응답을 못 받은 뒤 같은 토큰으로 다시 보냈을 때 `PIN_SAME_AS_BEFORE` 가 와도(서버가 토큰보다 PIN 을 먼저 볼 수 있음) 앞 요청이 이미 정했을 수 있어 「PIN이 이미 바뀌었을 수 있어요」로 안내한다(F10g 도 같음). 높이 640 아래(320x568 등)는 위 단계 막대와 숫자판 위아래 회색 글을 뺀다.
- **F10g PIN 바꾸기**: s1 지금 PIN(API-USR-09 `CHANGE_PIN`) → s2 새 PIN → s3 한 번 더 → API-USR-23 → 내 정보로 돌아가 토스트 「PIN을 바꿨어요」. 지금 PIN 이 틀리면 F1i 와 같은 a1, a2 를 쓴다. 승인 토큰이 끝나 가면 지금 PIN 부터 다시 받는다(받은 때 기준 `approvalAlive`, 휴대폰 시계가 크게 어긋나면 받은 뒤 2분 40초까지. 지난 시간은 기기 시계와 앱 시계 가운데 긴 쪽). 높이 640 아래는 위 단계 막대를 뺀다. 「PIN을 잊었어요」 → F1j.
- **PIN 요청과 화면 가림**(F1i, F1j, F10g, PR #52 코드레빗): PIN 이 든 요청 훅(`useApprovePin`, `useResetPin`, `useChangePin`)에는 본문 대신 `sealOnce(본문)`(`src/lib/sealOnce.ts`)을 넘긴다. 요청 함수가 한 번 꺼내면 비어서 요청 기록(`variables`)에 PIN 이 남지 않는다. 화면이 가려질 때마다 차례를 올리고, 가려지기 전에 보낸 요청의 늦은 응답, 오류, 내 정보 읽기는 받지 않는다. 다만 새 PIN 저장(API-USR-10, 23)의 늦은 성공은 받는다(서버에서 PIN 이 이미 바뀌었으므로 F1j 는 끝 화면, F10g 는 「PIN을 바꿨어요」). 새 PIN 을 저장하는 동안 숫자판은 잠기고 「새 PIN을 저장하는 중이에요」가 보인다(`PIN_SAVING_TEXT`). 가려질 때 요청 기록 지우기(`reset()`)는 부르지 않는다(진행 중 요청의 끝남 신호까지 끊겨 숫자판이 잠긴 채 남음). PIN 을 확인하는 동안에는 「PIN을 잊었어요」를 누를 수 없다. 서버가 `PIN_LOCKED` 를 주면, 그 뒤 새로 읽은 내 정보가 풀렸다고 할 때까지 숫자판을 잠가 둔다(내 정보 읽기가 실패해도). 잠김 창(F1i a2, F10g)은 그 화면이 앞에 있을 때만 띄우고, 가려진 동안(F1j 위) 잠김으로 바뀌면 돌아왔을 때 다시 읽은 내 정보로 띄운다. 목업은 요청을 보낸 때의 로그인 계정으로 처리한다(PIN 승인, 바꾸기, 다시 정하기의 계정과 생년월일, `RESET_PIN` 확인 토큰의 주인). 목업이 토큰을 거절할 때는 그 용도와 그 계정의 토큰이 끝난 것일 때만 버리고, 다른 계정이나 다른 용도(비밀번호 재설정, 송금 승인 등)의 토큰은 거절만 하고 남긴다. 요청이 끝난 뒤 내 정보 다시 읽기는 기다리지 않는다(돌려주면 내 정보 응답이 늦을 때 승인 결과도 그만큼 늦게 화면에 옴, PR #52 리뷰).
- **PIN 바꾸기, 다시 정하기 결과 모름**: 응답을 못 받으면(연결 끊김, 시간 초과, HTTP 504) 토스트 뒤 같은 토큰으로 「한 번 더」부터 다시 누르게 한다. 504 는 본문 코드보다 먼저 본다(`pinSaveOutcome`, PR #52 코드레빗): 본문에 `PIN_APPROVAL_INVALID`, `VERIFICATION_TOKEN_INVALID`, `PIN_POLICY`, `PIN_SAME_AS_BEFORE`, `PIN_CONFIRM_MISMATCH` 가 실려도 확정 거절(토큰 버림, 처음부터 다시, a2 안내)로 가지 않고, 토스트에도 그 본문 글을 쓰지 않는다(본문 코드가 `TIMEOUT`, `NETWORK_ERROR` 여도. 그 글은 앱이 만든 오류, 곧 status 0 일 때만 씀). 504 가 아닌 400, 403, 422 거절은 코드대로. `PIN_NOT_SET`(가입을 마치지 않은 계정)이면 F1i 와 같은 토스트 「PIN을 아직 정하지 않았어요. 가입을 마쳐 주세요.」 뒤 온 곳으로 간다(F1j, F10g). 토큰은 한 번만 쓰여 두 번 바뀌지 않는다. 다시 보냈는데 토큰이 거절되거나 토큰 시간이 지나면, 앞 요청이 이미 바꿨을 수 있으므로 지금 PIN 이나 본인인증을 다시 묻지 않고 토스트 「PIN이 이미 바뀌었을 수 있어요 / 새 PIN으로 써 보고, 안 되면 다시 정해 주세요」 뒤 온 곳으로 간다. 결과를 모르는 채 위 뒤로나 안드로이드 뒤로를 누르면 앞 단계로 가서 다른 PIN 을 정하지 못하게, 같은 토스트 뒤 온 곳으로 간다(PR #52 리뷰). 이 안내를 건너뛰지 않게 결과 모름인 동안 iOS 밀어서 뒤로는 끈다(단계와 상관없이, PR #52 코드레빗). 결과 모름 표시는 화면이 가려져도 남아, 가린 뒤 돌아와 다시 시작하다 뒤로 가도 같은 안내를 한다(PR #52 코드레빗). 다시 보내 저장이 되면 지운다(끝 화면에서 뒤로를 눌러도 이 안내가 뜨지 않게, PR #52 리뷰). F10g 의 「PIN을 바꿨어요」는 응답 전에 화면을 떠나도 뜬다.
- **PIN 이 남지 않게**: 세 화면 모두 화면을 떠나면 입력한 PIN 을 지우고 요청 기록(`mutation.reset()`)도 비운다. PIN 은 로그, 주소, 저장소에 넣지 않고, 실제 빌드는 https 주소에만 보낸다(`lib/secureTransport`).
- **예외 스위치**: 은행 답이 늦음(F1c a2), 가입 때 등록된 계좌 없음(F1c 계좌 등록. F1c 를 열기 전에 켠다. 「계좌 등록 실패」도 같이 켜면 a3), 가입 마치기 실패(F1d a4). 목업 가입 후보는 미리 등록된 주계좌 1개(명세)이고, 「가입 때 등록된 계좌 없음」을 켜면 그 계정이 계좌 등록을 한 뒤에만 생긴다(다시 보려면 새로 고친 뒤 스위치를 다시 켠다), F1b 에서 본인인증까지 마친 사람이 있으면 내 정보 목업이 그 사람(가입 대기)으로 준다.

### 차용증 보기(F4n) 기준

- 주소 하나(`/contract/[id]/sign/document`)를 두 사람이 같이 쓴다. 주소 값 `pdf`(판 번호)가 있으면 그 판의 PDF 뷰어(s4), 없거나 잘못되면 차용증 보기.
- 지금 차용증 = 문서 목록(API-DOC-02)에서 두 사람이 서명했고(`signedAt`) 대체되지 않은 마지막 `SIGNED`(`currentContractDocument`). 변경을 수락했어도 새 차용증 서명 전이면 원래 판이고, 말풍선 아래 「지금 약속의 차용증이에요. 새 차용증은 두 사람이 서명하면 바뀌어요」(가안, 7n 의 지금 판에도 둔다)를 보인다. 없는 판이나 서명 전인 판 번호로 뷰어를 열면 차용증 보기로 보낸다. 금액과 일정은 그 문서의 `terms`(API-DOC-01)로만 그린다. 「지금 약속」 알약은 체결, 송금 중, 상환 중에만.
- 내려받기는 서버 `downloadable` 로만 연다. 누를 때마다 API-DOC-01 을 새로 읽고, 아직 잠겨 있으면 a1. 송금이 끝나기를 기다리는 동안은 보일 때 5초마다 약속과 차용증을 다시 읽어 뷰어를 연 채로도 풀린다. 다른 화면에서 돌아오면 약속, 문서 목록, 차용증을 같이 다시 읽는다(서명한 원문과 다른 판은 빼고). 그 가운데 하나라도 약속을 볼 수 없음(403, 약속 404)으로 끝나면 그 뒤 통신 오류가 와도 그 읽기가 새로 성공할 때까지 a2 그대로다(F9e 와 같은 `useSeenRead`). 차용증 보기가 본 거부는 새로 연 뷰어도 이어받는다(`usePaperBlock`). 그 뒤에 그 판만 없다거나 원문과 다르다는 답이 와도 a2 그대로다. a2 인 동안에는 PDF 준비 토스트를 띄우지 않는다. 송금 기록(API-TR-06)만 볼 수 없음이면 화면은 두고 「송금 기록」 줄을 새로 읽힐 때까지 감춘다.
- PDF 주소(5분)에는 로그인 토큰을 싣지 않는다. 받기가 403 이면 주소를 새로 읽어 한 번만 더 받는다(`F4nDocument/hooks/signedPdf.ts`). 주소와 바이트는 로그와 저장소에 남기지 않는다. 예외는 안드로이드에서 PDF 를 그리는 동안 앱 전용 캐시에 잠깐 쓰는 임시 파일뿐이다(아래).
- `GENERATING`(옛 409 `DOCUMENT_GENERATING` 도 받음)은 「PDF 만드는 중」이고 화면이 보일 때 3초마다 다시 읽는다. 다 되면 토스트(만드는 중을 본 그 판만). 「다 되면 여기서 열 수 있어요」는 앱 안에서 PDF 를 그릴 수 있을 때만(`canShowPdf()`) 붙이고, 아니면 「PDF를 만드는 중이에요」만 보인다.
- **그 판만 없음**(404 `DOCUMENT_NOT_FOUND`, 옛 이름 `VERSION_NOT_FOUND` 도 받음): 약속은 볼 수 있으므로 a2 로 보이지 않는다. 그 판의 내용만 감추고 문서 목록을 저절로 한 번만 다시 읽어, 목록에서 빠졌으면 지금 판으로 간다. 목록에 그대로 있으면 「불러오지 못했어요」와 「다시 불러오기」. 뷰어는 차용증 보기로 보낸다. 코드 없는 404(`HTTP_404`)는 지금처럼 a2 이고, 그 뒤에 그 판만 없다거나 원문과 다르다는 답이 오면 그 안내로 바뀐다(내용은 계속 감춤).
- **서명한 원문과 다름**(500 `DOCUMENT_INTEGRITY_FAILED`, 명세 v0.6.82): 서버가 보관한 PDF 의 지문이 저장한 지문과 다르다는 뜻이고 다시 불러도 같다. 내용, 일정, PDF 를 감추고 「다시 불러오기」를 두지 않으며 저절로 다시 읽지도 않는다. 다른 화면이나 앱 밖에서 돌아올 때, 문서 읽기가 무효화될 때, 약속이나 목록만 「다시 불러오기」 할 때도 그 판은 읽지 않는다(`useSignedPaper` 가 읽기를 꺼 둠). 서버가 고친 뒤에는 차용증 화면을 닫고 새로 열면 읽는다. 차용증 보기는 알림창 「차용증을 열 수 없어요」(「약속 보기」), 7n 과 뷰어는 그 자리에 「보관된 PDF가 서명한 원문과 달라서 열지 않았어요」(모두 가안). 7n 에서 다른 판은 그대로 본다. 내려받던 중이면 파일을 넘기지 않고, 받는 사이 다시 읽기가 성공해도 먼저 받기 시작한 파일은 넘기지 않는다(다시 누르면 새로 받음). 뷰어가 그 전에 받아 둔 PDF 도 지워, 서버가 고친 뒤에는 새로 받은 PDF 만 그린다. 판단은 `domain/signedPaper.ts` `paperStop` 하나다.
- 「다시 불러오기」: 그리지 못한 바이트는 새로 받을 때까지 다시 그리지 않는다. 받는 동안은 「PDF를 불러오는 중이에요」, 다시 받기도 실패하면 「PDF를 불러오지 못했어요」.
- 앱 안 PDF 는 `PdfView`: 웹은 브라우저 PDF 보기, iOS 는 웹뷰, 안드로이드는 `react-native-pdf-renderer`(기기의 `PdfRenderer`, 보기만 되고 저장이나 공유 버튼이 없음). 세 곳 모두 송금 전에도 보인다. 휴대폰 웹과 그리는 부품이 없는 안드로이드 앱(Expo Go, 옛 개발 빌드)은 `canShowPdf()` 가 false 라 PDF 를 받지 않고 안내만 보인다.
- 안드로이드는 파일만 그릴 수 있어 받은 바이트를 앱 전용 캐시(`cacheDir/pdf-view/view-번호.pdf`)에 잠깐 쓴다(`src/lib/pdfTempFile.android.ts`). 화면을 닫을 때, 로그인이나 로그아웃 때, 앱을 다시 켤 때 지운다. 다른 앱은 읽지 못하고, 파일 주소를 다른 앱에 넘기거나 로그에 남기지 않는다. 쪽 그림의 긴 변은 2048 픽셀, 확대는 4배까지다(그림이 너무 크면 안드로이드가 앱을 끈다. 낮은 기기에서 꺼지면 `MAX_PAGE_PIXELS` 를 1536 으로).
- **안드로이드 PDF 보기 확인**: `react-native-pdf-renderer` 는 Expo Go 에 없고 이미 만든 개발 빌드에도 없으므로 `npx expo run:android`(또는 EAS)로 **다시 만들어야** 한다. 만들지 않은 앱에서는 멈추지 않고 「이 휴대폰에서는 앱 안에서 PDF를 볼 수 없어요」 안내가 뜬다(`missingPdfPart()`, `src/lib/pdfFile.ts`. 시험으로만 봤고 기기에서는 못 봄). iOS 에는 이 패키지를 넣지 않는다(`react-native.config.js`). 실기기에서 볼 것: 두 쪽짜리 한글 차용증의 글자와 쪽 넘기기, 4배까지 확대하고 옮겨도 꺼지지 않는지, 송금 전에도 보이는지, 기기 뒤로, 닫은 뒤 `adb shell run-as com.baroborrow.app ls cache/pdf-view` 가 비는지, 앱을 강제로 끈 뒤 다시 켜면 남은 파일이 지워지는지, Expo Go 와 다시 만들지 않은 개발 빌드가 멈추지 않는지. 배포용(release) 빌드에서도 한 번 연다. 목업 PDF 는 한 쪽이고 글꼴을 넣지 않아 기기에 따라 한글이 다르게 보이거나 빠질 수 있다. 두 쪽과 한글은 실제 서버 PDF 로 본다. 윈도우에서 로컬로 만들 때는 저장소를 한글이 없는 경로에 둔다(Gradle 이 한글 경로의 `node_modules` 를 찾지 못함).

## 송금 · 갚기 연동

trade 구현 계획 v6(12-08) 4-1 「급한 순서 목록」 중 프론트가 걸린 것이다(# = 4-1 번호). 정해지기 전에는 기본값으로 만들고, 바꾸기 쉬운 자리에 둔다.

| # | 정할 것 | 정하기 전 기본값 | 상태 |
| --- | --- | --- | --- |
| #12 | 앱에 보여 줄 송금 상태 이름 | `REQUESTED` / `CONFIRMING`(확인 중) / `COMPLETED` / `FAILED`. DB 값(`SUCCEEDED`, `UNKNOWN`, `RETURN_HELD` 등)은 서버 매퍼 한 곳에서 바꾼다 | 미정(팀 결정 대기) |
| #12 | 확정 거절의 HTTP 상태 | 200 + 실패 결과 / 422 중 하나. 화면은 두 경우 모두 실패 이유와 다음 할 일을 보여 준다 | 미정(팀 결정 대기) |
| #12 | 실패 이유 목록(`fail_reason`) | 잔액 부족, 하루 한도, 은행 점검, 같은 계좌 등. 문구는 목업에 두고 `MISSING.md`에 적는다 | 미정(팀 결정 대기) |
| #14 | 원금 1,000만 원 넘는 차용증 | 하루 출금 한도 때문에 송금이 늘 실패한다. 체결 때 1,000만 원으로 막는다(F3a 원금 입력) | 기본값(contract) |
| #16 | 갚기 PIN 확인 방법 | 요청에 승인 토큰 칸을 둔다(PIN 확인 API-USR-09로 받음, v0.6.15 본문 이름 `approvalToken`). 개발 서버는 검사를 통과시킨다. 서버 순서는 「같은 키 확인 → PIN → 계좌 조회」 | 미정(팀 결정 대기) |
| #4 | 요청번호(멱등 키) | 버튼을 누를 때 앱이 UUID v4를 만든다. 같은 요청의 재시도는 같은 키를 쓴다. 같은 키에 다른 금액·회차면 422 `IDEMPOTENCY_KEY_REUSED`. 안전 확인(API-CTR-20)과 서명 전 그만두기(API-CTR-19)에는 보내지 않는다. 두 번 처리되는 것은 서버의 상태 확인(`SAFETY_ALREADY_ANSWERED`, `INVALID_STATE`)이 막는다 | 제안(팀 확정 전) |
| #20 | 화면 거래번호 | `T-yyyyMMdd-NNNN`. `transfer_id`로 앱 매퍼에서 만든다 | 미정(팀 결정 대기) |
| #20-1 | 거래 내역 · 회차 장부 응답 | 20건씩. 표시 이름 완료 · 확인 중 · 실패 · 돌려받음. 대체된 회차는 이력 보기에서만 | 미정(팀 결정 대기) |
| #9 | 주계좌 변경 규칙 | 계약 중에도 바꿀 수 있다. 원문에 계좌가 없어 다음 송금·갚기부터 새 주계좌로 간다. 이미 시작된 이체는 버튼 누른 때 계좌로 끝까지 간다. 상대 알림 없음 | 정함: 12.07 기획 회의(12.08 회의록 정정). 시트 F-USR-11 문구는 아직 미정으로 남아 있음 |
| #19 | 영수증 칸 | 계좌 없음은 확정(F-CTR-26, 용어집 46). S18 시안의 가린 계좌번호만 지우면 된다. 피그마 영수증 칸: 영수증 번호 `R-yyyyMMdd-NNNN`, 원금 · 이자 · 지연손해금, 차용증 번호(나눈 회차는 새 차용증 번호). 이자·지연손해금 칸은 보이지만 잠김(흐린 색, 값 계산·입력 없음). 1차 영수증은 갚은 원금과 남은 돈만 계산(F-CTR-26). 12.09 프론트 합의(진성민·탁유진). 시트 미정 사항 F-CTR-26 가안(뺀다)과 다르니 시트 갱신 필요 | 정함(칸 잠김은 12.09 프론트 합의, 시트 갱신 전) |
| - | 확인 중 화면 | 시안에 없다. 공통 로딩 뒤 「확인 중」 안내와 상태 조회. 출처는 기능명세 미정 사항 F-TR-23 | 미정(팀 결정 대기) |

- 송금 상태 조회 API-TR-05는 갚기와 함께 `src/api/repay.ts` `getTransfer` 에 두었다(10번 묶음. 대여 송금은 송금 번호가 아니라 요청 번호로 묻는 API-TR-13 을 써서 옮기지 않고 `src/api/fund.ts` `getTransferByRequestNo` 를 따로 둔다).
- 결과를 모르면 새 요청으로 다시 보내지 않는다. 송금 상태(API-TR-05)를 조회해 정리한다.
- **대여 송금 보내기(F4f, `src/domain/fundFlow.ts` `followFund`)**: PIN 승인 한 번에 시도 하나(새 UUID v4)이고 송금은 많아야 한 번이다. 본문은 `approvalToken` 뿐이고 금액과 계좌는 서버가 정한다. 내 정보에 주계좌가 없으면(null 이거나 칸이 빠짐) PIN 을 받지 않고 a0(F2a 와 같은 창)으로 등록을 안내한다. PIN 이 맞은 뒤에도 내 정보(API-USR-19)를 새로 읽어 주계좌가 있을 때만 시도를 열고 보내며, 못 읽거나 그사이 취소 요청이 온 것을 알면 보내지 않고 s1 로 돌아간다. 202 의 `requestNo` 로 결과(API-TR-13)를 1초마다 읽고(404 는 아직 만들기 전이라 처리 중), 5초(가안)가 지나면 확인 중 화면과 a11 로 바꿔 3초마다 계속 본다. 그때도 결과 조회가 실패하면 약속 상태를 같이 읽는다: 도착(`REPAYING`, `COMPLETED`)과 취소(`CANCELLED`)는 그것으로 알고, `CONCLUDED` 면 돌아왔다고 하지 않고 번호로 까닭이 읽힐 때까지 확인 중으로 둔다(서버는 `DISBURSING` 으로 바꾼 뒤 202 를 주고, 송금을 실패로 끝낸 뒤에만 `CONCLUDED` 로 되돌리므로 번호로 까닭을 볼 수 있음. API-CTR-23 처리 순서, EVT-03). 승인 토큰이 끝난 뒤 결과 조회가 그 번호를 모르고(404) 약속도 `CONCLUDED` 인 것을 이어서 두 번 보면 돌아온 것으로 알려 새 송금이 영영 막히지 않게 한다(5xx, 연결 오류, 다른 상태가 끼면 다시 센다). 결과 조회가 200 인데 본문이 비었거나 상태가 없으면 읽지 못한 것으로 보고 위와 같이 약속 상태를 같이 읽는다. 확인하다 생각하지 못한 오류가 나도 시도를 놓지 않고, 다시 보내지 않고 3초 뒤 확인만 다시 시작한다. 화면이 가려지면 조회를 멈췄다가 다시 보이면 잇는다.
- 대여 송금의 응답을 잃거나(연결 끊김, 시간 초과, 코드 모르는 5xx) 503 `UPSTREAM_UNAVAILABLE`, `INVALID_STATE` 를 받으면 약속 상태(API-CTR-02)부터 읽는다: `DISBURSING` 이면 기다림, `REPAYING` 이면 s4, 처리 중이었다가 `CONCLUDED` 로 돌아오면 못 보냄. 응답을 잃거나 503 인데 아직 `CONCLUDED` 면 같은 요청번호, 같은 승인 토큰으로 한 번만 다시 보낸다(갚기와 같음. 토큰이 끝나기 20초 전부터는 보내지 않음).
- 다시 보내도 `CONCLUDED` 면: 두 번 다 503 이면 a12. 답을 잃은 적이 있으면 승인 토큰이 끝난 뒤(서버가 준 `expiresAt` + 20초, 짧아도 3분 20초)에 못 보낸 것으로 보고 새 PIN 부터 다시 하게 한다. 토큰이 끝나면 늦게 닿은 요청도 서버가 받지 않는다. 기다린 시간은 기기 시계가 아니라 앱이 켜진 뒤 흐른 시간으로 잰다.
- 답을 못 받았거나 503 을 받은 보내기가 있는 채 다른 알림창(a12, 잔액 부족 등)으로 끝나면 그 토큰이 끝날 때까지 「30만 원 보내기」를 잠근다(`fundHoldLeft`). 새 PIN 은 늘 새 요청번호라 앞 요청이 늦게 닿으면 두 번 출금될 수 있어서다. 새 승인 토큰에 옛 요청번호를 쓰지 않는다. 잠근 동안의 a2, a3, a5, a12, a13 은 「빠져나간 돈은 없어요」 대신 「약속은 아직 보내기 전이에요」라 하고, 그사이 처리 중이 되면 알림창을 거둔다. 띄워 둔 사이 잠금이 풀려도 글은 그대로 둔다.
- 서버가 송금을 받은 것을 모르는 확인 중에 상대 취소 요청이 오면 a7 을 바로 띄운다. 요청이 열려 있으면 서버가 늦게 닿은 송금도 막아 답해도 안전하다. 거절하면 확인 중으로 돌아가고, 답하기 전에 송금이 접수됐으면 서버가 답을 거절해 토스트 뒤 확인 중을 보인다. 내 거절이 `INVALID_STATE` 로 막히면(상대가 먼저 거둠) 요청이 없어졌어도 「취소 요청에 답하지 못했어요」를 띄운다.
- 시도는 계정과 약속별로 메모리에만 기억한다(`src/store/fundAttempts.ts`). 화면을 나갔다 와도 새로 보내지 않고 그 결과를 이어 본다. 앱을 껐다 켜면 약속이 `DISBURSING` 일 때만 이어서 확인한다. 아직 보내기 전이면 앞 요청을 기억하지 못해 새로 보낼 수 있고, 동시에 두 번 나가는 것은 서버의 상태 조건이 막는다. 응답을 잃은 뒤 처리 중을 본 것도 시도에 남겨, 나갔다 온 사이 `CONCLUDED` 로 돌아왔으면 기다리지 않고 못 보냄으로 알린다(다른 기기의 송금일 수 있어 접수로 치지 않고, 토큰이 끝날 때까지 잠그는 것은 그대로). 가려진 동안 난 실패는 다시 보일 때 한 번 알리고, 이 기기에서 보낸 시도의 실패는 그 전에 화면이 사라져도 다시 들어왔을 때 알린다. 답을 잃었거나 503 을 받은 시도의 실패는 그사이 앞 요청이 늦게 닿았을 수 있어, 알리기 전에 약속을 새로 읽어 아직 `CONCLUDED` 일 때만 알린다(도착이면 s4, 못 읽으면 확인 중, `failureMayBeOld`). 못 보낸 뒤에는 새로 읽은 상세가 올 때까지 보내기를 잠그고, 송금 결과로 안 실패면 약속이 처리 중에서 돌아올 때까지 잠근다.
- **송금 기다림(F4i)과 돈 받았어요(F4j)**: 도착과 취소는 약속 상태(API-CTR-02)로만 안다. `DISBURSING` 이면 오래 걸려도 보내는 중 그대로 두고, 송금이 실패해 `CONCLUDED` 로 돌아오면 알리지 않고 s1 로 돌아간다(F-NTF-08-6, 실패 신호는 빌려준 사람에게만 간다). 다시 읽기가 실패하면 화면을 바꾸지 않고 「최신 내용을 불러오지 못했어요 / 다시 불러오기」를 보인다. F4j 의 도착 시각과 갚을 일정은 API-TR-03 의 `disbursedAt` 과 회차로만 그리고, 아직 비어 있으면 3초마다 30초(가안)까지 다시 읽는다. 30초가 지나 멈춘 뒤 「다시 불러오기」를 누르면 다시 30초 동안 읽고, 안내와 버튼은 일정이 올 때까지 남는다. 알림창은 화면이 보일 때만 띄운다(F4n 에 가려진 동안 바뀐 것은 돌아왔을 때 보임).
- F4i 나 F4j 를 보는 중 약속이, F4j 에서는 회차(API-TR-03)도 볼 수 없음(403, 404)으로 오면 알림창까지 감추고 「약속을 찾을 수 없어요」를 보인다. 그 뒤 다시 읽기가 통신 오류로 끝나도 새로 읽힐 때까지 그대로다(`useSeenRead`, `shared/parts/NoContract`). 한계: F4j 의 회차 404 는 도착 뒤 30초가 지났거나 일정을 이미 받은 뒤면 저절로 다시 읽지 않아, 잠깐의 404 여도 화면을 다시 열어야 풀린다.
- F4i a5(거절됨)는 상세에 끝난 취소 요청의 결과가 없어, 이 화면이 본 내 요청이 닫혔고 약속이 그대로이고 이 앱이 거두지 않았을 때 띄운다(`useWaitCancel`, `withdrawTried`). 거두기의 답을 잃었으면 띄우지 않는다. a6(취소는 안 됐어요)은 취소 요청이나 동의가 그사이 시작된 송금에 막혔거나 거절된 것을 못 본 채 그 돈이 도착했을 때 띄운다. 막힌 때는 「도윤님이 보낸 30만 원이 먼저 왔어요」, 거절된 때는 「도윤님이 취소를 거절하고 30만 원을 보냈어요」(가안). 취소가 막힌 뒤 상세를 못 읽었으면 다음에 읽은 상태로 정한다. 그 송금이 되돌아왔으면(그사이 상대의 취소 요청이 와 있어도) 지운다. 거두기나 거절이 막힌 사람은 취소를 바라지 않으므로 띄우지 않는다. 거두기와 거절의 답을 잃었는데 송금이 시작됐으면 「거두지 못했어요」, 「답하지 못했어요」도 띄우지 않는다(열린 요청이 있으면 서버가 송금을 막으므로 그 요청은 이미 닫혔다, API-CTR-23).
- F4f, F4i 화면은 5초마다 상세를 다시 읽는다. 캐시에 있던 약속으로 F4f 나 F4i 를 연 뒤에는 첫 다시 읽기가 실패해도 화면을 내리지 않는다(F4f 는 보내는 중이면 결과 확인과 한 번 다시 보내기가 끊긴다. F4i 는 「최신 내용을 불러오지 못했어요」를 보인다). 빌리는 사람은 캐시가 새것이어도 열 때 꼭 다시 읽고, 처음 새로 읽힌 상태가 이미 도착이나 취소면 F4j, a9 가 아니라 약속 상세로 넘긴다. 도착 전인 것을 새로 읽었거나 이 화면에서 취소를 요청하거나 답한 뒤에 도착하면 F4j 다. 볼 수 없는 약속(403, 404)이면 전처럼 「약속을 찾을 수 없어요」. 실시간 소식(RT-10 `UNSENT_24H` 등)이 오면 바로 다시 읽는다(「실시간 연결」). 24시간이 지났는지는 앱 시계로 정하지 않고 서버가 준 `CANCELLED` 로만 안다.
- 확인 중인 갚기는 회차를 갚음으로 바꾸지 않는다. 상대에게도 알리지 않는다.
- 반환이 끝날 때까지 약속은 「송금 대기(처리 중)」이고, 이 동안 다시 보내기와 취소를 열지 않는다.

### 송금 기록(F4o) 기준

주소 `/contract/[id]/fund/transfers`(4.4.11), 피그마 1258:15689(판 2024:25, 확인 중 2024:45, 다시 보냄 2024:122). API-TR-06 `useContractTransfers`(`src/api/fund.ts`), 글과 줄은 `src/domain/transferLog.ts`.

- 대여 송금(`kind` `DISBURSE`)만 최근 것부터 보인다. 갚기는 회차 목록과 영수증에서 본다.
- `REQUESTED`, `CONFIRMING` 은 확인 중이다. 나간 시각이 없으면 나갔다고도 하지 않는다. 확인 중인 송금이 있으면 5초마다 다시 읽고, 다시 읽지 못하면 화면은 그대로 두고 안내 글만 바꾼다. 볼 수 없음(403, 404)이면 새로 읽힐 때까지 기록을 감춘다(`useSeenRead`).
- 돌려받았다는 말은 `returned` 가 참일 때만 한다. 돌려받은 시각은 API 에 없어 적지 않는다.
- 빌린 사람 화면은 피그마에 없어 같은 판을 받는 사람 말(「도윤님 주계좌에서 나갔어요 / 내 주계좌에 들어왔어요」)로 그린다.
- 개발 모드 목업: `/contract/1042/fund/transfers?devState=값`(빌린 사람은 42). 값은 `done`, `confirming`, `resent`, `returned`, `failed`, `empty`. 값이 없으면 송금 목업(4021~4046)은 그 약속에서 보낸 송금 그대로다.

### 갚기 화면(F6a, F6g) 기준

주소 `/contract/[id]/repay`(`src/features/repay/borrower/F6aRepay/`, 10번 묶음). 피그마 12.20 F6a 2308:26(나눈 2-2회차 3만원), F6g 2339:43(나누지 않은 2회차 10만원)은 같은 화면이고 글만 다르다(회차 이름, 금액, 「(2-2회차, 3/5(금))」).

- **앱바 제목**: s2, s4, 불러오는 중과 실패는 약속 상세와 같은 「갚을 약속 상세」(피그마 F6a 2308:42, F6g 2339:59, F6b 2316:50), a7 화면만 「갚기」(2308:1734), s3 PIN 은 F1i 제목 규칙(「도윤님께 3만원」 등, PR #69). F6b 도 같다(12-22 사용자 결정).
- **구역**: s1 약속 상세(F5c, 갚는 날 「2-2회차 3만원 갚기」가 이 주소를 연다) → s2 보낼 돈 확인(「보낼 돈」 카드, 받는 사람 「박도윤 (doyun99)」, 「갚은 뒤 남을 돈」) → s3 PIN(F1i `stepPlate`) → s4 다 갚았어요 → s5 영수증(F6f 화면). 같은 주소 안에서 단계만 바뀐다(`hooks/useRepayFlow.ts`).
- **갚을 회차**: 들어올 때 회차 목록(API-TR-03)을 새로 읽어 `payable` 이고 상환일이 오늘이거나 지난 회차 하나를 고른다(`src/domain/repay.ts` `repayEntry`). 금액, 회차 이름, 받는 사람, 남을 돈은 서버 값이다. 「갚은 뒤 남을 돈」은 이번 회차를 뺀 안 갚은 회차(대체된 회차 제외)의 서버 금액 합과 수로 그린 미리보기라 서버에 보내지 않는다(`src/domain/repay.ts` `othersLeft`, MISSING.md). 갚을 회차가 없으면(상환일 전, 이미 갚음) 약속 상세로. 결과를 모르는 갚기(`pendingRepayment`)가 있으면 s2 대신 a7 부터 보이고 그 송금을 지켜본다(다시 보내지 않음). 앞서 떠난 화면의 시도가 아직 끝나지 않았으면(첫 요청이 서버에 늦게 닿아 목록에 흔적이 없어도) s2, 새 PIN, 새 요청번호 없이 a7 에서 조회로만 따라간다(`src/store/repayAttempts.ts`, PR #69 코드래빗). 빌려준 사람이 열면 약속 상세로.
- **보내기**: 「3만원 보내기」 → s3. PIN 6자리가 맞으면 F1i 가 준 승인 토큰(API-USR-09)을 본문 `approvalToken` 으로, 금액은 서버가 준 회차 금액 그대로 `amount` 로 갚기(API-TR-04)를 보낸다. 요청번호(`Idempotency-Key`)는 PIN 승인 한 번마다 새 UUID v4(`src/lib/requestKey.ts`)이고, 그 시도 안에서 다시 보낼 때는 같은 번호와 같은 본문만, 한 번만 쓴다. 끝나지 않은 시도가 있으면 새 번호를 만들지 않는다. 승인 토큰은 보내는 함수 안에만 두고, 시도(요청번호, 답을 기다리는 보내기 수, 다시 보내기를 썼는지, 송금 번호, 끝났는지)는 화면보다 오래 사는 메모리(`src/store/repayAttempts.ts`)에 둔다. 둘 다 주소, 저장소, 쿼리 키, 로그에 넣지 않는다. 시도 기억은 계정별로 기억하고(내 정보 `userId`, 계정, 약속, 회차로 찾음, 다른 계정에는 보이지 않음), 로그아웃해도 남기며, 앱을 끄면 사라진다. 첫 요청의 답을 기다리는 중에 로그아웃했다 같은 계정으로 다시 들어와도 새 요청 없이 a7 에서 조회로 이어 본다(PR #69 코드래빗). 들어올 때 내 정보를 읽지 못하면 시도를 확인할 수 없어 회차 읽기 실패와 같은 안내(a1)를 그린다. 보내는 동안 숫자판은 잠기고 「은행에 보내는 중이에요」, 버튼과 뒤로가 막힌다.
- **결과 확인**(`src/domain/repayFlow.ts` `followRepay`): 202(`REQUESTED`) 뒤 송금 상태(API-TR-05)를 1초마다 읽는다. 5초(가안) 안에 `COMPLETED` 면 s4, `FAILED` 면 알림창. 5초가 지나면 a7 「은행이 확인하고 있어요」 화면으로 바꾸고 3초마다 계속 본다(사용자 12-21 결정 「화면에서 계속 확인」). 송금 기록(보낸 시각)을 확인하기 전의 a7 은 「보냈어요」, 「결과는 알림으로 알려 드릴게요」 대신 「보냈는지 확인하고 있어요」, 「갚기 결과를 아직 확인하지 못했어요」라고 한다(가안 글, `src/domain/repay.ts` `checkingView`, MISSING.md 「a7 송금 기록 확인 전 글」). 다 갚으면 s4, 돈이 돌아오면 a6. 화면을 떠나면 멈춘다. 결과를 모르는 실패(연결 끊김, 시간 초과, `UPSTREAM_UNAVAILABLE`, 코드 없는 5xx, `REQUEST_IN_PROGRESS`)는 새로 보내지 않고 회차 목록의 `pendingRepayment` 로 그 송금을 찾아 따라간다. 그 회차가 이미 `PAID` 면 다시 보내지 않고 새로 읽은 약속 상세로 간다. 목록에 둘 다 없으면 같은 요청번호로 시도에 한 번만 다시 보낸다. 다시 보낸 답이 거절(422 잔액 부족, 하루 한도, 같은 계좌, 계좌 정지나 해지, 금액 다름, 상환일 전, `ROLE_NOT_ALLOWED`)이어도 바로 보이지 않는다. 그사이 첫 요청이 출금해 줄어든 잔액이나 한도 때문에 온 답일 수 있어, 조회로 따라가다 아래 60초가 지나도 흔적이 없을 때 그 거절을 보인다(`attempt.refusal`). 나머지(503, 429, 그 밖의 5xx, 본문 코드 없는 답, 보내기 전에 앱이 멈춘 오류, `PIN_APPROVAL_INVALID`, `REPAYMENT_IN_PROGRESS`, `INSTALLMENT_NOT_PAYABLE`, `INVALID_STATE`, 모르는 코드)는 첫 요청의 결과를 알 수 없어서 알림창(a9 「빠져나간 돈은 없어요」 등)을 띄우지 않고 결과를 모르는 채 a7 에서 조회로 이어 간다(`resendErrorOutcome`). `PIN_APPROVAL_INVALID` 도 첫 요청이 접수됐는지는 말해 주지 않는다(PR #119 탁유진. 서버가 이 승인을 이미 썼으면 같은 번호와 같은 토큰은 10분 안에 통과하고, 쓰기 전에 끝났으면 토큰은 3분 뒤 만료돼 그 뒤에는 이 코드가 옴, PR #175 최다인). 모든 보내기가 끝나고, 마지막 보내기가 끝난 때부터 60초(`REPAY_NOT_RECEIVED_GRACE_MS`)가 지난 뒤 시작한 목록 읽기에 `pendingRepayment` 가 없고 그 회차도 안 갚았을 때만 서버가 받지 않은 것으로 보고 다시 보낸 답의 거절 알림창(없으면 공통 알림창 기본 글) 뒤 새 번호, 새 PIN 으로 다시 할 수 있게 한다. 그 전에는 목록이 비어 있어도 a7 에서 조회로만 따라간다(시간 초과로 끝난 요청이 서버에 늦게 닿아 돈이 두 번 나가지 않게, MISSING.md 「갚기 요청이 늦게 닿을 때」). 목록을 못 읽으면 보내지 않고 다시 읽는다. 화면을 떠나도 보내기는 끝까지 가서 시도에 결과를 적는다(PR #69 진성민, 코드래빗).
- **알림창**(`F6aRepay.dialogs.tsx` 하나, 머리 글 없음. 첫 요청의 답 기준이고, 같은 번호로 다시 보낸 답의 거절은 위 「결과 확인」처럼 60초 동안 흔적이 없을 때만 띄운다): a3 잔액 부족(`INSUFFICIENT_BALANCE`), a4 은행 점검(`BANK_MAINTENANCE`), a8 같은 계좌(`SAME_ACCOUNT`), a6 돈이 돌아옴(`FAILED` + `DEPOSIT_REJECTED_RETURNED`, 「다시 갚기」 / 「나중에 갚기」), a5 앞의 갚기 처리 중(`REPAYMENT_IN_PROGRESS`, 「확인」 → s1). a9 은행 연결 안 됨은 지금 띄우는 곳이 없다: 503 `UPSTREAM_UNAVAILABLE` 은 게이트웨이가 갚기 서비스에 닿지 못한 때와 닿았는데 답을 못 받은 때에 똑같이 와서 「빠져나간 돈은 없어요」라고 말할 수 없고, 위 「결과 확인」처럼 조회부터 한다(#112, 글과 화면 코드는 남김). 피그마에 없는 막힘(하루 이체 한도, 계좌 정지나 해지, PIN 승인 지남 `PIN_APPROVAL_INVALID`, 이미 갚은 회차 `INSTALLMENT_NOT_PAYABLE`, 금액 다름, 모르는 코드)은 공통 알림창 「지금은 갚을 수 없어요」 + 서버 문장(없으면 「잠시 뒤에 다시 갚아 주세요.」, 사용자 12-21 결정). 앱이 보내기 전에 멈춘 오류(`NO_BASE_URL`, `INSECURE_API_BASE` 등)의 개발자용 문장은 본문에 넣지 않고 기본 글을 쓴다. 「확인」과 「다시 갚기」는 회차를 새로 읽고 s2(새 PIN 이 필요하다). 새로 읽었더니 갚을 회차가 없으면(이미 갚은 회차) 약속 상세 s1. 바뀐 상태(`INVALID_STATE`, `ROLE_NOT_ALLOWED`)는 알림창 없이 새로 읽고 s1. 알림창 위에는 걱정 수달(`peekSweat`)이 고개를 내민다(피그마 「수달 3D 아쉬움」). 401 은 로그인 화면이고, 결과를 모르는 갚기가 남은 채면(다시 보낸 답이나 TR-05, TR-03 조회가 401) 먼저 토스트 「갚기 결과를 아직 확인하지 못했어요 / 다시 로그인한 뒤 약속에서 확인해 주세요」를 띄운다. 볼 수 없음(403, 404)은 약속 상세 a2. 보내는 중에 막히면 알림창은 PIN 화면 위에, a7 에서 막히면 a7 위에 뜬다. PIN 틀림과 잠김(a1, a2)은 F1i 가 맡는다.
- **뒤로**: s2, a7, s4 의 앱바 뒤로, 「약속 상세로」, 안드로이드 뒤로는 약속 상세(s1)로(`dismissTo`). a7 이 켜질 때와 a7 에서 나갈 때는 약속, 회차, 문서 목록을 새로 읽게 해 약속 상세가 「확인 중」을 보인다(`useRepayFlow` `leaveChecking`, iOS 밀어서 뒤로와 웹 뒤로는 a7 에서 떠날 때 같은 일을 한다, PR #69 코드래빗). s3 은 s2 로, 보내는 중에는 막힘(F1i). 보내는 중이나 a7 에서 PIN, s2 로 돌아가 다시 보내는 길은 없다. 웹 브라우저 뒤로와 새로고침은 막지 않는다. 다시 들어오면 회차 목록의 `pendingRepayment` 나 끝나지 않은 시도로 a7 부터 보이고, 서버는 같은 회차 두 번째 갚기를 `REPAYMENT_IN_PROGRESS` 로 막는다.
- **s4**: 「이번에 보낸 돈」 카드(금액, 「도윤님에게 알림을 보냈어요 / 2-2회차 영수증이 나왔어요」, 회차, 받는 사람, 보낸 시각, 거래번호)는 완료된 송금(API-TR-05) 값이다. 「남은 돈」 판(약속 카드, 「다음은 3회차」)은 완료 뒤 새로 읽은 회차가 오면 그린다. 마지막 회차를 갚아 회차가 모두 `PAID` 인데 약속이 아직 `REPAYING` 이면 들어옴과 같이(`completePollOn`) 약속을 바로 한 번, 그 뒤 3초마다 10번까지 다시 읽고, `COMPLETED` 면 작은 알약을 「완납」 한 칸으로(`remainCard`, PR #69 진성민). 영수증은 갚은 뒤 따로 만들어져(EVT-08) 늦을 수 있어, 갚은 회차의 `receiptDocumentId` 가 올 때까지 화면이 보이는 동안 3초마다 10번까지 회차를 다시 읽고(들어옴과 같은 한도, 실패하면 멈춤), 그 전에는 「영수증이 나왔어요」 줄과 「영수증 보기」를 그리지 않는다(「약속 상세로」 하나를 a7 처럼 폭 전체 주 버튼으로). 「영수증 보기」 → `/contract/[id]/receipt/[no]`(회차 이름을 모르면 약속 상세로, `domain/repay.ts` `doneLabel`, `doneReceiptGoal`, 테스트 있음). 말풍선 큰 문장은 나눈 회차 「3만원 보냈어요!⏎2-2회차 다 갚았어요」(F6a), 나누지 않은 회차 「2회차 10만원⏎다 갚았어요」(F6g 2339:344). 갚은 뒤 약속 상세, 영수증, 문서 목록, 홈 목록 캐시를 무효화한다.
- **s3 PIN 화면 높이**: 안전 영역을 뺀 높이 900 이상은 큰 제목 + 보내는 돈 카드, 790~900 은 큰 제목과 위 제목 「도윤님께 3만원」(피그마 844 판 a1~a4, 카드 없음, 위 제목은 PR #69 코드래빗 리뷰로 피그마 「PIN 확인」과 다름), 790 아래는 큰 제목도 뺀다(대여 송금은 712 아래부터 위 제목). 「PIN을 잊었어요」는 흰 알약 버튼(2308:331). 보내는 돈 카드의 받는 사람 알약 원 글자는 부르는 이름 첫 글자(「도」). 보내는 돈 카드의 큰 금액은 줄을 바꾸지 않고 금액 글자만 줄인다(FitText).
- **약속 상세 카드(F5c, 12.20 F6a s1, F6g b2 기준)**: 막대 아래 「1회 10만원」, 「2-1회 7만원」(이번 차례는 #B7791F), 알약 옆 「4번 중 2번 냈어요」(다 낸 회차 수, 대체된 회차는 세지 않음). 갚는 날 당일은 「오늘 갚아요」 한 칸 알약과 돈 건네는 수달(`handMoney`). 연체 날짜는 막대, 「다음에 갚을 날」, 회차 원장 세 곳이 빨강이고 「지남」은 회색(F6g b2). 빌려준 사람 F5a 카드는 그대로(「17만원 받았어요」, 막대 아래 글 없음). 빌린 사람이 상세에 들어왔을 때 가장 늦게 낸 회차의 영수증 번호가 비어 있으면 3초마다 10번까지 회차를 다시 읽는다(갚기 s4 에서 온 때, `detailPoll.ts` `paidReceiptWaitId`). 번호가 오거나 한도에 닿거나 읽기가 실패하면 그 회차 기다리기를 놓아(다시 읽기가 성공해도 되살리지 않음), 같은 화면에서 이어 낸 다음 회차의 늦은 영수증도 기다린다(`receiptWaitOver`, 한 회차는 한 번만). 한도로 끝난 뒤 번호가 늦게 와도 문서 목록을 한 번 다시 읽는다(`receiptArrived`).
- 이자, 지연손해금 줄, 계좌번호, 금액 입력, 일부 납부는 없다.

### 한 번에 갚기 화면(F6b) 기준

피그마 12.20 F6b 2316:31(11번 묶음). 따로 화면을 만들지 않고 F6a 화면(같은 주소 `/contract/[id]/repay`, 같은 단계, 같은 요청번호와 결과 확인, 시도 기억)이 그린다. 살아 있는(대체되지 않은) 회차가 하나인 약속이면 한 번에 갚는 약속이다(`src/domain/contractDetail.ts` `isOneShot`, 서버 회차 목록으로 판단. 1회차를 1-1, 1-2 로 나눈 약속은 F6a 글). 빌린 사람 화면만 바뀐다(받는 사람 화면은 피그마에 없음).

- **s1 약속 상세(F5c)**: 말풍선 「오늘은 5만원⏎한 번에 갚는 날이에요」, 알약 옆 「한 번에 갚는 약속이에요」, 막대 아래 「한 번에 5만원」, 다음에 갚을 날 오른쪽 「한 번에」, 회차 원장 「한 번에 갚기」와 날짜 「12/17(목) 오늘」(이번 차례가 오늘이면 「오늘」은 F6a, F6g 원장도 같다, 12.20 F6a s1 2308:235), 버튼 「5만원 갚기」. b1 상환일 전은 버튼 흐림과 「12/17(목)부터 갚을 수 있어요」. b2 연체는 버튼이 켜지고 그 위 가운데 「지금 갚으면 연체가 풀려요. 연체 수수료는 없어요.」(서버 `payable` 일 때만, `repayLateNote`. F6g b2 에는 이 줄이 없다). 「사정 알리기」는 넣지 않는다.
- **s2**: 말풍선 「한 번에 갚기 / 유나님께 5만원⏎보낼게요」, 금액 아래 「약속한 돈을 한 번에 보내요」, 줄 「회차 | 한 번에 갚기, 12/17(목)」, 「갚은 뒤 | 약속 끝」, 파인 줄 「갚은 뒤 남을 돈 / 다 갚으면 유나님과 약속이 끝나요 | 0원」(「N번 남음」 없음). s3 PIN 카드 머리 「한 번에 갚기」.
- **s4**: 「다 갚았어요」 판 카드 줄 「유나님에게 알림을 보냈어요⏎완납 영수증이 나왔어요」, 회차 「한 번에 갚기」. 완납 전에 영수증이 먼저 나오면 둘째 줄은 「한 번에 갚기 영수증이 나왔어요」(s5 판 제목과 같은 때 바뀐다, PR #71). 두 번째 판은 「남은 돈」 대신 「약속 끝」(약속 카드 0원 남음, 채운 막대, 완납 알약, 「5만원 다 갚았어요」)과 링크 「완납 확인서는 끝난 약속에서 받을 수 있어요 ›」(→ F9e). 약속이 완납(`COMPLETED`, 서버 값)이 된 뒤에만 「약속 끝」 판과 말풍선 「5만원 다 갚았어요! / 유나님과의 약속이⏎끝났어요」를 그린다. 그 전(회차는 PAID 인데 약속이 아직 상환 중, 3초마다 10번까지 다시 읽음)에는 말풍선 「유나님과의 약속 / 5만원⏎다 갚았어요」(피그마에 없는 가안)이고 두 번째 판이 없다. 아래 버튼 흰 「홈으로」 + 주 「영수증 보기」(영수증이 없으면 「홈으로」 하나). 앱바 뒤로와 안드로이드 뒤로도 홈. iOS 밀어서 뒤로는 이 단계에서만 끈다(밀면 홈 대신 아래 약속 상세가 나와서, F1d 완료 화면과 같은 방식, PR #71 코드래빗). 완납 화면 F9c 는 거치지 않는다.
- **s5**: F6f 영수증 화면(`/contract/[id]/receipt/1`)이 갚은 사람에게 판 「완납 영수증」(약속이 완납이 된 뒤. 그 전에는 「한 번에 갚기 영수증」과 「회차 원장 보기」이고 3초마다 10번까지 약속을 다시 읽어 완납이 되면 제목과 버튼을 같이 바꾼다. 들어올 때는 캐시가 새것이어도 회차와 약속을 한 번 더 읽는다, `useInstallments` `useContract` `refetchOnMount`, PR #71 코드래빗), 큰 글 「5만원 다 갚았어요」, 회차 「한 번에 갚기」, 「갚은 뒤 남은 돈 0원 완납」으로 그린다(`receiptView` oneShot). 약속이 완납이면 오른쪽 버튼 「끝난 약속 보기」(→ F9e)와 뒤로 홈. 「PDF 저장」, 「PDF 만드는 중」, 토스트 「영수증 PDF를 열었어요」는 다른 영수증과 같다.
- **a10**: 한 번에 갚는 약속에서 갚기가 `INSTALLMENT_NOT_PAYABLE` 로 막히면 약속(API-CTR-02)을 다시 읽는다. 완납(`COMPLETED`)이면 s2 위에 「이미 다 갚은 약속이에요 / 이 약속은 이미 다 갚아서 끝났어요.⏎빠져나간 돈은 없어요.」(같은 걱정 수달, 주 「끝난 약속 보기」 → F9e, 글자 버튼 「홈으로」, 덮개와 뒤로 키도 홈). 아니면(읽기 실패 포함) F6a 와 같은 공통 알림창. 다시 읽는 동안은 숫자판 잠김 그대로다. F6a, F6g 는 바뀌지 않는다(공통 알림창).
- **a6**: 마지막 줄이 「약속은 끝나지 않고 그대로예요.」(F6b 2316:889, 둘째 줄 앞은 「들어가지 않아」). 나머지 알림창(a1~a5, a7~a9)은 F6a 와 같고 금액과 이름만 다르다.
- **F9e 로 가는 길**: s4 링크, s5 「끝난 약속 보기」, a10 「끝난 약속 보기」는 홈까지 돌아간 뒤 `/contract/[id]/done` 을 연다(`useDetailLinks.ts` `goDone`. 상세 위에 열면 뒤로 간 상세가 완납 약속을 다시 끝난 약속으로 보내 맴돌아서).

### 연체 화면(F8b, F8d) 기준

주소 `/contract/[id]/overdue`(`src/features/overdue/`, 12번 묶음). 화면 고르기는 `OverdueScreen.tsx`(약속을 읽어 빌린 사람은 F8b, 빌려준 사람은 F8d). 피그마 12.20 F8b 2342:48, F8d 2349:49. 들어오는 길은 약속 상세의 연체 타일이다(F5c 「어떻게 할까요? ›」 → F8b, F5a 「보기 ›」 → F8d. 연체 알림은 약속 상세를 연다, 12-27 팀 확인). 날짜 알림과 답은 카카오톡, 알림함, 신호를 보내지 않아(F-TR-10) 상대는 약속 상세를 열 때 이 타일로 갚을 날과 답을 본다(가장 최근 알림 하나, `overdueTile`). 그래서 두 화면의 글도 「도윤님께 알려요」 대신 「도윤님 화면에도 보여요」다. 약속 상세는 밀린 회차가 있을 때만 내역(API-TR-10)을 읽고, 화면이 다시 보일 때마다, 그리고 F5c 안의 구역(s2, s3)에서 상세로 돌아올 때 새로 읽는다. 한 번도 못 읽었으면 타일 아래 「갚을 날 알림을 불러오지 못했어요」와 「다시 불러오기」를 보이고, 읽은 값이 있으면 그대로 둔다. API 는 `src/api/repay.ts` 의 날짜 알림 보내기(API-TR-08), 답하기(API-TR-09), 내역(API-TR-10), 글과 고르기는 `src/domain/overdue.ts`(테스트 있음).

- **F8b 구역**: s1 연체 알림(알림 조각, 밀린 돈 타일, 약속 카드) → 「방법 고르기」 → s2 다섯 방법(지금 갚기, 회차 나누기 요청, 날짜 미루기 요청, 상환 일정 도우미, 갚을 날 남기기) → 「갚을 날 남기기」(12-28, 피그마는 「날짜만 알리기」) → s3(갚을 날 고르기, 사정 50자, 「도윤님께 가는 말」 미리보기) → a1 「이 날짜로 남길까요?」 → s4 알린 내용. s4 「고쳐서 다시 남기기 ›」는 적은 값 그대로 s3 으로, 다시 보내면 새 알림이 생기고 옛 알림은 남는다. 다시 열면 늘 s1 부터. 상대의 답은 약속 상세 F5c 의 연체 타일에서 본다.
- **보내는 값**: `payDate`, `reason`(선택, 50자), `message`(미리보기 글 그대로, 200자). 금액은 보내지 않고 미리보기와 알림에도 넣지 않는다. 갚을 날은 오늘부터 30일까지(가안, MISSING.md). 밀린 회차, 금액, 연체 일수, 갚을 수 있는지(`payable`)는 회차 목록(API-TR-03) 값이다.
- **밀린 회차가 여럿일 때**: 요약 글은 밀린 회차 전부(「2회차, 3회차 20만원」)를 말하고, 갚기 버튼과 「지금 갚기」 설명은 갚기 화면이 보낼 한 회차만 말한다. 갚기 화면(`domain/repay.ts` `repayEntry`)과 같은 `nextDue` 로 골라 이름, 금액, `payable` 이 같다.
- **막힘(흐리게 0.4 + 한 줄 이유)**: 「회차 나누기 요청」, 「날짜 미루기 요청」, s3 「일정 바꾸기 요청」은 b1 답을 기다리는 변경 요청(「도윤님 답을 기다리는 요청이 있어요」, 상대가 보낸 요청은 약속 상세와 같은 글), b4 변경 3번 다 씀(「이 약속은 일정을 3번 다 바꿔서 더 바꿀 수 없어요」), b3 갚기 확인 중(「확인이 끝나면 알려 드릴게요」)일 때 막는다. b3 은 피그마보다 더 막는다(명세 「갚기 확인 중에는 변경을 보내지 않음」, 12-22 총괄 결정). b3 에서는 「지금 갚기」와 아래 갚기 버튼도 흐리고, s1 에 「확인 중」 띠가 붙는다. 갚을 날 남기기는 막지 않는다.
- **b2 연체가 풀림**: 회차 목록에 `OVERDUE` 가 없으면 어느 구역에서든 b2(만세 수달, 남은 돈, 다음 회차, 「약속 상세로」). 말풍선은 밀린 회차를 실제로 갚았을(`PAID`) 때만 「2회차를 갚아서 연체가 풀렸어요」, 새 일정 적용 등으로 풀리면 「연체가 풀려서 더 알릴 게 없어요」(가안, MISSING.md). 보내는 중 `INVALID_STATE`(409, 옛 이름 `NOT_OVERDUE`)면 새로 읽어 b2 로, 새로 읽어도 아직 밀린 회차가 보이면 공통 알림창 「지금은 남길 수 없어요」 + 서버 안내 글.
- **보내기 잠금과 결과 모름**(`hooks/useNotifySend.ts`): 누르는 동안 「남기기」가 처리 중이고 한 번만 보낸다. 보내기 전에 늘 내역(API-TR-10)을 읽고, 못 읽으면 보내지 않고 a2. 보낼 때 그 시도의 보내기 전 알림 번호와 보낸 값을 기억하고, 연결 끊김, 시간 초과, 429, 5xx 처럼 결과를 모르면 내역에서 보내기 전에 없던 같은 날짜와 말의 알림을 찾아 있으면 s4. 없거나 못 읽으면 a2 「남기지 못했어요」. 다시 보낼 때는 POST 보다 먼저 내역을 읽어 기억한 값으로 다시 찾는다: 내역을 못 읽으면 보내지 않고, 찾았고 지금 보내려는 값(날짜, 사정, 보낼 말)과 같으면 s4, 값을 고쳤거나 내역에 없으면 새로 보낸다(앞 알림은 남음). 기억은 화면을 나갔다 들어와도 남게 계정과 약속별로 앱 메모리(`src/store/overdueNoteAttempts.ts`)에만 두고, 보냈거나 확실히 거절되면 지운다. 다른 계정에는 보이지 않고, 앱을 끄면 사라진다. 내 정보를 못 읽었으면 남기기를 막지 않고 그 화면 안에서만 기억한다. TR-08 에 요청번호가 없어 앱이 이렇게 막는다(MISSING.md). 그 밖의 거절은 공통 알림창 「지금은 남길 수 없어요」 + 서버 안내 글.
- **F8d 구역**: 내역의 가장 최근 알림에 답한다. s1(알림 조각, 「하린님이 보낸 말」, 원래 → 알린 것 비교 타일, 금액 「10만원 그대로」, 「날짜만 남긴 거라 약속 조건과 연체는 그대로예요」) → 「알겠어요」 → s2 / 「거절하기」 → a1 「거절할까요?」 → s3. 답해도 약속 조건과 연체는 바뀌지 않는다. a2 답 보내기 실패는 고른 답을 그대로 「다시 보내기」. 결과를 모르면 내역에서 그 알림에 고른 답이 이미 있는지 먼저 본다. 확인하지 못한 채 다시 누르면 POST 보다 먼저 내역을 읽는다: 같은 답이 있으면 끝(s2, s3), 못 읽으면 보내지 않고 a2 그대로, 다른 답이 있으면 b2, 답이 없을 때만 다시 보낸다. a2 가 떠 있는 동안 새로 읽은 내역에 그 알림의 답이 보이면 창을 닫고, 고른 답이면 s2, s3, 다른 답이면 b2 로 간다(답이 없으면 a2 그대로). `INVALID_STATE`(409, 옛 이름 `ALREADY_ANSWERED`)면 내역부터 읽어 같은 답이 있으면 s2, s3, 다른 답이면 b2, 답이 없거나 못 읽으면 공통 알림창 「지금은 답할 수 없어요」 + 서버 안내 글을 띄우고 회차와 약속을 새로 읽는다(그 사이 받은 회차면 뒤가 b3). 보내는 동안에는 앱바 뒤로와 하드웨어 뒤로를 받지 않는다. a1 이 떠 있는 동안 새 알림이 오거나, 그 알림에 이미 답했거나(b2), 회차를 받으면(b3) 보내지 않고 창을 닫는다.
- **F8d 상태**: b1 다시 알림(「새로 알린 날」 큰 날짜 + 흐린 「지난 알림」 줄, 칩 「다시 알렸어요」), b2 이미 답함(답 버튼 대신 회색 줄 「3/1에 「알겠어요」로 답했어요」 + 「약속 보기」), b3 그 사이 받음(알림의 회차가 회차 목록에서 모두 `PAID` 면 「받았어요」 띠, 답 버튼 흐리게 + 「이미 받은 회차라 답하지 않아도 돼요」. 기준은 명세에 없어 MISSING.md). 받은 알림이 없으면(피그마에 없음) 말풍선과 「약속 보기」만.
- **불러오기**: 불러오는 중은 약속 상세 빈 틀, a3 불러오지 못함은 `DetailFallback`(「약속을 불러오지 못했어요」, 다시 불러오기 / 홈으로). 화면이 다시 보이면 상세, 회차, 내역을 새로 읽는다. 실시간 소식이 와도 다시 읽는다(「실시간 연결」).
- **도우미 배지**: s2 「상환 일정 도우미」 배지는 「AI 도우미」(12-22 결정). F5c, F8b, F5d 가 같은 글을 쓴다.
- 이자, 지연손해금, 법적 절차, 재촉, 금액 입력, 일부 납부는 없다.

개발 모드 목업 주소(`?devState=` 값, 시험에서는 `src/api/mock/fixtures/overdue.ts` 상황을 바로 바꿈):

| 화면 | 주소 | 값 |
| --- | --- | --- |
| F8b(이하린, 2회차 10만원 2/28 연체 1일, 오늘 3/1) | `/contract/1049/overdue` | 없음 s1, `s2`, `s3`, `a2` 보내기 한 번 끊김, `a2-lost` 저장은 됐는데 응답과 확인 읽기를 잃음(다시 누르면 내역에서 찾아 s4), `a3` 불러오지 못함, `b1` 답 기다리는 요청, `b2` 연체가 풀림, `b3` 갚기 확인 중, `b4` 변경 3번 다 씀 |
| F8d(박도윤, 같은 약속의 빌려준 쪽) | `/contract/1061/overdue` | 없음 s1, `a2` 답 한 번 끊김, `a2-lost` 답은 저장됐는데 응답과 확인 읽기를 잃음(a2 가 잠깐 뜬 뒤, 새로 읽은 내역에서 답을 찾아 저절로 s2, s3), `a3` 불러오지 못함, `b1` 다시 알림, `b2` 알겠어요로 답함, `b2-declined` 거절로 답함, `b3` 그 사이 받음, `empty` 받은 알림 없음 |

1049 는 갚기 F6g b2 이야기 약속과 같은 약속이라 「지금 갚기」로 실제 목업 갚기까지 이어진다. 1061 은 같은 회차(4901~4903)를 빌려준 쪽에서 보여서, F8b 에서 갚거나 알리면 F8d 에 바로 보인다. 다만 상황(`devState`)이 바뀌면 알림 목록이 처음으로 돌아간다: 1049 `a2-lost` 로 알린 뒤 1061 을 기본 주소로 열면 안 보이고, 기본 주소끼리는 이어진다. a1 은 정상 흐름에서 열린다(F8b s3 「3/5에 갚겠다고 남기기」, F8d 「거절하기」).

### 도우미 화면(F5d) 기준

주소 `/(tabs)/helper`(`src/features/helper/borrower/F5dHelper/`, 15번 묶음), 피그마 12.22 F5d 2444:71. API 는 `src/api/assistant.ts`(API-AI-03~08)와 `src/api/change.ts`(보내기 API-CTR-29, 34, 거두기 30, 35, 이력 33, 묶음 37), 화면 고르기와 글은 `src/domain/helper.ts`.

- **화면 고르기**: 앱은 단계를 기억하지 않고 마지막 실행(API-AI-03)으로 고른다(`helperView`). 위에서부터: 꺼짐 b1 → 빌린 약속 없음 b3 → 만드는 중 s2 → 질문 s3(둘째 질문 b12) → 요청안 s4(약속이 두 개 이상이면 7j, 일부 못 읽음 b5, 자동 확인 안 됨 b6, 거절 뒤 다시 짠 안 b11) → 보냄 s5(묶음이면 7k, 상대가 수락 b8) → 거절 b7(묶음이면 먼저 7l) → 실패 s1 + a1(같은 실행으로 한 번만, `src/store/helperSeen.ts`. 다시 부탁이나 다시 만들기가 실패했으면 앞의 요청안이나 b7 이 그대로 있고 그 위에 a1) → 모자라지 않음 b2 → s1(고를 약속 없음 b4, 연체 b13).
- **서버가 정하는 것**: 새 일정, 보낼 말, 자동 확인 셋(합계, 마지막 날, 낼 수 있음), 고를 수 있는지, 남은 횟수. 앱은 받은 값을 그대로 보이고, 보낼 때도 요청안의 `after` 를 고치지 않고 그대로 보낸다. 없는 값은 지어내지 않고 그 줄을 뺀다.
- **보낸 뒤(s5, b8)**: 회차와 말은 요청안이 아니라 실제로 보낸 것(약속 상세 `pendingChange`)에서 그린다(`sentItem`). 「다른 안」을 보냈으면 요청안과 다르다. 약속 상세를 못 읽었으면 보내기 응답을 쓰고, 그것도 없으면 요청안으로 채우지 않고 「불러오는 중이에요」로 둔다. 두 장짜리 요청안에서 한 장짜리 「다른 안」을 보냈으면 보낸 약속만 보이고, 거절된 뒤 고르기에서도 그 약속만 체크한다(`onlySent`). 거두기는 「요청 취소하기」를 누를 때 보던 요청 번호(묶음은 묶음 번호)로만 한다. 다시 읽은 요청의 번호가 다르면 거두지 않고 화면을 새로 맞춘다. 거두려는 사이 기한이 지났으면 a5 없이 다시 읽어 b7 이 말해 준다.
- **보냄이 늦게 닿을 때**: 요청은 바로 만들어지지만 요청안의 `SENT` 는 조금 뒤에 온다. 그사이 서버가 `READY` 를 줘도, 보내기 응답을 받았거나 약속 상세에 이 안이 열려 있으면(`sentOpen`) 보냄으로 보고 s5, 7k 를 지키며 5초마다 읽는다(`useHelperData` `ahead`, `withSent`). 그 요청이 약속 상세에서 사라지면 거둔 것인지 답이 온 것인지 상세로는 모른다. 바로 s4, 7j 로 돌아가면 이미 답이 온 안을 또 보낼 수 있어, 보던 화면을 그대로 두고 어떻게 끝났는지 그 번호로 읽는다(약속 하나는 변경 이력 API-CTR-33, 묶음은 묶음 상태 API-CTR-37). 거뒀으면 바로 풀려 s4, 7j(여기서 거둔 것은 읽지 않고도 안다). 거절이나 기한 지남이면 묶음은 바로 7l, 약속 하나는 s5 에서 기다리다 서버가 `REJECTED` 를 주면 b7. 새 일정이 됐으면 바로 s1. 7l 과 s1 은 서버 소식이 올 때까지 지키고, 약속 하나의 거절과 기한 지남, 그리고 무엇인지 못 읽은 것은 60초(`LATE_NEWS_MS`)를 기다려도 소식이 없으면 풀고 다시 읽기를 멈춘다(`SENT` 면 답을 기다리느라 계속 읽는다). 60초는 앱 안에서 이 화면이 앞에 있는 동안 센다(다른 화면에 가면 멈추고 돌아오면 처음부터). 휴대폰을 잠그거나 다른 앱을 본 시간은 들어갈 수 있다. 앱을 켰을 때 이미 요청이 끝나 상세에 없는데 요청안이 `READY` 면 보냈던 것인지 알 수 없어 서버 값대로 s4, 7j 다. 앱을 켰을 때 묶음 약속 가운데 하나라도 상세를 못 읽으면 다 확인하지 못해 7j 가 뜬다. 보내기를 눌러도 이미 열린 요청이면 더 보내지지 않고 7k 로 간다(목업에서 확인). `SENT` 나 그 뒤 상태가 오면 서버 값이다. 다만 `SENT` 여도 약속 하나의 상세에 열린 요청이 없으면 위와 같이 보던 화면을 지켜, 소식이 `READY` → `SENT` → 끝난 상태로 차례로 와도 화면이 뒤로 가지 않는다.
- **같이 바꾸는 약속**: `items[].checked` 가 `false` 인 약속은 7j 카드에 「체크 안 한 약속」과 그 이유(`why`)를 보인다. 다시 만들기와 체크 기억에는 내가 고른 약속만 넣는다(`myPicks`).
- **끝난 요청(b7)**: 거절이 아니라 `EXPIRED` 면 변경 이력(API-CTR-33)에서 내가 도우미로 보내 끝난 요청을 찾아(`endedRequest`) `endReason` 셋마다 글이 다르다(`rejectionView`). 날짜와 결과(`lastRejection.answer`)가 모두 같은 요청이 없으면 다른 요청일 수 있어 그 이유와 기한을 쓰지 않고 `answer` 로 거절인지 기한 지남인지만 말한다(`answer` 도 없으면 이유 글이 있을 때만 거절). 거절 이유는 글이 먼저, 없으면 이력의 이유 칩 글. 모르면 상대 탓으로 말하지 않는다.
- **고르기 줄(s1, b4)**: 서버 `statusLine` 은 연체나 모자람일 때만 오고 아니면 `null` 이라 앱이 채운다(`pickRow`). 고를 수 없으면 그 까닭이 먼저다: `pendingChangeStatus` `PENDING` 「답 기다림」, `ACCEPTED` 「서명 기다림」, 변경을 다 썼으면 「3번 바꿈」(`pendingChangeStatus` 가 `null` 인데 고를 수 없으면 이것뿐이다. 몇 번인지 모르면 「다 바꿈」). 돈 형편은 연체가 모자람보다 먼저고 서버 글 그대로, 모자람은 서버가 「28,000원 모자람」처럼 주기도 해 앱이 `shortfall.lacking` 으로 「2만 8천원 모자람」을 만든다. 모자란 약속이면 카드, 타일, 줄, 만드는 중(s2)이 모두 `shortfall.date` 날의 회차를 말한다(`turnOf`). 그날의 회차를 하나로 못 찾으면 날짜만. 타일 아래 줄(`shortfall.balance`)은 `shortfall.date` 가 오늘보다 뒤면 「2/28에 있을 돈」, 오늘이거나 지났으면 「지금 있는 돈」이다. 연체 카드에서도 이 날로 정하고, `balance` 가 없으면 줄이 없다(12-30 결정).
- **남은 횟수**: 「변경 N번 남음」은 약속 상세 `changeLimits` 로만 말한다(s2, s4, 7j). `draft.changeRequestsLeft` 는 요청 횟수라 쓰지 않는다.
- **질문(s3, b12)**: 모양은 `question.topic` 으로 고른다(`questionView`). `SHARE_DELAY` 면 들어온 돈 칸과 「이 답 기억하기」가 없고 다른 약속 줄이 있다. 「첫 번째 답」 칸은 서버가 앞 답을 줄 때만.
- **동의 버전**: 켤 때 보내는 `consentVersion` 은 `src/domain/helper.ts` `ASSISTANT_CONSENT_VERSION`(지금 `v1`, 20자까지). 켜기 동의 문구(`HelperConsent`, `B1Consent`)를 바꾸면 `v2` 로 올린다.
- **읽기 실패**: 한 번 그린 뒤에는 약속 하나를 계속 못 읽어도 불러오는 중으로 돌아가지 않는다(`isFetched` 기준). 체크와 고른 답이 남아야 한다.
- **머리**: 수달 칸은 포즈마다 피그마 칸(140x140, 140x135, 만세 150x140)에 맞추고 판이 앞에서 아래를 가린다. 말풍선과 판 윗선 자리는 모든 화면이 같다(`parts/HelperFrame.tsx`).
- **보내기**: 사람이 누를 때만 나간다. 변경 요청에는 요청번호가 없어 결과를 모르면 마지막 실행과 약속 상세를 먼저 읽는다. 보낸 것이 확인되면 s5, 아니면 a11(보내기 글 `a11-send`). 보낸 것인지는 날짜와 금액이 보낸 안과 같은지로 본다(`sendResult`). 그래서 거둔 요청은 약속 상세 캐시에서 바로 지워, 다시 읽기가 실패하거나 늦어도 옛 요청을 보고 갔다고 하지 않는다. 다른 요청이 열려 있으면 a7. 「다시 해 보기」도 읽기부터 하고, 못 읽으면 보내지 않는다. `SCHEDULE_INVALID` 면 회차를 다시 읽어 남은 돈이 요청안의 앞 합계와 다르면 a9, 같으면 그 안만 막고, 못 읽으면 a11. 보내기와 다시 부탁의 `INVALID_STATE` 는 연결 문제가 아니라 a11 대신 다시 읽어 화면을 고르고 토스트 「그사이 내용이 바뀌었어요」를 띄운다(이미 보낸 요청안이면 s5). 여러 장 가운데 한 약속이 변경 3번을 다 써 막히면(a6) 요청안은 통째로만 버릴 수 있어(API-AI-06) 「확인」 뒤 고르기에서 나머지 약속만 체크해 둔다. 만들기와 다시 부탁은 `Idempotency-Key` 가 있어 같은 번호, 같은 본문으로만 다시 보낸다.
- **다시 읽기**: 만드는 동안 2초, 답 기다리는 동안과 보냈는지 모르는 동안은 다른 기다림 화면과 같은 간격(`helperPollMs`, 5초). 모르던 요청이 보이면 저절로 s5 로 바뀐다. 화면이 보일 때만. 변경 요청 소식이 오면 바로 다시 읽는다(「실시간 연결」). 도우미가 안을 다 만든 것은 소식으로 오지 않는다(카카오톡과 알림함만).
- **들어온 약속**: 주소 `contractId` 는 고르기에서 미리 체크할 약속, `from=overdue`(연체 화면)와 `from=inbox`(알림함, 약속 번호가 없어도 됨)는 「닫기」가 돌아갈 곳. 도우미도 알림함도 하단 탭 묶음이라 돌아간 알림함은 칩이 처음부터다. 손으로 고르기 전에는 새로 읽은 값을 따라 체크하고, 고른 뒤에는 그대로 둔다. 한 번 읽고 주소에서 지우고, 하단 탭을 다시 누르면 처음처럼(체크 없음, 「닫기」는 홈).
- **작은 화면, 큰 글씨**: 화면 높이를 글자 배율로 나눈 값이 700 보다 작으면 아래 버튼을 고정하지 않고 내용 끝에 둔다(버튼이 화면을 가리지 않게).
- **요청안 위 노란 안내(`warningView`, s4 와 7j)**: 들어줄 수 없는 부탁(`REVISE_DECLINED`, 앞의 요청안이 그대로 남음), 못 불러온 약속(b5), 낼 수 있는지 확인하지 못함(`INCOME_UNKNOWN`). 같이 오면 이 순서로 첫째가 제목이고 나머지는 줄로 잇는다. `INCOME_UNKNOWN` 이면 `checks.payable` 이 `true` 여도 확인 줄은 「갚는 날 낼 수 있는지 확인하지 못했어요」(빈 원)이고 보내기는 막지 않는다. `false` 면 `false` 가 먼저다. 뜻을 모르는 `code` 는 말하지 않는다. 목업은 다시 부탁하는 말에 「줄여」나 「빼」를 넣으면 나온다.
- **새로 지음(피그마에 없음)**: 들어줄 수 없는 부탁 안내 두 줄, 낼 수 있는지 확인하지 못한 안내와 확인 줄, 「다 바꿈」, 보내기 결과를 모를 때의 a11 글, 7j 에서 이름을 넣은 a6 제목, s3 「직접 쓸게요」 칩(서버 칩에 없으면 앱이 끝에 붙임, `answerChips`, b12 도 같다)과 그 입력칸(칩 아래 `Field`, 200자), 「도우미에게 다시 부탁하기」 창(아래에서 올라오는 창, 여러 줄 `Field`, 200자). 디자인이 나오면 바꾼다.
- 답, 부탁 글, 거래 날짜, 금액은 로그와 저장소에 남기지 않는다. 다른 계정으로 바뀐 뒤 온 결과는 화면과 캐시를 바꾸지 않는다.

개발 모드 목업 주소: `/(tabs)/helper?devState=값`(목업은 `src/api/mock/fixtures/helper.ts`). 이하린이 박도윤(1071, 30만원 3회)과 정유나(1072)에게 빌린 이야기, 오늘 2027-02-21, 있는 돈 7만 2천원. 값이 없으면 하던 이야기를 이어 가고, `s1` 이면 처음부터다.

| 값 | 여는 것 |
| --- | --- |
| `s1` | 처음(약속 고르기). 여기서 s5 와 취소까지 실제로 이어진다. 두 약속을 고르면 둘째 질문과 요청안 두 장(7j → 7k) |
| `s1-fine` | 유나님만 골라 만들면 만드는 중 없이 바로 끝남(「지금 일정으로 갚을 수 있어요」) |
| `s2`(멈춘 채), `s3`, `s4`, `s5` | 그 구역 |
| `a1`, `a1-revise`, `a1-again` | 요청안을 만들지 못함, 요청안에서 다시 부탁하면 한 번 실패, 거절 뒤 다시 만들면 한 번 실패 |
| `a2`, `a4` | 멈춘 s2(「그만두기」를 누르면 a2), s5(「요청 취소하기」를 누르면 a4) |
| `a3` | 「요청안 만들어 줘요」를 누르면 이미 만드는 중 |
| `a5`, `a5-expired` | s5 에서 취소하면 상대가 먼저 답함, 그사이 답 기한이 지남 |
| `a6`~`a12` | s4 에서 보내면 그 알림창: 변경 3번 다 씀, 답 기다리는 요청 있음, 갚기 확인 중, 남은 돈 바뀜, 거절된 것과 같은 안, 연결 끊김(보내지지 않음), 요청 3번 다 씀 |
| `a11-lost` | 보내기는 저장됐는데 응답을 잃음(읽어서 확인하고 s5 로) |
| `b1`~`b6` | 켜기 동의, 모자라지 않음, 빌린 약속 없음, 고를 약속 없음, 일부 못 읽음, 보낼 수 없는 안 |
| `b5-income`, `7j-income` | 낼 수 있는지 확인하지 못한 안(s4, 7j) |
| `b6-invalid` | s4 에서 보내면 서버가 그 안만 막음(다른 안은 보낼 수 있음) |
| `b7`, `b7-expired`, `b7-sign`, `b7-changed`, `b7-ended` | 거절된 뒤, 24시간 안에 답하지 않은 뒤, 서명 기한이 지난 뒤, 남은 돈이 바뀐 뒤, 끝난 이유를 모를 때 |
| `b8`, `b8-wait` | 상대가 수락해 서명할 차례, 수락했지만 아직 상대 서명 전 |
| `b11`, `b12`, `b13` | 거절 뒤 다시 짠 안, 둘째 질문, 연체 중(1049 이야기, 오늘 3/1) |
| `7j`, `7j-added`, `7j-one`, `7j-short`, `7j-warning`, `7j-again` | 두 약속의 안(「다른 안」은 도윤님 한 장), 고르지 않은 약속이 같이 바뀜, 요청안은 한 장이고 「다른 안」이 두 장, 낼 돈이 모자란 안, 못 불러온 약속 있음, 거절 뒤 다시 짠 안 |
| `7j-a1`~`7j-a5`, `7j-limit`, `7j-lost` | 7j 에서 보내면 그 알림창, 정유나가 변경 3번을 다 씀(a6 글), 저장은 됐는데 응답을 잃음(읽어서 확인하고 7k 로). a6, a7 은 7j 에서 바로 열린다 |
| `7k`, `7k-one`, `7k-wait-sign`, `7k-all` | 두 분 기다림, 도윤님만 수락, 두 분 수락했지만 유나님 서명 전, 내 서명만 남음 |
| `7k-sign-one` | 내가 한 장만 서명함(「1 / 2장 서명」). 나머지 `7k-sign-…` 는 아래 「묶음 서명 기준」 |
| `7k-a3`, `7k-a4`, `7k-live` | 서명하러 가면 a3, 6초 뒤 남은 돈이 바뀌어 a4, 보는 동안 수락 8초, 수락 취소 20초, 두 분 수락 32초(토스트) |
| `7l`, `7l-noreason`, `7l-expired`, `7l-sign`, `7l-changed` | 거절(이유 있음, 없음), 답 기한 지남, 서명 기한 지남, 남은 돈이 바뀜 |

### 묶음 조정(7j, 7k, 7l) 기준

주소 `/(tabs)/helper` 그대로(17번 묶음), 피그마 12.16 7j 1258:43296, 7k 1258:43809, 7l 1258:44258. API 는 F5d 와 같다. 화면 고르기는 `helperView`, 글과 상태는 `src/domain/helperBundle.ts`.

- **언제**: 요청안이나 「다른 안」 가운데 약속이 두 개 이상인 것이 있으면 7j. 두 개 이상을 보냈으면 7k, 거절이나 기한 때문에 끝났으면 7l, 내가 거뒀으면 다시 7j. 7j 에서 약속 하나짜리 안을 고르면 카드도 글도 한 분에 맞추고, API-CTR-29 로 보낸 뒤 F5d s5 로 간다. 세 분 이상도 같은 화면이다.
- **틀**: 앱바(뒤로 + 「상환 일정 도우미」)가 있고 하단 탭은 없다. 주소로는 알 수 없어 화면이 보이는 동안만 `useHideTabBar()`(`src/ui/tabBarHidden.ts`)로 숨긴다. 다른 탭으로 가거나 F5d 화면으로 바뀌면 저절로 다시 보인다.
- **보낼 말**: 「이 말로 저장」을 눌러야 바뀌고 100자까지. 빈칸뿐이면 빈 글로 저장해 말 없이 보낸다. 고른 안과 고친 말은 화면 기억에만 두고(저장소, 기록에 안 남김) 보냈다가 취소해 돌아와도 남는다. 요청안이 바뀌면 버린다.
- **보내기 막힘**: 서버 오류를 F5d 와 같은 표(`helperOutcome`)로 고른 뒤 7j 알림창으로 바꾼다(`bundleSendDialog`): `REPAYMENT_IN_PROGRESS` a1, `CHANGE_ALREADY_OPEN` a2(약속들을 새로 읽어 열린 요청이 바로 이 안이면 알림창 없이 7k. 상대가 보낸 요청이면 「도윤님이 보낸 요청이」와 「받은 요청 보기」, 누가 보냈는지 모르면 피그마 글), `SCHEDULE_INVALID` a3(남은 돈이 바뀌었으면 F5d a9), `REQUEST_LIMIT_EXCEEDED` a4, 보내지지 않은 것이 확실한 실패 a5. 나머지는 F5d 알림창. 갔는지 모르면 a5 의 「아직 안 갔어요」가 아니라 `a11-send` 를 띄우고 읽기부터 한다.
- **7k**: 답 상태와 기한은 묶음(API-CTR-37), 회차와 말은 약속 상세의 열린 요청. 못 읽은 약속은 요청안으로 채우지 않는다. 보는 사이 403, 404 가 와도 못 읽은 것과 같이 묶음이면 a11, 약속이면 그 자리만 비우고, 새로 읽힐 때까지 앞 내용을 되살리지 않는다(`useSeenRead`). 서명까지 했다는 말은 `signed` 가 참일 때만 한다. 모두 수락하고 상대 서명도 모두 끝났고 내가 서명할 장이 하나라도 남았으면 s3(`src/domain/bundleSign.ts` `batchSignStage`). 「1 / 2장 서명」은 실제로 내가 서명한 수이고, 서명한 장의 내 칸은 「서명」, 버튼은 남은 장 수로 말한다. 나까지 모두 서명해 바뀌는 중이면 말풍선은 「서명을 기다려요」 대신 「새 일정으로 바꾸고 있어요」이고, 아직 모르면 「최신 내용을 확인하고 있어요」다.
- **서명 버튼**: 잠근 것이 없다. 약속 하나(F5d b8)는 7a(`/contract/[id]/change`), 묶음(7k s3)은 묶음 서명(`/change-batch/[batchId]/sign`, 27번)으로 간다. b8 에는 화면이 없던 때의 잠금 스위치(`src/domain/helper.ts` `signScreens.paper`)가 켜진 채 남아 있다. 「나중에 하기」와 「요청 취소하기」는 그대로 눌린다.
- **취소(API-CTR-35)**: 수락한 분이 없으면 a1, 일부면 a2, 모두면 a6. 묻는 사이 답이 오면 글도 바뀐다. 이미 끝난 묶음이면 말없이 그 상태의 화면으로, 결과를 모르면 묶음을 읽어 보고 정한다. 결과를 모른 뒤 다시 눌렀는데 이미 거둬져 있으면 「요청을 취소했어요」를 띄우고 7j 로. 거둔 묶음은 약속 상세 캐시에서도 지워, 다시 읽기가 실패하거나 늦어도 그 뒤 한 분께만 보내면 F5d s5 로 간다.
- **토스트**: 보냄, 취소, 보는 동안 새로 온 수락과 수락 취소만. 한 번 읽은 사이 둘 다 있으면 토스트 하나에 큰 글은 수락, 작은 글은 수락 취소. 처음 열 때와 다른 화면에 다녀온 사이 온 답은 토스트하지 않는다(`useBatchNews`). 5초마다, 실시간 소식(RT-15)이 오면 바로 읽은 값으로 안다.
- **a4**: 7k 를 보는 동안 남은 돈이 바뀌어 끝났을 때만 띄우고, 닫으면 7l. 나갔다 왔으면 돌아온 뒤 새로 읽은 묶음이 열려 있을 때부터 다시 보는 것으로 치므로(`batchFresh`), 없는 사이 끝난 것은 바로 7l.
- **회차가 둘 이상 바뀌는 안**: 7j 제목은 「일정을 바꿔요」로 두고 바뀐 줄을 모두 보인다. 7k 는 원래 회차마다 칸을 나눠 거기서 나온 새 줄만 밑에 두고(회차 이름으로 짝을 안다, `src/api/MISSING.md`), 7l 은 바뀔 뻔한 회차마다 「그대로」.
- **보냄인데 열린 요청이 없음**: 앱을 새로 켠 사이 묶음이 끝났는데 요청안이 아직 `SENT` 인 경우다. 방금 보내 아직 안 보이는 것일 수 있어 한 번 더 모두 새로 읽고(그동안 불러오는 중), 그래도 없으면 이력을 새로 읽어(캐시에 남은 앞 이력으로 정하지 않는다) 끝난 묶음을 찾아 7l, 없으면 s1. 마지막 실행, 약속 상세, 이력 가운데 하나라도 새로 읽지 못하면 정하지 않고 a11, 다시 읽히면 7l 이나 s1.
- **보냄인데 묶음은 이미 끝남**: 7k 에서 묶음(API-CTR-37)이 `CANCELLED` 인 것을 요청안보다 먼저 알았으면 기다리지 않고 바로 7l(남은 돈이 바뀐 것이면 위의 a4 먼저). 「도우미에서 다시 짜기」를 누르면 요청안이 아직 `SENT` 여도 s1, `REJECTED` 로 바뀌면 b7. 까닭이 `WITHDRAWN` 이면 요청안이 `READY` 로 돌아와 7j 가 되기를 기다리되, 한 번 모두 새로 읽어도 `SENT` 면 s1(그 뒤 `READY` 가 되면 7j), 새로 읽지 못하면 정하지 않고 a11. 묶음이 `CONFIRMED`(모두 서명해 바뀜)면 요청안이 `DONE` 으로 바뀌기를 기다리지 않고 `DONE` 일 때와 같은 s1 로 가고, 마지막 실행과 약속을 한 번 새로 읽는다(확정 화면은 피그마에 없음).
- **7l**: 까닭은 묶음의 `endReason`, 거절 이유 칩과 바꾸기 전 회차는 변경 이력(API-CTR-33). 이력을 못 읽었으면 지금 회차로 대신하지 않고 회차 줄을 비운다(끝난 뒤 따로 바꾼 약속일 수 있음). 못 읽은 줄은 그리지 않고, 묶음을 못 읽으면 b7. 「도우미에서 다시 짜기」를 누른 묶음은 앱을 끄기 전까지 다시 7l 로 보이지 않는다(`src/store/helperSeen.ts` `endedBatchId`).
- **새로 지음(피그마에 없음)**: 상대가 보낸 요청일 때의 a2 글과 버튼, 날짜 미루기 안의 제목(「2월 28일 10만원을 3월 5일로 미뤄요」), 한 분, 세 분일 때의 글, 막힌 안과 거절 뒤 말풍선, 7k 「서명을 기다려요」, 7l 「요청이 끝났어요」(까닭을 모를 때), 안 되는 자동 확인 칩, 빈 말 칸 안내 「말 없이 보내도 돼요」. 디자인이 나오면 바꾼다.

### 갚는 중 변경(7a~7f, 7h, 7p) 기준

피그마 12.16 7a 1258:9906, 7b 1258:11076, 7c 1258:11467, 7e 1946:52 와 7d, 7f, 7h. 보내는 쪽은 `/contract/[id]/change`(`change/borrower/SendChangeRoute.tsx`), 받는 쪽은 `/contract/[id]/change/review`(`change/shared/ReceivedChangeRoute.tsx`). API-CTR-02, 22, 29~33, API-DOC-01, 02. 셈과 글은 `src/domain/changeRequest.ts`, 답과 서명의 갈래는 7m 과 같은 `src/domain/bundleReceived.ts`.

- **보내는 쪽 갈래**: 약속, 회차, 이력을 새로 읽은 뒤에 고른다. 내가 보낸 단일 요청이 열려 있으면 답 기다림(7a s3)이나 서명(s4), 묶음이면 도우미(7k), 마지막 요청이 거절됐고 변경이 아직 열려 있으면 7c, 그 밖에는 고치기(s1). 주소 값 `requestId` 를 주면 끝난 변경의 거절 이유도 연다. `requestId` 가 새 일정이 된 내 요청이면 그 뒤에 보낸 요청이 열려 있거나 다 갚은 약속이어도 7d 다(열린 요청의 번호가 아니면 이력을 읽은 뒤에 고른다). 갚는 중이 아니면 약속 상세. 빌려준 사람도 같은 규칙이고 화면만 다르다: 고치기는 7f, 보낸 뒤와 거절 결과는 7p.
- **고치기**: 안 끝난 회차 하나를 골라 둘로 나누거나 날짜를 미룬다. 처음 값은 똑같이 둘, 새 날짜는 한 주 뒤(가안). 앞 조각의 금액을 고치면 뒤 조각이 나머지가 된다. 앞당길 수 없고(이미 지난 회차는 오늘부터), 합계가 다르거나 회차가 1,000만 원을 넘으면 다음으로 갈 수 없다. 새 날짜는 모두 다음 안 끝난 회차보다 앞이어야 하고 같은 날도 안 된다(`nextDueOf`, 날짜 고르기의 마지막 날도 같음). 확인 화면에서 자정을 넘겨 날짜가 안 맞게 되면(누른 순간의 날짜로 봄) 보내지 않고 고치기로 돌려보내 「날짜를 다시 골라 주세요」를 보인다. 다음 회차가 없으면 끝을 두지 않는다. 한 주 뒤가 다음 회차를 넘으면 그 전날을 처음 값으로 두고, 이미 나눈 회차처럼 다음 회차와 붙어 고를 날이 없으면 그 방법의 탭을 끄고 까닭을 적는다. 보낼 때는 안 끝난 회차 전부를 `newSchedule` 로 보낸다. 그사이 회차가 바뀌면 고치던 안을 버리고 지금 일정에서 다시 시작하고, 모두 갚았으면 「바꿀 회차가 없어요」로 알리고 약속 상세로.
- **다시 제안**: 7c 에서 가면 거절된 안을 채운다. 이번 변경에서 거절된 내 안과 같으면 「거절된 안과 같아요」와 「다시 고치기」만 둔다. 상대가 보낸 안을 내가 거절한 뒤 보내면 새 변경이라, 상대의 안과 같아도 막지 않고 버튼에 「(2/3)」도 붙이지 않는다(API-CTR-29). 다시 제안 기한(`reproposeUntil`)이 지났거나 요청 3번을 다 썼으면 a1, a2 로 알린다. 「닫기」면 거절 이유가 보이는 화면에 남고 다시 제안 버튼만 꺼져 있다. 7c 를 보는 사이 이력을 다시 읽어 변경이 끝났거나, 다시 제안을 고치는 사이 기한이 지나도 보내지 않고 같은 글로 알린다. 변경이 `OPEN` 이 아니면 `reproposeUntil` 이 null 이어도 막는다: 그 변경의 마지막 요청이고 뒤에 다른 변경이 없으면 a1, 그 밖에는 까닭 없이 「다시 제안할 수 없어요」. 요청 뒤 일정이 달라졌으면 지금 회차를 「지금 일정」으로, 거절된 안은 「요청을 보낼 때의 일정」으로 따로 보인다. 7b 거절 화면은 요청이 남았고 원래 상환일 전날까지일 때만 「고쳐서 다시 보낼 수 있어요」라고 한다. 「지금 일정대로 갚기」는 서버에 보내는 것이 없다.
- **보내기**: 보내기, 거두기, 수락, 거절, 서명은 요청번호가 없어 저절로 다시 보내지 않는다. 결과를 모르면 약속을 먼저 읽어, 같은 일정의 요청이 저장돼 있으면 그 화면으로, 없으면 「아직 확인하지 못했어요」로 알리고 다시 누를 수 있다. 약속도 못 읽었으면 버튼을 막고 「불러오지 못했어요」. 503(`UPSTREAM_UNAVAILABLE`)도 갚기(#112)처럼 결과 모름이다. 서명의 503 은 7m 과 같이 약속을 다시 읽어 아직 서명 전이면 「서명이 아직 저장되지 않았어요」를 띄운다. 「다시 시도」는 먼저 약속을 읽고, 저장되지 않았을 때만 같은 인증으로 보낸다. a2 「보내지 못했어요」는 앱이 요청을 보내지 못한 때(`NOT_SENT_CODES`)만 띄운다. 7m 의 503 은 전처럼 서버 글이다.
- **볼 수 없음**: 보는 사이 403, 404 가 오면 약속 내용을 감추고 a2 「이 약속을 볼 수 없어요」만 둔다. 그 뒤 다시 읽기가 통신 오류로 끝나도 새로 읽힐 때까지 그대로다(`useSeenRead`, F4f, F4i, F4n 과 같음). 받은 요청(7m, 7b)은 끝난 까닭을 찾는 변경 이력(API-CTR-33)이, 다시 온 제안(7e, 7h)은 지난 안을 견주는 이력이 볼 수 없음이어도 같다.
- **서명 차례**: 수락한 사람이 먼저, 보낸 사람이 나중이다(7a 는 빌려준 사람, 7p 는 빌린 사람이 먼저). 답을 기다리던 화면은 상대가 서명하면 띠 「도윤님이 수락하고 서명했어요」로 알리고, 누르면 서명으로 간다. 처음부터 내 차례면 바로 s4. 두 사람이 다 서명했는데 서버가 아직 `ACCEPTED` 면 7a 는 「두 사람 서명이 끝났어요」, 7p 는 「새 일정으로 바꾸고 있어요」로 기다린다. 원문 읽기와 본인 확인은 7m 의 `SignNewPaper` 를 그대로 쓴다(`look` 으로 글만 바꿈).
- **끝난 요청**: 답 기한, 거둠, 거절, 서명 기한, 남은 돈 바뀜을 서버의 `status`, `endReason` 으로 가르고 아는 까닭만 말한다. 두 사람 서명이 끝나면 같은 주소에서 변경 완료(7d)를 그린다.
- **변경 완료(7d)**: 요청이 `APPLIED` 일 때만 `change/shared/R7dChanged.tsx` 를 그린다. 보낸 쪽(7a, 7f)과 받은 쪽(7b, 7e, 7h)이 같이 쓰고 역할에 따라 「갚을 날」과 「받을 날」만 다르다. 다음 날은 이 화면이 새로 읽은 회차로만 말한다. 「새 차용증 보기」(약속 문서)는 지금 판과 대체된 판을 모두 보인다(`src/domain/changedPapers.ts`). 지금 판의 버튼은 7n 으로 가고(PDF 를 만드는 중이어도 열림), 대체된 판의 「PDF 보기」는 뷰어로 간다. PDF 를 만드는 중이면 3초마다 읽어 다 되면 토스트로 알린다. 일정은 이미 바뀌었다고 말한다. 문서확인번호는 차용증 보기(F4n)처럼 보이지 않는다(12.08). 두 사람 서명 전에 읽어 둔 문서 목록(새 판의 `signedAt` 이 없음)은 쓰지 않고, 새로 읽지 못하면 「새 차용증을 불러오지 못했어요」로 다시 읽게 한다. 바뀐 뒤에 낸 회차가 있으면 새 일정 안에서 냈다고 하고 「남은 돈」 줄은 그리지 않는다. 회차를 새로 읽지 못했을 때도 그 줄을 그리지 않는다.
- **받은 제안(7b, 7e, 7h)**: 흐름은 `change/shared/respond/RespondChange.tsx` 하나이고 `look` 으로 글과 견준 칸을 고른다. 묶음이 아닌 요청을 빌린 사람이 받으면 7h, 빌려준 사람이 받으면 첫 요청은 7b, 두 번째부터(`requestNo` 가 2 이상) 7e. 7e 와 다시 온 7h 는 같은 변경의 바로 앞 요청과 견주고, 이력을 못 읽으면 제안은 그대로 두고 그 칸만 다시 읽게 한다. 거절 이유는 7b 가 화면, 7e 와 7h 가 시트다. 수락을 막은 갚기가 있으면 배너를 두고 「수락하기」만 끈다. 거절은 된다.
- **바꿔 주기(7f)**: 규칙이 같아 7a 의 고치기와 확인을 그대로 쓰고 글만 다르다. 보내면 토스트 뒤 약속 상세. 갚기 결과를 기다리면 알림창 대신 배너를 두고 「확인하러 가기」를 끈다. 그동안 5초마다 회차를 읽어 결과가 나오면 저절로 풀린다.
- **빌려준 사람이 보낸 뒤(7p)**: 읽기, 거두기, 서명 차례, 끝난 까닭은 7a 와 같은 훅 `change/shared/hooks/useSentChange.ts` 이고 글과 모양만 `change/lender/R7pLenderChange/` 가 정한다. 하린님이 수락만 했으면 서명을 기다리고(거둘 수 없음), 서명까지 하면 띠를 눌러 이어서 서명한다. 거절은 알림창 없이 그 화면의 상태 칸으로 보인다. 다시 보낼 수 있는 날과 남은 횟수는 서버 값(`reproposeUntil`, `changeLimits.requestsMax` 와 `requestNo`)이고, 다시 보낼 수 없으면 버튼 대신 까닭 한 줄을 둔다. 「고쳐서 다시 보내기」는 7f 를 거절된 안으로 채워 연다.
- **확인창과 고치기를 연 채 기한이 지남**: 수락, 거절(7b, 7e, 7h), 거두기(7a, 7p) 확인창은 답 기한이 지나면 닫혀 보내지 않는다. 화면의 시계가 가기 전에 눌러도 누른 순간의 시각으로 다시 본다. 거절 결과(7c, 7p)를 보는 사이 변경이 끝나면 다시 보내기를 거두고, 고치는 사이(7a, 7f) 다시 보낼 날이 지나거나 변경이 끝나면 보내지 않고 까닭을 알린다.
- 「날짜와 금액 직접 고치기」(「확인하러 가기」 아래 글자 버튼)는 7o 로 간다. 기준은 아래 「회차 직접 고치기(7o) 기준」.

#### 회차 직접 고치기(7o) 기준

`change/borrower/R7oEditInstallments.tsx`, 셈은 `src/domain/directEdit.ts`. 주소와 API 가 없다. 7a(빌린 사람)와 7f(빌려준 사람) 안에서 열리고, 고친 표로 그 화면의 확인(s2)에 가서 보낸다(F-CTR-26).

- **표**: 안 끝난 회차 전부. 앞 화면에서 고치던 안을 그대로 가져온다. 갚은 회차는 맨 위에 자물쇠와 「냈어요」(빌려준 사람은 「받았어요」)로 보이기만 하고 고칠 수 없으며, 보내는 일정에는 넣지 않는다. 갚기 결과를 기다리는 회차가 있으면 7a, 7f 처럼 확인으로 못 간다.
- **더하기와 빼기**: 안 끝난 회차는 36회까지(`MAX_INSTALLMENTS`, 앱의 기술 상한). 36회면 7a, 7f 의 나누기도 까닭을 적고 막고, 가져온 안이 상한을 넘으면 더한 회차를 뺄 때까지 확인으로 못 간다. 바꾼 일정의 회차 수 한도는 명세에 없다. 처음 약속의 「한 달에 1번까지」(F-CTR-10)는 바꾼 일정에 적용하지 않고(F-CTR-26), 협상 화면의 12회(피그마 F3a)도 쓰지 않는다. 더한 회차는 날짜로 앞뒤 원래 회차를 나눈 것이 되고 이름(2-1회차, 2-2회차)도 저절로 붙는다. 「−」는 더한 회차에만 있다. 원래 회차를 빼면 안 끝난 회차 전부를 보내는 규칙(API-CTR-29)을 어긴다. 빼면 모자라는 돈은 나눴던 회차에, 날짜를 안 고른 새 회차였으면 금액이 줄어든 회차에 되돌린다.
- **날짜**: 원래 날짜보다 앞당길 수 없고, 다음 회차 전날까지다. 다음 회차가 이미 지났으면 그 회차도 옮겨야 하므로 끝으로 치지 않는다. 지난 날짜와 같은 날이 남아 있으면 까닭을 적고 버튼을 끈다. 확인으로 넘길 때와 보낼 때 누른 순간의 날짜로 다시 본다(7a, 7f 도 같음).
- **금액**: 합계가 남은 돈과 같아야 하고 회차마다 1원부터 1,000만 원까지. 안 맞으면 얼마가 모자라거나 넘는지 말한다. 지금 일정 그대로면 버튼이 꺼진다. 거절된 안과 같은 안은 7a 처럼 확인에서 막는다.
- **보내는 종류**: 회차가 늘었으면 `SPLIT`, 아니면 `POSTPONE`(`src/api/MISSING.md`).
- **나가기**: 고친 것이 있으면 앱바의 뒤로, 「고치지 않고 돌아가기」, 휴대폰의 뒤로에서 a1 「고친 일정을 버릴까요?」. 웹 브라우저의 뒤로 가기와 새로고침은 묻지 않는다. 확인에서 「다시 고치기」로 돌아오면 표가 남는다. 고치는 사이 회차나 남은 돈이 바뀌면 표를 지우고 알린 뒤 지금 일정에서 다시 시작한다. 거절된 안이 둘로 나누기나 미루기 하나가 아니면 「고쳐서 다시 제안하기」가 바로 7o 를 연다.

#### 새 차용증 보기(7n) 기준

주소는 차용증 보기(F4n)와 같다. `F4nDocument.tsx` 가 문서 목록을 읽어, 갚는 중 바꾼 약속(서명한 판이 둘 이상이거나 판에 `changeId` 가 있음)이면 `change/shared/R7nNewDocument.tsx` 로 그린다. 그래서 약속 상세, 갚기 완료(F6a), 약속 문서(7d s2)에서 오는 길이 모두 같다.

- **판 고르기**: 서명이 끝난 판만 칩으로 둔다. 둘이면 「새 차용증」, 「이전 차용증」, 셋부터는 「새 차용증」, 「n번째 차용증」, 「처음 차용증」(가안). 고른 판의 돈과 일정, PDF 는 그 판의 것이다.
- **지금 판**: 대체한 문서번호와 효력이 바뀐 때(이 판의 서명이 끝난 때, F-CTR-28)를 말한다. 바뀐 회차는 변경 이력(API-CTR-33)의 새 일정이 그 차용증의 조건(`terms`)과 같을 때만 그리고, 다르거나 못 읽으면 조건만 그린다. 회차(API-TR-03)를 새로 읽지 못했을 때도 그사이 낸 회차를 몰라 조건만 그린다(7d 와 같음). 「지금 약속」 알약과 「남은 일정」은 체결, 송금 중, 상환 중에만.
- **대체된 판**: 「지금은 효력이 없어요」와 대체된 때를 말하고, 언제든 열고 내려받는다(F-CTR-20).
- **PDF**: 만드는 중이거나 만들지 못했으면 버튼만 끄고 「일정은 이미 바뀌었어요」라고 한다. 다 되면 토스트로 한 번 알린다.
- **판을 바꾸다 못 읽음**: 화면은 그대로 두고 그 자리에 「다시 불러오기」. 약속을 볼 수 없음(403, 약속 404)이 오면 고른 판까지 모두 감춘다(F4n 과 같음). 변경 이력이나 회차 읽기만 볼 수 없음이어도 같고, 그때 내려받던 PDF 도 넘기지 않는다. 고른 판만 없다는 답(404 `DOCUMENT_NOT_FOUND`, 옛 이름 `VERSION_NOT_FOUND`)이면 화면은 두고 그 판의 내용만 감춘 뒤 문서 목록을 다시 읽어, 목록에서 빠졌으면 지금 판으로 돌아간다. 그 판이 서명한 원문과 다르면 그 판만 감춘다(F4n 기준의 「서명한 원문과 다름」).
- 문서확인번호는 보이지 않는다(F-CTR-19). 이전 판의 서명 기록은 서버가 주지 않아(`signatureRecord` 는 하나이고 `contractNo` 의 판 것) 그 줄이 없다(`src/api/MISSING.md`).

도우미가 보낸 요청의 서명은 `/helper?contractId=1071&devState=b8` 에서 「새 차용증 보고 서명하기」로 연다(`helperPaper.ts`, 서명하면 1071 이 새 일정과 새 차용증으로 바뀐다). 원문은 1071 에만 있다.

개발 모드 목업 주소(`?devState=값`, 목업은 `src/api/mock/fixtures/changeStory.ts`). 이하린이 박도윤에게 30만 원을 3회로 갚는 이야기, 이야기 시각 2027-02-10 20:14 부터. 1091 과 1092 는 서로 이어지지 않는다. 상황 `7f` 로 보낸 요청만 1091 에도 생겨, 7h 에서 답하고 서명하면 1092(7p)에 이어진다. 웹에서 주소를 새로 치면 목업이 처음으로 돌아가므로 이 흐름은 시험(`lenderChange.test.ts`)으로 보고, 손으로는 `7f-live`, `7p-live` 를 쓴다.

- 7a `/contract/1091/change`: `7a`(고치기), `7a-live`(보내고 8초 뒤 상대가 수락하고 서명), `7a-wait`, `7a-accepted`(상대 서명 전), `7a-sign`, `7a-live-reject`, `7a-live-expired`, `7a-withdraw-late`, `7a-after-theirs`(상대가 보낸 안을 내가 거절한 뒤, `&type=POSTPONE` 이면 처음 값이 그 안과 같음), `7a-tight`(2-1회차와 2-2회차가 하루 차이), `7a-late`(2회차 날이 5일 지남, 7o 에서 지난 날짜), `7a-applying`(두 사람 서명 뒤 아직 수락됨), 막힘 `7a-open`, `7a-theirs`, `7a-fail`, `7a-limit`, `7a-repaying`, `7a-stale`, 응답을 잃음 `7a-lost`(저장됨), `7a-lost-503`(저장됐는데 503), `7a-lost-none`(안 됨).
- 7o 는 7a, 7f 에서 「날짜와 금액 직접 고치기」로 연다. `/contract/1091/change?devState=7c-direct`(직접 고쳐 셋으로 나눈 안이 거절됨)에서 「고쳐서 다시 제안하기」를 누르면 바로 열린다.
- 7c `/contract/1091/change`: `7c`, `7c-direct`, `7c-noreason`, `7c-postpone`, `7c-again`, 끝난 변경 `7c-late`, `7c-full`, `7c-old`(그 뒤 일정이 바뀜)는 `&requestId=9101` 을 붙인다.
- 7b `/contract/1092/change/review`: `7b`, `7b-postpone`, `7b-nomessage`, `7b-sign`, `7b-signed`, `7b-live-withdrawn`, `7b-live-applied`, `7b-a5`, `7b-repaying`, `7b-balance`, `7b-lost`, `7b-lost-none`, `7b-503`(안 됐는데 503). 끝난 상황 `7b-expired`, `7b-withdrawn`, `7b-applied` 는 `&requestId=9111` 을 붙인다.
- 7d 는 모두 요청 번호를 붙인다: `/contract/1091/change` `7d`, `7d-making`(8초 뒤 PDF 준비)과 `/contract/1091/change/review` `7d-offer` 는 `&requestId=9101`, `/contract/1092/change/review` `7d-lender` 는 `&requestId=9111`.
- 7n `/contract/1091/sign/document`: `7d`, `7d-making`(8초 뒤 PDF 준비), `7d-offer`, `/contract/1092/sign/document` `7d-lender`. `/contract/42/sign/document`, `/contract/1042/sign/document` 도 7n 이다.
- 7e `/contract/1092/change/review`: `7e`, `7e-postpone`, `7e-after-withdraw`, `7e-sign`, `7e-repaying`.
- 7f `/contract/1092/change`: `7f`, `7f-live`(보내고 8초 뒤 상대가 수락, 다시 8초 뒤 서명), `7f-open`, `7f-theirs`, `7f-repaying`, `7f-limit`, `7f-stale`, `7f-lost`.
- 7p `/contract/1092/change`: `7p`, `7p-postpone`, `7p-live`(8초 뒤 수락, 다시 8초 뒤 서명), `7p-accepted`, `7p-sign`, `7p-sign-postpone`, `7p-reject`, `7p-reject-noreason`, `7p-live-reject`, `7p-live-expired`(답 기한), `7p-live-sign-expired`(서명 기한), 서명이 막힘 `7p-repaying`, `7p-balance`, 거두기 `7p-withdraw-late`, `7p-withdraw-lost`(거뒀는데 응답만 잃음), `7p-withdraw-lost-none`. 끝난 변경 `7p-reject-late`, `7p-reject-full` 은 `&requestId=9111` 을 붙인다.
- 7h `/contract/1091/change/review`: `7h`, `7h-postpone`, `7h-again`, `7h-sign`, `7h-signed`, `7h-live-applied`, `7h-repaying`, `7h-balance`, `7h-lost`, `7h-lost-none`. 끝난 상황 `7h-expired`, `7h-withdrawn` 은 `&requestId=9101` 을 붙인다.

### 묶음 조정 요청 받기(7m) 기준

주소 `/contract/[id]/change/review`(18번 묶음), 피그마 12.16 7m 1258:13851. API-CTR-02, 31, 32, 33, 36, 22, API-DOC-01(`type=ORIGINAL&version=n`), API-DOC-02. 화면 고르기와 글은 `src/domain/bundleReceived.ts`.

- **갈래**: 볼 요청은 `requestId`(열린 요청이 아니면 변경 이력에서), 없으면 지금 열린 요청이다. 약속을 새로 읽은 뒤에만 고르고(캐시의 옛 요청은 쓰지 않음), 새로 읽지 못하면 「약속을 불러오지 못했어요」. `batchId` 가 있으면 7m, 없으면 7b. 묶음인데 빌린 사람이거나 볼 요청을 못 찾으면(열린 요청 없음, 없는 번호) 회차까지 새로 읽게 하고 약속 상세로(아래에 열려 있으면 그리로 돌아감). 약속 상세의 「받은 요청 보기」와 알림함은 `requestId` 를 넘겨, 그사이 끝난 묶음 요청은 7m 이 끝났다고 알린다(F-CTR-27). 묶음이 아닌 요청은 빌려준 사람이면 7b 나 7e, 빌린 사람이면 7h 이고, 끝난 요청이면 그 화면이 까닭을 알린다. 한 번 고른 뒤에는 요청이 끝나도 화면을 바꾸지 않고 7m, 7b 가 알리고 나간다. 내가 보낸 요청의 번호로 들어오면 보낸 쪽 주소로 보낸다(새 일정이 된 요청이면 번호를 붙여 7d).
- **구역**: `PENDING` s1, `ACCEPTED` 이고 내 서명 전이면 s4, 서명했으면 「수락하고 서명했어요」. 끝나면 답 기한만 a5, 나머지는 모두 a8 하나로 말하고 누구 때문인지와 까닭은 말하지 않는다. 답 기한이 지난 뒤 수락을 취소해 끝난 것도 a8 이다. 끝난 뒤와 끝난 까닭을 읽는 동안에는 마지막으로 그린 구역(s4, s4b, s4c, 서명함)을 버튼만 끈 채 뒤에 두고, 처음부터 끝난 요청으로 들어왔으면 s1 을 둔다. `APPLIED` 는 토스트 뒤 약속 상세(7d 가 나오면 바꾼다), 내가 거절한 것은 약속 상세.
- **다른 분**: 이름, 수, 답을 보이지 않고 묶음 상태(API-CTR-37)는 읽지도 않는다.
- **다시 읽기**: 보이는 동안 5초마다 약속을 읽는다. 답이나 서명을 보내는 동안은 쉰다. 답 기한이 이 화면에서 지나면 한 번 새로 읽고 버튼을 막는다. 열린 요청에서 사라진 것을 보면 회차, 홈, 캘린더(`contractKeys.all`)와 이 약속의 문서 목록도 새로 읽게 한다(`src/api/change.ts` `refreshAfterChange`).
- **보내기**: 수락, 거절, 수락 취소, 서명은 요청번호가 없어 저절로 다시 보내지 않는다. 결과를 모르면 약속을 먼저 읽고, 바뀌었으면 그 화면으로, 그대로면 「아직 확인하지 못했어요」류로 알린 뒤 다시 누를 수 있다. 약속도 못 읽었으면 「불러오지 못했어요」로 막는다. 거절이나 수락 취소의 응답을 잃었는데 다시 읽으니 보낸 대로 돼 있으면 성공했을 때와 같은 토스트를 띄우고, 다른 까닭으로 끝났으면 띄우지 않는다.
- **막힘**: `CHANGE_EXPIRED` a5, `REPAYMENT_IN_PROGRESS` a6, `SCHEDULE_CHANGED` a7, `INVALID_STATE` 는 새로 읽은 상태로, 나머지는 공통 안내.
- **서명**: 손서명과 필수 체크가 없다(F297). 앱이 받은 PDF 의 지문이 서버와 같을 때만 원문을 그리고, 끝까지 내려야 「인증하고 서명하기」가 켜진다. 서버에는 판 번호, 지문, 인증 번호 세 칸만 간다. 「다시 시도」는 먼저 약속을 읽고, 저장되지 않았을 때만 같은 인증으로 보낸다. 새 인증은 지문이 바뀌었거나 본인이 아닐 때만. 휴대폰 웹에서는 F4c 처럼 서명할 수 없다. 계약일 줄은 서버 글 그대로다(피그마는 날짜). 문서 목록을 다 읽었는데 새 차용증 판 번호를 모르면 「원문을 받지 못했어요」와 「다시 받기」(문서 목록과 약속을 다시 읽음).
- **서명 전의 수락 취소**: s4 에도 「수락 취소하기」가 있다(12-24 답). a4 알림창과 보내는 길은 서명한 뒤와 같다. 답이나 서명을 보내는 중, 약속을 못 읽음, 「지금 서명을 마치지 못했어요」가 떠 있는 동안은 잠근다.
- **약속 상세 타일**: 받은 요청에 이미 서명한 빌려준 사람에게는 「수락하고 서명했어요」(`changeTile`, 7m 과 같은 `src/domain/changeSigned.ts`). 여기서는 새 판 번호를 몰라 `myAction` 이 `WAIT_CHANGE` 인지로만 안다.
- **거절 이유와 말**: 화면 기억에만 둔다. 시트를 닫았다 열어도 남고, 요청 기록과 주소에는 남지 않는다.
- **새로 지음(피그마에 없음)**: 날짜 미루기와 여러 회차가 바뀔 때의 말풍선과 배지, 이유나 말이 없을 때의 a3 글, 기한이 지난 뒤의 a4 글, 결과를 모를 때의 알림창 셋, 「답 기한이 지났어요」.

개발 모드 목업 주소: `/contract/1081/change/review?devState=값`(목업은 `src/api/mock/fixtures/bundleReceived.ts`). 박도윤이 이하린에게 12만원을 빌려준 이야기, 이야기 시각 2027-02-11 09:10. 값을 처음 줄 때만 그 상황이 되고, 뒤로는 하던 이야기를 이어 간다. 끝난 상황(`7m-expired`, `7m-ended`, `7m-applied`)은 `&requestId=8101` 을 붙여야 이력에서 찾는다.

| 값 | 여는 것 |
| --- | --- |
| `7m` | s1. 여기서 수락, 서명, 기다림, 수락 취소, 거절까지 실제로 이어진다 |
| `7m-three`, `7m-postpone`, `7m-nomessage` | 셋으로 나누기, 날짜 미루기, 보낸 말 없음 |
| `7m-sign`, `7m-signed`, `7m-late` | s4, 「수락하고 서명했어요」, 답 기한이 지난 뒤(「수락 취소하기」를 누르면 기한 지난 a4) |
| `7m-expired`, `7m-ended`, `7m-applied` | a5, a8, 새 일정 토스트 뒤 약속 상세 |
| `7m-a5`, `7m-a6`, `7m-a7` | 수락하면 그 알림창 |
| `7m-sign-a6`, `7m-sign-a7` | s4 에서 서명하면 그 알림창 |
| `7m-lost`, `7m-lost-none` | 첫 답은 저장됐는데 응답을 잃음, 첫 답이 서버에 닿지 않음 |
| `7m-live-ended`, `7m-live-applied` | 보는 동안 8초 뒤 끝남, 새 일정으로 바뀜 |

원문을 만드는 중, 지문이 다름, 서명 실패, 인증 실패는 F4c 와 같은 DEV 스위치로 연다.

약속 상세나 연체 화면에서 들어오면 목업만 고르기 목록의 첫 약속을 들어온 그 약속으로 맞춘다(`setHelperMockEntry`). 실제 서버의 목록은 서버가 정한다.

### 묶음 서명(27번) 기준

주소 `/change-batch/[batchId]/sign`, 빌린 사람 전용. API-CTR-37, 02, 22, API-DOC-01(`type=ORIGINAL&version=n`), API-DOC-02. 이 화면만의 피그마 그림은 없다. 7k 메모(1258:43809)의 순서를 7m s4, s4b, s4c 모양으로 만들었다. 판단과 글은 `src/domain/bundleSign.ts`.

- **흐름**: 장 목록과 서명 기한 → 원문 1/2 → 원문 2/2 → 본인 확인 한 번 → 약속마다 API-CTR-22 를 하나씩 차례로. 앞 장이 저장되고 약속까지 다시 읽힌 뒤에만 다음 장을 보낸다. 원문은 장마다 끝까지 내려야 버튼이 켜진다. 손서명, 필수 체크, PIN, 안전 확인은 없다. 서명의 핵심은 7m 과 같은 `helper/shared/hooks/usePaperSign.ts` 하나다.
- **내가 서명했는지**: 약속 상세로만 본다(새 판의 `signatures`, 없으면 `myAction`). API-CTR-37 의 `signed` 는 상대 서명으로만 본다. 두 값이 맞지 않으면 모름으로 두고 버튼을 막는다. 상대가 모두 서명한 것을 처음 본 때(`borrower/hooks/useReadyAt.ts`)보다 먼저 읽은 상세의 `WAIT_CHANGE` 는 내 서명으로 짐작하지 않고, 바로 한 번 다시 읽는다. 서버가 저장했다고 답한 판(성공, 옛 이름 `ALREADY_SIGNED`)은 상세가 늦어 아직 `SIGN_CHANGE` 여도 서명한 것으로 본다(`shared/hooks/savedPaper.ts`, 그 약속의 그 판과, 보낼 때의 수락에만). `INVALID_STATE` 는 이미 서명함인지 알 수 없어 저장된 것으로 보지 않고, 2초 뒤 약속을 한 번 더 읽어 내 서명이 있는지로 정한다. 수락한 때(`answeredAt`)가 비어 오면 적어 두지 않는다. 보낸 직후 화면을 나가도 저장됐다는 답이 오면 적어 두고, 이동, 토스트, 다음 장 보내기는 하지 않는다. 그사이 로그인이 바뀌었으면 적지 않는다.
- **보내기 직전 확인(7m, 7a, 7b, 7e, 7h, 7p 도 같음)**: 보내는 곳은 `usePaperSign` 의 `launch` 하나다. 로그인이 인증을 누른 때와 같은지, 저장된 장이 아닌지, 남은 장이 모두 끝까지 읽은 그 판인지, 내 차례인지를 저장소의 가장 새 값으로 다시 본다. 본인 확인을 앞두고 다른 기기에서 한 장이 서명되면 장 수가 줄고 남은 장만 보낸다. 안 읽은 장이 생기거나 판이 바뀌면 보내지 않고 그 장의 원문부터 읽게 한다. 수락을 취소했다가 다시 수락한 장은 판 번호가 같아도 새 장이라(`changeId`, `answeredAt`) 옛 원문을 바로 감추고 원문을 다시 받아 처음부터 읽는다(받지 못하면 「다시 받기」). 보낸 뒤에 다시 수락된 것도 같다. 인증 창이 떠 있는 사이 계정이 바뀌면 첫 장도 보내지 않는다.
- **이어 하기**: 한 장만 서명되고 끊기면 남은 장만 읽고 보낸다. 서명한 장은 「서명했어요」로 두고 다시 보내지 않는다. 인증 번호는 화면이 열려 있는 동안 메모리에만 있어, 앱을 껐다 오면 남은 장은 원문부터 새 인증으로 한다.
- **결과를 모름**: 다시 보내지 않고 그 약속과 묶음을 먼저 읽는다. 저장됐으면 남은 장으로 잇고, 아니면 「지금 서명을 마치지 못했어요」에서 멈춘다. 다시 읽지 못하면 「불러오지 못했어요」로 막고 다음 장도 보내지 않으며, 다시 읽힌 뒤에 정한다(저장됐으면 묻지 않고 남은 장으로, 아니면 「지금 서명을 마치지 못했어요」). 「다시 시도」는 약속을 먼저 새로 읽고, 저장되지 않았을 때만 같은 인증으로 그 장부터. 못 읽으면 보내지 않는다. 결과를 모른 채 「닫기」를 누르고 새로 인증해도 먼저 읽는다. 그때 못 읽으면 새 인증을 메모리에 두었다가, 10분 안에 다시 읽히면 이어 쓴다.
- **새 인증**: 지문이 바뀌었거나 본인이 아닐 때만. 인증 10분이 지난 것도 서버가 `IDENTITY_MISMATCH` 로 답해 같은 길이다. 지문이 바뀐 장부터 다시 읽고, 그 앞 장은 읽은 그대로 둔다. 읽는 도중에 바뀌어도 7m 과 같은 토스트 「원문이 바뀌었어요」를 띄우고 그 장을 처음부터 읽는다.
- **말풍선**: 내 차례 「새 차용증 두 장에 서명해 주세요」, 상대 답 전 「답을 기다려요」, 상대 서명 전 「서명을 기다려요」, 나까지 모두 서명 「새 일정으로 바꾸고 있어요」(서명 버튼, 기한, 안내를 뺀다), 아직 모름 「최신 내용을 확인하고 있어요」. 7k 와 같은 글(`helperBundle.ts` `WAIT_TITLE`)이다. 버튼 위 줄은 누구를 기다리는지 말하고, 답 전인 분이 있으면 그분들만 센다.
- **막힘**: 상대가 답하기 전이거나 서명 전, 또는 수락을 취소했으면 버튼을 막고 까닭과 「진행 상황 보기」(7k). 한 분이 수락을 취소하면 그 약속의 새 차용증과 서명만 없어지고(API-CTR-36, F-AI-06), 이미 서명한 다른 장은 「서명했어요」 그대로다. 다시 수락하면 그 장만 서명한다. `REPAYMENT_IN_PROGRESS` 는 7k a3 와 같은 글. 묶음이 끝나면 도우미(7l)로 바꿔 연다. 보는 동안 남은 돈이 바뀐 것이면 7k a4 와 같은 글을 먼저 보인다.
- **끝**: 모두 서명하면 토스트 「새 일정으로 바뀌었어요」 뒤 홈. 약속이 여러 개라 한 약속의 상세로 가지 않는다. 변경 완료(7d)는 약속 하나의 화면이고 `/contract/[id]/change` 도 묶음 요청은 7d 로 열지 않아 쓰지 않는다. 모두 `dismissTo` 라 뒤로 이 화면에 돌아오지 않는다.
- **볼 수 없음**: 번호가 이상함, 없는 묶음, `NOT_PARTY`, 빌려준 사람은 「이 약속을 볼 수 없어요」. 보는 사이 묶음이나 약속 상세에 403, 404 가 와도 같고, 그 뒤 다시 읽기가 통신 오류로 끝나도 새로 읽힐 때까지 그대로다(`useSeenRead`, 여러 약속은 `useSeenReads`). 묶음이 끝났거나 새 일정으로 바뀐 것을 안 뒤의 약속 상세 오류는 보지 않는다(내 차례인지 아직 모르는 동안은 본다). 로그인 문은 다른 주소와 같다.
- **휴대폰 웹**: 7m, F4c 처럼 서명할 수 없다.

개발 모드 목업 주소: `/change-batch/6501/sign?devState=값`. 앱을 새로 켠 뒤 첫 묶음이 6501 이다. 7k 에서 버튼으로 들어와도 된다(목업은 `src/api/mock/fixtures/batchPaper.ts`).

| 값 | 여는 것 |
| --- | --- |
| `7k-all` | 처음부터 끝까지. 두 장 모두 서명하면 두 약속이 새 일정으로 바뀐다 |
| `7k-sign-one` | 한 장은 이미 서명함 |
| `7k-sign-fail` | 둘째 장이 저장되지 않음(한 번) |
| `7k-sign-lost`, `7k-sign-lost-none` | 둘째 장 결과 모름: 저장됨, 저장 안 됨 |
| `7k-sign-late` | 둘째 장에서 인증 10분이 지남 |
| `7k-sign-expired`, `7k-sign-balance` | 보내는 순간 서명 기한이 지남, 남은 돈이 바뀜 |
| `7k-sign-undo`, `7k-wait-sign` | 보내는 순간 상대가 수락을 취소함, 상대 서명 전 |
| `7k-a3` | 결과를 기다리는 갚기가 있음 |

## 실제 API로 바꿀 때

1. 백엔드 담당자와 이슈에서 메서드·Gateway 경로·인증·요청 필드·응답 예시·실패 코드·재조회 방법을 확인한다. 송금·갚기는 요청번호의 범위와 재사용 규칙을, 계약은 문서 버전과 충돌 응답을 함께 확인한다. 기준 문서와 확인 날짜를 PR에 남긴다.
2. `src/api/<기능>.ts`의 실제 호출부만 채운다. 화면 코드는 바꾸지 않는다. 연결한 항목은 `MISSING.md`에서 지운다.
3. 사용자 명령은 REST로 보내고, 서버가 확정한 금액·일정·상태를 표시한다. 실시간 신호(WebSocket)를 받으면 그 약속과 관련 목록을 다시 조회한다. 재연결·앱 복귀 때도 같다(아래 「실시간 연결」). 지금 버전과 맞지 않는 늦은 응답으로 새 상태를 덮어쓰지 않는다.
4. 토큰 갱신은 한 곳에서 처리해 여러 요청의 동시 만료를 막는다(4.1.4, 아래 「토큰 재발급과 로그인 끝」). 로그아웃·계정 전환 때 쿼리 캐시와 구독을 지우고 이전 세션의 응답을 버린다.
5. 첫 조회, 0건, 처리 중, 접근 거부, 재시도 가능한 실패, 결과 확인 중을 구분한다. 버튼을 잠그는 것만으로 서버 쪽 중복 방지를 확인한 것으로 보지 않는다.
6. 실연동 PR에는 가상 계정 두 개의 사전 조건, 재현 순서, 양쪽 최종 상태, 명령 결과를 남긴다. 목업에서만 확인했으면 남은 실제 API 검증을 적는다.
7. 명세 「개요와 공통 규칙」 시트의 기기와 세션: 앱은 모든 요청에 `X-Device-Id`를 보낸다. 기기 번호는 `src/lib/session.ts`(탁유진)가 처음 한 번 만들어 저장하고(저장에 실패하면 그 요청을 멈추고 다음 요청에서 다시 만든다), `client.ts`가 로그인 전 API 까지 모든 요청에 붙인다(`setDeviceIdProvider`, 앱 시작 때 `installSession`이 등록). 토큰 재발급과 `SESSION_REPLACED` 처리는 바로 아래.
8. 주소의 문(`src/lib/secureTransport.ts`): `request()` 는 기기 번호와 토큰을 읽기 전에 주소를 보고, https 가 아니면 보내지 않고 `INSECURE_API_BASE`(상태 0)로 끝낸다. 로그인과 재발급도 같고 로그인은 그대로 남는다. http 는 이 기기 자신(`localhost`, `127.x`, `[::1]`)과, 개발 판의 같은 공유기 주소만 된다. PIN, 서명, 갚기는 더 엄해서 실제 판은 https 만 된다.

### 토큰 재발급과 로그인 끝 (4.1.4, 탁유진, 명세 v0.6.60)

화면은 할 일이 없다. `request`(실제)와 `mockCall`(목업)이 맡는다.

- **재발급**(`src/api/client.ts`, `src/lib/tokenRefresh.ts`): 401 `TOKEN_EXPIRED` 일 때만 API-USR-12 를 부르고, 막힌 요청을 같은 본문, 같은 `Idempotency-Key` 로 한 번만 다시 보낸다. gateway 가 뒤 서비스에 넘기기 전에 막은 것이라 두 번 처리되지 않는다. 시간 초과, 연결 끊김, 5xx 는 다시 보내지 않는다. 여러 요청이 같이 막혀도 재발급은 한 번이고, `auth: false` 요청에는 걸지 않는다. 재발급만 15초 기다린다(gateway 가 user-service 를 10초까지 기다림). 다시 보내기 직전에 세션이 바뀌었는지 한 번 더 본다.
- **재발급이 안 될 때**: 401, 403(탈퇴, 이용 제한), 410 이면 로그인이 끝난 것이다. 그 밖(5xx, 429, 시간 초과, 연결 끊김)은 로그인을 그대로 두고 그 요청만 실패한다. 화면은 `TOKEN_EXPIRED` 를 받지 않고, 대신 앱 안 코드 `TOKEN_REFRESH_FAILED`(재발급을 못 함), `SESSION_CHANGED`(그사이 로그아웃이나 다른 계정 로그인)를 받을 수 있다. 둘 다 상태 0 이고 요청은 서버에서 처리되지 않았다. 갚기는 첫 요청의 `TOKEN_REFRESH_FAILED` 를 「보내지 않음」으로 보지만, 앞 요청의 결과를 모른 채 다시 보낸 것이면 결과 모름으로 두고 조회한다(`src/domain/repayFlow.ts`). 대여 송금도 같고, `SESSION_CHANGED` 도 같게 본다(`src/domain/fundFlow.ts`). 재발급이 503, 시간 초과, 연결 끊김으로 실패하면 그 오류가 그대로 와서 송금의 503, 응답 유실과 구분하지 못한다. 송금이 서버에 닿지 않았어도 결과 모름으로 보고 승인 토큰이 끝날 때까지 잠근다.
- **가입 요청 토큰**(API-USR-04, 05 에 직접 싣는 30분짜리)은 재발급하지 않는다. 갱신 토큰도 가입 요청 기한과 같이 끝나기 때문이다. `TOKEN_EXPIRED` 면 「가입 시간 지남」(`SIGNUP_EXPIRED`)과 같게 다룬다. 다만 본인인증 확인(API-USR-05) 결과를 모르는 채(a8) 만료되면 가입 대기 계정이 이미 생겼을 수 있어 로그인(F1g)으로 잇는다(`src/domain/signup.ts`). 본인인증 뒤의 가입 전용 토큰(7일)은 위 재발급을 쓴다. 화면을 나갔다 와도 같게 가입 기억(`signupMemory` `unsure`)에 같이 둔다.
- **세션 차례 번호**: 재발급은 같은 세션이라 `sessionGeneration` 을 올리지 않는다. 기기에 새 토큰을 못 적어도 메모리의 새 토큰으로 이어 간다.
- **로그인 끝**(`src/lib/sessionEnd.ts`): `UNAUTHENTICATED`, `SESSION_REPLACED` 를 받으면 보낸 세션이 아직 그대로일 때 한 번만 토큰, 불러온 값, 쌓인 화면을 지우고 F1a 로 간다. 다른 기기 로그인이면 주소 값 `reason=replaced` 가 붙지만 안내창은 없다(F-USR-14. 본인에게 카카오톡과 알림함으로 알린다). 화면이 제 401 처리를 먼저 한다.
- **끼어들지 않는 곳**: 제 안내가 있는 로그인, 가입 화면(`(auth)`)과 F2c 초대 열기(`screenHandlesSessionEnd`), 사용자가 누른 로그아웃, 비밀번호 바꾸기, 탈퇴가 도는 동안(`whileUserEnds`). F1j 새 PIN 설정(`/(auth)/reset-pin`)은 로그인한 채 쓰므로 빼지 않는다. F1c 는 다른 기기 로그인만 `leaveEndedSession` 으로 공통 처리에 넘긴다(그 밖은 가입을 잇는 제 안내). 갚기와 대여 송금은 공통 처리가 맡지 않은 401 일 때만 스스로 로그인으로 간다(`isSessionEndHandled`). 401 이 먼저 오고 바로 그 일을 시작했어도 끝날 때까지 미룬다.
- **뒤로 가기를 막는 화면**은 expo-router 의 `usePreventRemove` 대신 `@/lib/usePreventRemove` 를 쓴다. expo-router 는 막은 화면이 있으면 로그인으로 보내는 이동까지 막는다.
- **목업에서 보기**: DEV 패널 「다른 기기에서 로그인됨(F1a)」, 「로그인 끝남(F1a)」을 켜면 다음 목업 요청부터 401 이 오고, 로그인 화면으로 가면 저절로 꺼진다. 로그인 전에 부르는 목업은 `mockCall(..., { auth: false })` 로 둔다.
- **스스로 토큰을 지운 화면**(F10a 로그아웃, F10b 계좌 등록 401, F10d 비밀번호 바꾸기, F10f 탈퇴)은 `router.replace` 대신 `returnToLogin()` 으로 간다. 약속 상세 위에서 연 내 정보면 `replace` 하나로는 앞사람의 약속이 아래에 남는다. 로그인, 가입, 비밀번호 재설정을 마친 이동은 `leaveAuthTo(주소)`(`src/features/auth/hooks/restartAt.ts`)를 쓴다. 아래에 받은 초대 F2c 가 있고 회원 화면이 없으면 초대를 남겨서 뒤로 가면 초대로 돌아간다. 그 밖(회원 화면이 하나라도 있거나 F1a 같은 로그인 묶음만 있을 때)은 모두 걷어서 로그인한 뒤 홈에서 뒤로 눌러도 F1a 가 나오지 않는다. F1a 를 보다가 초대를 열었으면 그 F1a 는 초대와 함께 남는다.

### 실시간 연결 (4.1.5, 탁유진, 명세 v0.6.90 RT-01~16)

화면은 할 일이 없다. 화면이 `useQuery` 로 읽는 값이면 상대가 무언가 했을 때 저절로 새로 읽힌다.

- **언제 잇나**(`src/features/auth/parts/RealtimeWatcher.tsx`): 실제 서버를 쓰는 휴대폰 앱에서, 가입을 마친 회원이 로그인했고 앱이 앞에 있을 때만. 뒤로 가거나 로그아웃하면 바로 끊는다. 목업과 웹은 잇지 않는다(웹 브라우저는 토큰을 헤더로 보낼 수 없음).
- **잇기**(`src/lib/realtime.ts`): 토큰은 연결 요청 헤더로만 보내고 주소와 로그에 남기지 않는다. 끊기면 1~5초 뒤, 다섯 번 이어 실패하면 30초까지 늘려 다시 잇고, 앱이 앞으로 오면 바로 잇는다. 401 이면 안 읽은 수(API-NTF-02)를 한 번 불러 위 재발급 길을 지난다. 401 이 아니어도 다섯 번 이어 실패할 때마다 한 번 부른다. 웹소켓이 안 된다는 것만으로 로그아웃시키지 않는다.
- **소식을 받으면**(`src/api/realtime.ts`): `{type, contractId, version}` 의 값은 쓰지 않고 그 약속의 읽기, 목록과 요약, 알림함을 무효화한다. 읽어 둔 상세의 version 보다 작은 소식이면 알림함만 읽는다. 갚기와 연체 소식은 version 이 `null` 이라 비교하지 않는다. 0.3초 동안 온 것은 한 번에 읽고, 보내는 중인 요청(`useMutation`)이 있으면 끝난 뒤(길어도 20초) 읽는다. 그 전에 앱이 뒤로 가면 읽지 않고 두었다가 앞으로 온 뒤에 읽는다. 이어졌을 때는 끊긴 동안 놓친 것이 있을 수 있어 보고 있는 것을 모두 새로 읽는다.
- **새 읽기를 더할 때**: 약속의 값이면 `contractKeys.all` 아래에 두고 `src/api/realtime.ts` 의 목록에 더한다. 다시 읽으면 보던 것이 흔들리는 값(QR, 서명할 원문, PDF 주소)은 넣지 않고 그 파일 머리에 까닭을 적는다.
- **쓰던 글과 고른 값**은 화면 상태(`useState`)에 두고, 다시 읽은 값으로 덮지 않는다. 소식은 언제든 온다.
- 5초마다 다시 읽기는 그대로 둔다. 연결이 끊겼거나 웹, 목업일 때 화면을 맞춘다. 도착 띠도 전처럼 읽은 값이 바뀌면 뜬다.

### 첫 화면과 로그인 문 (4.1.3, 탁유진)

- **첫 화면**(`app/index.tsx` → `auth/parts/FirstScreen.tsx`): 기기에 저장된 로그인만 보고 서버에는 묻지 않는다. 없으면 F1a, 가입 대기면 F1c, 그 밖은 홈. 정해지기 전에는 빈 화면이다. 저장소 읽기가 실패하거나 5초 넘게 답이 없으면 F1a(저장된 토큰은 지우지 않음). 목업도 같다. 웹은 토큰이 메모리에만 있어 새로 고치면 F1a 다.
- **가입 대기 표시**(`src/lib/session.ts`): 서버가 준 상태(API-USR-11, 14 `status`, API-USR-05 `PENDING`, API-USR-08 `ACTIVE`)를 토큰과 한 덩어리로 저장한다(`pending`). 재발급은 표시를 그대로 둔다. 표시가 없는 옛 저장값은 가입을 마친 것으로 본다. JWT 는 풀어 보지 않는다.
- **로그인 문**(`auth/parts/MemberGate.tsx`): 뿌리 `Stack` 의 `screenLayout` 하나로 모든 화면을 감싼다. 로그인이 없으면 화면을 그리지 않고(API 도 부르지 않음) F1a 로 보낸다. 로그인 없이 여는 화면은 `auth/hooks/entry.ts` 에 적은 것뿐이다: 첫 화면, 없는 주소, `(auth)`, 받은 초대 `connect/open/[contractId]`, `dev/`. **새 화면은 파일만 만들면 막힌다.** 로그인 없이 열어야 하면 이 목록과 `entry.test.ts` 를 같이 고친다. expo-router 가 만드는 화면 주소 목록(`/_sitemap`)은 문을 지나지 않아 `app.json` 에서 껐다(`sitemap: false`).
- 문은 화면에 들어올 때 한 번만 본다. 열린 뒤 로그인이 끝나는 이동은 위 「로그인 끝」이 맡는다. `Stack.Protected` 는 이름을 적은 화면만 막고(새 화면이 열린 채 남음), 로그아웃 때 스스로 화면을 바꿔 이 이동과 겹쳐서 쓰지 않았다.
- **목업에서는 문을 걸지 않는다.** 주소로 아무 화면이나 열어 볼 수 있다. 문은 실제 API 모드와 자동 시험(`auth/parts/entryFlow.test.ts`)에서 본다.
- **로그인한 뒤 가려던 화면으로**(4.1.6, F-NTF-06, `auth/hooks/returnPath.ts`): 문이 막은 회원 화면을 메모리에만 기억했다가, 로그인(F1g, 카카오)이 되면 한 번 연다. 뒤로는 로그인 화면이 아니라 홈이고, 내 정보 아래 화면이면 내 정보를 거쳐 홈이다. 웹 브라우저 뒤로는 제외: 하단 탭 묶음의 화면(`/inbox`, `/me/password` 등)은 홈을 깔지 않아 앱을 열기 전 페이지로 나간다. 주소 값은 화면마다 적은 것만 남기고(본인인증 결과, `from`, `devState` 는 버림), 홈과 `connect/failed` 는 기억하지 않는다. 막힌 지 10분 안의 바로 다음 로그인에만 쓰며(기기 시계가 거꾸로 가도 버림) 회원가입, 비밀번호 재설정, 받은 초대를 열거나 그사이 세션이 바뀌거나 가입 대기 계정이면 버린다. 로그아웃과 「로그인 끝」은 문을 지나지 않아 돌아오지 않는다. **새 화면의 주소 값을 로그인 뒤에도 살리려면 `KEPT_PARAMS` 에 더한다.**
- **가입을 덜 마친 계정**: 회원 API 가 403 `ONBOARDING_INCOMPLETE` 를 주면 보낸 세션이 그대로일 때 한 번만 쌓인 화면을 걷고 F1c 로 간다(`reportSignupIncomplete`). 스스로 안내하는 `connect/` 화면(주계좌 없음 a0)과 `(auth)` 에는 끼어들지 않는다.
- **가입 기한 지남**(410 `SIGNUP_EXPIRED`): F1g 로그인이면 토스트 뒤 F1b, 쓰는 중 재발급이면 로그인을 지우고 F1a 로 가며 같은 토스트.

## 화면 규칙

- 서명, 송금, 갚기, 제안·변경 요청 보내기는 처리 중임을 보여 주고 그동안 다시 누를 수 없다.
- 실패하면 이유와 다음에 할 일(다시 시도, 조건 고치기, 주계좌 바꾸기)을 알려 준다.
- 은행 응답을 기다리는 전용 화면은 없다. 동기 호출 중인 화면은 공통 로딩(수달)을 쓴다.
- 결정되지 않은 자리는 화면을 만들되 `// TODO(팀결정): …`를 남긴다.

## 카카오

**12.09 팀 확정.** 가입은 아이디·비밀번호(로컬)로만 한다. 카카오로 가입하는 경로는 없다. 가입한 회원이 자기 아이디에 카카오를 연동하면(가입 끝 권유, 내 정보 F10c) 그다음부터 「카카오로 로그인」으로 들어온다. 12.08 카카오 README의 「신규 회원은 가입 화면으로」 항목은 「미연동이면 a1」로 바꿔 읽는다. 연동 안 된 카카오 계정으로 로그인하면 알림창 a1 「아직 연결 안 됐어요」를 보여 준다. 12.08 탁유진 정리안과 같다. 피그마 1208 F1a a1에는 12.08 저녁 안(「카카오로 처음 오셨네요」 · 「카카오로 가입하기」)이 남아 있어 화면을 만들 때 위 a1로 바꾼다.

| 상황 | 흐름 |
| --- | --- |
| 가입 끝 | F1d s3 「홈으로」 → a3 「카카오톡 연동하시겠어요?」(피그마 12.10 F1d 1681:753 글). 선택이다. 「연동하기」 → 홈 위에 F10c, 「나중에」 → 홈 |
| 내 정보 | F10c 카카오 연결. SDK `login()` → 카카오 액세스 토큰을 연동 API(API-USR-15)로 보냄 → F10a로 돌아옴 (요청 값은 `{ accessToken }`, 서버가 받을 때까지 꺼 둠, 아래 「지금은 꺼 둠」) |
| 로그인(연동됨) | F1a 「카카오로 로그인」 → SDK `login()` → 카카오 로그인 API(API-USR-14) → 바로바로 토큰 → 홈 (요청 값은 `{ accessToken }`, 서버가 받을 때까지 꺼 둠, 아래 「지금은 꺼 둠」) |
| 로그인(연동 안 됨) | API-USR-14 가 `KAKAO_NOT_LINKED`(404) → 알림창 a1 「아직 연결 안 됐어요」 → 회원가입(F1b) 또는 아이디로 로그인 뒤 F10c |
| 연결 끊기 | 앱에 없다. 카카오 쪽 연결 관리에서 끊는다 |

- 네이티브 SDK(`@react-native-kakao/core`, `@react-native-kakao/user`)를 쓴다. Expo Go와 웹에서는 돌지 않는다. 개발 빌드(`expo-dev-client`)에서 확인한다. 3.2.0 으로 둘을 똑같이 맞춘다(`user` 가 같은 판의 `core` 만 받음).
- 키는 `EXPO_PUBLIC_KAKAO_NATIVE_APP_KEY`로만 넣는다. REST API 키, 클라이언트 시크릿, 어드민 키는 앱에 넣지 않는다.
- **설정(4.1.8)**: 키가 드는 카카오 플러그인은 환경 변수를 읽어야 해서 `app.config.ts` 가 더한다(나머지 설정은 모두 `app.json`). 키가 없으면 플러그인을 넣지 않아 웹, 개발 서버, 자동 검사, 앱 만들기가 그대로 된다. 카카오 Android 부품을 받는 저장소 주소는 키와 상관없이 필요해 `app.json` 의 `expo-build-properties` 에 둔다. `app.config.ts` 가 있어 `npx expo install` 이 플러그인을 저절로 못 적을 수 있으니, 안내가 나오면 `app.json` 에 직접 적는다.
- **지금은 꺼 둠**: 앱은 `{ accessToken }` 을 보낼 준비가 됐지만 서버가 아직 옛 값만 받아 `src/lib/kakao.ts` 의 `KAKAO_LOGIN_ON` 이 `false` 다. 실제 모드에서는 창을 열지 않고 「카카오 연결은 아직 준비 중이에요.」만 보인다. **셋이 다 되면 켠다:** ① user-service PR #87(`accessToken` 을 받음)이 머지되고 서버에 올라감 ② 네이티브 앱 키를 넣고 새로 만든 개발 빌드 ③ 휴대폰에서 확인(아래 「개발 빌드로 확인하기」, 특히 6번 앱 전환).
- 로그인(F1a)과 연동(F10c)은 `src/lib/kakao.ts` 의 `requestKakaoAuth()` 하나를 같이 쓴다. 창은 `src/lib/kakaoSdk.ts`(앱)가 열고 웹은 `kakaoSdk.web.ts` 가 대신 쓰인다(포트원 `portone.ts`, `portone.web.ts` 와 같은 방식). 사용자가 닫으면 `null`, 웹, Expo Go, 키 없음, 네이티브 부품 없음은 `KAKAO_NOT_READY`, 그 밖의 실패는 `KAKAO_WINDOW_FAILED`(둘 다 앱 안 코드, 상태 0)다. 두 번 눌러도 창은 하나다. 카카오 오류 원문은 담지 않는다.
- iOS 는 카카오톡에서 돌아올 때 인가 코드가 든 주소가 expo-router 에도 온다. `app/+native-intent.ts` 가 걸러 화면 주소로 열지 않는다(`src/lib/kakaoReturn.ts`).
- 목업에서는 `devState`의 「카카오 미연동 로그인(a1)」을 켜면 `KAKAO_NOT_LINKED`, 끄면 연동됨 응답을 돌려주게 한다(auth 목업을 만들 때 연결).
- `expired` 스위치는 정의만 있고 읽는 목업이 아직 없다(변경 PR 에서 연결). `helperOff` 는 도우미 목업(`src/api/mock/fixtures/assistant.ts`, API-AI-01, 09)이 읽는다. `kakaoNotLinked` 는 카카오 로그인 목업(`src/api/mock/fixtures/signup.ts`)이 읽는다. `noMainAccount`는 연결 목업과 내 정보 목업(`getMe`)이 읽는다. 패널 레이블 끝의 「(목업 없음)」은 연결하는 PR 에서 뗀다.
- 로그인, 연동 API(API-USR-14, 15) 요청 본문은 둘 다 `{ accessToken }` 하나다(12-30 백엔드 곽호윤 카드). SDK `login()` 이 준 카카오 액세스 토큰이고, 서버가 카카오에 물어 확인한다. 리프레시 토큰과 프로필은 보내지 않는다. 토큰은 로그, 저장소, 오류 리포트에 남기지 않는다. 카카오 SDK 는 받은 토큰을 기기에 스스로 보관한다(앱은 읽지 않음). 서버가 확인한 뒤 SDK `logout()` 으로 지울지는 아직 정하지 않았다(남은 결정, 먼저 지우면 토큰이 끝나 서버가 확인하지 못함).
- Android 패키지명(`com.baroborrow.app`, `app.json`)과 서명 키의 키 해시, iOS 번들 ID(같은 이름, `app.json` `ios.bundleIdentifier`)를 카카오디벨로퍼스에 등록한다. 카카오 앱 ID는 백엔드 토큰 검증용으로 user 담당에게 전달한다.
- 백엔드와 맞출 것: 환경별 API 주소. API-USR-14(로그인), 15(연동)는 12-30 현재 명세 시트와 user-service develop 이 둘 다 아직 `authorizationCode` + `redirectUri` 다. user-service PR #87(12-30 아직 안 머지됨)이 `{ accessToken }` 하나로 바꾼다. 명세 시트도 바뀌는지 본다(`src/api/MISSING.md`). `KAKAO_NOT_LINKED`(404)는 명세에 이미 있다. 토큰 만료와 실패를 구분하는 응답은 없다(`KAKAO_AUTH_FAILED` 하나).
- **개발 빌드로 확인하기**
  1. 카카오디벨로퍼스 앱에서 카카오 로그인을 켜고 Android 패키지명, 키 해시, iOS 번들 ID 를 등록한다. `npx expo run:android` 로 만든 앱은 Expo 기본 틀의 디버그 키로 서명해서 누가 만들어도 키 해시가 `Xo8WBi6jzSxKDVR4drqm84yr9iU=` 이다(expo 58.1.2 틀에서 뽑음, 공개된 디버그 키). EAS 로 만들면 서명 키가 달라 `npx eas-cli credentials` 의 SHA-1 지문을 base64 로 바꿔 등록한다.
  2. 네이티브 앱 키를 `.env` 의 `EXPO_PUBLIC_KAKAO_NATIVE_APP_KEY` 에 넣는다. EAS 는 `.env` 를 받지 않으므로 같은 이름으로 EAS 환경 변수(development)에도 넣는다.
  3. `npx expo run:android`(Android Studio 필요) 또는 `npx eas-cli build --profile development --platform android` 로 만든다. EAS 는 Expo 계정과 `app.json` 의 프로젝트 번호(`extra.eas.projectId`)가 먼저 있어야 한다. iOS 는 Mac 이나 EAS 로 만들고, 아이폰에 넣으려면 Apple 개발자 계정이 필요하다.
  4. 키를 넣거나 바꾸면 **다시 만든다.** 키 없이 만든 앱에 키만 넣으면 창은 떠도 앱으로 돌아오지 못한다.
  5. 켜기 전에 확인하려면 내 컴퓨터에서만 `KAKAO_LOGIN_ON` 을 `true` 로 바꾼다(올리지 않음). 로그인하면 `{ accessToken }` 이 서버로 나간다. 서버에 user-service PR #87 이 아직 없으면 요청이 거절되므로, 앱으로 돌아와 서버 오류 안내가 뜨는 데까지면 창은 된 것이다.
  6. 켜기 전에 꼭 볼 것: 카카오톡으로 넘어간 뒤 로그인하지 않고 앱 전환으로 돌아왔을 때 버튼이 풀리는지(SDK 가 끝을 알려 주지 않으면 카카오 버튼뿐 아니라 F1a 의 아이디 로그인, 회원가입, 찾기와 F1g 로그인까지 막힐 수 있다. 아직 확인 못 함. 그러면 켤 때 앱으로 돌아오면 푸는 처리를 넣는다).
  7. 내 컴퓨터 서버(user-service `local`)의 가짜 카카오는 토큰 글자로 회원번호를 만든다. 로그인할 때마다 토큰이 달라 다른 사람으로 보므로, 연동한 뒤 카카오 로그인이 되는지는 `KAKAO_APP_ID` 를 넣은 개발 서버에서 본다.
  8. 켜기 전에 정할 것: 연동 응답을 못 받았는데(시간 초과, 연결 끊김) 서버에서는 연동된 경우, 앱이 내 정보를 다시 읽어 「연결됨」으로 바꿀지. 지금은 「카카오를 연결하지 못했어요」만 보인다.
- 완료 확인: Android/iOS 개발 빌드에서 카카오 로그인 뒤 앱으로 돌아온다. 카카오톡 설치·미설치 기기 모두 된다. 로그인 취소·토큰 만료·네트워크 오류에서 원래 화면으로 돌아온다. F10c로 연동한 뒤 그 카카오로 로그인된다.

## 팀 결정 대기라 자리만 둘 것

- 회차 나누기 한도 숫자(F-CTR-27. 두 사람 공용, 다 쓰면 날짜 미루기만은 정해짐), 최소 회차 금액 · 원 단위 처리, 다시 나눈 회차 번호 규칙(지금은 `2-1` → `2-1-1`, `src/domain/schedule.ts`의 TODO)
- 거둔 요청 셈(충돌, 팀 확인 필요): 피그마 1208 ⟲ 결정 글자는 「거두어도 변경 요청 1번을 쓴 것으로 세요」(7a a5, 7f a3, 7p a3, F5d a2, 7k a1·a2), 「거절된 요청도 1번」(7c), 「두 분이 함께 써요」(7f)이고 「거두기 3번」은 없다. 기능명세 12-09는 「거두기 3번 별도」다. 화면 글자는 피그마대로 둔다
- 나눈 회차 다시 나누기(2-2 → 2-2-1)는 기능명세 기준이고 피그마에는 화면이 없다
- `InstallmentBar` 강조 방향(다 받은 칸 진하게 / 흐리게)
- 새 차용증에 다시 서명할 때 본인 확인 방법: `SignDocument`의 `onSign`만 바꾸면 되게 둔다
- 미리 갚기 허용 여부
- 연체 뒤 갚은 회차의 영수증 연체 표시
- 거둔 제안을 역제안 5번에 셀지

## 중복 로그인 (참고)

한 계정은 기기 한 대에서만 로그인된다(제안, 12.09 `중복로그인방지_제안`). 담당은 user · notification 손수연, gateway 이우진, Redis · 인프라 곽호윤이다.

- 앱: `SESSION_REPLACED` 를 받으면 세션을 정리하고 F1a 로 간다. 안내창은 띄우지 않는다(F-USR-14). 재발급은 시도하지 않는다(위 「토큰 재발급과 로그인 끝」, `lib/sessionEnd.ts` 탁유진).
- 로그인 응답 `replacedOtherDevice`가 true면 토스트 「다른 기기의 로그인을 끊었어요」(탁유진).
- 실시간 연결로는 알리지 않는다(명세 RT-19 제외). 서버가 앞 기기의 연결을 끊으면 앱이 다시 이으려다 401 을 받고, 이어 부르는 REST 요청이 `SESSION_REPLACED` 를 받아 위와 같이 끝난다.

## 시안과 접근성

색과 글자는 `src/ui/theme.ts` 토큰으로만 쓴다(값과 피그마 근거는 [디자인 토큰](design-tokens.md)). 긴 화면 바탕 `bg` `#F7F7F1`(홈 시안 v2·시작 화면은 `surface` `#FFFFFF`), 글자 `ink` `#101B38`, 보조 글자 `muted` `#5B6150`, 주 색 `action` `#4E5738`(주 버튼은 `gradients.action` `#6A7650 → #4E5738`), 카키 `khaki` `#8C9474`, 제목은 Jua, 하단 큰 버튼은 Do Hyeon, 큰 금액은 Noto Sans KR Black이다. 수달 그림은 `assets/otter/`에 있다. 받을 돈·갚을 돈은 당사자 관점에서 쓰고 금액에는 원 단위를 붙인다. 색과 함께 「연체」, 「서명 대기」, 「완납」처럼 상태를 글자로 제공한다. AI가 채운 화면에는 AI 표시를 한다. 작은 화면과 큰 글자에서도 서명 원문, 금액, 하단 버튼까지 닿는지 확인한다.

## 끝난 약속(F9c, F9d, F9e) 기준

13번 묶음(WBS 4.5.12, 4.5.13, 4.5.17, 탁유진). 피그마 12.20 판 F9c 2362:51, F9d 2366:52, F9e 2370:52. 화면은 `src/features/done/`, 글과 계산은 `src/domain/closed.ts`, 목업은 `src/api/mock/fixtures/closedStory.ts`.

- **주소**: `/contract/[id]/done` 은 F9e(끝난 약속 상세). `?view=paid` 이고 약속이 완납(`COMPLETED`)이며 살아 있는 회차가 2개 이상이면 F9c(완납, 빌려준 사람 「모두 받았어요」 판 셋, 빌린 사람 「모두 갚았어요」 판 둘). 한 번에 갚은 약속은 F9c 를 거치지 않고 F9e 다. 진행 중인 약속은 약속 상세로, 연결 단계에서 끊긴 약속은 홈으로 바꿔 연다. 약속 상세로 보내는 것은 이 주소를 연 뒤 약속을 한 번 새로 읽은 다음에만 한다(캐시의 옛 「상환 중」으로 보내지 않게, 그동안 빈 틀). 그 읽기가 실패하면 캐시대로 약속 상세로 가고, 완납, 취소, 협상 종료는 더 바뀌지 않는 상태라 기다리지 않는다. 완납 약속의 회차도 열 때마다 새로 읽는다. 캐시에 아직 안 낸 회차가 있으면(다른 기기에서 갚기 전에 읽은 것) 새로 읽을 때까지 빈 틀, 읽지 못하면 불러오지 못함(F9c a2, F9e a1)이고, 모두 낸 캐시면 바로 그린다. `/(tabs)/me/closed` 는 F9d(끝난 약속 보기).
- **들어오는 곳**: 들어옴 F5b(빌려준 사람)와 갚기 F6a, F6g s4(빌린 사람)에서 완납된 나눈 약속이면 「완납 확인서 보기」(가안 글) → 홈을 거쳐 F9c(`useDetailLinks.ts` `goPaidOff`). F6b(한 번에 갚기)의 길은 그대로 F9e(`goDone`). F10a 「끝난 약속 보기」 → F9d. F9d 줄 → F9e.
- **가는 곳**: F9c 「끝난 약속 보기」, F9e 「끝난 약속 목록」 → F9d(스택에 있으면 그리로 돌아감, `useClosedLinks.ts` `goClosedList`. 내 정보 탭을 연 적이 없으면 아래에 내 정보를 깔아 뒤로가 F10a 로 간다). 글자 버튼 「홈으로」 → 홈. 회차별 영수증 「영수증 ›」 → `/contract/[id]/receipt/[no]?from=paid`(F9c) 또는 `from=closed`(F9e). 이렇게 연 영수증은 앱바 뒤로, 안드로이드 뒤로, 오른쪽 버튼이 연 화면으로 돌아가고, 바로 들어왔으면 그 화면을 연다(불러오는 중과 정상 화면. 불러오지 못함, 볼 수 없음 알림창은 화면을 덮어 뒤로가 눌리지 않고, 알림창의 「홈으로」는 홈). 오른쪽 버튼 글은 가는 곳 이름으로 F9c 면 「완납 확인서 보기」, F9e 면 「끝난 약속 보기」(가안).
- **좁은 화면**: 약속 카드 금액은 자르지 않고 상대 아이디가 줄어 「…」로 비킨다. 그래도 모자라면(긴 금액) 잰 폭으로 금액 글자만 한 번에 줄인다(웹도 같음). 재기 전 첫 화면에 넘칠 것 같은 금액은 잴 때까지 감춰 크게 그렸다 줄어들지 않는다. F9d 줄은 아이디가 남은 자리만 써서 먼저 다 비키고(320 폭에서도 「이하린」은 그대로), 이름만으로 넘칠 때만 이름이 「…」로 줄고 금액 타일 80 안 금액은 글자만 줄인다. 회차별 영수증 줄은 폭 380 미만에서 줄 안 간격을 줄이고 배지 자리를 78(가장 넓은 배지 「이번 차례」)로 고정해 날짜 줄을 한 줄에 두고 금액 칸을 줄마다 맞춘다. 완납 확인서 회차 표는 390 에서 피그마 칸(번호 242 부터), 380 미만은 칸을 좁히고 영수증 번호를 11 로 줄인다(번호는 자르지 않음). F9d 줄의 끝난 날은 자리가 모자라면 알약 아래로 내려간다. 찾기 칸과 날짜 칸은 피그마대로 흰 51 칸(`parts/DateBox.tsx`, 공통 Field 는 그대로).
- **데이터**: 약속(API-CTR-02), 회차(API-TR-03), 문서 목록(API-DOC-02), 완납 확인서와 증명서(API-DOC-03), 차용증 판(API-DOC-01 `type=SIGNED&version=`), 끝난 약속 목록(API-CTR-01 `scope=CLOSED`, `closedType`, `peerLoginId`, `from`, `to`). 금액, 회차, 날짜, 문서 번호, 두 사람은 모두 서버 값을 그대로 그린다. 검색과 거르기도 서버가 한다.
- **F9c b2**: 문서 목록에 완납 확인서와 증명서가 아직 없으면 기다림 타일(「확인서를 만들고 있어요」, 「증명서도 만들고 있어요」)을 그리고 3초마다 문서 목록을 다시 읽어 생기면 미리보기로 바꾼다. 두 문서는 따로 보아 하나만 있으면 그 문서는 미리보기와 PDF 버튼, 없는 쪽만 기다림(증명서만 없으면 「증명서를 만들고 있어요」, 가안). 다시 읽기는 10번(약 30초)까지이고 실패하면 바로 멈춘다. 멈추면 「확인서가 아직 안 나왔어요」(실패면 「문서를 불러오지 못했어요」) + 「다시 불러오기」(가안, 누르면 다시 10번). 두 문서가 생기거나 화면을 떠나도 멈춘다. F9e 도 완납 약속이면 같게 기다린다(F6b s4 에서 바로 오는 길).
- **늦은 영수증**: 다 낸 회차에 영수증 번호가 아직 없으면 F9c, F9e 는 회차를 3초마다 10번까지 다시 읽어 「영수증 ›」을 더한다(약속 상세와 같은 한도). 완납인데 새로 읽은 회차가 아직 안 낸 것으로 와도(서버 회차가 늦음) 같은 한도로 다시 읽고, 그동안 그 줄은 받은 날을 비운다(상환일을 받은 날처럼 적지 않음).
- **미리보기 자리**: 확인서, 증명서 내용(API-DOC-03)을 읽는 동안은 도는 표시, 읽지 못하면 「문서를 불러오지 못했어요」 + 글자 버튼 「다시 불러오기」(가안, 그 문서 하나만 다시 읽음). 빌려준 사람 F9c 는 판 안, 빌린 사람 F9c 와 F9e 는 「보기 ›」로 펼친 자리에 그린다. 두 사람 아이디는 확인서 내용의 아이디를 먼저 쓴다. 이미 본 문서를 다시 읽다가 볼 수 없음(`src/domain/cannotSee.ts`)이 오면 예전 내용을 지운다: `NOT_PARTY`, `CONTRACT_NOT_FOUND`, 본문에 코드가 없는 403 은 약속 전체를 볼 수 없는 것이라 화면 전체가 「이 약속은⏎볼 수 없어요」, `DOCUMENT_NOT_FOUND`, 본문에 코드가 없는 404 는 그 문서 자리만 「문서를 불러오지 못했어요」(다른 문서는 그대로). 그 뒤 다시 읽기가 다른 오류로 끝나도 새 내용을 받기 전에는 볼 수 없음 화면을 풀거나 예전 내용을 되살리지 않고, 화면을 떠날 때 그 캐시를 지운다(다른 화면이 쓰는 중이면 그대로). 약속, 회차, 문서 목록 다시 읽기도 같은 규칙이고 볼 수 없음이면 화면 전체가 「이 약속은⏎볼 수 없어요」다(`done/shared/hooks/useSeenRead.ts`). 인터넷 끊김, 5xx 같은 다른 오류면 예전 내용을 그대로 둔다.
- **PDF**: 흰 PDF 버튼은 피그마대로 52 높이 r16(`parts/ClosedParts.tsx` `PdfButton`, 잠금, 처리 중, 흐림은 공통 Button 과 같음). 「완납 확인서 PDF 저장」, 「거래 내역 증명서 PDF 저장」은 가진 5분 주소가 아직 살아 있으면 그것을 열고, 없거나 곧 끝나면 문서를 다시 읽어 받은 주소를 연다(주소는 저장소에 두거나 로그에 남기지 않음). 누를 때 이미 다시 읽는 중이면 그 결과를 기다린다. 볼 수 없음이 온 문서의 옛 주소는 열지 않는다. 여는 사이에 다른 읽기(약속, 회차, 문서 목록, 두 문서)가 볼 수 없음으로 끝나 a2 로 바뀌면 받은 주소도 열지 않고 준비한 새 창을 닫는다(`repay/shared/hooks/watchDenied.ts`, 차용증 「보기 ›」와 영수증도 같음). 화면을 열 때 이미 캐시에 있던 주소는 방금 받은 것으로 치지 않는다(`usePdfReceived.ts`, 영수증과 같음). 만드는 중(`GENERATING`)이면 버튼이 흐린 「PDF 만드는 중」 + 아래 한 줄(F9c b1, F9e b4, 목업은 피그마처럼 완납 확인서만)이고 화면이 보일 때 3초마다 한 번에 10번(약 30초)까지 다시 읽는다. 한도에 닿거나 읽기가 실패하면(인터넷 끊김, 5xx) 멈추고 버튼이 평소 글로 풀린다. 누르면 다시 읽어 PDF 가 있으면 열고, 아직 만드는 중이면 알림창 없이 다시 10번까지 읽고, 읽기가 실패하면 아래 실패 알림창이다(영수증 「PDF 저장」도 같은 규칙, `repay/shared/hooks/usePdfMaking.ts`). 열면 토스트 「완납 확인서 PDF를 열었어요」 또는 「거래 내역 증명서 PDF를 열었어요」, 못 열면 F9c a1 「PDF를 저장하지 못했어요」, F9e b5 「PDF를 받지 못했어요」. 차용증 「보기 ›」는 누를 때마다 그 판을 새로 읽어 PDF 를 열고(토스트 없음, 여는 동안 그 자리에 도는 표시, 인터넷이 끊겨도 읽기를 시작해 실패하면 빈 창을 닫고 b5. 여는 동안 누른 다른 판은 버리고, b5 「다시 받기」는 실제로 읽던 판을 다시 연다), 취소된 약속 차용증(`downloadable=false`)은 「보기만 돼요」 설명을 그리고 연다.
- **F9d**: 말풍선 건수는 거르지 않은 전체 목록 수. 찾기, 기간, 상태 칩을 바꾸면 그 조건으로 다시 읽고 새 결과가 오기 전까지는 앞 목록을 흐리게 두고 위에 도는 표시(`useClosedContracts`). 거른 목록을 읽지 못하면 찾기와 칩은 그대로 두고 목록 자리에 「끝난 약속을 불러오지 못했어요」 + 「다시 불러오기」(가안), 이미 보이는 목록의 다시 읽기 실패는 목록을 그대로 둔다. 화면이 보일 때마다 목록을 새로 읽어 방금 끝난 약속이 빠지지 않는다(`done/shared/hooks/useRereadClosedLists.ts`, F10a 건수도 같음. 고른 조건, 스크롤, 보던 목록은 그대로고 안 보일 때는 읽지 않음. 다시 보일 때 전부터 돌던 요청은 완납 전의 답일 수 있어 버리고 새로 보냄). 서버가 금액을 주지 않은 줄은 금액 타일이 없다. 기간 칩(1개월, 3개월, 6개월, 1년, 전체)은 오늘을 끝 날짜로 두 칸을 채우고, 칸은 숫자만 쳐도 점을 넣는다. 시작이 끝보다 늦으면 b4(빨간 글, 「이 기간으로 보기」 흐림 + 「날짜를 고치면 볼 수 있어요」). 목록은 끝난 날 해마다 묶는다. 결과가 없으면 b2(아이디), b6(기간), 하나도 없으면 b3(찾기, 기간, 칩 숨김). 20건씩 읽고 끝 가까이 내리면 다음 쪽(`nextCursor`)을 이어 읽는다(12.29). 다음 쪽만 읽지 못하면 목록은 두고 끝에 「다음 약속 다시 불러오기」(가안). 조건을 바꾸면 첫 쪽부터, 기간을 고르는 동안에는 이어 읽지 않음, 새로 읽어도 보던 쪽 수 그대로, 쪽이 밀려 겹친 줄은 한 번만. 열쇠는 `contractKeys.closedPagesOf`(내 정보 건수의 `list('CLOSED')` 와 데이터 모양이 달라 나눔, 둘 다 `lists` 아래).
- **협상 종료와 금액 없음**: F9e 협상 종료는 문서 판이 없어 문서 목록을 읽지 않는다. 약속 금액(`latestOffer`)이 없거나 상대가 거둔 제안(`WITHDRAWN`, F-CTR-12, 협상 기록과 같은 규칙)이면 말풍선과 취소 카드의 금액, 「약속 금액」 줄을 그리지 않는다(`src/domain/closed.ts` `agreedAmount`). 내가 거둔 제안의 금액은 그대로 그린다.
- **완납을 기다리는 주 버튼**: 들어옴 F5b, 갚기 F6a s4 에서 나눈 약속의 회차가 모두 다 받음인데 약속이 아직 완납이 아니면(완납 다시 읽기 중) 주 버튼을 처리 중으로 잠근다. 완납이 오면 「완납 확인서 보기」, 다시 읽기가 끝나거나 실패하면 지금 버튼(F5b 「홈으로」, F6a 「영수증 보기」).
- **불러오기**: 불러오는 중은 빈 틀(말풍선, 수달, 판 자리, 앱바 뒤로는 읽은 뒤와 같은 곳), 불러오지 못하면 F9c a2 「완납 기록을 불러오지 못했어요」, F9d a1 「끝난 약속을⏎불러오지 못했어요」(조건 없는 목록을 처음부터 못 읽었을 때만), F9e a1 「약속을⏎불러오지 못했어요」(「다시 불러오기」), 약속한 두 사람이 아니면 F9e a2 「이 약속은⏎볼 수 없어요」.
- 이자, 지연손해금 줄과 QR 은 없다(1차 범위 밖).

개발 모드 목업 주소(`?devState=` 값, 시험에서는 `setClosedScenario` 로 바로 바꿈). 앞과 다른 값으로 열면 끝난 약속 목업에서 읽은 캐시만 비우고 새 상황으로 처음부터 읽는다(`done/shared/hooks/useClosedDevState.ts`, 실제 빌드에는 영향 없음). 로그인 사용자는 박도윤, 오늘은 2027-03-31.

| 화면 | 주소 | 값 |
| --- | --- | --- |
| F9c 빌려준 사람(이하린 30만원, 2회차 나눔) | `/contract/1301/done?view=paid` | 없음 s1~s3, `b1` PDF 만드는 중, `b2` 확인서 만드는 중(몇 초 뒤 생김), `a1` PDF 저장 실패, `a2` 불러오지 못함, `docFail` 확인서와 증명서 내용만 읽지 못함, `half` 증명서만 몇 초 늦음, `late` 확인서가 끝내 안 나옴(30초 뒤 「다시 불러오기」), `receipt` 마지막 회차 영수증이 몇 초 늦음 |
| F9c 빌린 사람(같은 약속의 이하린 쪽) | `/contract/1302/done?view=paid` | F9c 와 같은 값 |
| F9e 완납(이하린 30만원) | `/contract/1301/done` | 없음 s1, `b4` PDF 만드는 중, `b5` PDF 받기 실패, `a1` 불러오지 못함, `a2` 볼 수 없는 약속, `making` 확인서 만드는 중(몇 초 뒤 생김), `docFail` 확인서와 증명서 내용만 읽지 못함, `half`, `late`, `receipt`(F9c 와 같음) |
| F9e b1 한 번에 갚은 약속(정유나 5만원, 갚은 쪽) | `/contract/1303/done` | F9e 와 같은 값 |
| F9e b2 협상 종료(김서준 20만원) | `/contract/1304/done` | 없음(30일 지나 「지웠어요」), `recent`(30일 안, 가안 「지워요」) |
| F9e s2 취소된 약속(최민재 5만원) | `/contract/1305/done` | F9e 와 같은 값 |
| F9e 예전 완납 약속(이하린 10만원) | `/contract/1306/done` | F9e 와 같은 값 |
| 연결 단계에서 끊긴 약속 | `/contract/1307/done` | 홈으로 바뀜 |
| F9d 끝난 약속 보기 | `/me/closed` | 없음 s1, `b3` 하나도 없음, `a1` 불러오지 못함. b1, b2, b4, b6 은 화면에서 찾기와 기간으로 연다(b2 아이디 `jiwoo_han`, b6 기간 2027.02.01 ~ 2027.02.28) |
