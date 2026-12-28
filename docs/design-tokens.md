# 디자인 토큰 · 피그마 「1208 프론트」 실측

코드 값은 [`src/ui/theme.ts`](../src/ui/theme.ts), 그림 자원은 [`assets/README.md`](../assets/README.md)에 있다. 쓰는 법은 [`src/ui/README.md`](../src/ui/README.md).

- 측정: 12.09 진성민. 이후 이름과 단계 조정은 진성민(`src/ui` 주인, 12.15 조정)이 한다. 바꾸면 이 문서의 표도 같이 고친다.
- 출처: 피그마 NOD 목업, 페이지 「1208 프론트」(1257:2). 390 폭 앱 화면 300장 + 326 폭 알림창 예시 23장, 노드 30,780개 중 27,829개를 셌다.
- **값 출처 = 앱 화면 노드.** 이 페이지 화면에는 피그마 스타일·변수가 하나도 연결돼 있지 않다(fillStyleId, textStyleId, effectStyleId, boundVariables 모두 0건, 컴포넌트 인스턴스도 0건). 그래서 이름 붙은 스타일이 아니라 화면에 실제로 칠해진 값을 세어 토큰을 정했다. 간격은 자동 레이아웃이 프레임 12,337개 중 77개뿐이라 좌표에서 계산했다.
- 뺀 것: 「12.07 회의 반영」 메모, 「하단 고정 영역 (구역 N)」 이름표와 점선 상자(안의 버튼은 셈), 알림창 예시 위 회색 이름표, 상태바.
- 「횟수」는 그 값을 가진 노드(글자는 글자 조각) 수, 「예」는 피그마 노드 id다. 피그마에서 노드 id 로 찾으면 바로 간다.

화면은 두 결로 나뉜다. 토큰은 둘에 같이 쓰고, 갈리는 값은 둘 다 적었다.

| 결 | 화면 | 바탕 | 판·카드 폭 | 하단 주 버튼 |
| --- | --- | --- | --- | --- |
| 긴 화면 결 (대부분) | F1b~F10, 7번 등 | `bg` #F7F7F1 | 단계 카드 366 | 346/350x58 r17 Do Hyeon 22 |
| 홈 시안 v2 결 | F1e, F1f, AI 입구 홈, F1a 새 안 | `surface` #FFFFFF | 358 (좌우 16) | 342/350x54~56 r16 Do Hyeon 21, 하단 탭 v2 |

## 1. 색 `colors`

### 바탕·면

| 토큰 | 값 | 횟수 | 예 | 쓰는 곳 |
| --- | --- | --- | --- | --- |
| `bg` | #F7F7F1 | 829 (248장) | 1258:19959 F1b 긴 화면 | 긴 화면 바탕, 하단 고정 바 |
| `surface` | #FFFFFF | 1,258 | 1258:19972 입력칸 | 입력칸, 칩, 알림창 카드, PIN 키, 홈 바탕 |
| `sunken` | #ECEBE3 | 70 | 1397:579 | 빈 회차 막대 바닥 |
| `track` | #D9DDC6 | 28 | 1397:562 | 탭 묶음(세그먼트) 바닥 |
| `dark` | #2B2F22 | 91 | 1258:20974 | 짙은 안내 바 「6자리가 다 들어가면 바로 보기」 |

### 글자

| 토큰 | 값 | 횟수 | 예 | 쓰는 곳 |
| --- | --- | --- | --- | --- |
| `ink` | #101B38 | 4,362 | 1258:19963 | 제목, 입력값, 금액 |
| `inkStrong` | #2B2F22 | 951 | 1258:19969 | 단계 카드 제목(Jua 17), PIN 숫자, 흰 버튼 글자 |
| `muted` | #5B6150 | 4,440 | 1258:19971 「아이디」 | 라벨, 설명, 글자 버튼 (가장 많이 쓴 글자 색) |
| `mutedSoft` | #8A8F7A | 408 | 1258:20011 「보기 ›」 | 보조 링크, 지난 단계 라벨 |
| `stepMeta` | #6A705A | 495 | 1258:19970 「1 / 5」 | 단계 카드 머리 오른쪽 |
| `unit` | #4A4F3E | 172 | 1397:486 | 단위 「남음」「만원」 |
| `placeholder` | #A2A693 | 47 | 1258:21487 「숫자 6자리」 | 입력칸 안내문 |
| (`surface`) | #FFFFFF | 885 | 1258:19993 | 주 버튼 글자, 배지 글자 |

### 올리브(주 색)

| 토큰 | 값 | 횟수 | 예 | 쓰는 곳 |
| --- | --- | --- | --- | --- |
| `action` (올리브) | #4E5738 | 글자 854 + 면 884 | 1258:19962 「가입」, 1258:19966 | 링크·로고 글자, 끝난 단계 배지, 채운 PIN 점, 「필수」 배지, 선택 테두리 2 |
| `actionTop` | #6A7650 | (그라데이션 513) | 1258:19992 | 주 버튼 그라데이션 위 |
| `actionShade` | #353C24 | (그림자 312) | 1258:19992 | 주 버튼 두께 |
| `khaki` | #8C9474 | 130 | 1258:20223 | 아직 안 끝난 단계 번호 배지 |
| `soft` | #E8EBDA | 236 | 1258:20795 「모」 | 이름 첫 글자 원, 은행 원 |
| `chipOlive` | #E3E7D2 | 98 | 1258:20828 「주계좌」 | 상태 칩 「주계좌」「연결됨」 |
| `chip` | #EEEFE6 | 114 | 1258:20042 「상대 확인할 때」 | 회색 칩 |
| `dotEmpty` | #DDDFD0 | 316 | 1258:20931 | 빈 PIN 점, 남은 단계 막대 |

### 선

| 토큰 | 값 | 횟수 | 예 | 쓰는 곳 |
| --- | --- | --- | --- | --- |
| `line` | #CDD1B8 1.33 | 419 | 1258:20080 | 기본 입력칸, 프로필 알약 |
| `lineSoft` | #EEEFE6 (아래 선만) | 846 | 1258:20024 | 목록 줄 구분선 |
| `lineChip` | #D5D8C4 1.33 | 230 | 1258:20042 | 회색 칩 테두리 |
| `lineTile` | #E3E5D6 1.33 | 246 | 1258:27009 | 남은 회차 칸, 흰 작은 칸 |
| `lineDivider` | #DADDC8 1x12 | 2 | 1208 F1g 1649:499 | 로그인 글자 줄 가운데 세로선(F1a, F1g) |
| 선택 테두리 | `action` 2 | 146 | 1258:20005 | 선택된 카드·칩 (`borderWidth.selected`) |
| 입력 중 테두리 | `action` 1.33 | 60 | 1258:19972 | 입력 중인 칸 |

### 받을 돈(파랑) · 갚을 돈(살구)

| 토큰 | 값 | 횟수 | 예 | 쓰는 곳 |
| --- | --- | --- | --- | --- |
| `lend` | #1F3A70 | 87 | 1397:469 「받을 돈」 | 받을 돈 라벨·아이콘 |
| `lendTop` → `lendBg` | #F4F8FF → #E6EEFC | 64 | 1397:462 | 받을 돈 타일, 빌려줄 돈 카드 (`gradients.lend`) |
| `lendBg` | #E6EEFC | 52 | 1258:22689 | 파랑 안내 상자 「주계좌는 여기서만 바꿔요」 |
| `lendShade` | #BFCDEA | 61 | 1258:29077 | 파랑 타일 두께 |
| `repay` | #7A3A0E | 12 | 1397:480 「갚을 돈」 | 갚을 돈 라벨·아이콘 |
| `repayTop` → `repayBg` | #FFF8F2 → #FDEBDD | 86 | 1397:473 | 갚을 돈 타일, 보낸 제안 카드 (`gradients.repay`) |
| `repayShade` | #EBC6A8 | 83 | 1258:27003 | 살구 타일 두께 |

### 이번 차례(노랑)

| 토큰 | 값 | 횟수 | 예 | 쓰는 곳 |
| --- | --- | --- | --- | --- |
| `due` | #E8B21C | 선 157, 면 110 | 1258:24168, 1258:22925 | 이번 차례 테두리, 지금 단계 막대, 번호 원 |
| `dueText` | #B7791F | 231 | 1258:20207 「확인」 | 이번 차례 날짜 「12/6」, 알림창 머리말 |
| `dueBg` | #FFFBEA | 82 | 1258:32830 | 이번 차례 회차 칸 |
| `dueBadgeBg` | #FFF6D8 | 55 | 1258:24168 「2:59」 | 기다림 배지 |
| `dueBadgeText` | #6B4E00 | 149 | 1258:20078 | 노랑 배지 글자 「기다리는 중」 |
| `dueBadgeLine` | #E8C65A 1.33 | 116 | 1258:21490 | 노랑 배지 테두리 |
| `dueDot` | #B98C0E | 153 | 1258:24169 | 노랑 배지 안 점 6x6 |
| `dueRing` | #C99A12 | 85 | 1258:24304 | 지금 단계 막대 고리 (`shadow.dueRingStep`) |
| `accentYellow` | #F2C230 | 글자 91, 면 51 | 1258:20976 「바로 보기」 | 짙은 안내 바 링크, 「+」, 종 채움 |
| `noticeBg` | #FFF1C2 | 163 | 1258:20077 | 노랑 안내 상자 「테스트 인증 창…」 |

### 위험·오류 · 통과

| 토큰 | 값 | 횟수 | 예 | 쓰는 곳 |
| --- | --- | --- | --- | --- |
| `danger` | #B8382A | 79 | 1397:581 「11/18」 | 기한 지남 날짜, 「보낸 초대 거두기」 |
| `dangerBg` | #FBE1DC | 11 | 1258:23399 「연체 12일」 | 연체 배지 면 |
| `overdueText` | #A0301F | 5 | 1258:23400 | 「연체 12일」 글자 (#C74033 2회는 같은 쓰임) |
| `dangerTileBg` / `dangerLine` | #FDF0ED / #E8A79B | 6 / 6 | 1258:38528 | 기한 지남 회차 칸 |
| `dangerDeep` | #9A2A1A | 22 | 1258:32789 | 서명 멈춤 경고 문장 |
| `error` | #C0392B | 글자 6, 테두리 6 | 1258:21327, 1258:21325 | 입력 오류 문구와 오류 입력칸 |
| `alertBadge` | #FC0808 | 1 | 피그마 「알림 alert」 2549:65(12.23), 동그라미 2549:215 | 홈 종의 안 읽은 알림 숫자(지름 18, 글 `barDate` Bold 10 흰색 2549:216). 연체, 오류 빨강과 섞지 않는다. 두 자리와 「99+」 는 피그마에 없어 앱에서 정함 |
| `ok` | #2F5A1E | 180 | 1258:19981 「8자 이상」 | 통과 칩 글자 |
| `okBg` | #E2EED8 | 171 | 1258:19978 | 통과 칩 면 |
| `okLine` | #B5CC9F 1.33 | 268 | 1258:19978 | 통과 칩, 낸 회차 칸 테두리 |
| `okText` | #3F6B2A | 33 | 1258:19974 | 입력 확인 문구 「쓸 수 있는 아이디예요」 |
| `paidBg` | #F1F7EC | 101 | 1258:34778 | 낸 회차 칸 |
| `unsigned` | #8C97B8 | 2 | 1397:619 | 서명 전 회차 막대 점선 |

### 기타

| 토큰 | 값 | 횟수 | 예 | 쓰는 곳 |
| --- | --- | --- | --- | --- |
| `disabled` / `disabledText` / `disabledShade` | #E4E6DA / #A3A792 / #D3D6C4 (12.15 결, 1208 은 #C9CCBC / #6A6E5E / #A9AD9A) | 30 / 24 / 24 (1208) | F4a 시안 `.btn.off`, 1208 은 1258:23409 「탈퇴하기」 | 꺼진 주 버튼 |
| `labelStrong` | #3F4730 | — | F3a 값 타일 라벨, 판 머리 글 (12.15 결) | 판 머리 글 14 Bold |
| `ringEmpty` / `waitDot` | #C5CAAE / #A3A792 | — | F4a 빈 고르기 원, F4e 기다림 원 (12.15 결) | 빈 원 테두리 2, 기다림 점 3개 |
| `dim` | rgba(0,0,0,0.45) | 161 | 1258:20205, 12.15 F7b 알림창 1258:40281 도 #000000 45% | 알림창 덮개 (뒤 화면이 올리브라 올리브 톤으로 보인다) |
| `kakao` / `kakaoText` / `kakaoShade` | #FEE500 / #191600 / #D8C200 | 1 | 1258:17870 | 카카오로 로그인 |
| `tabLabel` | #4C5443 | 26 | 1397:505 「도우미」 | 하단 탭 라벨 |
| `tabIcon` | #59664D 선 1.74 | 51 | 1397:503 | 하단 탭 아이콘(비선택) |
| `roundDate` | #000000 | 8 | 1397:578 「11/6」 | 홈 회차 막대 날짜(지난·예정) |

## 2. 그라데이션 `gradients`

모두 위 → 아래. 코드에서는 `backgroundImage: linearGradient(gradients.action)` 에 `backgroundColor` 로 아래쪽 색을 같이 준다(RN 0.88 과 웹 모두 `backgroundImage` 의 `linear-gradient()` 를 그린다. 12.09 웹에서 확인).

| 토큰 | 값 | 횟수 | 예 | 쓰는 곳 |
| --- | --- | --- | --- | --- |
| `tile` | #FFFFFF → #FAFAF5 | 1,063 | 1258:20001 | 흰 타일 카드 |
| `plate` | #EEF1E1 → #DDE2C9 | 534 | 1258:19965 | 단계 카드(판), 로그인 입력 판, PIN 시트 |
| `action` | #6A7650 → #4E5738 | 513 | 1258:19992 | 주 버튼 |
| `round` | #F1F3E6 → #DCE0C8 | 254 | 1258:20132 | 원형 뒤로·종 버튼 |
| `iconChip` / `iconChipWarn` | #F1F3E6 → #E2E6D0 / #FFF6D6 → #FCEBB3 | — | F4a s4, s5 (12.15 결) | 행 타일 아이콘 칩 44, 노랑은 봐야 할 것 |
| `bubble` | #FFFFFF → #F7F7F1 | 252 | 1258:19961 | 수달 말풍선 |
| `whiteButton` | #FFFFFF → #F4F4EE | 175 | 1397:563 | 흰 입체 버튼, 켜진 방향 탭 |
| `avatar` | #E8EBDA → #D3D8BE | 113 | 1258:20102 | 이름 첫 글자 원 |
| `repay` | #FFF8F2 → #FDEBDD | 86 | 1397:473 | 갚을 돈 타일 |
| `lend` | #F4F8FF → #E6EEFC | 64 | 1397:462 | 받을 돈 타일 |
| `paid` | #76805A → #4E5738 | 43 | 1397:580 | 낸 회차 막대 채움 |
| `tabActive` | #F0F2E4 → #DCE0C8 | 5 | 1397:500 | 하단 탭 선택 알약 |
| `family` | #F8D864 → #F0BE26 | 3 | 1397:491 「가족 친구」 | 「가족」 단어 상자 |
| `panel` | #EEF1E1 → #E3E7D2 | 2 | 1397:557 「내 약속」 | 홈 「내 약속」 판 |

## 3. 글자 `typography` · `fonts`

글꼴 조각 수: Noto Sans KR Bold 6,336 · Regular 3,247 · Black 1,512 · Medium 231 · Jua 1,982 · Do Hyeon 390. 다른 글꼴은 없다. `app/_layout.tsx` 가 6개(`NotoSansKR_400Regular`, `_500Medium`, `_700Bold`, `_900Black`, `Jua_400Regular`, `DoHyeon_400Regular`)를 불러온다. 줄높이가 피그마에서 auto 인 것은 비워 두었다.

| 토큰 | 글꼴 · 크기 / 줄높이 · 자간 | 횟수 | 예 | 쓰는 곳 |
| --- | --- | --- | --- | --- |
| `display` | Jua 22 / 28.6 | 327 | 1258:20000 「약관에 동의해 주세요」 | 카드 안 큰 질문 |
| `title` | Jua 21, -0.2 (12.15 결, 1208 은 Jua 20 342회) | — | F4a 앱바 1258:30540 「서명 전 안전 확인」 | 앱바 제목 |
| `headline` | Jua 24 / 31.2, -0.2 | — | F4e, F4f 큰 문장 (12.15 결) | 구역 큰 문장 한두 줄 |
| `endTitle` | Jua 30 / 39, -0.2 | — | F4b 1856:2009 「서명을 멈추고 협상을 끝냈어요」 (12.15) | 끝 화면 가운데 두 줄 제목 |
| `helpNumber` | Noto Black 28 / 34 | — | F4b 1856:2011 「112」 (12.15) | 도움받을 곳 번호 |
| `bubble` | Jua 21 / 27.3 | 457 | 1258:19963 | 말풍선 본문, 알림창 제목 |
| `bubbleHome` | Jua 19 / 24.7 | — | 홈 시안 v2 | 홈 말풍선 |
| `section` | Jua 17 | 495 | 1258:19969 「아이디, 비밀번호」 | 단계 카드 제목 |
| `body` | Noto Regular 14 / 21 | 1,060 | 1258:20010 | 목록 줄, 알림창 본문 |
| `bodyStrong` | Noto Bold 14 / 21 | 692 | 1258:20023 | 목록 값, 판 머리 글 |
| `rowTitle` | Noto Bold 17 / 25 | — | F4a s4, F4e 행 타일, 줄 높이는 F7a s4 피그마 글 상자 24.9 (12.15 결, 시안 800 은 700 으로) | 행 타일 제목 |
| `rowSub` | Noto Regular 13.5 / 19.6 | — | F4a s4, F4e 행 타일 (12.15 결) | 행 타일 둘째 줄 |
| `rowPill` | Noto Bold 13 / 18 | — | F7a s4 「내 차례」 (12.15 결) | 행 타일 오른쪽 알약 |
| `notice` | Noto Bold 13 / 18 | — | F2d 띠 (12.10) | 도착 띠 글자, 「바로 보기」 |
| `value` | Noto Bold 16 / 24 | 343 | 1258:19973 「doyun99」 | 입력값 |
| `label` | Noto Bold 12 / 18 | 1,264 | 1258:19962 「가입」 | 입력 라벨, 칩 |
| `caption` | Noto Regular 12 / 18 | 1,021 | 1258:19974 | 도움말, 설명 |
| `meta` | Noto Bold 11 / 16.5 | 1,734 | 1258:19970 「1 / 5」 | 단계 표시, 「필수」 배지 |
| `metaRegular` | Noto Regular 11 / 16.5 | 497 | 1258:20011 「보기 ›」 | 날짜, 보조 링크 |
| `button` | Do Hyeon 22 | 336 | 1258:19993 「다음, 약관 동의」 | 긴 화면 하단 큰 주 버튼 |
| `buttonHome` | Do Hyeon 21 | 14 | 1397:487 | 시작·홈 주 버튼 |
| `buttonAlert` | Noto Bold 15 | 318 | 1258:20211 「이 아이디로 정하기」 | 알림창 버튼 |
| `buttonWhite` | Noto Bold 16 | 316 | 1397:575 「최민재」 | 흰 버튼, 프로필 이름 |
| `buttonWhiteLg` | Do Hyeon 20 | — | F4e 「홈에서 기다리기」 (12.15 결) | 큰 흰 입체 버튼 58 |
| `link` | Noto Bold 16 / 24, 밑줄 | — | F4a 「약속 취소」, F7a s4 「나중에 하기」 #4E5738 (12.15 결) | 밑줄 글자 버튼(색 `action`, 위험 `danger`) |
| `chevron` | Noto Regular 20 | — | F4a 링크 알약 「›」 (12.15 결) | 행 타일 오른쪽 「›」 |
| `buttonText` | Noto Bold 13 | 397 | 1258:20020 「약관 원문 보기 ›」 | 글자 버튼 |
| `amountXL` | Noto Black 40 / 44, -1 | 104 | 1258:27005 「30」 | 타일 큰 숫자 |
| `amount` | Noto Black 38, -1 | 3장 | 홈 카드 「9만원」 | 홈 약속 카드 금액 |
| `amountCard` | Noto Black 30 / 34.5, -1 | 78 | 1258:21775 「30만원」 | 카드 금액 |
| `amountTile` + `amountTileUnit` | Noto Black 26, -0.5 + Bold 17, -0.5 | 8 | 홈 돈 타일 「39」「만원」 | 홈 받을/갚을 돈 타일 |
| `amountMd` | Noto Black 22 / 33 | 142 | 1258:21511 | 중간 금액 |
| `amountSm` | Noto Black 15 / 22.5 | 467 | 1258:22594 「주계좌」 | 강조 값, 회차 칸 금액 |
| `unit` | Noto Bold 13 (색 `unit`) | — | 「남음」 | 단위 |
| `pin` | Noto Bold 20 | 281 | 1258:20951 「1」 | PIN 숫자 |
| `logo` | Jua 44 / 48.4, -0.5 | 1 | 1258:17861 | 시작 화면 로고 (그림은 `assets/brand/logo-wordmark.svg`) |
| `logoHome` | Jua 26, -0.5 | 3 | 1397:519 | 홈 헤더 로고 (`logo-home-wordmark.svg`) |

## 4. 둥글기 `radius`

높이 절반(14.33, 11.25, 16.33, 17.08 …, 약 1,000회)은 알약이라 `pill`(999) 하나로 쓴다.

| 토큰 | 값 | 횟수 | 예 | 쓰는 곳 |
| --- | --- | --- | --- | --- |
| `xs` | 4 | 19 | 1397:579 | 홈 회차 막대 8 높이 (상세 막대 12 높이는 6) |
| `sm` | 8 | 14 | 1397:491 | 「가족」 단어 상자 |
| `md` | 12 | 878 | 1258:19966 | 배지 원 24, PIN 키, 방향 탭 |
| `lg` | 14 | 914 | 1258:19972 | 입력칸, 회차 칸, 노랑 안내 상자 |
| `btnSm` | 15 | 520 | 1258:20019 | 알림창 버튼, 글자 버튼 |
| `btn` | 16 | 335 | 1258:20974 | 시작·홈 주 버튼 54~56, 짙은 안내 바, 하단 탭 칸 |
| `btnLg` | 17 | 557 | 1258:19992 | 하단 큰 주 버튼 58 |
| `card` | 20 | 1,213 | 1258:20001 | 흰 타일 카드, PIN 판, 홈 돈 타일, 선택 카드 |
| `cardLg` | 22 | 277 | 1258:20132 | 원형 버튼 44, 홈 약속 카드 |
| `dialog` | 26 | 184 | 1258:20206 | 알림창 카드 |
| `plate` | 28 | 795 | 1258:19959 | 단계 카드(판), 홈 판, 「내 약속」 판(위만 28/28/0/0) |
| `pill` | 999 | 약 1,000 | 1258:19978 | 칩, 배지 |
| `bubbleCorners` | 18 / 18 / 18 / 6 | 287 | 1258:19961 | 수달 말풍선 (보낼 말 카드는 18/18/6/18, 29회) |

단계 막대·점 6 높이는 3(521회), 회차 범례 10x10 은 5(195회)이고 높이 절반이라 `pill` 로 써도 같다.

## 5. 그림자 `shadow`

두께는 블러 0, y 만 있는 단색 그림자이고 위쪽 밝은 줄은 `inset 0 2px 0` 흰색이다. 값은 CSS `box-shadow` 문자열 그대로이고 `style={{ boxShadow: shadow.tile }}` 로 쓴다.

| 토큰 | 값 | 횟수 | 예 | 쓰는 곳 |
| --- | --- | --- | --- | --- |
| `tile` | inset 0 2 0 #FFF, 0 4 0 #D3D7BF, 0 9 14 rgba(78,87,56,.13) (12.15 결. 1208 은 위 밝은 줄 rgba(255,255,255,.9), 0 3 0 #CDD1B8, 0 8 14 .12 로 1,044회) | — | F4a, F4e `.tile` | 흰 타일 카드 |
| `tileHome` | inset 0 2 0 rgba(255,255,255,.9), 0 4 0 #CDD1B8, 0 10 18 rgba(78,87,56,.15) | 19 | 1397:570 | 홈 약속 카드 |
| `plate` | inset 0 3 0 rgba(255,255,255,.8), 0 6 0 #CDD2B5, 0 14 22 rgba(78,87,56,.14) (12.15 결. 1208 은 위 밝은 줄 .75, 안쪽 아래 inset 0 -4 0 rgba(78,87,56,.12), 두께 5 #C5CAAE, 0 12 22 .16 으로 522회) | — | F4a, F4e `.tray` | 판 |
| `cta` | inset 0 2 0 rgba(255,255,255,.25), 0 5 0 #353C24, 0 10 16 rgba(53,60,36,.25) (12.15 결. 1208 은 안쪽 아래 inset 0 -2 0 rgba(0,0,0,.12) 있음, 두께 6, 0 14 22 .35 로 312회) | — | F4a, F4e `.btn`, F4i 피그마 0 5 0 | 큰 주 버튼 |
| `ctaPressed` | inset 0 2 0 rgba(255,255,255,.25), 0 2 0 #353C24, 0 4 8 rgba(53,60,36,.2) | — | 앱에서 정함 | 주 버튼 누르는 동안 |
| `ctaSm` | inset 0 2 0 rgba(255,255,255,.22), 0 4 0 #353C24 | — | 12.15 알림창 시안 `.dlg .b1` (1208 은 .25) | 알림창 주 버튼 |
| `ctaSmDanger` | inset 0 2 0 rgba(255,255,255,.22), 0 4 0 #9A2A1A | — | 시안 없음, 앱에서 정함 | 알림창 위험 주 버튼(빨강) |
| `bubble` | inset 0 2 0 #FFF, 0 3 0 #D9DACB, 0 8 16 rgba(78,87,56,.16) | 252 | 1258:19961 | 수달 말풍선 |
| `round` | inset 0 2 0 #FFF, 0 3 0 #C9CDB4, 0 6 10 rgba(78,87,56,.16) (12.15 결 `.back`. 1208 은 위 밝은 줄 rgba(255,255,255,.9), 퍼짐 없음) | 251 (1208) | 1258:20132 | 원형 뒤로 버튼 |
| `whiteButton` | inset 0 2 0 #FFF, 0 3 0 #C9CDB4 (58 높이는 0 4 0) | 88 + 77 | 1258:22621, 1258:21520 | 작은 흰 입체 버튼, ± |
| `whiteButtonLg` | inset 0 2 0 #FFF, 0 4 0 #D3D7BF, 0 9 14 rgba(78,87,56,.13) | — | F4e `.btn.w` (12.15 결) | 큰 흰 입체 버튼 58 |
| `iconChip` / `iconChipWarn` | inset 0 2 0 #FFF, 0 3 0 #CDD1B8 / #E8CF7A | — | F4a `.ic`, `.row.y .ic` (12.15 결) | 행 타일 아이콘 칩 |
| `check` | 0 2 0 #3A4229 | — | F4a, F4e `.ck` (12.15 결) | 체크 원 26 |
| `ringEmpty` | inset 0 0 0 2 #C5CAAE | — | F4e `.wt`, F4a `.r` (12.15 결) | 기다림 원, 빈 고르기 원 |
| `key` | 0 2 0 #D5D8C4 | 315 | 1258:20950 | PIN 키 |
| `inputInset` | inset 0 2 3 rgba(78,87,56,.10) | 290 | 1258:19972 | 입력칸 |
| `dotInset` | inset 0 2 3 rgba(78,87,56,.25) | 158 | 1258:20931 | 빈 PIN 점 |
| `barInset` | inset 0 2 3 rgba(78,87,56,.20) | 30 | 1397:579 | 빈 회차 막대 |
| `lendTile` / `repayTile` | inset 0 2 0 rgba(255,255,255,.9), 0 3 0 #BFCDEA / #EBC6A8, 0 6 10 rgba(78,87,56,.12) | 61 / 83 | 1397:534, 1397:545 | 파랑·살구 타일 (홈 값. 긴 화면 카드는 마지막 블러 없음) |
| `dueRing` | 0 0 0 2 #E8B21C | 3 | 1397:584 | 홈 회차 막대 이번 차례 고리 |
| `dueRingStep` | 0 0 0 1.5 #C99A12 | 85 | 1258:24304 | 단계 진행 막대 지금 단계 고리 |
| `tabbar` | 0 3 0 rgba(212,217,202,.85), 0 8 13 rgba(60,67,44,.16), inset 0 2 0 rgba(255,255,255,.75) | — | 1397:629 | 하단 탭 v2 판 |
| `chipWhite` | inset 0 2 0 #FFF, 0 4 0 #C9CDB4, 0 8 14 rgba(78,87,56,.14) | — | F5d 2444:215, 2444:328 | 도우미 질문 칩, 48 높이 흰 버튼(「고치기」, 「다른 안 보기」). 15번 F5d 에서 더함 |
| `disabled` | inset 0 2 0 #FFF, 0 4 0 #D3D6C4 (12.15 결 `.btn.off`, 1208 은 0 4 0 #A9AD9A 24회) | — | F4a 시안 | 꺼진 주 버튼 |

알림창 예시 카드의 `0 12 30 rgba(15,26,51,.25)`(23회)는 예시판에만 있고 실화면 알림창(a1~)에는 없어서 토큰에 넣지 않았다.

### RN 그림자 메모

- RN 0.88(새 구조만 있음)은 `boxShadow` 를 문자열이나 객체 배열로 받고 `inset` 과 퍼짐(spread)도 그린다. iOS·Android 둘 다 같은 문자열을 쓴다. 옛 `shadowColor`/`shadowOffset`/`elevation` 근사는 쓰지 않는다.
- react-native-web 0.21 도 `boxShadow` 문자열을 CSS 로 그대로 넘긴다. 12.09 웹에서 `cta`, `tile` 이 계산된 스타일에 들어가는 것을 확인했다.
- RN 은 0 이 아닌 길이에 `px` 가 있어야 읽는다(`0 3 0` 은 거부, `0 3px 0` 은 됨). theme.ts 값은 모두 px 를 붙였고 `theme.test.ts` 가 검사한다.
- 1.33 같은 소수 테두리는 그대로 넣었다. 안드로이드 저밀도 기기에서는 1 또는 1.5 로 반올림돼 보일 수 있다.
- 실기기 그림자 확인은 아직 안 했다(웹만 확인).

## 6. 간격 `spacing` · 화면 틀 `layout`

세로 간격(겹치지 않는 형제 사이) 횟수: 10 (1,988) · 2 (954) · 0 (663) · 7 (545) · 4 (499) · 28 (386, 단계 카드 사이) · 3 (335) · 8 (330) · 13 (325) · 6 (307). 카드 안 왼쪽 여백: 14 (1,244) · 12 (677) · 20 (348) · 16 (338). 7·13 은 글자 줄높이 차이에서 생긴 값이라 단계에 넣지 않았다.

| 토큰 | 값 | 근거 |
| --- | --- | --- |
| `spacing.xxs` / `xs` / `sm` / `s` | 2 / 4 / 6 / 8 | 세로 간격 954 / 499 / 307 / 330, 자동 레이아웃 itemSpacing 2·4·8 |
| `spacing.m` | 10 | 가장 흔한 세로 간격 1,988 |
| `spacing.md` | 12 | 카드 안 여백 677, padding 12 |
| `spacing.base` | 14 | 카드 안 왼쪽 여백 1,244 |
| `spacing.lg` / `xl` | 16 / 20 | 카드 안 여백 338 / 348 |
| `spacing.gutter` | 24 | 화면 좌우 24/24 (1,650) |
| `spacing.section` | 28 | 단계 카드 사이 386 |
| `spacing.dialog` | 32 | 알림창 좌우 32/32 (161) |
| `layout.screen` | 390 x 844 | 390 폭 300장, 실화면 높이 844 |
| `layout.statusBar` / `header` | 44 / 56 | 상태바, 헤더 |
| `layout.bottomBar` | 98 | 하단 고정 바 = 버튼 58 + 위 14 |
| `layout.screenX` | 24 | 긴 화면 내용 좌우 = 판 12 + 판 안 12 |
| `layout.plateX` | 12 | 단계 카드(판) 좌우 12/12 (528) |
| `layout.screenXHome` | 16 | 홈 판 358 좌우 16/16 (101) |
| `layout.bottomButtonX` | 20 | 하단 버튼 350 좌우 20/20 (196) |
| `layout.dialogX` | 32 | 알림창 326 좌우 |
| `borderWidth.hairline` / `selected` | 1.33 / 2 | 테두리 대부분 1.33, 선택 2 (146) |

## 7. 부품 실측

부품 주인이 `src/ui` 부품을 만들 때 기준으로 쓴다. 숫자는 피그마 원본 그대로.

12.15 결(피그마 F4a `1848:1650`, F4b, F4c, F4e, F4f, F4i, F4j, F7a, F7b 반영본과 시안 CSS)로 판, 타일, 주 버튼, 꺼진 버튼, 원형 뒤로, 알림창 주 버튼 값을 바꿨다(4.1.2, #16). 1208 값은 위 표의 괄호에 남겼다. 시안 글꼴 Pretendard 는 쓰지 않고 Noto Sans KR 그대로, 시안 굵기 800 은 700 으로 읽는다(피그마도 Noto 로 넣음).

| 부품 | 크기 · 둥글기 | 면 · 테두리 · 그림자 | 글자 | 예 |
| --- | --- | --- | --- | --- |
| 큰 주 버튼 (`Button`) | 350x58, r17. 12.15 결은 판 바로 아래 흐름에 둔다(하단 고정 점선 없음) | `gradients.action`, `shadow.cta`, 누르는 동안 `ctaPressed` | `button` 흰색 | F4a 1848:1703, 1208 1258:19992 |
| 시작·홈 주 버튼 | 342x54~56, r16 | `gradients.action`, `shadow.cta`(시작 화면은 마지막 .38) | `buttonHome` 흰색 | 1397:487 |
| 꺼진 주 버튼 (`Button disabled`) | 350x58, r17 | `disabled`, `shadow.disabled` | `button` `disabledText` | F4a 시안 `.off`, F4f s1b |
| 흰 입체 버튼 (`Button kind="white"`) | 350x58 r17 / 작은 것 269x44 | `gradients.whiteButton`, 58 은 `shadow.whiteButtonLg`, 작은 것은 `shadow.whiteButton` | 58 은 `buttonWhiteLg` `ink`(위험은 `danger`), 작은 것은 `buttonWhite` `inkStrong` | F4e 「홈에서 기다리기」, 1258:22621 |
| 밑줄 글자 버튼 (`Button kind="text"`) | 누르는 높이 44, 가운데 | — | `link` 밑줄, `action`(위험은 `danger`) | F4a 「약속 취소」, F4j 「홈으로」 |
| 앱바 (`Page`, `RoundBackButton`) | 높이 52, 좌우 16, 사이 12. 원형 뒤로 44 r22, 아이콘 20 | `gradients.round`, `shadow.round` | 제목 `title` `ink` | F4a 1258:30540 |
| 진행바 (`StepProgress`) | 칸 사이 6, 칸 높이 6 r3, 라벨 위 5. 앱바 아래 좌우 16, 위 6 | 끝 `action`, 지금 `due`, 남은 `dotEmpty` | 라벨 `meta`, 지금 칸만 `ink`, 나머지 `mutedSoft` | F4a 1258:30546, F7a 1886:1741 |
| 판 (`StepCard`) | 366 폭 r28, 안쪽 위아래 16 좌우 12, 타일 사이 12. 머리줄 없음 | `gradients.plate`, `shadow.plate` | 판 머리 글 `bodyStrong` `labelStrong`, 판 제목 `display` `ink` + 왼쪽 체크 원 26 | F4a 1848:1650, F4b |
| 행 타일 (`Card` + `Row`) | 줄 안쪽 13/14, 사이 13. 아이콘 칩 44 r14, 오른쪽 원 26 | 칩 `gradients.iconChip` + `shadow.iconChip`(노랑 `iconChipWarn`), 체크 원 `action` + `shadow.check`, 기다림 원 `shadow.ringEmpty` + 점 3.5 `waitDot` | 제목 `rowTitle` `ink`, 부연 `rowSub` `muted`, 「›」 `chevron` `mutedSoft`. 오른쪽 알약(`RowPill`) = 흰 면 + 1.5 `line` 테두리, `rowPill` `ink` | F4a s4 1848:1707, F4e s1, F7a s4 |
| 도착 띠 (`NoticeBar`) | r16, 안쪽 11/14, 사이 10. 아래 남은 시간 줄 3 | `dark`, 줄 `accentYellow` | `notice` 흰색, 「바로 보기 ›」 `accentYellow` | F2d s1 (12.10) |
| 알림창 (`Sheet`) | 덮개 `dim`. 카드 326 폭 r26 흰, 화면 좌우 32, 안쪽 좌우 20, 위 26, 아래 8(버튼이 하나면 16). 주 버튼 286x50 r15 + 글자 버튼(누르는 높이 44). 캐릭터 없음(갚기 F6a, F6g 알림창만 `otter`, 7-9절). 덮개 위아래 여백 24, 카드는 그 안 최대 높이, 넘치면 카드 안이 스크롤 | 카드 그림자 없음. 주 버튼 `gradients.action` + `shadow.ctaSm`, 위험은 `danger` + `shadow.ctaSmDanger` | 머리말 `meta` `dueText`(「확인」/「예외」), 제목 `bubble` `ink` 가운데, 본문 `body` `muted`, 버튼 `buttonAlert` | F4e a1 1258:31741, 1258:20206 |
| 입력칸 | 342x51(50.67), r14 | 흰, 테두리 1.33: 기본 `line` / 입력 중 `action` / 오류 `error`, `shadow.inputInset` | 값 `value` `ink`, 라벨 `label` `muted`, 안내문 `placeholder`, 도움말 `caption`(확인 `okText`, 오류 `error`) | 1258:20167, 1258:19972 |
| PIN 숫자판 | 흰 타일 342x248 r20. 키 101x46 r12, 가로·세로 간격 6 | 판 `gradients.tile` + `shadow.tile`. 키 흰 + `shadow.key` | 숫자 `pin` `inkStrong`. 아래줄 「재배열」·0·「지우기」 `buttonText` `muted`, 안내 `caption` `muted` | 1258:20948, 1258:20950 |
| PIN 점 | 18x18 r9, 가운데 기준 간격 30 | 빈 칸 `dotEmpty` + `shadow.dotInset`, 채운 칸 `action` + inset 0 2 0 흰 30% | — | 1258:20931 |
| 회차 막대 (홈 v2) | 높이 8 r4, 막대 간격 4 | 바닥 `sunken` + `shadow.barInset` | 날짜 Noto Bold 10 / 12 | 1397:579 |
| 　· 다 갚음 | 〃 | 안에 `gradients.paid` 채움 (안쪽 흰 35% 0 1.5) | 날짜 `roundDate` | 1397:580 |
| 　· 이번 차례 | 〃 | 바닥 그대로 + `shadow.dueRing` | 날짜 `dueText` | 1397:584 |
| 　· 기한 지남 | 〃 | 바닥 그대로 | 날짜 `danger` | 1397:581 |
| 　· 예정 | 〃 | 바닥만 | 날짜 `roundDate` | 1397:578 |
| 　· 서명 전 | 307x8 | 테두리만 `unsigned` 1.33 (점선) | — | 1397:619 |
| 회차 막대 (상세·변경) | 높이 12 r6 | `sunken`, 이번 차례 테두리 `due` 1.78, 바뀐 회차 테두리 `action` | 회차 Bold 10.5 #8A8F7C(바뀐 것 `action`), 날짜 Bold 11 / 13, 금액 Black 13 / 15 | 1258:19255 |
| 회차 칸 | 74x78 또는 101x78, r14, 테두리 1.33 | 낸 `paidBg`/`okLine`, 이번 차례 `dueBg`/`due`, 기한 지남 `dangerTileBg`/`dangerLine`, 남은 `surface`/`lineTile`. 범례 10x10 r3 | 날짜 Bold 11, 금액 `amountSm`, 회차 Regular 11 | 1258:40754, 1258:40758, 1258:38528 |
| 하단 탭 v2 | 흰 판 358x64 (화면 x 16, 바닥 8 여유). 칸 4개 86x54 r16 | `shadow.tabbar`. 선택 = 알약 54x28 `gradients.tabActive` + 두께 rgba(182,190,158,.8) 0 2 | 아이콘 선 `tabIcon` 1.74, 약 18~20(선택은 `action`). 라벨 Noto Bold 12.6 `tabLabel` | 1397:629, 1397:646 |
| 프로필 알약 | 118x46 r23, 사진 36 r18, 사진-이름 8. 작은 판(7d) 102x40 r20, 사진 30 | 흰 75% + 테두리 `line` 1.33 + 두께 #E2E4D4 0 2. 사진 바닥 `soft` + 안쪽 흰 80% 0 2, 안쪽 rgba(78,87,56,.12) 0 -2 | 이름 `buttonWhite` `ink` | 1397:572, 1258:19240 |
| 받을/갚을 돈 타일 (홈) | 161x87 r20, 판 358x129 r28 안에 사이 8 | 받을 `gradients.lend` + `shadow.lendTile`, 갚을 `gradients.repay` + `shadow.repayTile` | 아이콘 26, 라벨 `label`(`lend`/`repay`), 「약속 2건」 Medium 11 `muted`, 금액 `amountTile` + `amountTileUnit` `ink` | 1397:534, 1397:545 |
| 흰 타일 카드 (`Card`) | 342 폭 r20, 테두리 없음, 안 나눔 1px `lineSoft` | `gradients.tile`, `shadow.tile` | — | F4a, 1258:27008 |
| 옛 판 머리줄 (`StepCard header`) | 배지 24 원 + 제목 + 「1 / 5」. 12.15 결은 쓰지 않음(F2a~F2d 12.10 틀에만 남음) | 배지 끝남 `action`(흰 체크) / 아직 `khaki` | 제목 `section` `inkStrong`, 「1 / 5」 `meta` `stepMeta` | 1258:20161 |

### 7-1. 4.1.2 에서 더한 토큰과 부품 (12.15 결)

12.15 1차 묶음(4.1.2, #16). 이후 화면(F2~F7) 작업에서 계속 바뀔 수 있음. 바뀌면 이 표와 갤러리(`/dev/ui`)를 같이 고친다. 근거는 12.15 시안 CSS(F4a A3, F4e AL, F7a 4차_s1, 4차_s2나, F7b A1, AL)와 `12.15/F7a시안/현재_F7a.md` E절 색표다.

| 묶음 | 토큰 | 값 | 뜻 |
| --- | --- | --- | --- |
| 입력 | `colors.field`, `fieldLine`, `shadow.field` / `fieldFocus` / `fieldError` | #F6F7EF, #E1E4D3, 안쪽 1.5 테두리(기본, #4E5738, #C0392B) | 입력칸 면과 테두리, 맥락 띠 면 |
| 맥락 띠 | `colors.bandLine`, `layout.bandX` | #E6E8DA, 20 | 위아래 선, 좌우 여백 |
| 형광 | `colors.highlight`, `highlightMark` | #FFE07A, 글자 아래 52%~92% 그라데 | 봐야 할 낱말 |
| 토스트 | `colors.toastSub`, `layout.toastBottom`, `layout.devButtonLift` | #C9CBBE, 96, 56 | 둘째 줄, 하단 탭 위, 개발 모드에서 DEV 버튼 위로 더 올림 |
| 흐린 글자 | `colors.faint`, `dateText` | #A3A792, #7A806C | 낸 회차, 글자 수, 지운 금액 / 회차 날짜 |
| 살구 | `colors.changeTop` → `changeBottom`, `changeShade`, `changeBadgeBg`, `changeBadgeLine`, `gradients.change`, `shadow.change`, `changeBadge` | #FFF6EE → #FDEBDD, #E0B98F, #FEF7EC, #F3DEC9 | 지금 바꾸려는 회차(글자는 `repay` #7A3A0E) |
| 노랑 | `colors.newBg`, `newText`, `newLine`, `newTile`, `newStem`, `shadow.newTile` | #FEF1CE, #734D13, #F2D98A, #FFFAEA, #E2BE55 | 새로 생기는 일정, 줄기 |
| 연두 | `colors.okSoft`, `okSoftLine`, `shadow.okSoft` | #E4ECD4, #B9CC9C | 끝났거나 맞음(합계 맞음. 「냈어요」는 꼬리표 없는 회색 글자 `faint`) |
| 그대로 | `colors.keepBg`, `keepLine`, `shadow.keep` | #FAFBF6, #E0E6D6 | 그대로인 회차 |
| 거절된 안 | `colors.rejectBg`, `rejectLine`, `shadow.rejectBadge` | #F1F2EA, #E1E3D6 (줄기는 `line` #CDD1B8) | 거절된 안 배지, 회색 줄기 (F7c) |
| 합계 안 맞음 | `shadow.sumBad` | 안쪽 1.5 #E8A79B (면 `dangerTileBg`) | 12.15 시안에 없어 기한 지남 칸 색 |
| 알약, 탭, 칩 | `shadow.pillLine`, `segmentTrack`, `segmentOn`, `choice`, `choiceOn`, `gradients.segmentOn` | 안쪽 1.5 #CDD1B8 / 안쪽 0 2 4 .22 / 흰 입체 두께 3 #C9CDB4 / 안쪽 1.5 #E1E4D3 / 주 버튼 두께 3 | 사람, 정보 알약 / 고르기 탭 / 고르기 칩 |
| 글자 | `cardTitle` 15.5 Bold, `fieldLabel` 13.5 Bold, `fieldText` 14 / 21(시안 CSS 15, 피그마 F7b 실측 14), `count` Medium 12.5, `note` Medium 13, `profileName` 17 Bold, `avatarSm` / `Md` / `Lg` Jua 16 / 17 / 20, `toastTitle` 15 Bold, `scheduleName` 15.5 Bold, `scheduleKid` 14.5 Bold, `scheduleAmount` Black 17, `scheduleKidAmount` Black 16, `badge` 12.5 Bold | 시안 800 은 700 으로 | |
| 크기 | `size.avatarSm` / `Md` / `Lg` 32 / 36 / 44, `profilePill` 42, `field` 46, `segment` 40, `choice` 46, `infoPill` 30, `rowPill` 28, `sumBox` 44, `sumLabel` 58, `sumCheck` 16, `sumState` 124, `sumAmount` 110, `stemWidth` 12, `stemLine` 2, `stemX` 24, `kidX` 44, `otterSide` 104, `otterCenter` 120, `otterEnd` 118(F4b 1856:2008), `answerRow` 54, `answerRing` 22(F4a 1848:1651) | | |
| 둥글기 | `radius.badge` 9, `segment` 13 | | |

| 부품 | 크기, 둥글기 | 면, 테두리, 그림자 | 글자 | 예 |
| --- | --- | --- | --- | --- |
| 입력칸 (`Field`) | 한 줄 높이 46 r12 안쪽 좌우 14, 여러 줄 r14 안쪽 위아래 13 좌우 16(피그마 F7b 실측, 한 줄 높이에서 시작해 글이 늘면 늘어남). 웹 브라우저 포커스 테두리 없음. `inputRef` 로 다음 칸을 코드로 누를 수 있음(F1g) | `field` + `shadow.field`, 입력 중 `fieldFocus`, 오류 `fieldError` | 라벨 `fieldLabel` `labelStrong`, 값 `value` / 여러 줄 `fieldText` `ink`, 글자 수 `count` `faint`, 오류 `caption` `error` | F7a s2 「도윤님께 보낼 말」, F7b s2 |
| 이름 원 (`Avatar`) | 32 / 36 / 44 원 | `gradients.avatar` | `avatarSm` / `Md` / `Lg` `action` | F3a, F4a, F7a |
| 사람 알약 (`ProfilePill`) | 높이 42 r21, 왼쪽 5 오른쪽 14, 사이 8 | 흰 + `shadow.pillLine` | 이름 `profileName` `ink`, 옆 문장 `title` | F3a, F7a |
| 맥락 띠 (`ContextBand`) | 폭 전체, 위아래 12 좌우 20, 사이 12. 태그 r12 1.5 | `field`, 위아래 1px `bandLine`, 태그 테두리 `line` | 이름 `value`, 한 줄 `note` `muted`, 태그 `label` `action` | F4a 1848:1651 |
| 정보 알약 (`InfoPill`) | 높이 30, 좌우 12 | 흰 + `shadow.pillLine` | `rowPill` `labelStrong`, 숫자 `amountSm` `ink` | F7a 「변경 3번 남음」 |
| 고르기 탭 (`Segmented`) | 바닥 안쪽 4 r16, 칸 높이 40 r13 | 바닥 `sunken` + `shadow.segmentTrack`, 켜진 칸 `gradients.segmentOn` + `shadow.segmentOn` | `toastTitle`(15 Bold) `muted`, 켜진 칸 `ink` | F7a 「회차 나누기 / 날짜 미루기」 |
| 고르기 칩 (`Choice`) | 머리(제목, 안내)와 칩 사이 12, 2열 사이 8, 높이 46 r14 | `field` + `shadow.choice`, 고른 칩 `gradients.action` + `shadow.choiceOn` + 흰 체크 15 | 머리 제목 `cardTitle` `ink`, 안내 `note` `muted`, 칩 `toastTitle` `labelStrong`, 고른 칩 흰 | F7b s2 거절 이유 |
| 남은 시간 행 (`CountdownRow`) | 행 타일과 같음, 시계 칩 | 기본 `iconChip`, `warn` 은 `iconChipWarn` | `rowTitle`, `rowSub` | F7a s3, F7b s1, F4f s1 |
| 형광 밑줄 (`Highlight`) | 글자 안 | 웹 `highlightMark`, 앱 `highlight` 면 | Bold `ink` | F4a s3, F4f s1 |
| 토스트 (`toast`) | r16, 위아래 13 좌우 16, 화면 좌우 16, 하단 탭 위 96 | `dark` | 첫 줄 `toastTitle` 흰, 둘째 줄 `note` `toastSub`, 누를 것 `toastTitle` `accentYellow` | F7b a6, F7d 토스트 1905:6198 |
| 회차 목록 칸 (`InstallmentList`) | 칸 사이 8, 줄 위아래 13 좌우 16, 나뉜 줄 위아래 7 왼쪽 44, 줄기 왼쪽 24 폭 12 굵기 2 r8. 배지는 이름과 날짜 묶음 오른쪽 세로 가운데 | 흰 타일(`tile`), 살구 칸 `change`, 그대로 `keepBg` + `keep`. 줄기 `newStem`(거절된 안 `line`, 칸은 흰색 그대로). 배지 r9: 나눔 `newBg`/`newText`, 거절 `rejectBg`/`muted`, 바꿀 회차 `changeBadgeBg`/`repay` | 이름 `scheduleName` `ink`(살구 칸과 거절된 안 맨 위 회차는 `repay`), 날짜 `note` `dateText`, 금액 `scheduleAmount`, 낸 회차는 금액 자리에 꼬리표 없는 `bodyStrong` `faint`(「냈어요」, 「받았어요」), 나뉜 회차 `scheduleKid` `newText`(거절 `mutedSoft`) + `scheduleKidAmount`(거절은 15 Bold `faint` 줄 긋기), 지운 금액 15 Bold `faint` 줄 긋기 | F7a 최종 목록 1889:2145, F7c 1904:5006 |
| 합계 줄 (`SumRow`) | 위아래 10 좌우 14, 라벨 폭 58, 칸 높이 44 r12, 상태 칸 : 금액 칸 = `size.sumState` 124 : `size.sumAmount` 110(피그마 F7a s3). 안 맞으면 상태 칸을 글 폭보다 줄이지 않음 | `okSoft` + `shadow.okSoft`. 안 맞으면 `dangerTileBg` + `sumBad` | 라벨 `bodyStrong` `action`, 체크(Marks, 원 없이 `sumCheck` 16, 선 3) `action`, 상태 `toastTitle` `action`(안 맞음 `danger`, 체크 없음), 금액 `scheduleAmount` `ink` | F7a s1 합계 줄, s2 s3 남은 돈 줄 |
| 수달 자리 (`Otter`) | 큰 문장 옆 104(88~116), 가운데 120. 옆이면 아래 10 을 판 윗선에 걸침 | 그림자 없음 | — | F4f s1, F7a s1, F7d s1 |

### 7-2. F2a 연결 화면에서 더한 토큰 (12.10 틀, 4.3.1)

F2a 는 피그마 12.10 틀(판 머리줄, 대면 금색, 비대면 연파랑)로 그린다. 값은 12.10 확정 시안 CSS(`12.10/피그마작업/f2a_s34_final` s3 B1, s4 C3, s5 C3)와 피그마 F2a 긴 화면(1258:23923)에서 읽었다. 화면은 `src/features/connect/` 에서만 쓴다.

| 묶음 | 토큰 | 값 | 뜻 |
| --- | --- | --- | --- |
| 금색 카드 | `gradients.face`, `shadow.faceCard` / `faceCardOff`, `colors.faceShade` | #FFFDF4 → #FBF3D8, 흰 안선 + 올리브 2 테두리 + 두께 8 #D9BE62 / 고르지 않은 카드는 테두리 없이 두께 6 #E6D38E | 대면 카드, QR 판, 펄스 링 카드, 상대 확인 카드, 연결됨 카드 |
| 금색 칩, 번호 | `gradients.goldChip`, `shadow.goldChip`, `goldRing`, `goldFill`, `colors.faceText`, `faceDivider` | #F8D864 → #F0BE26, 두께 4 #B98C0E / 안쪽 2 #E8CF7A / 두께 2 #B98C0E, #8A6A08, #F1E2AE | 「QR」 칩, 연필 타일, 단계 번호 원, 시각 알약, 카드 안 줄 |
| QR 판 | `shadow.qrBoard`, `gradients.goldBar`, `shadow.goldTrack`, `size.qrCode` 200, `timeBar` 12, `typography.qrClock` Jua 30 | 안쪽 1.5 #F1DE9C + 두께 2 #EAD9A0, #F8D864 → #E8B21C | 흰 속판, 남은 시간 막대 「2:59」 |
| 연파랑 | `gradients.nonFace`, `idChip`, `switchCard`, `shadow.nonFaceCard` / `nonFaceCardOff`, `idChip`, `switchCard`, `nonFaceRing`, `colors.nonFaceLine` | #F7FAFF → #E6EEFC, #7E9BDA → #5574BF, #F4F8FF → #E3ECFB, #A9BCE3 | 비대면 카드, 「ID」 칩, 「비대면 계약으로 바꾸기」 |
| 펄스 링 | `colors.pulseOuter` / `pulseInner` / `pulseCore`, `gradients.pulseAvatar`, `shadow.pulseAvatar`, `size.pulseRing` 156 / `pulseRingInner` 124 / `pulseRingCore` 90 / `pulseAvatar` 84, `typography.pulseInitial` Jua 38 | 노랑 10%, 9%, #FFFCEF | s3 상대 응답 기다림 |
| 머리 말풍선 | `size.bubble` 224, `size.otterHead` 128, `typography.bubble` Jua 21(기본), `bubbleSm` Jua 18 / 23.4(옛 12.10 틀), `size.avatarXs` 22 + `typography.avatarXs` Jua 12 | | `BubbleHeader` 기본값 = 12.16 새 규격(F2a 1961:327). 사람 줄 이름 원, 뒤 글은 `action` 올리브 |
| 글자, 크기 | `typography.methodTitle` Jua 40, `headlineLg` Jua 26, `peerValue` Jua 28, `peerPhone` Jua 24, `size.methodChip` 52, `numCircle` 28, `iconTile` 60 | | 카드 제목, s3 가운데 문장, 상대 이름과 휴대폰 |

### 7-3. 0번 묶음에서 더한 토큰과 부품 (12.10 판, 12.16 탁유진)

PIN, 스위치, 계좌 칩. 근거는 피그마 「1208 프론트」 12.10 판 F1d s1(1681:46), F1i(1649:1031)와 보내는 중 조각(1649:1288), F10g(1681:438), F10a(1649:34)를 플러그인으로 잰 값이다. 위 7절 「PIN 숫자판」, 「PIN 점」 줄(키 101x46, 점 18)은 옛 판 값이고, 12.10 판 화면은 아래를 쓴다.

| 묶음 | 토큰 | 값 | 뜻 |
| --- | --- | --- | --- |
| PIN 점 | `colors.pinDotLine`, `size.pinDot` | #A9B08F, 22 | 빈 점 흰 면 + 테두리 2(찬 점은 `action`), 점 사이 `spacing.xl` 20 |
| 틀린 횟수 | `colors.pinDivider`, `shadow.triesCell`, `size.triesCellWidth` / `triesCellHeight` | #ECEEE3, 안쪽 0 2 2 .18, 26x8 r4 | 나눔 줄, 빈 칸(`disabled` 면), 틀린 칸 `danger`(F1i 1649:1341 조각) |
| 숫자판 | `gradients.pinPanel`, `shadow.pinPanel`, `shadow.pinKey` / `pinKeyPressed`, `size.pinKey`, `size.pinKeyGap`, `typography.pinKey` | #FBFBF6 → #F1F2E8, 0 -6 18 .12, 흰 입체 두께 4 #C9CDB4 + 0 8 14 .10, 58, 9, Do Hyeon 30 / 38 | 판 위로 퍼지는 그림자, 키 면은 `gradients.whiteButton` r16, 세로 사이 `spacing.m` 10 |
| 잠김 | `opacity.locked`, `shadow.lockPill`, `colors.lockIcon` | 0.35, 0 6 14 rgba(43,46,33,.25), #F1D98A | 잠긴 키 묶음, 어두운 알약(`dark`), 자물쇠 선 |
| 스위치 | `shadow.toggleOn`, `shadow.toggleKnob`, `size.toggleWidth` / `toggleHeight` / `toggleKnob` | 안쪽 0 2 3 rgba(53,60,36,.35), 0 2 3 rgba(0,0,0,.2), 50 / 30 / 24 | 켜짐 바닥(`gradients.action`), 흰 손잡이 |
| 계좌 칩 | `typography.chip` | Noto Bold 14 / 17 | 칩 높이 29 = 글 17 + 위아래 6 |

| 부품 | 크기, 둥글기 | 면, 테두리, 그림자 | 글자 | 예 |
| --- | --- | --- | --- | --- |
| PIN 점 (`PinDots`) | 점 22 사이 20. 틀린 횟수는 점 아래 20 에 나눔 줄, 그 아래 16 에 막대(칸 26x8 사이 4), 그 아래 8 에 글 | 찬 점 `action`, 빈 점 `surface` + 2 `pinDotLine`. 칸 `disabled` + `triesCell`, 틀린 칸 `danger` | 「틀린 횟수 0/5, 5번 틀리면 잠겨요」 `note` `muted`, 틀린 적 있으면 `danger` | F1d 1681:86, F1i 1649:1076 |
| 숫자판 (`PinPad`) | 폭 전체, 좌우 24, 위 20, 아래 20 + 안전 영역. 키 높이 58 r16(폭은 3칸 나눔, 390 화면에서 108), 가로 사이 9 세로 사이 10. 안내와 키 사이 12 / 14 | `pinPanel` 판 + `shadow.pinPanel`, 키 `whiteButton` + `pinKey`, 누르는 동안 `pinKeyPressed` + 아래로 2 | 숫자 `pinKey` `ink`, 「재배열」「지우기」 `toastTitle`(15 Bold) `muted`, 안내 `note` `mutedSoft` | F1d 1681:120, F1i 1649:1120 |
| 숫자판 잠김 | 키 묶음 35% + 가운데 알약(위아래 8, 왼쪽 14 오른쪽 16, 사이 8) | 알약 `dark` + `lockPill`, 자물쇠 `lockIcon` | `bodyStrong` 흰 | F1i 보내는 중 1649:1321 |
| 스위치 (`Toggle`) | 50x30 알약, 손잡이 24 안쪽 3. 누르는 범위 44 | 켜짐 `gradients.action` + `toggleOn`, 꺼짐 `toggleOffHome` + `toggleHome`(12.18 F10h 2188:3475), 손잡이 `surface` + `toggleKnob`. 꺼진 스위치 35% | — | F10a 상환 알림 1649:75 |
| 계좌 칩 (`AccountChip`) | 높이 29(위아래 6 좌우 12), 알약, 테두리 없음 | 연한 `chipOlive`, 돈이 들어가는 쪽 `action` | `chip` 연한 칩 `labelStrong`, 짙은 칩 흰 | F1i 1649:1066, 1649:1069 |

- 12.08 화면(F5a, F5c, F6a, 알림창 a1~a13)의 계좌 칩은 회색(`chip` #EEEFE6 + 테두리 1.33 `lineChip`, 글 12 Bold `muted`, 높이 28.7)이다. 12.10 F1i 와 달라 진성민 확인이 필요하다.

### 7-4. 1번 묶음(홈, 하단 탭)에서 더한 토큰과 부품 (12.10 판, 12.16 탁유진)

근거는 피그마 「1208 프론트」 12.10 판 F1f(섹션 1649:209, 화면 1649:226), F1e(섹션 1681:807, 화면 1681:810)를 플러그인으로 잰 값이다. 위 7절의 홈 타일, 카드 값(12.09 시안 v2)보다 이 표가 새 판이다. 위치는 상태바 아래 기준(피그마 y 에서 44 뺌).

| 묶음 | 토큰 | 값 | 뜻 |
| --- | --- | --- | --- |
| 홈 판 | `shadow.homePlate`, `shadow.firstPlate`, `shadow.homePanel` | 두께 5 #C5CAAE + 퍼짐, 「내 약속」 판은 위로 퍼짐 | 돈 타일 판(358, 위 26), F1e 빈 판(366 r28), 「내 약속」 판(위만 r28, 화면 끝까지) |
| 약속 카드 | `shadow.lendCard`, `shadow.repayCard` | 두께 4 #A9BCE2 / #E0B98F | 334 폭 r22, 면은 `gradients.lend` / `repay` |
| 상태 알약 | `statusPill`(받을, 갚을 x 상환 중, 연체, 대기, 완납) | 앞칸, 뒤칸 면과 글자, 테두리 | 118x46, 테두리 1.5. 갚을 연체 앞칸 #C9672A, 테두리 #A9531F(12.16 결정) |
| 이름 알약 | `colors.namePill`, `size.namePillWidth` / `namePill` | 흰 85%, 118x46 | 사람 원(`Avatar` md) + 이름 Bold 16 |
| 고르기 칸 | `colors.track`(탭 묶음 바닥과 같은 값이라 다시 씀), `gradients.kindOn`, `shadow.kindOn`, `typography.kind`, `size.kind` | #D9DDC6, #FFFFFF → #F4F4EE, 두께 3 #C9CDB4, Black 14, 40 | 바닥 334x48 r16 안쪽 4, 칸 r12. 꺼진 칸은 바닥 그대로 |
| 작은 스위치 | `colors.toggleOffHome`, `shadow.toggleHome` / `toggleHomeKnob`, `size.toggleSm*` | #CBCABC, 34x20 손잡이 16 | 「완납 포함」. 켜짐은 큰 스위치와 같은 올리브 |
| 회차 막대 | `size.homeBar`, `shadow.barPaid`, `typography.barDate` | 8 r4, 안쪽 빛, Bold 10 / 12 | 낸 칸 `action`, 이번 차례 노랑 테두리 2, 연체 날짜 `danger`. 상환 전은 점선 1.5 #8C97B8 |
| 돈 타일 | `size.moneyTile`, `size.tileIcon`, `typography.tileCount` | 높이 87, 아이콘 26, Medium 11 | 161 폭, 위 14 좌우 16 아래 16 |
| 말풍선, 수달 | `typography.homeLine`, `size.homeBubble`, `size.otterHome`, `size.otterHomeEmpty` | Jua 18 / 23, 179, 132, 191 | 말풍선 r 18/18/18/6. F1e 수달은 판 위로 44 겹침 |
| 홈 주 버튼 | `size.buttonHome`, `shadow.ctaHome` / `ctaHomePressed`, `shadow.family`, `size.familyWidth` / `familyHeight` | 54, 두께 6 #353C24, 「가족」 상자 50x28 두께 2 #B98C0E | 342 폭. 뒤에 흰 가림판 `fadeToWhite`(위 13% 동안 투명 → 흰색) |
| 로고, 설명 | `typography.logoSub`, `typography.homeSub` | Bold 10 자간 0.6, Medium 14 / 20 | 「BaroBorrow」, F1e 설명 `unit` 색 |
| 완납 | `typography.doneMark` | Jua 30 | 「완납 포함」을 켰을 때 완납 카드 |
| 하단 탭 | `size.tabBar`, `tabCellWidth`, `tabCell`, `tabPillWidth`, `tabPillHeight`, `tabIcon`, `shadow.tabActive`, `typography.tabLabel`, `layout.tabBarBottom`, `homeIndicator`, `tabBarGap` | 판 358x64 r16, 칸 86x54, 알약 54x28, 아이콘 24, Bold 12.6 / 15, 아래 14 | 판 안쪽 위아래 5 좌우 7. 선택 글자와 아이콘 선 `action`, 나머지 `tabIcon`. 홈 인디케이터가 34보다 크면 그만큼 더 올림 |

- `fadeToWhite`, `statusPill` 은 rgba 3단 그라데와 표라서 `colors`, `gradients` 밖에 따로 내보낸다(`highlightMark` 와 같은 방식).
- 아이폰 실기기에서 하단 탭과 홈 표시줄 사이를 아직 못 봤다(웹 미리 보기와 목업으로만 확인).

### 7-5. 2번 묶음(내 정보)에서 더한 토큰 (12.10 판, 12.17 탁유진)

근거는 피그마 「1208 프론트」 12.10 판 F10a(1649:29), F10b(1649:140), F10c(1649:408)를 플러그인으로 잰 값이다.

| 묶음 | 토큰 | 값 | 뜻 |
| --- | --- | --- | --- |
| 프로필 카드 | `shadow.profileCard`, `size.avatarXl`, `typography.avatarXl` | 두께 5 #D9BE62 + 퍼짐, 원 62, Jua 30 | 366x150 r24, 면 `gradients.face`, 테두리 1.5 #E8C65A |
| 머리 수달 | `size.otterProfile` | 168 (키 154) | F10a 수달 `profile` |
| 메뉴 줄 | `size.menuRow`, `size.menuIcon`, `typography.menuCount` | 60, 원 38, Do Hyeon 26 / 33 | 342 폭. 제목 Bold 16, 값 Medium 14 |
| 고른 계좌 | `shadow.pickedAccount` | 두께 6 #D9BE62 | F10b s2 카드, 테두리 2 #E8B21C |
| 카카오 버튼 | `shadow.kakaoButton` | 두께 4 #D8C200 | 342 폭 r16, 면 #FEE500, 글 Do Hyeon 20 #191600 |

### 7-6. 3번 묶음(계정 찾기)에서 더한 토큰 (12.10 판, 12.17 탁유진)

근거는 피그마 「1208 프론트」 12.10 판 F1h(1649:543), F1h 이어서(1649:819)를 플러그인으로 잰 값이다. 나머지는 있는 토큰을 다시 썼다(규칙 알약 = `okBg`/`okLine`/`ok`, `dangerTileBg`/`danger`, 노랑 안내 = `dueBadgeBg`/`dueBadgeLine`/`dueDot`/`dueBadgeText`, 인증번호 카드 = `gradients.face` + `shadow.pickedAccount`, 시간 막대 = QR 과 같은 `size.timeBar`, `gradients.goldChip`, `typography.qrClock`).

| 묶음 | 토큰 | 값 | 뜻 |
| --- | --- | --- | --- |
| 찾은 아이디 | `typography.loginIdLg`, `size.avatarFound` | Do Hyeon 46 / 54, 원 48 | F1h s2 결과 카드 342x196 |

`StepCard` 머리의 `total` 은 이제 없어도 된다. 없으면 「n / N」을 그리지 않는다(F1h s3 「비밀번호」 판).

### 7-7. 8번 묶음(약속 상세, 영수증)에서 더한 토큰과 부품 (12.18~12.20 판, 12.21 탁유진)

근거는 피그마 「1208 프론트」 12.18 판 F5a(섹션 2204:23, 화면 2204:24), 12.19 판 F5c(2243:1557, 화면 2243:1558), 12.20 판 F6f(2327:40, 화면 2327:41)를 플러그인으로 잰 값이다. 나머지는 있는 토큰을 다시 썼다(약속 카드 = `gradients.lend` / `repay` + `shadow.lendCard` / `repayCard`, 이름 알약 = `colors.namePill`, 작은 알약 = `statusPill.*.repaying`, 흰 타일 = `gradients.tile` + `shadow.tileHome`, 파인 줄 안쪽 그림자 = `shadow.inputInset`, 「AI 도우미」 = `colors.noticeBg`).

| 묶음 | 토큰 | 값 | 뜻 |
| --- | --- | --- | --- |
| 배지 | `size.smallBadge`, `shadow.badge`, `colors.badgeQuiet`, `colors.dueBadgeSoft` | 28, 두께 2 rgba(78,87,56,0.1), #F3F4EC, #FCEFC2 | 「영수증 ›」「보기 ›」(올리브 연한 면), 「이번 차례」「확인 중」(노랑), 「예정」, 영수증 번호(회색). 부품 `Badge`(2204:93, 2204:109, 2204:117) |
| 회차 원장 | `size.ledgerRow`, `ledgerBarWidth`, `ledgerBar`, `typography.ledgerName`, `colors.ledgerLine` | 줄 60, 막대 8x30, Bold 15 / 18, 점선 1.5 #E2E4D4 | 2204:85. 점선은 부품 `DashedLine`(svg) |
| 다음 회차 | `typography.amountNext`, `size.well`, `colors.well` | Black 24 / 29, 파인 줄 44 #F4F5EC | 「다음 받을 날」 타일(2204:76), 「받는 곳 \| 내 주계좌」(2204:81) |
| 노란 상태 타일 | `gradients.stateTile`, `shadow.stateTile`, `colors.stateSub`, `colors.stateLine` | #FFF8DC → #FCEFC2, 두께 3 #E8D49A, 셋째 줄 #8A6A1C | 「변경 요청 중」(2204:541), 「확인 중」(2204:585), 연체 타일(「연체」, 「내가 알린 날」, 피그마에 없음). 「오늘 갚아요」 한 칸 알약 테두리도 `stateLine`(12.19 F5c b1 2243:2659) |
| 약속 카드 작은 알약 | `size.smallPill` | 30, r15, 테두리 1.5 | 「상환 중 \| D-4」(2204:70) |
| 차용증, 도우미 타일 | `size.docIcon` | 원 40 #F3F4EC | 문서 그림 16x20 선 2(2204:121), 도우미는 달력 그림 |
| 영수증 | `size.receiptRow`, `size.wellLg` | 줄 40, 남은 돈 파인 줄 60 | 2327:164, 2327:191. 금액 Black 38(`typography.amount`), 남은 돈 Black 22(`amountMd`) |
| 흐린 버튼 | `opacity.faded` | 0.4 | 「일정 바꾸자고 하기」 흐림(2204:575), 「PDF 만드는 중」(2204:636). `Button faded` |

- 좁은 흰 버튼(두 버튼 나란히, 「일정 바꾸기 요청」 142, 「PDF 저장」 124)은 글이 Bold 15 라서 `Button compact` 로 `typography.buttonAlert`(Bold 15)를 다시 썼다(2243:1717, 2327:200).

### 7-8. 9번 묶음(갚은 돈 들어옴)에서 더한 토큰 (12.19~12.20 판, 12.21 탁유진)

근거는 피그마 「1208 프론트」 12.19 판 F5b(섹션 2235:1251, 화면 2235:1254), 12.20 판 F6e(섹션 2321:40, 화면 2321:43)를 플러그인으로 잰 값이다. 나머지는 8번 묶음 토큰을 다시 썼다(받은 돈 카드 = `tileBase`, 금액 = `typography.amount`, 표 줄 = `size.receiptRow`, 「이번에 받은 돈」 = `typography.rowPill` + `colors.action`, 말풍선 금액 = `colors.action`, 끝난 약속 알약 = `statusPill.lender.done`).

| 묶음 | 토큰 | 값 | 뜻 |
| --- | --- | --- | --- |
| 막대 아래 글 | `typography.barNote` | Medium 10 / 12 | 「1회 10만원」「2-1회 7만원」(2321:334~337). 색 `muted`, 이번 차례 `dueText`. 부품 `InstallmentBar notes` |
| 판 안 두 줄 안내 | `typography.noteLoose` | Medium 13 / 20 | 「2회차를 2-1회차, 2-2회차로 나눴어요」(2321:338). 색 `muted`. 다음 받을 날 타일 아래(`NextDueTile note`) |
| 잘라 그린 머리 수달 | `size.otterCropWidth`, `otterCropHeight`, `otterCropImage` | 칸 122×120, 그림 폭 150 | 지갑 수달(원본 298×360)을 CROP [[0.8133,0,0],[0,0.6622,0]] 으로(2235:1274, 2321:63), 왼쪽 위(머리, 지갑, 배지)만 보인다. 칸 위끝은 말풍선 위끝보다 8 위(106 대 114), 아래끝 = 판 위끝 226. 피그마 그림자 DROP_SHADOW(0,6 b6 #4E5738@0.28)는 `Otter` 와 같이 그리지 않는다. 부품 `BubbleHeader otterCrop` |

### 7-9. 10번 묶음(앱으로 갚기)에서 더한 토큰 (12.20 판, 12.21 탁유진)

근거는 피그마 「1208 프론트」 12.20 판 F6a(화면 2308:26, 알림창 2308:779~2308:1473), F6g(2339:43, b2 2339:1236)를 플러그인으로 잰 값이다. 흰 알약 그림자는 숫자판 키와 같아 `shadow.pinKey` 를 다시 썼다.

| 묶음 | 토큰 | 값 | 뜻 |
| --- | --- | --- | --- |
| 알림창 수달 | `size.otterDialog`, `size.otterDialogOverlap` | 124(키 120), 걸침 18 | 「수달 상반신 아쉬움」이 카드 위로 고개를 내민다(a3 2308:1060, 카드 위끝 357, 수달 255~375). 제목은 카드 위끝에서 42. 부품 `Sheet otter` |
| 돈 건네는 수달 | `size.otterHand` | 140×140 | s1 2308:135, s2 2308:255. 포즈 `handMoney`(`otter-hand-money`, 원본 300×300) |
| 받는 사람 알약 | `colors.sendPillLine`, `size.avatarSend`, `typography.avatarSend` | 테두리 1.5 #D9D2B0, 원 28 #E3E7D2(`chipOlive`), Jua 15 #3F4730(`labelStrong`) | s3 보내는 돈 카드 2308:337~340. 이름은 Bold 15(`ledgerName` 값) |
| 보내는 돈 카드 나눔 줄 | `colors.sendDivider` | #EADFB8 | 2308:341 |
| 보내는 돈 카드 금액 | `typography.amountSend` | Black 38, 줄 46, 자간 -1 | 2308:336(92x46). `amount` 는 줄 높이가 없어 웹에서 55 로 커져서 카드 간격(라벨 아래 3, 나눔 줄 위 12)이 어긋나 따로 둠 |
| PIN 잊었어요 흰 알약 | `size.forgotPill` | 133x40, r 999, 흰→#F4F4EE, Bold 14 #101B38 | 2308:331, 그림자 `shadow.pinKey`. 부품 `PinCheckPlate look="pill"` |
| a1 틀린 횟수 막대 | `shadow.triesCellDialog` | 안쪽 아래로 1.5 흐림 2, #4E5738 18% | a1 2308:872~878. 칸 26x8 r4 사이 4(`size.triesCellWidth` / `triesCellHeight`), 틀린 칸 `danger`, 빈 칸 `disabled`. 「틀린 횟수 2/5」 Bold 14(`chip` 값) `danger`. 제목 아래 12, 글까지 8, 설명까지 8. 부품 `F1iConfirmPin/parts/WrongTries` |

### 7-10. 13번 묶음(끝난 약속)에서 더한 토큰 (12.20 판, 12.22 탁유진)

근거는 피그마 「1208 프론트」 12.20 판 F9c(2362:51), F9d(2366:52), F9e(2370:52) 값이다(각 `.styles.ts` 머리 주석). `src/features/done` 에는 숫자 글자 크기를 직접 쓰지 않는다(`src/ui/styleRules.test.ts`, PR #83 코드래빗). 기다림 타일 큰 글은 값이 같은 `bubbleHome`(Jua 19 / 24.7)을 다시 썼다.

| 묶음 | 토큰 | 값 | 뜻 |
| --- | --- | --- | --- |
| F9d 찾기 버튼 | `typography.findButton` | Do Hyeon 16 | 「찾기」 53x36 올리브 버튼 글 |
| F9d 줄 「›」 | `typography.chevronRow` | Medium 22 / 26 | 기간 줄과 목록 줄 오른쪽. 색 `mutedSoft` |
| F9d 금액 타일 | `typography.rowTileLabel`, `typography.rowTileAmount` | Bold 11 / 13, Black 19 / 23 자간 -0.5 | 「받은 돈」 「30만원」, 타일 80x52 |
| F9d 빈 결과 | `typography.noteRegular` | Regular 13 / 19 | b2, b3 설명. 색 `muted` |
| 문서 줄 아래 한 줄 | `typography.noteSm` | Medium 12 / 18 | F9c 「도윤님과 같은 문서예요」(2362:652). 색 `muted` |
| 판 아래 안내 | `typography.noteSmLoose` | Medium 12 / 20 | F9e 「약속한 두 사람만 볼 수 있어요」(2370:392). 색 `muted` |
| 회차 표 영수증 번호 | `typography.countSm` | Medium 11 / 15 | 폭 380 미만에서만. 390 은 `count` |

### 7-11. 14번 묶음(약관 원문, 알림 설정)에서 더한 토큰 (12.18 판, 12.23 탁유진)

근거는 피그마 「1208 프론트」 12.18 판 F1m(2176:3162, 체크 전 2179:3383), F10h(2188:3394, 꺼짐 2188:3466)를 플러그인으로 잰 값이다.

| 묶음 | 토큰 | 값 | 뜻 |
| --- | --- | --- | --- |
| 약관 글 | `typography.terms`, `termsStrong`, `termsKey` | Regular 14 / 22, Bold 14 / 22, Bold 13 / 22 | F1m 판 안 글, 형광펜 문장과 소제목, 개인정보 요약 이름 |
| 형광펜 | `colors.termsMark` | #F8D864 70% | 줄마다 글자보다 좌우 2 넓은 막대(줄 높이 22 가운데 아래 9). `ui/Highlight` 는 앱에서 글자 상자 전체를 칠해 쓰지 않음 |
| 「다 읽었어요」 네모 | `colors.checkLine` | 테두리 2 #B5BBA0 | 28 r9 |
| 알림 날 점선 | `colors.alertDash` | #B9BEA3 | 마지막 점에서 갚는 날까지, 굵기 2 |
| 미리 보기 둘째 줄 | `colors.previewText` | #4A5243 | Regular 14 |

`StepCard` 머리에 `strong` 을 더했다. 번호 배지를 올리브 면 + Bold 13 으로 그린다(F1m). 피그마의 회색 글 #8A8F7C 는 있는 `mutedSoft` #8A8F7A 를 썼다.

### 7-12. 14번 묶음(상환 캘린더)에서 더한 토큰 (12.23 탁유진)

근거는 피그마 F5f 새 판(s1 2301:138, s2, e1, e2, e3)을 플러그인으로 잰 값이다. 판은 `shadow.firstPlate`, 달력 타일은 `shadow.tileHome`, 고른 날은 `shadow.choiceOn`, 달 넘기기 원은 `gradients.round` + `shadow.whiteButton` 을 다시 썼다.

| 묶음 | 토큰 | 값 | 뜻 |
| --- | --- | --- | --- |
| 날짜 숫자 | `typography.calendarDay` | Medium 17 / 25 | 고른 날과 오늘은 `rowTitle`(Bold 17) |
| 약속 글 | `typography.calendarLine`, `calendarNote`, `calendarNoteStrong`, `calendarNone` | Bold 18 / 26, Medium 15 / 22, Bold 15 / 22, Medium 16 / 24 | 「3회차 3만원 받을 날」, 밀린 회차 덧줄(날짜만 Strong 빨강)과 e3 설명, 「12월 10일엔 약속이 없어요」 |
| 방향 점 | `colors.lendDot`, `colors.repayDot` | #4A6DB5, #C9672A | 받을 날, 갚을 날 점(6, 둘 다면 사이 4). 홈 상태 알약 연체 앞칸과 같은 색. 12.23 결정(피그마는 올리브 점 하나) |
| 약속 타일 면 | `roleColors` | 받을 `gradients.lend` + `shadow.lendTile` + 글 `lend`, 갚을 `gradients.repay` + `shadow.repayTile` + 글 `repay` | 12.23 결정(피그마는 흰 타일) |
| 타일 › | `colors.chevronSoft` | #8F937F | 2301:198 |
| 달력 크기 | `size.calendarNav`, `calendarDay`, `calendarWeek`, `calendarDot`, `calendarBubble` | 40, 40, 56, 6, 222 | 달 넘기기 원, 날짜 원, 한 주 높이, 약속 점, 말풍선 폭 |
| 달력 수달 | `size.otterHand` | 140 | 포즈 `calendarMoney`. 피그마 그림자(아래 6, 흐림 6)는 다른 수달처럼 그리지 않음 |
| 안경 수달 | `size.otterGlasses` | 125 | F9a 2353:75 칸 140×135(왼쪽 232, 위 106) 안에서 보이는 수달은 왼쪽 241 ~ 오른쪽 366. 앱 파일은 둘레를 잘라 낸 그림이라 보이는 폭으로 그린다(`inbox/shared/parts/HeadOtter`) |

### 7-13. 17번 묶음(묶음 조정 7j, 7k, 7l)에서 더한 토큰 (12.16 판, 12.24 탁유진)

근거는 피그마 7j 1258:43296, 7k 1258:43809, 7l 1258:44258 을 플러그인으로 잰 값이다. 판, 타일, 버튼, 회차 칸(`InstallmentList`)은 있는 것을 다시 썼다.

| 묶음 | 토큰 | 값 | 뜻 |
| --- | --- | --- | --- |
| 답 상태 칩 | `colors.answerWaitBg`, `answerLeft` | #FFF3CC, #8A6A35 | 「답 기다림」 면(테두리 `newLine`, 글자 `dueBadgeText`), 칩 아래 남은 시간 |
| 답 상태 칩 | `colors.answerOkText`, `answerOkLine` | #3F5A1E, #BFCDA2 | 「수락했어요」(면 `okSoft`), 서명한 칸 글자 |
| 답 상태 칩 | `colors.answerNoBg`, `answerNoLine`, `answerNoText` | #FBE9E6, #EDC4BD, #9A2E22 | 「거절했어요」 |
| 사람 알약 | `colors.personLine`, `personVeil`, `shadow.personPill` | #DDE0CF, 흰 75%, 0 2 0 #E2E4D4 | 7k, 7l 은 38, 7j 는 40 |
| 회차 줄기 | `colors.railDot`, `railLine`, `typography.railAmount` | #B9BDA8, #D9DCCB, Bold 20 | 안 바뀐 회차의 빈 점과 줄, 금액 |
| 7l 칸 | `colors.wantedBg`, `wantedLine` | #FAFAF6, #ECEDE3 | 「바꾸려던 일정」 |
| 아래 시트 | `colors.sheetSoft`, `sheetDim`, `inputOver`, `shadow.sheetUp`, `sheetTile` | #ECEDE4, rgba(43,47,34,.45), #FFF8F6, 0 -8 24 rgba(43,47,34,.2), 0 4 0 #C9CDB4 | 닫기 원과 일정 칸, 덮개, 100자 넘은 칸 |
| 꼬리표 | `colors.onlyBg`, `onlyText`, `typography.optionNow` | #EEF3FC, #3F5FA0, Bold 11.5 | 「도윤님께만 가는 요청이에요」, 「지금 안」 |
| 말 줄 | `gradients.messageRow`, `shadow.messageRow`, `typography.markLg` | #EFF1E3 → #E5E8D5, 안쪽 흰 70% + 0 3 0 #CDD1B8, Regular 26 | 「도윤님께 보낼 말 ›」 |
| 카드 | `shadow.bundleBubble`, `bundleCard`, `lackTile` | 두께 4 #D3D7BF, 두께 5 #C9CDB4, 두께 4 #E0B98F | 말풍선, 약속 카드와 확인 판(판의 퍼짐 10, 16 은 카드 값 9, 14 로 맞춤), 살구 칸 |
| 제목 | `typography.planTitle`, `sheetTitle`, `avatarPair` | Jua 19.5 / 26.9, Jua 23 / 29.9, Jua 19 | 7j 말풍선과 카드 제목, 시트 제목, 겹친 이름 원 |
| 본문 | `typography.messageInput`, `noteMd`, `noteLg`, `noteLgStrong`, `refusalText`, `endedDate`, `endedAmount` | Regular 16 / 24.8, Medium 13.5 / 19.5, Medium 14.5 / 21.8, Bold 14.5 / 21.8, Medium 15.5 / 23, Bold 16.5 / 22, Black 18 / 24 | 보낼 말 입력, 안내, 7l 안내, 남긴 말, 7l 날짜와 금액 |

7j 「도우미에게 다시 부탁하기」 칸은 공통 `Field`(높이 46, r12)를 그대로 써서 피그마(48, r15)와 조금 다르다.

### 7-14. 18번 묶음(묶음 조정 요청 받기 7m)에서 더한 토큰 (12.16 판, 12.24 탁유진)

근거는 피그마 7m 1258:13851 을 플러그인으로 잰 값이다. 판, 타일, 회차 칸, 합계 줄, 원문 종이는 있는 것을 다시 썼다.

| 묶음 | 토큰 | 값 | 뜻 |
| --- | --- | --- | --- |
| 「바뀐 곳」 값 | `typography.changedValue`, `changedOld` | Bold 15.5 / 22, Medium 15.5 / 22 | 그대로인 값과 새 값(새 값은 `highlightMark` 형광, 글 `newText`), 지운 값과 「→」(`faint`) |
| 받은 말 | `typography.noteText` | Regular 15 / 22.5, 자간 -0.5 | 「하린님이 보낸 말」 상자, 「덧붙이는 말」 입력 |
| 거절 시트 | `typography.sheetTitleLg`, `gradients.softButton`, `shadow.softButton`, `softButtonPressed` | Jua 25 / 32.5, #F4F5EC → #E6E9D6, 안쪽 흰 90% + 0 4 0 #C9CDB4(누르면 2) | 「어떤 점이 어려운가요?」, 「돌아가기」 350x46 r14 |
| 지금 할 것 타일 | `shadow.tileCurrent` | 0 4 0 #BFC5A3 + 0 9 14 올리브 16% | s4c 「포트원 본인인증」(테두리 2 `action`) |

공통 부품에 더한 선택 값(안 주면 전과 같음): `BubbleHeader` 의 `under`(말풍선 아래 오른쪽 알약, 사이 8)와 `otterLeft`, `InstallmentList` 의 `look="change"`(이름 Bold 15, 지운 금액 Bold 14)와 줄의 `same`(「그대로예요」), `Field` 의 `large`(여러 줄 글 15, 칸 최소 50), `SignDocument` 의 `content.replaces`, `content.changes`.
흰 버튼 「홈으로」 글자는 공통 `Button` 20 그대로다(피그마 22). 결정 전까지 다른 화면과 맞춘다.

## 8. 12.03 디자인 규칙 문서 · 옛 theme.ts 와 달라진 점

### 옛 theme.ts (프로토타입 colors.js 값)

| 옛 이름 | 옛 값 | 1208 실측 | 지금 |
| --- | --- | --- | --- |
| `cream` | #FDF5EC | 0회 | 없앰. `bg` #F7F7F1 (홈·시작은 `surface`) |
| `ink` | #101B38 | 4,362 | 그대로 |
| `muted` | #4E5448 | 0회 | `muted` #5B6150, 단위는 `unit` #4A4F3E 따로 |
| `khaki` | #7D835C | 0회 | `khaki` #8C9474 |
| `action` | #4E5738 | 맞음 | 그대로 + `gradients.action` |
| `line` | #D5D4C5 | 0회 | `line` #CDD1B8, 구분선 `lineSoft` #EEEFE6 |
| `soft`, `surface` | #E8EBDA, #FFFFFF | 맞음 | 그대로 |
| `warning` | #9A5B24 | 0회 | 없앰. 위험 `danger` #B8382A, 이번 차례 `due` 묶음 |
| `fonts` | Noto 400/500/700 | Black 1,512, Jua 1,982, Do Hyeon 390 | `black`, `jua`, `doHyeon` 추가 |
| radius · shadow · spacing | 없음 | — | 추가 |

옛 이름을 쓰던 코드는 이 변경에서 모두 새 이름으로 바꿨다(`app/_layout.tsx` `cream`→`bg`, `src/dev/ScreenPlaceholder.tsx` `cream`→`bg`, `src/dev/DevStatePanel.tsx` `warning`→`danger`).

### 12.03 디자인 규칙 문서

| 항목 | 12.03 문서 | 1208 실측 |
| --- | --- | --- |
| 화면 바탕 | 항상 #FFFFFF | 긴 화면 #F7F7F1, 홈 시안 v2·시작 #FFFFFF |
| 하단 주 버튼 | Do Hyeon 21, r16 | 긴 화면 346/350x58 r17 Do Hyeon 22. 시작·홈만 54~56 r16 Do Hyeon 21 |
| 알림창 버튼 | Do Hyeon 계열 | 286x50 r15 Noto Bold 15, 그림자 간단(`ctaSm`) |
| 입력칸 | sunken #ECEBE3 + r16 | 흰 바탕 + 테두리 1.33 + 옅은 안쪽 그림자, r14, 높이 51 |
| 흰 타일 둥글기 | 22 | 20 (1,213). 22 는 홈 약속 카드와 원형 버튼 |
| 타일 그림자 | 0 4 0 #CDD1B8, 0 10 18 .15 | 대부분 0 3 0, 0 8 14 .12 (1,044). 문서 값은 홈 카드(`tileHome`)에만 |
| 본문 | Regular 13 / 19 | Regular 14 / 21 (1,060). 13 / 19.5 는 183 |
| 헤더 제목 | Jua 21~22 | Jua 20 (342) |
| 덮개 | rgba(16,27,56,.42) | rgba(0,0,0,.45) |
| 위험 진한 글자 | #9E2A1F | #9A2A1A (22). 입력 오류는 #C0392B 따로 |
| 상태·프로필 알약 테두리 | 1.5 | 1.33 |
| 하단 4탭 | 플로팅 4탭 | v2: 358x64 흰 판, 선택 알약 54x28, 도우미 = 노랑 반짝이 별 |
| 회차 막대 | 4~5 r, 이번 차례 테두리 #E8B21C 2 | 홈 v2: 8 높이, 이번 차례 = 바깥 고리 spread 2, 상세: 12 높이 r6 테두리 1.78 |
| 「연체」 색 | 받을 #4A6DB5, 갚을 #C9672A 등 | 연체 배지 #FBE1DC + 글자 #A0301F/#C74033, 회차 칸 #FDF0ED/#E8A79B, 날짜 #B8382A |

같은 것: ink, 올리브 #4E5738, 단위 #4A4F3E, 받을 돈 #1F3A70 / 갚을 돈 #7A3A0E, 이번 차례 날짜 #B7791F, 판 #EEF1E1 → #DDE2C9, 말풍선 18/18/18/6, 주 버튼 그라데이션과 `cta` 그림자(12.15 결에서 바뀜, 7절), 「가족」 단어 상자, 홈 타일(26 + 17), 카드 금액 Black 38 자간 -1, 회차 막대 날짜 검정.

피그마 파일 안의 로컬 텍스트 스타일 9개(「NOD/…」)와 변수 컬렉션 7개(185개)는 옛 실험용이라 1208 화면에서 0회 쓰였다. 토큰 근거로 쓰지 않았다.

## 9. 판단 필요

1. **알림창 머리말 「확인」/「예외」**(Bold 11 `dueText`, 예 1258:20207)가 사용자에게 보이는 앱 문구인지, 시안에서 알림창 종류를 적은 설계 표시인지. 앱 문구가 아니면 `Sheet` 의 `tone` 으로만 쓰고 화면에는 안 그린다.
2. **단계 카드 머리 「1 / 5」**(Bold 11 `stepMeta`, 495회, 예 1258:19970)가 앱 문구인지 설계 표시인지. 실화면 알림창(a1 등) 뒤 배경에도 나와서 앱 UI 로 셌다. 설계 표시라면 `stepMeta` #6A705A(495), `section` Jua 17(495), 배지 `khaki`·`action` 횟수가 그만큼 줄고 단계 카드 머리 모양도 바뀐다.
