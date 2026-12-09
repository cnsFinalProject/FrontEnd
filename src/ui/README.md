# src/ui

**주인: 탁유진.** 공통 부품은 12.08 프론트 분업 문서 3절의 이름과 props 대로 만든다.

- `Button`, `Card`, `Row`, `Badge`, `Note`, `Field`, `Choice`, `Toggle`, `Money`, `Empty`: 프로토타입 FlowKit 그대로
- `Page` `{title, onBack?, children, footer?}`
- `Sheet` `{visible, title, body, tone?, primary, secondary?, onClose}`
- `toast(msg)`, `PinPad` `{onComplete(pin)}`, `AccountChip` `{name}`, `InstallmentBar` `{installments}`, `Otter` `{mood}`

`src/ui/sign/`(`SignDocument`, `InstallmentEditor`, `ChangeQuota`)는 진성민 담당이다.

## 토큰 (`theme.ts`)

피그마 「1208 프론트」에서 잰 값이다(12.09 진성민). 값마다 근거(횟수, 노드 id)는 [docs/design-tokens.md](../../docs/design-tokens.md)에 있다. 이후 이름·단계 조정은 탁유진이 한다.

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
