// MyAccountRow 모양, 피그마 F2a s4 C3(.acc 내 주계좌 줄 44, 흰 타일), F2d s2 도 같은 값, 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, gradients, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  account: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    alignContent: 'center',
    columnGap: spacing.s,
    rowGap: spacing.xxs,
    minHeight: size.touch,
    paddingVertical: spacing.s,
    marginHorizontal: spacing.xs,
    paddingHorizontal: spacing.base,
    borderRadius: radius.btn,
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.tile),
    boxShadow: shadow.iconChip,
  },
  accountLabel: { ...typography.body, color: colors.muted },
  accountValue: { ...typography.bodyStrong, flexGrow: 1, flexShrink: 1, textAlign: 'right', color: colors.ink, fontVariant: ['tabular-nums'] },
});
