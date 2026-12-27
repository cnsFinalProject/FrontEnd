// MonthTile 모양, 피그마 F5f 2301:150: 342 폭 r22 흰 타일, 안쪽 위 14, 좌우 8, 아래 8. 요일 Bold 14(줄 17) → 15 → 한 주 56.
// 날짜 원 40(숫자 Medium 17), 6 아래 점 6(색은 방향마다, 두 개면 사이 4). 고른 날은 올리브 그라데 원 + 흰 Bold 17. 고르지 않은 오늘은 얇은 올리브 테두리 원 + Bold(12.20 결정).

import { StyleSheet } from 'react-native';

import { borderWidth, colors, gradients, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  root: {
    paddingTop: spacing.base,
    paddingHorizontal: spacing.s,
    paddingBottom: spacing.s,
    borderRadius: radius.cardLg,
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.tile),
    boxShadow: shadow.tileHome,
  },
  week: { flexDirection: 'row' },
  weekday: { ...typography.chip, flex: 1, color: colors.muted, textAlign: 'center' },
  weeks: { marginTop: 15 },
  cell: { flex: 1, height: size.calendarWeek, alignItems: 'center' },
  circle: { width: size.calendarDay, height: size.calendarDay, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  today: { borderWidth: borderWidth.pill, borderColor: colors.actionTop },
  on: { borderWidth: 0, backgroundColor: colors.action, backgroundImage: linearGradient(gradients.action), boxShadow: shadow.choiceOn },
  day: { ...typography.calendarDay, color: colors.ink },
  dayToday: { ...typography.rowTitle },
  dayOn: { ...typography.rowTitle, color: colors.surface },
  dots: { flexDirection: 'row', gap: spacing.xs, marginTop: spacing.sm },
  dot: { width: size.calendarDot, height: size.calendarDot, borderRadius: radius.pill },
});
