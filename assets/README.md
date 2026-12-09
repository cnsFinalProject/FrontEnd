# assets

그림 자원. 피그마 NOD 목업 「1208 프론트」(1257:2)에서 12.09 에 내보냈다. 주인: 탁유진.

- PNG 는 `@2x`·`@3x` 두 벌만 있다. 피그마 원본 그림이 @2x 해상도라 **@3x 는 업스케일**이다(더 선명하지 않다). 1x 파일은 두지 않았다. `require('…/otter-peek.png')` 처럼 확장자 앞 이름만 쓰면 Metro 가 기기 밀도에 맞는 파일을 고른다(웹 확인 12.09).
- SVG 는 `react-native-svg-transformer`(metro.config.js)로 컴포넌트가 된다. `import Bell from '…/assets/icons/bell.svg'` → `<Bell width={24} height={24} />`.
- 로고는 글자 노드를 윤곽선으로 내보낸 SVG 다. 글꼴을 안 불러도 같은 모양이 나온다.
- 하단 탭은 홈 시안 v2(`tab-v2-*`)만 넣었다. 옛 판 탭 아이콘과 탭 바 전체 참고 그림은 넣지 않았다. `tab-v2-home`(비선택 홈)은 피그마에 없어서 선택 아이콘 색만 `#59664D` 로 바꾼 것이다.
- 「쓰인 곳」은 그 그림이 나오는 노드 수, 「화면」은 피그마 프레임 이름이다.

| 폴더 | 기존 파일 |
| --- | --- |
| `brand/` | `baroborrow.png`(앱 아이콘), `adaptive.png`(안드로이드 아이콘), `favicon.png`(웹) — app.json 이 쓴다 |

## 수달 (`otter/`)

| 파일 | 피그마 노드 | 쓰인 곳 | 화면 | 메모 |
| --- | --- | --- | --- | --- |
| `otter/otter-peek@2x.png · otter-peek@3x.png` | 1258:19964 | 245 | 7a · 7a 긴 화면, 7a · a1 알림창 (12.08), 7a · a2 알림창 (12.08) 외 37장 | 기본 수달(카드 모서리에 고개 내밈, 체크 배지). 원본 256x248 = @2x 원본, @3x 는 업스케일 |
| `otter/otter-peek-home@2x.png · otter-peek-home@3x.png` | 1397:556 | 3 | AI · 입구 · 홈 (하단 탭 알림 → 도우미), F1e · F1e 긴 화면, F1f · F1f 긴 화면 | 홈 시안 v2 수달(웃는 얼굴, 카드 위로 고개). 원본 264x256 |
| `otter/otter-pinky@2x.png · otter-pinky@3x.png` | 1258:19238 | 2 | AI · 7d s1 변경 완료 (베이스 그대로), AI · 변경 완료 · 여러 장 묶음 (제안) | 새끼손가락 약속(손 동작, 바뀐 약속 축하). 원본 272x300 |
| `otter/otter-sad@2x.png · otter-sad@3x.png` | 1258:19397 | 1 | AI · 7c 긴 화면 | 아쉬운 얼굴로 손 내밀어 토닥(거절됨). 원본 238x300 |
| `otter/otter-handshake-duo@2x.png · otter-handshake-duo@3x.png` | 1258:17876 | 1 | F1a · F1a 새 안 화면 | 악수하는 두 수달(시작 화면). 원본 994x810. 노드 그림자(0 4 4 #4E5738 25%) 포함해 내보냄 |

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
