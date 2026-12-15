// Button 모양, 값은 12.15 결(F4a, F4e 시안과 피그마), 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, gradients, linearGradient, radius, shadow, size, spacing, typography } from './theme';

export const styles = StyleSheet.create({
  // 큰 주 버튼 350x58 r17, 올리브 그라데, 아래 두께 5
  primary: {
    height: size.button,
    borderRadius: radius.btnLg,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: spacing.s,
    paddingHorizontal: spacing.xl,
    backgroundColor: colors.action,
    backgroundImage: linearGradient(gradients.action),
    boxShadow: shadow.cta,
  },
  primaryPressed: { boxShadow: shadow.ctaPressed, transform: [{ translateY: 3 }] },
  primaryLabel: { ...typography.button, color: colors.surface },

  // 꺼진 버튼 (12.15 결 .off)
  off: {
    backgroundColor: colors.disabled,
    backgroundImage: linearGradient([colors.disabled, colors.disabled]),
    boxShadow: shadow.disabled,
  },
  offLabel: { color: colors.disabledText },

  // 흰 입체 버튼 58 (F4e 「홈에서 기다리기」)
  white: {
    height: size.button,
    borderRadius: radius.btnLg,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: spacing.s,
    paddingHorizontal: spacing.xl,
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.whiteButton),
    boxShadow: shadow.whiteButtonLg,
  },
  whitePressed: { boxShadow: shadow.whiteButton, transform: [{ translateY: 2 }] },
  whiteLabel: { ...typography.buttonWhiteLg, color: colors.ink },

  // 밑줄 글자 버튼 16 Bold (위험은 빨강)
  text: {
    minHeight: size.touch,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  textPressed: { opacity: 0.6 },
  textLabel: { ...typography.link, color: colors.action, textDecorationLine: 'underline' },

  danger: { color: colors.danger },
});
