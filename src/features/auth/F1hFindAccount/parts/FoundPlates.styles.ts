// F1h s2, s3, F1h 이어서 결과 타일 모양 (12.10 F1h 1649:543, 1649:819), 주인 탁유진

import { StyleSheet } from 'react-native';

import { borderWidth, colors, gradients, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  // 결과 카드 342x196 r22, 안쪽 18
  resultCard: {
    gap: spacing.s,
    padding: spacing.lg + 2,
    borderRadius: radius.cardLg,
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.tile),
    boxShadow: shadow.tile,
  },
  person: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.s },
  avatar: { width: size.avatarFound, height: size.avatarFound, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.chipOlive },
  initial: { ...typography.display, color: colors.labelStrong },
  name: { ...typography.profileName, color: colors.ink },
  smallLabel: { ...typography.notice, color: colors.stepMeta },
  loginId: { ...typography.loginIdLg, color: colors.ink },
  divider: { height: 1, backgroundColor: colors.pinDivider },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.s, minHeight: size.rowPill },
  lineKey: { ...typography.homeSub, color: colors.muted },
  lineValue: { ...typography.cardTitle, color: colors.ink, fontVariant: ['tabular-nums'] },
  lineStrong: { ...typography.value, color: colors.ink },
  note: { ...typography.body, color: colors.muted, paddingHorizontal: spacing.xs },

  // s3, 이어서 타일 342x112 r22, 안쪽 18
  tile: {
    gap: spacing.md,
    paddingHorizontal: spacing.lg + 2,
    paddingVertical: spacing.lg,
    borderRadius: radius.cardLg,
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.tile),
    boxShadow: shadow.tile,
  },

  // 초록 통과 칩 114x29
  passChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: size.rowPill,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: borderWidth.hairline,
    borderColor: colors.okLine,
    backgroundColor: colors.okBg,
  },
  passText: { ...typography.notice, color: colors.ok },
});
