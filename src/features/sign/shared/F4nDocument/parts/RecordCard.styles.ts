// RecordCard 모양, 피그마 F4n 2027:101(줄 안쪽 12/16, 누르는 줄 13/16), 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, opacity, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  line: { flexDirection: 'row', gap: spacing.md, paddingVertical: spacing.md, paddingHorizontal: spacing.lg },
  label: { ...typography.homeSub, color: colors.muted },
  value: { ...typography.scheduleKid, flex: 1, color: colors.ink, textAlign: 'right' },
  link: { flexDirection: 'row', alignItems: 'center', gap: spacing.m, paddingVertical: spacing.md, paddingHorizontal: spacing.lg },
  pressed: { opacity: opacity.faded },
  linkText: { flex: 1 },
  linkTitle: { ...typography.toastTitle, color: colors.ink },
  linkSub: { ...typography.note, color: colors.muted },
  chevron: { ...typography.chevronRow, color: colors.mutedSoft },
});
