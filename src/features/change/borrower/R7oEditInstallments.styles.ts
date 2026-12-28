// 7o 회차 직접 고치기 모양, 피그마 1208 프론트 1990:52. 주인 진성민(4.6.13)
// 줄은 왼쪽 자리 26(더한 회차의 「−」, 낸 회차의 자물쇠), 이름 56, 날짜 칸, 금액 칸. 줄 사이 1px.

import { StyleSheet } from 'react-native';

import { borderWidth, colors, gradients, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  tile: { paddingTop: spacing.base, paddingBottom: spacing.xs },
  tileTitle: { ...typography.cardTitle, color: colors.ink, paddingHorizontal: spacing.base, paddingBottom: spacing.xs },
  item: { paddingVertical: spacing.md, paddingHorizontal: spacing.m },
  itemPaid: { minHeight: 46, paddingVertical: spacing.s },
  line: { borderTopWidth: 1, borderTopColor: colors.lineSoft },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  /** 좁은 화면: 이름은 윗줄, 두 칸은 아랫줄 */
  stack: { gap: spacing.s },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  boxes: { flex: 1, minWidth: 0, flexDirection: 'row', gap: spacing.s },
  boxesWide: { flex: 0, width: '100%' },
  slot: { width: size.checkCircle, height: size.checkCircle, alignItems: 'center', justifyContent: 'center' },
  minus: { borderRadius: radius.pill, backgroundColor: gradients.round[1], backgroundImage: linearGradient(gradients.round), boxShadow: shadow.badge },
  minusBar: { width: 10, height: 2, borderRadius: 1, backgroundColor: colors.muted },
  name: { ...typography.scheduleKid, minWidth: 54, color: colors.newText },
  paidDate: { ...typography.body, flex: 1, color: colors.faint },
  pressed: { opacity: 0.7 },
  /** 줄 아래 빨강 글. 이름 자리부터 */
  rowNote: { ...typography.notice, color: colors.danger, paddingTop: spacing.s, paddingLeft: size.checkCircle + spacing.s },
  add: {
    minHeight: size.touch,
    marginHorizontal: spacing.md,
    marginTop: spacing.xs,
    marginBottom: spacing.base,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.lg,
    borderWidth: borderWidth.hairline,
    borderColor: colors.lineTile,
    backgroundColor: gradients.softButton[1],
    backgroundImage: linearGradient(gradients.whiteButton),
    boxShadow: shadow.whiteButton,
  },
  addText: { ...typography.toastTitle, color: colors.inkStrong },
});
