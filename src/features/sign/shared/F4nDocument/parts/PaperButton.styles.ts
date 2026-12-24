// PaperButton 모양, 피그마 F4n 2027:56 둘레(155x44 r13, 사이 8), 주인 진성민

import { StyleSheet } from 'react-native';

import { borderWidth, colors, gradients, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  box: {
    flex: 1,
    minHeight: size.touch,
    borderRadius: radius.segment,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.s,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.s,
  },
  primary: { backgroundColor: colors.action, backgroundImage: linearGradient(gradients.action), boxShadow: shadow.ctaSm },
  white: { backgroundColor: colors.surface, backgroundImage: linearGradient(gradients.whiteButton), boxShadow: shadow.whiteButton },
  off: {
    backgroundColor: colors.rejectBg,
    backgroundImage: linearGradient([colors.rejectBg, colors.rejectBg]),
    boxShadow: 'none',
    borderWidth: borderWidth.hairline,
    borderColor: colors.rejectLine,
  },
  pressed: { transform: [{ translateY: 2 }] },
  label: { ...typography.ledgerName, flexShrink: 1, color: colors.action, textAlign: 'center' },
  labelPrimary: { color: colors.surface },
  labelOff: { color: colors.mutedSoft },
  // PDF 를 만드는 중(2027:404)은 잠김보다 더 흐리다
  labelDisabled: { color: colors.disabledText },
});
