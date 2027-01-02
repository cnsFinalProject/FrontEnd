# src/ui

12.15 1차 묶음(4.1.2, #16). 이후 화면(F2~F7) 작업에서 계속 바뀔 수 있음. 바뀌면 이 표와 갤러리(`/dev/ui`, `src/dev/UiGallery.tsx`)를 같이 고친다.

**주인: 진성민**(12.15 조정, `theme.ts`와 `sign/` 포함). 코드는 다른 멤버가 쓰고 주인이 검토한다([docs/structure.md](../../docs/structure.md) 4-0절).

공통 부품의 이름과 props 는 [docs/frontend.md](../../docs/frontend.md) 「공통 부품」 표를 따른다. 파일 이름과 부품 목록은 [docs/structure.md](../../docs/structure.md) 8절에 있다. 지금 있는 부품(4.1.2, #16):

- 틀과 버튼: `Page`(키보드 처리), `RoundBackButton`, `StepProgress`(칸 상태 계산 `stepStates.ts`), `Button`(글을 화면이 직접 그리는 `renderLabel`, 12.21 4.5.1 리뷰), `Sheet`(알림창), `toast`와 `ToastHost`(시간 `toastTiming.ts`), `NoticeBar`(도착 띠)
- 판과 타일: `StepCard`(판), `Card`(흰 타일), `Row`(행 타일 안 줄, 오른쪽 알약 `RowPill`), `CountdownRow`(남은 시간 행, `useNow.ts`, 글은 `src/domain/remaining.ts`)
- 입력과 사람: `Field`(글자 수 `fieldCount.ts`), `Segmented`(고르기 탭), `Choice`(고르기 칩, `choiceState.ts`), `Toggle`(켜기 끄기), `Avatar`, `ProfilePill`(사람 알약), `ContextBand`(맥락 띠), `InfoPill`(정보 알약)
- PIN과 계좌(12.16 0번 묶음, 12.10 피그마): `usePinInput`(입력 상태, 계산과 숫자판 섞기는 `pinInput.ts`), `PinDots`(점 6개 + 틀린 횟수 막대), `PinPad`(하단 고정 숫자판, 잠김 알약), `AccountChip`(「내 주계좌」 칩, 글은 `accountChipLabel.ts`)
- 홈과 하단 탭(12.16 1번 묶음, 12.10 피그마 F1f): `StatusPill`(상태 알약), `MoneyTile`(받을 돈, 갚을 돈 타일, 금액 글은 `src/domain/money.ts`), `TabBar`(떠 있는 하단 탭, 탭 화면 아래 여백 `useTabBarSpace`), `TabIcons.tsx`(탭 아이콘 4개), `roleColors.ts`(역할 색), `Toggle` 의 `size="sm"`
- 회차: `InstallmentList`(회차 목록 칸, 묶기는 `src/domain/installmentGroups.ts`), `SumRow`(합계 줄, `src/domain/schedule.ts` 의 `balanceGap`). `InstallmentBar` 날짜 줄은 날짜가 없는 칸도 한 줄 높이이고, 칸보다 긴 날짜(12회차 「11/30」)는 자르지 않고 넘쳐 보인다(홈 카드 막대도 같음, 12.21 4.5.1 리뷰). 넘친 날짜가 뒤 칸 날짜와 실제로 겹칠 때만 앞 날짜를 비운다(`BarDateRow`, 겹침 셈 `src/domain/barDates.ts`). 이번 차례와 가장 최근 연체 날짜가 남고, 막대 색은 그대로이며 회차 원장에는 모든 날짜가 있다. 7회차 이상은 칸 폭을 재기 전 첫 그림에서 날짜를 투명하게 둔다(깜빡임 없게). 날짜 폭은 휴대폰 글자 크기 배율(`useWindowDimensions` 의 `fontScale`)을 곱해 어림한다
- 약속 상세와 영수증(12.21 4.5.1, 12.18~12.20 피그마 F5a, F5c, F6f): `RoleRoute`(역할 고르기, 불러오는 중과 실패는 `fallback`), `roleText.ts`(역할 낱말), `InstallmentBar`(회차 막대), `Badge`(작은 배지), `DashedLine`(점선), `Button` 의 `faded`(흐린 잠김), `compact`(좁은 흰 버튼)
- 앱으로 갚기(12.21 10번 묶음, 12.20 피그마 F6a, F6g, 탁유진이 더하고 주인 검토): `Sheet` 의 `otter`(카드 위로 고개 내민 수달 124x120, 카드 윗선에 18 걸침, 제목은 카드 위끝에서 42, 토큰 `size.otterDialog`, `otterDialogOverlap`), `Otter` 포즈 `handMoney`(돈 건네는 수달, 토큰 `size.otterHand` 140). 넘기지 않으면 모두 예전 모양 그대로다. 보내는 돈 카드의 받는 사람 알약은 그 카드만의 모양이라 `ProfilePill` 을 고치지 않고 `features/auth/F1iConfirmPin/parts/SendMoneyCard` 안에서 그린다
- 갚은 돈 들어옴(12.21 4.5.2, 12.19~12.20 피그마 F5b, F6e, 탁유진이 더하고 주인 검토): `InstallmentBar` 의 `notes`(막대 아래 「2-1회 7만원」, 나눈 회차가 있을 때만, 토큰 `typography.barNote`), `StepCard` 의 `header.index` 없음(배지 없이 이름만 「받은 돈」), `BubbleHeader` 의 `accent`(큰 문장 안 금액만 올리브)와 `otterCrop`(수달을 칸 122×120 에 잘라 그림, 칸 위끝은 말풍선보다 8 위, 아래 판까지 띄우지 않음, 토큰 `size.otterCropWidth`, `otterCropHeight`, `otterCropImage`). 판 안 두 줄 안내 토큰 `typography.noteLoose`. 넘기지 않으면 모두 예전 모양 그대로다
- 협상 조건 쓰기(12.17 F3a 4.3.5): `InstallmentEditor`(회차 고치기 타일, 숫자 칸 규칙 `installmentDraft.ts`), `CountStepper`(수 고르기 줄), `DateSheet`(날짜 고르기 알림창, 달 계산 `calendarMonth.ts`)
- 앱 안 PDF(4.4.10 F4n): `PdfView`(iOS `PdfView.tsx`, 안드로이드 `PdfView.android.tsx`, 웹 `PdfView.web.tsx`). 화면 전체를 쓰는 부품이라 갤러리에는 없고 `/contract/3201/sign/document?pdf=1` 에서 본다
- 묶음 조정 요청 받기(12.24 18번 묶음, 12.16 피그마 7m, 탁유진이 더하고 주인 검토). 안 넘기면 모두 예전 모양 그대로다:
  - `InstallmentList` 의 `look="change"`: 이름 Bold 15, 지운 금액 Bold 14. 줄의 `same` 은 금액 자리에 「그대로예요」
  - `BubbleHeader` 의 `under`: 말풍선 아래 오른쪽 끝에 맞춘 알약 자리(사이 8). 이때 수달은 말풍선 위끝에서 `otterTop` 아래에 둔다. `otterLeft` 는 수달 왼쪽 여백
  - `Field` 의 `large`: 여러 줄 입력 글 15, 칸 최소 50, 안쪽 위아래 14
  - `SumRow` 는 폭 375 미만이나 큰 글자에서 글 폭에 맞춰 나누고, `Choice` 칩은 낱말 단위로 줄을 바꾸며 커진다(넉넉하면 피그마 그대로)
- 글과 그림: `Highlight`(형광 밑줄), `Otter`(수달 자리), `BubbleHeader`(머리 말풍선, 4.3.1 #21), 작은 표시 `Marks.tsx`(체크, 엑스, 시계, 자물쇠), 한국어 줄바꿈 `textWrap.ts`(낱말 중간에서 끊지 않기, `keepUnits` 는 「2만 8천원」, 「3월 5일」이 둘로 갈리지 않게)

개발 모드에서 `/dev/ui`로 모두 본다.

`Otter` 그림은 `assets/otter` 32장이다(피그마 NOD 목업 수달 29종 + 12.09 에 내보낸 악수 그림자 판 + 12.20 F6a 돈 건네는 수달 + F5f 달력 보는 수달). 포즈는 35개로, 옛 이름 `peekHome`, `sad`, `pinky` 는 파일이 따로 없고 `peek`, `comfort`, `pinkyFull` 의 파일을 함께 쓴다. 포즈 이름은 파일 이름(`otter-` 뒤)을 낱말마다 대문자로 이은 것이다. 예외는 `handshake`(`otter-handshake-duo`), `handshakeFlat`(`otter-handshake-duo-flat`)과 옛 이름 셋. 원본이 잘린 포즈(`calendarMoney`, `bankbook`, `pin`, `findId`, `pinkyFull`, `pinky`)는 `CROPPED_POSES`로, 판 뒤에 걸치는 자리(side)에만 쓴다. 개발 모드 `/dev/ui` 「Otter」 구역에서 모두 본다.

| 포즈 | 파일 | 그림 | 쓰인 흐름 | 메모 |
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
| `scratchSweat` | `otter-scratch-sweat` | 머리 긁적이며 땀(곤란), 전신 | F5a, F5c, F5d, F8b | @2x, @3x 업스케일 |
| `coin` | `otter-coin` | 금색 동전 | 바로바로 ⑥ |  |
| `handMoney` | `otter-hand-money` | 서류와 돈다발을 건네는 수달 | F6a s2, 갚는 날 F5c | 12.20 피그마 「수달 돈 건네는 (3D 변형)」. 원본 300x300 이라 @3x 는 그대로, @2x 는 200. 아래와 왼쪽이 캔버스 끝(피그마 140x140 도 같음), 탁유진 12.21 더함 |
| `bell` | `otter-bell` | 종 울리는 수달, 전신 | (시안 참고) | @3x 업스케일 |
| `bellHalf` | `otter-bell-half` | 종과 수달 상반신(알림함) | F9a, F9b | @2x, @3x 업스케일 |
| `calendar` | `otter-calendar` | 달력 28일 → 9일 | 7j |  |
| `calendarMoney` | `otter-calendar-money` | 달력을 보며 돈다발을 든 수달 | F5f, F5d | 피그마 2301:206, 140x140 안 가운데. 오른쪽과 아래가 캔버스 끝, 탁유진 12.23 더함 |
| `dash` | `otter-dash` | 엎드려 나는 전신, 가로로 긴 그림 | F4c, F4h |  |
| `kakao` | `otter-kakao` | 카카오톡 폰 들고 윙크 | F10c |  |
| `profile` | `otter-profile` | 프로필 배지와 연필 | F10a |  |
| `laptopId` | `otter-laptop-id` | 노트북 + 아이디 말풍선(책상 포함) | F1h |  |
| `laptopPassword` | `otter-laptop-password` | 노트북 + 비밀번호 말풍선 | F10d, F10g, F1h, F1i |  |
| `bankbook` | `otter-bankbook` | 파란 통장과 돈다발 | F1c | 원본 잘림(위, 아래, 오른쪽) |
| `pin` | `otter-pin` | 자물쇠 PIN 폰과 돈다발 | F1d | 원본 잘림(위, 아래, 오른쪽) |
| `findId` | `otter-find-id` | 돋보기 화면 폰과 돈다발(아이디 찾기) | F1h | 원본 잘림(위, 아래, 오른쪽) |

- `src/ui/sign/`(`SignDocument`, `SignaturePad`, `ChangeQuota`)도 같은 표를 따른다. `SignDocument` 는 원문 종이(4.4.3(1/2, PR #75)), `SignaturePad` 는 손서명칸(4.4.3(2/2), 선 계산 `signatureStrokes.ts`)이고, 필수 체크는 화면 쪽 판(`sign/shared/parts/SignPlate`)에 둔다. `ChangeQuota` 는 아직 없다. `InstallmentEditor` 는 F3a 가 먼저 써서 이 폴더(`src/ui/`)에 있다.

## 토큰 (`theme.ts`)

피그마 「1208 프론트」에서 잰 값이다(12.09 진성민). 판, 타일, 주 버튼, 꺼진 버튼, 앱바 제목은 12.15 결 값으로 바꿨다(4.1.2, #16). 값마다 근거(횟수, 노드 id)는 [docs/design-tokens.md](../../docs/design-tokens.md)에 있다. 이후 이름과 단계 조정은 진성민이 한다.

| 묶음 | 쓰는 법 |
| --- | --- |
| `colors` | `color: colors.ink`, `backgroundColor: colors.bg` |
| `gradients` + `linearGradient()` | `backgroundColor: colors.action, backgroundImage: linearGradient(gradients.action)` |
| `typography` | `{ ...typography.title, color: colors.ink }` (색은 따로) |
| `fonts` | 글꼴 이름만 필요할 때. `app/_layout.tsx` 의 `useFonts` 키와 같다 |
| `radius`, `bubbleCorners` | `borderRadius: radius.card`, 말풍선은 `...bubbleCorners` |
| `shadow` | `boxShadow: shadow.tile` (RN 0.88·웹 둘 다 문자열을 읽는다) |
| `spacing`, `layout`, `borderWidth` | `padding: spacing.base`, `paddingHorizontal: layout.screenX`, `borderWidth: borderWidth.hairline` |
| `statusPill`, `fadeToWhite`, `highlightMark` | 표나 CSS 그라데 문자열이라 따로 내보낸다. `statusPill[role][tone].front`, `backgroundImage: fadeToWhite` |

- 화면 코드에 `#` 색값과 숫자 글자 크기를 직접 쓰지 않는다. 없는 값이 필요하면 토큰을 먼저 더하고 docs/design-tokens.md 에 근거를 적는다.
- 그림은 `assets/` 에서 가져온다. PNG 는 `require('../../assets/otter/otter-peek.png')`(파일은 `@2x`·`@3x` 만 있어도 된다), SVG 는 `import Bell from '../../assets/icons/bell.svg'` 로 컴포넌트가 된다.
- `theme.test.ts` 가 색 형식, 글꼴 로드, 그림자 문자열 형식을 검사한다.
- `styleRules.test.ts` 가 이 폴더의 `.tsx`, `.styles.ts` 에 `#` 색값, rgb 색, 색 자리의 CSS 색 이름(`'red'`, `"white"` 등), 숫자 `fontSize`(스타일 `fontSize: 14` 와 JSX `fontSize={14}`)가 없는지 검사한다(주석은 뺌, 여러 줄에 걸친 속성도 잡음).
