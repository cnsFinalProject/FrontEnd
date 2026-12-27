// S3Question 모양, 12.22 F5d s3 2444:211: 질문 Bold 17 → 18 → 칩(높이 38 r19, 좌우 16, 사이 8, 줄 사이 10, Bold 14. 고른 칩은 올리브 그라데) → 18 → 점선 → 16 → 기억하기 줄.
// 아래 버튼 둘은 흰 142 + 사이 10 + 주 198(2444:231).

import { StyleSheet } from 'react-native';

import { colors, gradients, linearGradient, opacity, radius, shadow, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  question: { ...typography.rowTitle, lineHeight: 22, color: colors.ink },
  note: { ...typography.note, color: colors.muted, marginTop: spacing.sm },
  answer: { ...typography.ledgerName, color: colors.ink, marginTop: spacing.sm },
  income: { ...typography.rowTitle, lineHeight: 22, color: colors.ink, marginTop: spacing.sm },
  incomeDates: { ...typography.note, color: colors.muted, marginTop: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.s, rowGap: spacing.m, marginTop: spacing.lg, paddingBottom: spacing.xs },
  chip: {
    minHeight: 38,
    maxWidth: '100%',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.s,
    justifyContent: 'center',
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.whiteButton),
    boxShadow: shadow.chipWhite,
  },
  chipOn: { backgroundColor: colors.action, backgroundImage: linearGradient(gradients.action), boxShadow: shadow.choiceOn },
  chipOff: { opacity: opacity.faded },
  chipText: { ...typography.chip, color: colors.ink },
  chipTextOn: { color: colors.surface },
  write: { marginTop: spacing.base },
  line: { marginTop: spacing.base },
  remember: { flexDirection: 'row', gap: spacing.m, paddingTop: spacing.base, paddingBottom: spacing.xs },
  rememberTexts: { flex: 1, gap: spacing.xs },
  rememberTitle: { ...typography.ledgerName, lineHeight: 22, color: colors.ink },
  rememberNote: { ...typography.note, color: colors.muted },
  buttons: { flexDirection: 'row', gap: spacing.m },
  fill: { flex: 142 },
  send: { flex: 198 },
});
