// 7a 고치기(s1), 확인(s2) 모양, 피그마 1208 프론트 1886:1681, 1886:1788. 주인 진성민(4.6.1)
// 회차 고르기는 흰 타일 하나 안에 줄마다 라디오 원 22, 고른 줄은 살구. 새 일정 칸은 노랑 테두리 1.5, 높이 46 r12.

import { Platform, StyleSheet, type TextStyle } from 'react-native';

import { borderWidth, colors, gradients, layout, linearGradient, radius, size, spacing, typography } from '@/ui/theme';

const RADIO = 22;

export const styles = StyleSheet.create({
  pick: { overflow: 'hidden', borderRadius: radius.card },
  pickRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg },
  pickLine: { borderTopWidth: 1, borderTopColor: colors.lineSoft },
  pickOn: { backgroundColor: colors.changeBottom, backgroundImage: linearGradient(gradients.change) },
  pressed: { opacity: 0.7 },
  radio: { width: RADIO, height: RADIO, borderRadius: radius.pill, borderWidth: borderWidth.selected, borderColor: colors.checkLine, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: colors.repay, backgroundColor: colors.repay },
  pickNameOn: { color: colors.repay },
  pickName: { ...typography.scheduleName, minWidth: 48, color: colors.ink },
  pickDate: { ...typography.body, flex: 1, color: colors.muted },
  pickLate: { color: colors.danger },
  pickAmount: { ...typography.scheduleAmount, flexShrink: 1, textAlign: 'right', color: colors.ink },
  quiet: { color: colors.faint },
  paidChip: { paddingVertical: spacing.xs, paddingHorizontal: spacing.m, borderRadius: radius.badge, backgroundColor: colors.okSoft },
  paidText: { ...typography.badge, color: colors.action },

  editor: { paddingTop: spacing.base, paddingBottom: spacing.xs },
  editorHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.s, paddingHorizontal: spacing.base },
  editorTitle: { ...typography.cardTitle, flexShrink: 1, color: colors.ink },
  newChip: { paddingVertical: spacing.xs, paddingHorizontal: spacing.m, borderRadius: radius.badge, backgroundColor: colors.newBg },
  newChipText: { ...typography.badge, color: colors.newText },
  pieceRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.s, paddingVertical: spacing.md, paddingHorizontal: spacing.base },
  pieceName: { ...typography.scheduleKid, minWidth: size.sumLabel, color: colors.newText },
  pieceWrap: { flexWrap: 'wrap' },
  pieceNameWide: { width: '100%' },
  box: {
    flex: 1,
    minWidth: 0,
    minHeight: size.field,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.m,
    borderRadius: radius.md,
    borderWidth: borderWidth.pill,
    borderColor: colors.newLine,
    backgroundColor: colors.surface,
  },
  boxLocked: { justifyContent: 'flex-end', borderColor: colors.fieldLine, backgroundColor: colors.field },
  /** 7f 미루기의 「지금」 줄 */
  boxStart: { justifyContent: 'flex-start' },
  struck: { textDecorationLine: 'line-through' },
  boxDate: { ...typography.toastTitle, flexShrink: 1, color: colors.ink },
  boxFit: { flex: 1 },
  boxAmountLong: { ...typography.fieldText },
  /** 아래 세모. 글자 「▾」는 글꼴마다 크기가 달라 도형으로 그린다 */
  boxArrow: { width: 0, height: 0, borderLeftWidth: 4.5, borderRightWidth: 4.5, borderTopWidth: 5, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: colors.newText },
  boxAmount: {
    ...typography.scheduleAmount,
    flex: 1,
    minWidth: 0,
    textAlign: 'right',
    color: colors.ink,
    // 웹 브라우저 포커스 테두리는 없앤다(Field 와 같음)
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : null),
  },
  note: { ...typography.note, color: colors.muted, textAlign: 'center', marginTop: spacing.base, paddingHorizontal: spacing.gutter },
  problem: { color: colors.danger },

  message: { paddingVertical: spacing.base, paddingHorizontal: spacing.lg },
  /** 둘째 판(24시간, 새 차용증) */
  secondPlate: { marginTop: spacing.lg },
  sendLabel: { alignSelf: 'stretch', alignItems: 'center' },
  sameNote: { marginHorizontal: layout.bottomButtonX, marginTop: spacing.lg, paddingVertical: spacing.base, borderRadius: radius.lg, backgroundColor: colors.newBg },
  sameTitle: { ...typography.cardTitle, color: colors.newText, textAlign: 'center' },
  sameSub: { ...typography.note, color: colors.newText, textAlign: 'center' },
});
