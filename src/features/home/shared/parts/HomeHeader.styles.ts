// HomeHeader 모양, 12.10 F1f: 로고 x20 y18(Jua 26 올리브, 글 상자 33), 「BaroBorrow」 y44(Noto Bold 10 자간 0.6 muted),
// 종 원 44 x326 y14(그라데 round + shadow.round), 아이콘 24. F1e 는 로고 y14, 종 y12 로 4px, 2px 높지만 두 홈을 같게 F1f 값으로 둔다.

import { StyleSheet } from 'react-native';

import { colors, gradients, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  root: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingTop: spacing.base,
    paddingHorizontal: spacing.xl,
  },
  logo: { ...typography.logoHome, color: colors.action, marginTop: spacing.xs },
  /** 「BaroBorrow」 글 상자는 로고 글 상자(33) 아래쪽 7 에 겹친다(로고 위 18 + 26 = 44) */
  sub: { ...typography.logoSub, color: colors.muted, marginTop: -7 },
  bell: {
    width: size.roundButton,
    height: size.roundButton,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: gradients.round[1],
    backgroundImage: linearGradient(gradients.round),
    boxShadow: shadow.round,
  },
});
