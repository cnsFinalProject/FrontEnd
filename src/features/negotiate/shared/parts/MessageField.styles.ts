// MessageField 모양, 피그마 F3a s1 「+ 도윤님께 한마디」 연한 올리브 알약(높이 40, r20) + 펼친 칸은 흰 타일, 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, gradients, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  pill: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: size.touch,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    backgroundColor: colors.chipOlive,
    backgroundImage: linearGradient(gradients.panel),
    boxShadow: shadow.whiteButton,
  },
  pressed: { opacity: 0.7 },
  plus: { ...typography.value, color: colors.action },
  pillText: { ...typography.bodyStrong, color: colors.action },
  optional: { ...typography.caption, color: colors.mutedSoft },
  box: {
    padding: spacing.lg,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.tile),
    boxShadow: shadow.tile,
  },
});
