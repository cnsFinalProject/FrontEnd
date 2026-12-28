// F4oTransferLog 모양, 피그마 F4o 2024:25(원 30, 줄기 3, 단계 사이 60, 금액 Black 24), 주인 진성민

import { StyleSheet } from 'react-native';

import { borderWidth, colors, layout, radius, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  bubble: { paddingHorizontal: layout.appBarX, paddingTop: spacing.lg },
  plate: { paddingHorizontal: layout.plateX },
  note: { ...typography.note, color: colors.muted, textAlign: 'center', paddingHorizontal: layout.screenX, paddingTop: spacing.xl },

  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.s, marginBottom: spacing.base },
  money: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.m },
  label: { ...typography.rowPill, color: colors.labelStrong },
  amount: { ...typography.amountNext, color: colors.ink },
  amountStrike: { color: colors.faint, textDecorationLine: 'line-through' },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.m,
    borderRadius: radius.pill,
    borderWidth: borderWidth.pill,
  },
  badge_ok: { backgroundColor: colors.paidBg, borderColor: colors.answerOkLine },
  badge_wait: { backgroundColor: colors.dueBadgeBg, borderColor: colors.newLine },
  badge_quiet: { backgroundColor: colors.rejectBg, borderColor: colors.personLine },
  badgeText: { ...typography.rowPill },
  badgeText_ok: { color: colors.labelStrong },
  badgeText_wait: { color: colors.dueBadgeText },
  badgeText_quiet: { color: colors.muted },

  step: { flexDirection: 'row', gap: spacing.md },
  rail: { alignItems: 'center' },
  circle: { width: size.checkCircle, height: size.checkCircle, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  circle_done: { backgroundColor: colors.action },
  circle_wait: { backgroundColor: colors.dueBadgeBg, borderWidth: borderWidth.selected, borderColor: colors.due },
  circle_no: { backgroundColor: colors.rejectBg, borderWidth: borderWidth.selected, borderColor: colors.answerOkLine },
  circle_back: { backgroundColor: colors.rejectBg, borderWidth: borderWidth.selected, borderColor: colors.answerOkLine },
  stem: { flex: 1, width: spacing.xxs + 1, backgroundColor: colors.action },
  dots: { flex: 1, justifyContent: 'space-evenly' },
  dot: { width: spacing.xxs + 1, height: spacing.sm, borderRadius: radius.pill, backgroundColor: colors.due },
  stepText: { flex: 1, minWidth: 0 },
  stepGap: { paddingBottom: spacing.lg },
  stepTitle: { ...typography.value, color: colors.ink },
  stepWait: { color: colors.dueBadgeText },
  stepQuiet: { color: colors.muted },
  stepSub: { ...typography.homeSub, color: colors.muted },
});
