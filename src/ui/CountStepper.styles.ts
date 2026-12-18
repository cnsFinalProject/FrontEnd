// CountStepper(수 고르기 줄) 모양, 피그마 F3a s1 회차 수 타일(라벨 14 Bold, 「−」「+」 둥근 흰 입체 36, 수 Black 22 + 「회」), 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, gradients, linearGradient, radius, shadow, size, spacing, typography } from './theme';

export const styles = StyleSheet.create({
  root: { paddingVertical: spacing.md, paddingHorizontal: spacing.lg, gap: spacing.xs },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.m },
  label: { ...typography.bodyStrong, flex: 1, color: colors.labelStrong },
  control: { flexDirection: 'row', alignItems: 'center', gap: spacing.m },
  button: {
    width: size.avatarMd,
    height: size.avatarMd,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.soft,
    backgroundImage: linearGradient(gradients.round),
    boxShadow: shadow.whiteButton,
  },
  off: { opacity: 0.35 },
  pressed: { transform: [{ translateY: 2 }] },
  sign: { ...typography.value, color: colors.action },
  value: { ...typography.amountMd, minWidth: size.avatarMd, textAlign: 'center', color: colors.ink },
  unit: { ...typography.unit, color: colors.unit },
  hint: { ...typography.caption, color: colors.mutedSoft },
});
