# 바로바로 프론트엔드

바로바로는 두 사람이 돈을 빌려주고 갚는 과정을 함께 관리하는 서비스다. 한 약속 안에서 상대를 확인하고, 조건을 주고받고, 같은 버전의 차용증에 서명한다. 체결 후에는 대여 송금, 회차별 상환, 조건 변경, 완납까지 이어진다. 빌려주는 사람과 빌리는 사람은 **계약마다** 정해진다. 이 저장소는 사용자 앱(Expo SDK 58, React Native 0.88, TypeScript, expo-router)이다. 화면은 웹에서 먼저 만들고, 백엔드는 목업으로 시작해 나중에 연결한다.

## 처음 합류한 날

Node 24, npm 11 기준이다. 잠금 파일은 `package-lock.json` 이다.

```powershell
git clone --branch develop https://github.com/cnsFinalProject/FrontEnd.git
cd FrontEnd
npm install
cp .env.example .env
npm run web
```

브라우저에서 홈 탭이 뜨면 된다. 개발 모드에서는 오른쪽 아래 `DEV` 버튼으로 예외 상태 스위치를 연다.

포트원 본인인증 창은 웹과 휴대폰 앱 모두 열린다. 휴대폰은 Expo Go 로도 된다: `.env` 에 `EXPO_PUBLIC_PORTONE_STORE_ID`, `EXPO_PUBLIC_PORTONE_CHANNEL_KEY`(테스트 채널, 공개 값)를 넣고 `npx expo start --go` 로 켠 뒤 Expo Go 로 QR 을 찍는다(이 저장소에는 `expo-dev-client` 가 있어 그냥 `npx expo start` 는 개발 빌드용 QR 이다). 이미 만든 개발 빌드(카카오 확인용)는 새 네이티브 부품(`react-native-webview`, `expo-crypto`)이 들어가 다시 만들어야 한다. 자세한 것은 [docs/frontend.md](docs/frontend.md) 「휴대폰 앱에서 포트원 창 확인」.

안드로이드에서 차용증 PDF 를 앱 안에서 보려면 개발 빌드를 다시 만들어야 한다(`npx expo run:android`, 4.4.10 에서 `react-native-pdf-renderer` 를 더함). Expo Go 와 그 전에 만든 개발 빌드에서는 「이 휴대폰에서는 앱 안에서 PDF를 볼 수 없어요」 안내가 뜬다(시험으로만 봄, 기기에서는 못 봄). 웹과 iOS 는 다시 만들지 않아도 된다.

카카오 로그인은 네이티브 SDK라서 웹과 Expo Go에서 돌지 않는다. 개발 빌드(`expo-dev-client`)에서 확인한다. 가입은 아이디·비밀번호로만 하고, 가입한 뒤 카카오를 연동하면 그다음부터 카카오로 로그인할 수 있다(12.09 팀 확정).

```powershell
npx expo run:android
```

로컬 빌드(`npx expo run:android`, Android Studio 필요)와 EAS(`npx eas-cli build --profile development --platform android`, `eas.json`) 둘 다 된다. 카카오 부품이 들어가(4.1.8) 그 전에 만든 개발 빌드는 다시 만들어야 한다. 카카오 네이티브 앱 키는 `.env` 의 `EXPO_PUBLIC_KAKAO_NATIVE_APP_KEY` 에 넣고, 넣거나 바꾸면 개발 빌드를 다시 만든다. 키가 없어도 앱은 만들어지고 카카오만 「준비 중」이다. 지금은 서버가 아직 카카오 액세스 토큰을 받지 않아 키가 있어도 꺼 두었다. 차례는 [docs/frontend.md](docs/frontend.md) 「카카오」.

안드로이드 패키지명은 `com.baroborrow.app` 이다(`app.json` `android.package`, 영문 이름 BaroBorrow 에 맞춤, 12.23 결정). 앱을 가르는 이름이라 바꾸면 다른 앱으로 설치된다. iOS 번들 ID(`ios.bundleIdentifier`)도 같은 이름이다. 환경 변수를 읽어야 하는 카카오 설정만 `app.config.ts` 에 있고 나머지는 모두 `app.json` 에 있다.

`android/`, `ios/` 는 이때 생기는 산출물이라 커밋하지 않는다.

| 지금 하려는 일 | 먼저 볼 문서 |
| --- | --- |
| 맡은 화면의 사용자·권한·완료 조건 찾기 | [요구사항 목록](docs/requirements.md) |
| 화면을 나누고 두 사람의 상태를 맞추기 | [프론트 구현·연동 가이드](docs/frontend.md) |
| 화면 파일 이름과 위치 찾기 | [앱 폴더와 파일 나누기](docs/structure.md) |
| 색·글꼴·둥글기·그림자 값과 피그마 근거 | [디자인 토큰](docs/design-tokens.md) |
| 작업 이슈 작성, 브랜치 생성, PR과 CodeRabbit 리뷰 | [기여 가이드](CONTRIBUTING.md) |
| AI 코딩 도구에 작업 맡기기 | [AGENTS.md](AGENTS.md) |

## 스크립트

| 명령 | 하는 일 |
| --- | --- |
| `npm run web` | 웹으로 개발 서버 실행 (화면 개발 기본) |
| `npm start` | 개발 서버 실행 (QR, 개발 빌드 연결) |
| `npm run android` / `npm run ios` | 에뮬레이터·기기에서 실행 |
| `npm run typecheck` | `tsc --noEmit` 타입 검사 |
| `npm run lint` | `expo lint` (eslint-config-expo) |
| `npm test` | `src/**/*.test.ts` 를 Node 내장 테스트로 실행 |
| `npm run check` | typecheck, lint, test 를 차례로. PR 전에 돌린다 |
| `npm run build:web` | `dist/` 로 웹 정적 빌드 |

`develop`과 `main` 대상 PR 및 push에서 `app-check`가 타입 검사, 린트, Expo 웹 빌드와 테스트를 실행한다. 테스트는 넷으로 나눠 동시에 돌리고, 모두 성공해야 `app-check`가 통과한다.

## 폴더와 주인

코드는 다른 멤버가 쓰고 주인이 검토한다([docs/structure.md](docs/structure.md) 4-0절). 주인 아닌 파일을 고쳤으면 PR 본문에 「○○님 파일 수정: 이유」를 적고 주인에게 리뷰를 받는다. 공통 파일(`app/_layout.tsx`, `package.json`, `app.json`)에 패키지를 더할 때는 PR 제목에 `[deps]` 를 붙인다.

```
app/                          expo-router 화면 (파일 = 화면)
  _layout.tsx                 진성민  Query, 안전 영역, 글꼴, DEV 스위치, 로그인 문(4.1.3 탁유진)
  index.tsx, +not-found.tsx   진성민, 탁유진  저장된 로그인으로 첫 화면 고르기, 없는 주소는 첫 화면으로
  (auth)/                     탁유진  F1a~F1m 로그인, 가입, PIN, 계정 찾기
  (tabs)/_layout.tsx          탁유진  하단 탭: 홈, 도우미, 캘린더, 내 정보
  (tabs)/home.tsx             탁유진  F1e, F1f
  (tabs)/helper.tsx           탁유진  F5d 상환 일정 도우미, 7j~7m 묶음 조정 (12.22 조정)
  (tabs)/calendar.tsx         탁유진  F5f
  (tabs)/me/                  탁유진  F10a~F10h, closed = F9d 끝난 약속 보기(임시 위치)
  connect/                    진성민  F2a~F2e 상대 연결 (F2f 신고는 넣지 않는 쪽(가안))
  contract/[id]/index.tsx     탁유진  F5a, F5c 약속 상세
  contract/[id]/negotiate/    진성민  F3a~F3f 협상
  contract/[id]/sign/         진성민  F4a, F4b, F4c, F4e, F4h, F4m 서명, sign/document = F4n 차용증 보기(갚는 중 새 차용증이면 7n)
  contract/[id]/fund/         진성민  F4f, F4i, F4j, F4o 대여 송금
  contract/[id]/repay/        탁유진  F6a, F6b, F6f, F6g 갚기
  contract/[id]/received.tsx  탁유진  F5b, F6e 갚은 돈이 들어옴(빌려준 사람)
  contract/[id]/overdue/      탁유진  F8b, F8d 연체
  contract/[id]/change/       진성민  7a~7f, 7h, 7o, 7p 갚는 중 변경 (7n은 sign/document, review = 7b 받는 쪽), 7j~7m 묶음 조정은 helper(docs/structure.md 4-12절)
  contract/[id]/receipt/[no]  탁유진  영수증
  contract/[id]/done.tsx      탁유진  F9c, F9e 완납
src/
  features/                   각자    진짜 화면, 기능 폴더 주인대로 (지금은 connect/ F2a 만, docs/structure.md)
  types/                      진성민  도메인 타입 (Role, Installment, Contract, ChangeRequest)
  api/client.ts, api/mock/    진성민  fetch 래퍼, 목업 틀
  api/connectRefresh.ts       진성민  연결 요청 뒤 다시 읽기, 받거나 거절한 초대 표시
  api/<도메인>.ts             각자    contract, connect, change, sign, fund, user, document 진성민 / account, repay, notice, auth, assistant(도우미) 탁유진
  api/mock/fixtures/          각자    자기 api 파일의 목업 데이터와 상태(연결 목업 connect.ts 는 실제 시계로 3분 만료)
  domain/                     진성민  회차 계산, 남은 시간 표시
  store/devState.ts           진성민  예외 상태 스위치
  dev/                        진성민  DEV 패널, 화면 자리 표시, 부품 갤러리(/dev/ui)
  ui/                         진성민  디자인 토큰, 공통 부품
  ui/sign/                    진성민  서명 원문 SignDocument, 손서명칸 SignaturePad, 남은 횟수 ChangeQuota(아직 없음)
  lib/kakao.ts, lib/session.ts 탁유진 카카오 로그인 창(kakao.ts, 앱 kakaoSdk.ts, 웹 kakaoSdk.web.ts, 돌아온 주소 kakaoReturn.ts), 로그인 토큰과 기기 번호(session.ts, sessionSetup.ts, webSessionStorage.ts, 로그인 잠금 oneAtATime.ts, 재발급 tokenRefresh.ts, 로그인 끝과 가입 덜 마침 sessionEnd.ts)
assets/                       탁유진  그림 자원 (목록·피그마 노드는 assets/README.md)
  brand/                              앱 아이콘, 파비콘, 로고(svg·png)
  otter/                              수달 그림 @2x·@3x
  avatar/                             프로필 기본·예시 사진 @2x·@3x
  icons/                              종, 화면 아이콘, 하단 탭 v2 아이콘(svg)
docs/                         진성민  문서 (design-tokens.md 포함, 디자인 토큰 값과 피그마 1208 근거, 부품 실측)
```

지금 화면 파일은 화면 번호와 주인만 보이는 자리다(F2a `/connect`, `/connect/qr` 는 만듦). 진짜 화면은 `src/features/`에 만든다([docs/structure.md](docs/structure.md)). 알림함은 홈 종으로 여는 `app/(tabs)/inbox.tsx` 다.

## 목업과 실제 API

화면은 `src/api/<도메인>.ts` 함수(또는 그 Query 훅)만 부른다. 함수 안에서 `.env` 의 `EXPO_PUBLIC_USE_MOCK` 으로 갈린다.

| 값 | 동작 |
| --- | --- |
| `EXPO_PUBLIC_USE_MOCK=1` (기본) | `mockCall` 로 300ms 뒤 `src/api/mock/fixtures/` 데이터를 돌려준다. DEV 스위치(연체, 변경 요청 답 기다림, 네트워크 오류 등)를 반영한다 |
| `EXPO_PUBLIC_USE_MOCK=0` (또는 값 없음) | `request()` 로 `EXPO_PUBLIC_API_BASE_URL` + `/api/v1` + 명세 Path 를 호출한다. 실패는 언제나 `{code, message, status}`(서버가 주면 `fieldErrors`, `details`, `traceId` 도)로 던진다. 주소는 https 여야 하고, http 는 내 컴퓨터(`localhost`, `127.x`, `[::1]`)와 개발 서버로 켠 앱의 같은 공유기 주소만 된다(그 밖은 보내지 않고 `INSECURE_API_BASE`. PIN, 서명, 갚기는 빌드한 앱에서 https 만) |

`.env` 를 바꾼 뒤에는 개발 서버를 다시 켠다. 기본 목업은 시안 v2 이야기(이하린 ↔ 박도윤, 30만원 3회, 오늘 2027-02-19)다.

새 API 파일을 더하는 순서는 `src/api/contract.ts` 를 본뜬다.

1. `src/api/mock/fixtures/<도메인>.ts` 에 목업 데이터, `src/api/<도메인>.ts` 에 함수: `if (USE_MOCK) return mockCall((flags) => …)`
2. 실제 분기는 `request<T>(명세 Path, { method, body, query })`. 응답 타입은 `src/types` 의 명세 이름(`ContractDetail` 등)을 그대로 쓰고, 앱 값이 더 필요할 때만 변환 함수(`contract.ts` 의 `toContract` 는 앱 역할 `me` 를 붙임)를 둔다
3. 같은 파일에 Query 훅(`useXxx`)과 query key(`contractKeys` 처럼)
4. 명세 v0.6.15 에 없는 응답이면 [src/api/MISSING.md](src/api/MISSING.md) 에 한 줄

함수 이름과 응답 모양은 [API 명세서 초안 v0.6.15](https://docs.google.com/spreadsheets/d/1nfnk0jAO105-nyPKWJTR9U83tyCmRBeI0baBh3F-f0k)(2026-12-14)를 따른다. 서비스별 백엔드 레포에는 아직 API 문서가 없어 이 시트가 정본이다. [팀 협업 규칙](https://github.com/cnsFinalProject/.github/blob/main/CONTRIBUTING.md)

## 디자인

사용자 앱의 색, 글꼴, 둥글기, 그림자, 간격은 피그마 「1208 프론트」에서 잰 값으로 `src/ui/theme.ts` 에 있다(판, 타일, 주 버튼, 꺼진 버튼, 앱바 제목은 12.15 결 값으로 바꿈). 값과 근거는 [docs/design-tokens.md](docs/design-tokens.md), 그림 자원 목록은 [assets/README.md](assets/README.md).

프론트 담당은 진성민·탁유진이다. 작업 이슈마다 구현자 한 명을 정하고, 다른 한 명은 상대 역할의 화면과 실패 후 복귀까지 확인한다.
