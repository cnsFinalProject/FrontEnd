// NonFaceCard 모양, 피그마 F2b s2, s3(연파랑 카드, 파랑 타일 60, Jua 24), 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, gradients, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
    gap: spacing.s,
    marginHorizontal: spacing.xxs,
    marginBottom: spacing.s,
    paddingTop: spacing.gutter,
    paddingBottom: spacing.xl,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.cardLg,
    backgroundColor: colors.lendBg,
    backgroundImage: linearGradient(gradients.nonFace),
    boxShadow: shadow.nonFaceCard,
  },
  tile: {
    width: size.iconTile,
    height: size.iconTile,
    marginBottom: spacing.sm,
    borderRadius: radius.card,
    borderWidth: 3,
    borderColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.lend,
    backgroundImage: linearGradient(gradients.idChip),
    boxShadow: shadow.idChip,
  },
  big: { ...typography.headline, color: colors.ink, textAlign: 'center' },
  sub: { ...typography.body, color: colors.lend, textAlign: 'center' },
  time: { ...typography.bodyStrong, marginTop: spacing.xs, color: colors.lend },
  timeValue: { ...typography.section, color: colors.ink, fontVariant: ['tabular-nums'] },
});
