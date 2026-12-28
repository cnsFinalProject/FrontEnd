// 가입 마무리 판 조각 모양(F1c 계좌 타일, 은행 연결 동의, F1d PIN 카드, 가입 완료 타일), 주인 탁유진
// 피그마 1208 F1c 새 판 1648:448, F1d 새 판 1681:46, 1681:540, 1681:578 (12.10 흰 배경)
// 계좌 타일 342x89 r24 금색(#FFFDF4→#FBF3D8, 테두리 1.5 #E8C65A, 두께 5 #D9BE62), 은행 원 44 #4E5738 + Jua 20 흰 글,
// 상품 Bold 16, 번호 Black 22. 동의 타일 r20 흰, 상자 22 r7. PIN 카드는 계좌 타일과 같은 금색, 예시 칩 98x72 r16 테두리 #EFC2BA 빨간 줄 #B8382A.

import { StyleSheet } from 'react-native';

import { borderWidth, colors, gradients, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

const BANK = 44;
const BOX = 22;
const EXAMPLE_H = 72;

/** 금색 카드(F1c 계좌 타일, F1d 지금 PIN 카드) */
const gold = {
  borderRadius: radius.cardLg + 2,
  borderWidth: borderWidth.hairline,
  borderColor: colors.dueBadgeLine,
  backgroundColor: colors.dueBg,
  backgroundImage: linearGradient(gradients.face),
  boxShadow: shadow.pickedAccount,
} as const;

/** 흰 타일 */
const white = {
  borderRadius: radius.card,
  backgroundColor: colors.surface,
  backgroundImage: linearGradient(gradients.tile),
  boxShadow: shadow.tile,
} as const;

export const styles = StyleSheet.create({
  pressed: { opacity: 0.7 },
  testNote: { ...typography.notice, color: colors.dueText, paddingHorizontal: spacing.sm },
  note: { ...typography.body, color: colors.muted, paddingHorizontal: spacing.xs },

  // 계좌 타일
  account: { ...gold, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.lg + 2, paddingHorizontal: spacing.base },
  bank: { width: BANK, height: BANK, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.action },
  bankText: { ...typography.display, color: colors.surface },
  accountText: { flex: 1, gap: spacing.xxs },
  // 상품 이름과 칩은 한 줄. 이름이 칩 자리를 비우고 두 줄까지 넘어간다(폭 320, 4.2.2). 계좌번호 줄은 아래라 전체 폭을 쓴다
  // minWidth 0: 웹에서 빈칸 없는 긴 이름이 줄어들지 않고 칩을 카드 밖으로 밀어내는 것을 막는다
  productRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.s },
  product: { ...typography.value, flex: 1, minWidth: 0, color: colors.ink },
  number: { ...typography.amountMd, color: colors.ink, fontVariant: ['tabular-nums'] },
  // 칩은 이름 줄보다 3 위(카드 위에서 15). 높이를 이름 한 줄로 두어 칩이 줄을 키우지 않게 한다(아래로 넘쳐 보임)
  chipSlot: { height: typography.value.lineHeight, marginTop: -3 },
  mainChip: {
    minHeight: size.rowPill,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: borderWidth.hairline,
    borderColor: colors.okLine,
    backgroundColor: colors.okBg,
  },
  mainChipText: { ...typography.notice, color: colors.ok },

  // 은행 연결 동의
  consent: { ...white, gap: spacing.sm, paddingVertical: spacing.base, paddingHorizontal: spacing.base },
  consentHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: size.touch },
  consentTitle: { ...typography.cardTitle, color: colors.ink },
  allRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: size.touch },
  allText: { ...typography.bodyStrong, color: colors.ink },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: size.touch + spacing.s },
  boxButton: { width: size.touch, height: size.touch, alignItems: 'flex-start', justifyContent: 'center' },
  box: { width: BOX, height: BOX, borderRadius: radius.sm - 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, boxShadow: shadow.ringEmpty },
  boxOn: { backgroundColor: colors.action, backgroundImage: linearGradient(gradients.action), boxShadow: 'none' },
  rowText: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.s, minHeight: size.touch },
  rowWords: { flex: 1, gap: spacing.xxs },
  rowTitle: { ...typography.cardTitle, color: colors.ink },
  rowSub: { ...typography.homeSub, color: colors.muted },
  chevron: { ...typography.chevron, color: colors.mutedSoft },

  // F1d PIN 카드
  pinCard: { ...gold, alignItems: 'center', gap: spacing.lg, paddingTop: spacing.xl, paddingBottom: spacing.lg, paddingHorizontal: spacing.base },
  pinLead: { ...typography.display, color: colors.ink, textAlign: 'center' },
  pinWait: { ...white, alignItems: 'center', gap: spacing.base, paddingVertical: spacing.lg, opacity: 0.6 },
  pinWaitText: { ...typography.section, color: colors.muted },
  badTitle: { ...typography.bodyStrong, color: colors.muted },
  examples: { flexDirection: 'row', gap: spacing.s, alignSelf: 'stretch' },
  example: {
    flex: 1,
    height: EXAMPLE_H,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    borderRadius: radius.lg,
    borderWidth: borderWidth.hairline,
    borderColor: colors.dangerLine,
    backgroundColor: colors.surface,
  },
  exampleNumberWrap: { justifyContent: 'center' },
  exampleNumber: { ...typography.amountMd, color: colors.ink, lineHeight: 26 },
  strike: { position: 'absolute', left: -spacing.xs, right: -spacing.xs, height: 2.4, backgroundColor: colors.danger },
  exampleLabel: { ...typography.note, color: colors.muted },
  pinHint: { ...typography.note, color: colors.mutedSoft },
  doneTitle: { ...typography.section, color: colors.ok },

  // F1d s3 가입 완료
  doneHead: { alignItems: 'center', gap: spacing.sm, marginBottom: spacing.s },
  doneLead: { ...typography.headline, color: colors.ink, fontSize: 26, lineHeight: 33 },
  doneSub: { ...typography.homeSub, color: colors.muted, fontSize: 15 },
  doneTile: { ...white, paddingVertical: spacing.s, paddingHorizontal: spacing.base },
  doneRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 76 },
  doneDivider: { height: 1, backgroundColor: colors.pinDivider },
  doneIcon: { width: BANK, height: BANK, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.chipOlive },
  doneIconText: { ...typography.display, color: colors.action },
  doneWords: { flex: 1, gap: spacing.xxs },
  doneName: { ...typography.value, color: colors.ink },
  doneMeta: { ...typography.homeSub, color: colors.labelStrong, fontSize: 15 },
});
