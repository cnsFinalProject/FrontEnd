# src/ui

**주인: 진성민**(12.15 조정, `theme.ts`와 `sign/` 포함). 코드는 다른 멤버가 쓰고 주인이 검토한다([docs/structure.md](../../docs/structure.md) 4-0절).

공통 부품의 이름과 props 는 [docs/frontend.md](../../docs/frontend.md) 「공통 부품」 표를 따른다. 파일 이름과 부품 목록은 [docs/structure.md](../../docs/structure.md) 8절에 있다. 지금 있는 부품(4.1.2 1차, #16): `Button`, `Page`, `RoundBackButton`, `StepProgress`(칸 상태 계산은 `stepStates.ts`), `StepCard`(판), `Card`(흰 타일), `Row`(행 타일 안 줄, 오른쪽 알약 `RowPill`), `Sheet`(알림창), `NoticeBar`(도착 띠), 작은 표시 `Marks.tsx`(체크, 엑스). 개발 모드에서 `/dev/ui`로 모두 본다.

- `src/ui/sign/`(`SignDocument`, `InstallmentEditor`, `ChangeQuota`)도 같은 표를 따른다(아직 없음).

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

- 화면 코드에 `#` 색값과 숫자 글자 크기를 직접 쓰지 않는다. 없는 값이 필요하면 토큰을 먼저 더하고 docs/design-tokens.md 에 근거를 적는다.
- 그림은 `assets/` 에서 가져온다. PNG 는 `require('../../assets/otter/otter-peek.png')`(파일은 `@2x`·`@3x` 만 있어도 된다), SVG 는 `import Bell from '../../assets/icons/bell.svg'` 로 컴포넌트가 된다.
- `theme.test.ts` 가 색 형식, 글꼴 로드, 그림자 문자열 형식을 검사한다.
- `styleRules.test.ts` 가 이 폴더의 `.tsx`, `.styles.ts` 에 `#` 색값, rgb 색, 색 자리의 CSS 색 이름(`'red'`, `"white"` 등), 숫자 `fontSize`(스타일 `fontSize: 14` 와 JSX `fontSize={14}`)가 없는지 검사한다(주석은 뺌).
