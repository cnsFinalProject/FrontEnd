// SumRow(합계 줄) 모양, 12.15 결 F7a .f2.sumr(라벨 14 Bold, 연두 칸 #E4ECD4 + 1.5 #B9CC9C 높이 44 r12, ✓ + 글, 금액 칸 Black 17), 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, radius, shadow, size, spacing, typography } from './theme';

export const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.m, paddingVertical: spacing.m, paddingHorizontal: spacing.base },
  label: { ...typography.bodyStrong, minWidth: size.sumLabel, color: colors.action },
  box: {
    height: size.sumBox,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.okSoft,
    boxShadow: shadow.okSoft,
  },
  state: { flex: 1 },
  amountBox: { flex: 1.1, justifyContent: 'flex-end' },
  bad: { backgroundColor: colors.dangerTileBg, boxShadow: shadow.sumBad },
  check: {
    width: size.checkSm,
    height: size.checkSm,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.action,
  },
  stateText: { ...typography.toastTitle, flexShrink: 1, color: colors.action },
  stateTextBad: { color: colors.danger },
  amount: { ...typography.scheduleAmount, color: colors.ink },
});
