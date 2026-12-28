// HomeHeader 모양, 12.10 F1f: 로고 x20 y18(Jua 26 올리브, 글 상자 33), 「BaroBorrow」 y44(Noto Bold 10 자간 0.6 muted),
// 종 원 44 x326 y14(그라데 round + shadow.round), 아이콘 24. F1e 는 로고 y14, 종 y12 로 4px, 2px 높지만 두 홈을 같게 F1f 값으로 둔다.
// 안 읽은 알림 숫자, 피그마 「알림 alert」 2549:65(12.23): 빨간 동그라미 18, 종 원 왼쪽 위에서 오른쪽 35, 위 1. 숫자 Bold 10 흰색 가운데.
// 두 자리와 「99+」 는 피그마에 없어 앱에서 정했다: 왼쪽 끝은 그대로, 좌우 여백 5 로 오른쪽으로 늘어난다(「99+」 폭 27.7, 화면 끝에서 1.3 안쪽).
// iOS 는 boxShadow 의 안쪽 그림자(shadow.round 의 흰 선)를 자식 위에 그린다. 숫자를 종 안에 넣으면 흰 선이 숫자 위를 지나가, 종과 숫자를 형제로 둔다.

import { StyleSheet } from 'react-native';

import { colors, gradients, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

const BADGE = 18;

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
  badge: {
    position: 'absolute',
    top: -1,
    left: 35,
    minWidth: BADGE,
    height: BADGE,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: colors.alertBadge,
    // 종 위에 겹친 자리는 누름을 종으로 흘려보내고, 종 밖으로 나온 자리는 누르는 자리가 아니다
    pointerEvents: 'none',
  },
  badgeText: { ...typography.barDate, color: colors.surface },
});
