// S2ShowQr 모양, 피그마 F2a s2 C3(「비대면 계약으로 바꾸기」 연파랑 카드 버튼, 파랑 칩 44), 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, gradients, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  switch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: size.button,
    paddingHorizontal: spacing.lg,
    marginHorizontal: spacing.xxs,
    marginBottom: spacing.xs,
    borderRadius: radius.cardLg,
    backgroundColor: colors.lendBg,
    backgroundImage: linearGradient(gradients.switchCard),
    boxShadow: shadow.switchCard,
  },
  switchPressed: { transform: [{ translateY: 2 }] },
  switchChip: {
    width: size.iconChip,
    height: size.iconChip,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.lend,
    backgroundImage: linearGradient(gradients.idChip),
    boxShadow: shadow.idChip,
    transform: [{ rotate: '-6deg' }],
  },
  switchText: { ...typography.bubble, flex: 1, color: colors.lend },
  switchChevron: { ...typography.headlineLg, color: colors.lend },
});
