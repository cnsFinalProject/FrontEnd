// S3WaitPeer 모양, 피그마 F2d s3(가운데 Jua 26, 금색 카드, 시각 알약). F2a s3 과 같은 값, 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, gradients, linearGradient, radius, shadow, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  headline: { ...typography.headlineLg, color: colors.ink, textAlign: 'center', marginTop: spacing.xs },
  card: {
    alignItems: 'center',
    gap: spacing.md,
    marginHorizontal: spacing.xxs,
    marginBottom: spacing.s,
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.cardLg,
    backgroundColor: colors.dueBg,
    backgroundImage: linearGradient(gradients.face),
    boxShadow: shadow.faceCard,
  },
  name: { ...typography.peerValue, color: colors.ink },
  time: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 32,
    paddingHorizontal: spacing.base,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    boxShadow: shadow.goldRing,
  },
  timeLabel: { ...typography.bodyStrong, color: colors.dueBadgeText },
  timeValue: { ...typography.section, color: colors.ink, fontVariant: ['tabular-nums'] },
});
