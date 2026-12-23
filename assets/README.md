# assets

그림 자원. 피그마 NOD 목업 「1208 프론트」(1257:2)에서 12.09 에 내보냈다. 주인: 탁유진.

- PNG 는 `@2x`, `@3x` 두 벌만 있다. 12.09 판은 피그마 원본 그림이 @2x 해상도라 **@3x 는 업스케일**이다(더 선명하지 않다). 12.15 수달 판은 아래 표의 메모 참고(원본이 3배보다 작은 것만 업스케일). 1x 파일은 두지 않았다. `require('…/otter-peek.png')` 처럼 확장자 앞 이름만 쓰면 Metro 가 기기 밀도에 맞는 파일을 고른다(웹 확인 12.09).
- SVG 는 `react-native-svg-transformer`(metro.config.js)로 컴포넌트가 된다. `import Bell from '…/assets/icons/bell.svg'` → `<Bell width={24} height={24} />`.
- 로고는 글자 노드를 윤곽선으로 내보낸 SVG 다. 글꼴을 안 불러도 같은 모양이 나온다.
- 하단 탭은 홈 시안 v2(`tab-v2-*`)만 넣었다. 옛 판 탭 아이콘과 탭 바 전체 참고 그림은 넣지 않았다. `tab-v2-home`(비선택 홈)은 피그마에 없어서 선택 아이콘 색만 `#59664D` 로 바꾼 것이다.
- 「쓰인 곳」은 그 그림이 나오는 노드 수, 「화면」은 피그마 프레임 이름이다.

| 폴더 | 기존 파일 |
| --- | --- |
| `brand/` | `baroborrow.png`(앱 아이콘), `adaptive.png`(안드로이드 아이콘), `favicon.png`(웹) — app.json 이 쓴다 |

## 수달 (`otter/`)

12.15 에 피그마 NOD 목업의 수달 이미지 칠 65종을 같은 그림끼리 묶어 29종을 더했다(진성민). 묶음마다 가장 큰 원본을 받아 투명 여백을 자르고, 본체 밖 점과 가장자리 흰 띠를 정리했다. 한 마리 수달은 긴 변 1x 160(@2x 320, @3x 480), 장면 그림은 240, 카카오, 프로필, 달력은 200, 악수 둘은 352. 원본이 3배보다 작으면 업스케일했다(아래 메모). 12.09 판 중 `otter-peek` 은 흰 테두리가 보여 새 판으로 바꿨고, `otter-peek-home`(peek 와 바이트까지 같음), `otter-sad`, `otter-pinky`(아래가 잘리고 떨어진 조각) 는 지웠다. 같은 그림의 새 판은 `otter-comfort`, `otter-pinky-full` 이고, 옛 포즈 이름은 코드에서 새 판 파일을 쓴다. `otter-handshake-duo`(그림자 포함)는 그대로 두고 그림자 없는 새 판은 `otter-handshake-duo-flat`. 코드에서 쓰는 이름(포즈)은 [src/ui/README.md](../src/ui/README.md).

| 포즈 | 파일(@2x, @3x) | 그림 | 쓰인 흐름 | 메모 |
| --- | --- | --- | --- | --- |
| `peek` | `otter-peek` | 판 위로 고개 내밈, 체크 배지(기본) | 7번, F1~F10 대부분(노드 715개) | 12.15 600x581 판으로 바꿈(흰 테두리 정리) |
| `peekHome` | `otter-peek`(파일 따로 없음) | peek 와 같은 그림 | 홈 시안 v2 | 옛 이름. 12.09 `otter-peek-home` 은 바이트까지 같아 지움 |
| `peekSweat` | `otter-peek-sweat` | 판 위로 고개, 땀 흘리는 아쉬운 얼굴 | 7b, F1, F10 |  |
| `comfort` | `otter-comfort` | 걱정스런 얼굴로 두 손 모음(토닥), 전신 | 7c, F3c, F3d, F3f, F4b, F4m, F8, F10f | @3x 업스케일 |
| `sad` | `otter-comfort`(파일 따로 없음) | comfort 와 같은 그림 | 7c | 옛 이름. 12.09 `otter-sad` 은 아래가 잘리고 조각이 붙어 지움 |
| `pinkyFull` | `otter-pinky-full` | 새끼손가락 약속, 전신 | 7d, F2a, F4c, F4e, F4h | @3x 업스케일. 원본 잘림(아래가 캔버스 끝에서 평평하게) |
| `pinky` | `otter-pinky-full`(파일 따로 없음) | pinkyFull 과 같은 그림 | 7d | 옛 이름. 12.09 `otter-pinky` 는 아래가 잘리고 조각이 붙어 지움. 원본 잘림(pinkyFull 과 같음) |
| `handshake` | `otter-handshake-duo` | 악수하는 두 수달, 그림자 포함 | F1a | 12.09 내보냄, 그대로. 이름 규칙 예외(파일은 -duo) |
| `handshakeFlat` | `otter-handshake-duo-flat` | 악수하는 두 수달, 그림자 없음 | F1a | @3x 업스케일. 이름 규칙 예외(파일은 -duo-flat) |
| `paper` | `otter-paper` | 종이와 연필 | 7a s1 s2, 7b s2 |  |
| `paperMagnifier` | `otter-paper-magnifier` | 종이와 돋보기(입금 확인) | F6c |  |
| `phone` | `otter-phone` | 휴대폰 들기, 전신 | 7a s3, 7b s1, F2, F3, F4e, F4f |  |
| `document` | `otter-document` | 서명된 서류와 통장 | 7d, F10b, F1c, F4h |  |
| `glassesRead` | `otter-glasses-read` | 안경 쓰고 서류 읽기 | 바로바로 ⑧ |  |
| `handsUp` | `otter-hands-up` | 만세(기쁨) | F1, F4f, F6b, F9c |  |
| `wave` | `otter-wave` | 손 흔들기(인사) | F1b, F2c | @3x 업스케일 |
| `wallet` | `otter-wallet` | 지갑 | F1c, F4j | @3x 업스케일 |
| `magnifier` | `otter-magnifier` | 돋보기 들고 반짝 | F1h, F2b, F4k | @3x 업스케일 |
| `card` | `otter-card` | 카드와 엄지척 | F3a, F3b, F6a | @3x 업스케일 |
| `chin` | `otter-chin` | 턱 괴고 생각 | F3a, F3b, F5d | @2x, @3x 업스케일 |
| `scratchSweat` | `otter-scratch-sweat` | 머리 긁적이며 땀(곤란), 전신 | F3f, F5d | @2x, @3x 업스케일 |
| `coin` | `otter-coin` | 금색 동전 | 바로바로 ⑥ |  |
| `bell` | `otter-bell` | 종 울리는 수달, 전신 | (시안 참고) | @3x 업스케일 |
| `bellHalf` | `otter-bell-half` | 종과 수달 상반신(알림함) | F9a, F9b | @2x, @3x 업스케일 |
| `calendar` | `otter-calendar` | 달력 28일 → 9일 | 7j |  |
| `calendarMoney` | `otter-calendar-money` | 달력을 보며 돈다발을 든 수달 | F5f, F5d | 피그마 2301:206 원본 600x565 을 줄임(@3x 480x452, @2x 320x301). 원본 잘림(오른쪽, 아래). 탁유진 12.23 더함 |
| `dash` | `otter-dash` | 엎드려 나는 전신, 가로로 긴 그림 | F4c, F4h |  |
| `kakao` | `otter-kakao` | 카카오톡 폰 들고 윙크 | F10c |  |
| `profile` | `otter-profile` | 프로필 배지와 연필 | F10a |  |
| `laptopId` | `otter-laptop-id` | 노트북 + 아이디 말풍선(책상 포함) | F1h |  |
| `laptopPassword` | `otter-laptop-password` | 노트북 + 비밀번호 말풍선 | F10d, F10g, F1h, F1i |  |
| `bankbook` | `otter-bankbook` | 파란 통장과 돈다발 | F1c | 원본 잘림(위, 아래, 오른쪽) |
| `pin` | `otter-pin` | 자물쇠 PIN 폰과 돈다발 | F1d | 원본 잘림(위, 아래, 오른쪽) |
| `findId` | `otter-find-id` | 돋보기 화면 폰과 돈다발(아이디 찾기) | F1h | 원본 잘림(위, 아래, 오른쪽) |

## 프로필 사진 (`avatar/`)

| 파일 | 피그마 노드 | 쓰인 곳 | 화면 | 메모 |
| --- | --- | --- | --- | --- |
| `avatar/avatar-default@2x.png · avatar-default@3x.png` | 1397:591 | 6 | AI · 입구 · 홈 (하단 탭 알림 → 도우미), F1f · F1f 긴 화면 | 프로필 기본 사진(회색 실루엣). 원본 72x72. 같은 그림 작은 판: 9cb233d5(60), 881c0468(44) |
| `avatar/avatar-sample-man@2x.png · avatar-sample-man@3x.png` | 1397:574 | 2 | AI · 입구 · 홈 (하단 탭 알림 → 도우미), F1f · F1f 긴 화면 | 예시 프로필(남, 최민재). 원본 72 |
| `avatar/avatar-sample-woman@2x.png · avatar-sample-woman@3x.png` | 1258:19242 | 3 | AI · 7d s1 변경 완료 (베이스 그대로), AI · 변경 완료 · 여러 장 묶음 (제안) | 예시 프로필(여, 박도윤). 원본 60. 같은 그림: 7412db68(52), 41c4501b(64), 902770d5(44) |

## 로고 (`brand/`)

| 파일 | 피그마 노드 | 쓰인 곳 | 화면 | 메모 |
| --- | --- | --- | --- | --- |
| `brand/logo-wordmark.svg · logo-wordmark@2x.png · logo-wordmark@3x.png` | 1258:17861 | 1 | F1a · F1a 새 안 화면 | 시작 화면 「바로바로」 Jua 44 글자를 윤곽선으로 내보냄 |
| `brand/logo-sub.svg` | 1258:17862 | 1 | F1a · F1a 새 안 화면 | 「BaroBorrow」 Noto Bold 12 자간 0.8 |
| `brand/logo-home-wordmark.svg` | 1397:519 | 3 | AI · 입구 · 홈 (하단 탭 알림 → 도우미), F1e · F1e 긴 화면, F1f · F1f 긴 화면 | 홈 헤더 「바로바로」 Jua 26 자간 -0.5 |
| `brand/logo-home-sub.svg` | 1397:520 | 3 | AI · 입구 · 홈 (하단 탭 알림 → 도우미), F1e · F1e 긴 화면, F1f · F1f 긴 화면 | 홈 헤더 「BaroBorrow」 Noto Bold 10 자간 0.6 |

## 아이콘 (`icons/`)

| 파일 | 피그마 노드 | 쓰인 곳 | 화면 | 메모 |
| --- | --- | --- | --- | --- |
| `icons/tab-v2-home-active.svg` | 1397:634 | 3 | AI · 입구 · 홈 (하단 탭 알림 → 도우미), F1e · F1e 긴 화면, F1f · F1f 긴 화면 | 홈 시안 v2 탭 홈(선택, #4E5738). 24x24 캔버스에 벡터 재배치 |
| `icons/tab-v2-home.svg` | 1397:634 | 3 | AI · 입구 · 홈 (하단 탭 알림 → 도우미), F1e · F1e 긴 화면, F1f · F1f 긴 화면 | 홈 시안 v2 탭 홈(비선택 색 #59664D로 바꾼 것, 피그마에 비선택 홈은 없음) |
| `icons/tab-v2-helper.svg` | 1397:636+1397:637 | 3 | AI · 입구 · 홈 (하단 탭 알림 → 도우미), F1e · F1e 긴 화면, F1f · F1f 긴 화면 | 홈 시안 v2 탭 도우미(반짝이 별, 노랑 채움) |
| `icons/tab-v2-calendar.svg` | 1397:639+640+641 | 3 | AI · 입구 · 홈 (하단 탭 알림 → 도우미), F1e · F1e 긴 화면, F1f · F1f 긴 화면 | 홈 시안 v2 탭 캘린더 |
| `icons/tab-v2-my.svg` | 1397:643+644 | 3 | AI · 입구 · 홈 (하단 탭 알림 → 도우미), F1e · F1e 긴 화면, F1f · F1f 긴 화면 | 홈 시안 v2 탭 내 정보 |
| `icons/tab-v2-active-pill-home.svg` | 1397:633+634 | 3 | AI · 입구 · 홈 (하단 탭 알림 → 도우미), F1e · F1e 긴 화면, F1f · F1f 긴 화면 | 선택 알약 54x28 (#F0F2E4→#DCE0C8) + 홈 아이콘 |
| `icons/bell.svg` | 1397:522 | 3 | AI · 입구 · 홈 (하단 탭 알림 → 도우미), F1e · F1e 긴 화면, F1f · F1f 긴 화면 | 알림함 종(노랑 채움 + 올리브 선) |
| `icons/icon-receive.svg` | 1397:535 | 3 | AI · 입구 · 홈 (하단 탭 알림 → 도우미), F1e · F1e 긴 화면, F1f · F1f 긴 화면 | 받을 돈 타일 아이콘(지갑+아래 화살표, #1F3A70) |
| `icons/icon-repay.svg` | 1397:546 | 3 | AI · 입구 · 홈 (하단 탭 알림 → 도우미), F1e · F1e 긴 화면, F1f · F1f 긴 화면 | 갚을 돈 타일 아이콘(지갑+위 화살표, #7A3A0E) |
| `icons/icon-plus.svg` | 1397:621 | 3 | AI · 입구 · 홈 (하단 탭 알림 → 도우미), F1e · F1e 긴 화면, F1f · F1f 긴 화면 | 「+ 가족한테 돈 빌리기」 더하기(노랑) |
| `icons/icon-back.svg` | 1258:37780 | 247 | 7a · 7a 긴 화면, 7a · a1 알림창 (12.08), 7a · a2 알림창 (12.08) 외 57장 | 헤더 뒤로 ‹ (#4E5738 계열) · 피그마에는 경로가 미세하게 다른 뒤로 아이콘이 40여 개 있으나 모양 같음 |
| `icons/icon-chevron-right.svg` | 1258:19280 | 2 | AI · 7d s1 변경 완료 (베이스 그대로), AI · 변경 완료 · 여러 장 묶음 (제안) | 버튼 안 › 화살표 |
| `icons/icon-check-white.svg` | 1258:21468 | 494 | 7a · 7a 긴 화면, 7a · a2 알림창 (12.08), 7a · a3 알림창 (12.08) 외 57장 | 단계 카드 배지 안 흰 체크(14) · 14px 체크는 흰/초록 등 색 차이 변형 여러 개(같은 모양) |
| `icons/icon-check-green.svg` | 1258:26986 | 115 | 7b · 7b 긴 화면, 7b · a4 알림창 (12.08), 7d · 7d 긴 화면 외 57장 | 칩 안 초록 체크(11, #2F5A1E) · 11px 체크 색 변형(초록 #2F5A1E, 짙은 #2B2F22, 흰) 포함 집계 |
| `icons/icon-check-dark.svg` | 1258:32766 | 12 | F4h · F4h 긴 화면, F4h · a1 알림창 (12.08), F4h · a2 알림창 (12.08) 외 1장 | 선택 안 짙은 체크(11) |
| `icons/icon-check-done-yellow.svg` | 1258:31486 | 10 | F10f · F10f 긴 화면, F1j · F1j 긴 화면, F1k · F1k 긴 화면 외 7장 | 완료 화면 큰 노랑 체크(44) |
| `icons/icon-document.svg` | 1258:19275 | 2 | AI · 7d s1 변경 완료 (베이스 그대로), AI · 변경 완료 · 여러 장 묶음 (제안) | 문서(변경 합의서 보기) |
| `icons/icon-kakao.svg` | 1258:17868 | 1 | F1a · F1a 새 안 화면 | 카카오 말풍선(카카오로 로그인) |
