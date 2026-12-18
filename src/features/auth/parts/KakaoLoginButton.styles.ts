// KakaoLoginButton 모양, 피그마 F1a 새 판 1648:34 「카카오로 로그인」

import { StyleSheet } from 'react-native';

import { colors, opacity, radius, shadow, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  root: {
    // 바로 위 공통 주 버튼(58)과 높이를 맞춘다(피그마는 둘 다 56, 부품 12.15 결 값을 따름)
    height: size.button,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.s,
    borderRadius: radius.btn,
    backgroundColor: colors.kakao,
    boxShadow: shadow.kakaoButton,
  },
  pressed: { transform: [{ translateY: 2 }], opacity: 0.9 },
  off: { opacity: opacity.locked },
  label: { ...typography.buttonHome, color: colors.kakaoText },
});
