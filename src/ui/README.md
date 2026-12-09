# src/ui

**주인: 탁유진.** 공통 부품은 12.08 프론트 분업 문서 3절의 이름과 props 대로 만든다.

- `Button`, `Card`, `Row`, `Badge`, `Note`, `Field`, `Choice`, `Toggle`, `Money`, `Empty`: 프로토타입 FlowKit 그대로
- `Page` `{title, onBack?, children, footer?}`
- `Sheet` `{visible, title, body, tone?, primary, secondary?, onClose}`
- `toast(msg)`, `PinPad` `{onComplete(pin)}`, `AccountChip` `{name}`, `InstallmentBar` `{installments}`, `Otter` `{mood}`

`theme.ts` 의 색과 글꼴 이름은 프로토타입 값으로 먼저 넣어 두었다. `src/ui/sign/`(`SignDocument`, `InstallmentEditor`, `ChangeQuota`)는 진성민 담당이다.
