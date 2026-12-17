// DateSheet(날짜 고르기) 모양: 알림창 안 달 넘기기 줄 + 일~토 7칸 격자, 고른 날 올리브 원, 주인 진성민
// 피그마에 달력 그림이 없어(갚을 기한은 날짜 칸 하나) 알림창 본문 폭(286) 안에 7칸을 나눠 그린다.

import { StyleSheet } from 'react-native';

import { colors, gradients, linearGradient, radius, shadow, size, spacing, typography } from './theme';

export const styles = StyleSheet.create({
  root: { marginTop: spacing.s, gap: spacing.xs },
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.xs },
  navButton: {
    width: size.touch,
    height: size.touch,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.round),
    boxShadow: shadow.round,
  },
  navOff: { opacity: 0.35 },
  navText: { ...typography.chevron, color: colors.action },
  month: { ...typography.section, color: colors.ink },
  week: { flexDirection: 'row' },
  weekday: { ...typography.label, flex: 1, textAlign: 'center', color: colors.mutedSoft },
  cell: { flex: 1, height: size.touch - 4, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  cellOn: { backgroundColor: colors.action, boxShadow: shadow.check },
  day: { ...typography.bodyStrong, color: colors.ink },
  dayOff: { color: colors.disabledText, fontFamily: typography.body.fontFamily },
  dayOn: { color: colors.surface },
  note: { ...typography.note, marginTop: spacing.xs, color: colors.muted, textAlign: 'center' },
});
