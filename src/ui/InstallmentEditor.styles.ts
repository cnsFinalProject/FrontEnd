// InstallmentEditor(회차 고치기 타일) 모양, 피그마 F3a s1 회차별 금액 타일(머리 14 Bold + 연두 알약, 줄 = 회차 12 + 날짜 15 Bold + 금액 17 Black, 「초기화」 작은 흰 알약), 주인 진성민

import { Platform, StyleSheet, type TextStyle } from 'react-native';

import { colors, gradients, linearGradient, radius, shadow, size, spacing, typography } from './theme';

export const styles = StyleSheet.create({
  root: {
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.tile),
    boxShadow: shadow.tile,
  },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.s, paddingHorizontal: spacing.lg, marginBottom: spacing.xs },
  title: { ...typography.bodyStrong, color: colors.labelStrong },
  hint: { paddingVertical: spacing.xxs, paddingHorizontal: spacing.m, borderRadius: radius.pill, backgroundColor: colors.chipOlive },
  hintText: { ...typography.label, color: colors.action },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: size.touch, paddingHorizontal: spacing.lg },
  name: { ...typography.caption, width: size.sumLabel - 14, color: colors.mutedSoft },
  date: { ...typography.value, flex: 1, color: colors.ink },
  amountPress: { minHeight: size.touch, justifyContent: 'center', paddingLeft: spacing.s },
  pressed: { opacity: 0.6 },
  amount: { ...typography.scheduleAmount, color: colors.ink, textDecorationLine: 'underline', textDecorationStyle: 'dotted', textDecorationColor: colors.line },
  locked: { color: colors.mutedSoft, textDecorationLine: 'none' },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    height: size.field - 6,
    paddingHorizontal: spacing.m,
    borderRadius: radius.md,
    backgroundColor: colors.field,
    boxShadow: shadow.fieldFocus,
  },
  input: {
    ...typography.scheduleAmount,
    width: 96,
    textAlign: 'right',
    color: colors.ink,
    // 웹 브라우저 포커스 테두리는 없앤다(Field 와 같음)
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : null),
  },
  won: { ...typography.unit, color: colors.unit },
  divider: { height: 1, marginTop: spacing.xs, marginHorizontal: spacing.lg, backgroundColor: colors.lineSoft },
  sum: { flexDirection: 'row', alignItems: 'center', gap: spacing.s, minHeight: size.touch, paddingHorizontal: spacing.lg },
  sumLabel: { ...typography.bodyStrong, color: colors.labelStrong },
  sumText: { ...typography.bodyStrong, flex: 1, textAlign: 'right', color: colors.ink },
  sumBad: { color: colors.danger },
  chip: { paddingVertical: spacing.xxs, paddingHorizontal: spacing.s, borderRadius: radius.pill, backgroundColor: colors.okSoft, boxShadow: shadow.okSoft },
  chipBad: { backgroundColor: colors.dangerTileBg, boxShadow: shadow.sumBad },
  chipText: { ...typography.label, color: colors.okText },
  chipTextBad: { color: colors.danger },
  reset: {
    alignSelf: 'flex-end',
    marginRight: spacing.lg,
    marginTop: spacing.xs,
    minHeight: size.touch - 10,
    paddingHorizontal: spacing.md,
    borderRadius: radius.btnSm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.whiteButton),
    boxShadow: shadow.whiteButton,
  },
  resetText: { ...typography.buttonText, color: colors.action },
});
