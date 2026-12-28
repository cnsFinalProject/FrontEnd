// F4jMoneyReceived 모양, 피그마 F4j 1258:6200 「갚을 일정」 타일 1880:1511, 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, layout, radius, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  head: { alignItems: 'center', paddingHorizontal: layout.screenX, paddingTop: spacing.gutter, paddingBottom: spacing.xl, gap: spacing.s },
  title: { ...typography.headline, color: colors.ink, textAlign: 'center' },
  plate: { paddingHorizontal: layout.plateX },
  actions: { paddingHorizontal: layout.bottomButtonX, paddingTop: spacing.xl, gap: spacing.md, alignItems: 'stretch' },
  schedule: { paddingHorizontal: spacing.lg, paddingTop: spacing.base, paddingBottom: spacing.xs },
  scheduleHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.xs, paddingBottom: spacing.xs },
  scheduleTitle: { ...typography.rowTitle, color: colors.ink },
  scheduleSplit: { ...typography.rowSub, color: colors.muted },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.s, paddingVertical: spacing.m },
  divided: { borderTopWidth: 1, borderTopColor: colors.lineSoft },
  round: { ...typography.note, color: colors.muted, minWidth: 46 },
  when: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  date: { ...typography.value, color: colors.ink },
  badge: { borderRadius: radius.badge, paddingHorizontal: spacing.s, paddingVertical: 1, backgroundColor: colors.dueBadgeSoft },
  badgeText: { ...typography.label, color: colors.faceText },
  amount: { ...typography.scheduleAmount, color: colors.ink },
  loading: { ...typography.rowSub, color: colors.muted, paddingVertical: spacing.m },
});
