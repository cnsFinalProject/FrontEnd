// S4Connected 모양, 피그마 F2d s4(금색 카드, 연필 타일 60 기울임, Jua 24). F2a s5 와 같은 값, 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, gradients, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
    gap: spacing.m,
    marginHorizontal: spacing.xxs,
    marginBottom: spacing.s,
    paddingTop: spacing.gutter,
    paddingBottom: spacing.xl,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.cardLg,
    backgroundColor: colors.dueBg,
    backgroundImage: linearGradient(gradients.face),
    boxShadow: shadow.faceCard,
  },
  tile: {
    width: size.iconTile,
    height: size.iconTile,
    borderRadius: radius.card,
    borderWidth: 3,
    borderColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.due,
    backgroundImage: linearGradient(gradients.goldChip),
    boxShadow: shadow.goldChip,
    transform: [{ rotate: '-6deg' }],
  },
  big: { ...typography.headline, color: colors.ink, textAlign: 'center', marginTop: spacing.xs },
  time: { ...typography.bodyStrong, color: colors.faceText },
  timeValue: { ...typography.section, color: colors.ink },
});
