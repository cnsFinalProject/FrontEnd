// HomeHeader 모양, 12.10 F1f: 로고 x20 y18(Jua 26 올리브, 글 상자 33), 「BaroBorrow」 y44(Noto Bold 10 자간 0.6 muted),
// 종 원 44 x326 y14(그라데 round + shadow.round), 아이콘 24. F1e 는 로고 y14, 종 y12 로 4px, 2px 높지만 두 홈을 같게 F1f 값으로 둔다.
// 안 읽은 알림 점은 종 그림 오른쪽 위, 올리브 8 + 흰 테 2(12.23 결정, 홈 피그마에는 없음).

import { StyleSheet } from 'react-native';

import { borderWidth, colors, gradients, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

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
  pressed: { opacity: 0.7 },
  dot: {
    position: 'absolute',
    top: spacing.s,
    right: spacing.s,
    width: 12,
    height: 12,
    borderRadius: radius.pill,
    borderWidth: borderWidth.selected,
    borderColor: colors.surface,
    backgroundColor: colors.action,
  },
});
