// BorrowButton 모양, 12.10 F1f 1649:333: 342x54 r16, 그라데 #6A7650→#4E5738, 두께 #353C24 6 + 퍼짐(shadow.ctaHome).
// 가운데 줄: + 아이콘 20, 사이 8, 「가족」 상자 50x28 r8(노랑 그라데 + 두께 #B98C0E 2, Do Hyeon 21 남색), 사이 2, 「한테 돈 빌리기」 Do Hyeon 21 흰색.
// 단어는 상자 안쪽 wordClip 에서만 자른다. 상자(word)를 자르면 두께 그림자까지 잘린다.
// 누르는 동안 두께를 줄이고 4 내려 눌린 모양(ctaHomePressed).

import { StyleSheet } from 'react-native';

import { colors, gradients, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  root: {
    height: size.buttonHome,
    borderRadius: radius.btn,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.action,
    backgroundImage: linearGradient(gradients.action),
    boxShadow: shadow.ctaHome,
  },
  pressed: { transform: [{ translateY: 4 }], boxShadow: shadow.ctaHomePressed },
  icon: { width: 20, height: 20 },
  word: {
    width: size.familyWidth,
    height: size.familyHeight,
    marginLeft: spacing.s,
    borderRadius: radius.sm,
    backgroundColor: gradients.family[1],
    backgroundImage: linearGradient(gradients.family),
    boxShadow: shadow.family,
  },
  wordClip: { height: size.familyHeight, borderRadius: radius.sm, overflow: 'hidden' },
  wordLine: { height: size.familyHeight, alignItems: 'center', justifyContent: 'center' },
  wordText: { ...typography.buttonHome, color: colors.ink },
  label: { ...typography.buttonHome, color: colors.surface, marginLeft: spacing.xxs },
});
