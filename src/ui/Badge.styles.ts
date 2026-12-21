// Badge 모양, 12.18 F5a 2204:93: 높이 28 r14, 좌우 11, 글 Noto Bold 13, 두께 0 2 0 rgba(78,87,56,0.1). 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, radius, shadow, size, spacing, typography } from './theme';

export const styles = StyleSheet.create({
  root: {
    height: size.smallBadge,
    borderRadius: radius.pill,
    paddingHorizontal: 11,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    boxShadow: shadow.badge,
  },
  soft: { backgroundColor: colors.soft },
  due: { backgroundColor: colors.dueBadgeSoft },
  quiet: { backgroundColor: colors.badgeQuiet },
  white: { backgroundColor: colors.surface },
  pressed: { transform: [{ translateY: spacing.xxs }], boxShadow: 'none' },
  label: { ...typography.rowPill, color: colors.labelStrong },
  labelDue: { color: colors.dueBadgeText },
  labelQuiet: { color: colors.muted },
});
