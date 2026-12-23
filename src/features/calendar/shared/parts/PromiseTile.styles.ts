// PromiseTile 모양, 피그마 F5f 2301:194: 342 폭 r22 흰 타일, 안쪽 위 14, 좌우 14(글은 16), 아래 18.
// 이름 알약 118x46(홈, 약속 상세와 같은 모양)과 오른쪽 › → 14 → 한 줄 Bold 18 / 26 → 14 → 점선 → 14 → 덧줄 Medium 15 / 22(날짜만 Bold 빨강).
// 높이 118, 밀린 회차가 있으면 190.

import { StyleSheet } from 'react-native';

import { borderWidth, colors, gradients, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  root: {
    paddingTop: spacing.base,
    paddingHorizontal: spacing.base,
    paddingBottom: 18,
    borderRadius: radius.cardLg,
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.tile),
    boxShadow: shadow.tileHome,
  },
  pressed: { transform: [{ translateY: 2 }] },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  namePill: {
    width: size.namePillWidth,
    height: size.namePill,
    borderRadius: radius.pill,
    borderWidth: borderWidth.pill,
    borderColor: colors.line,
    backgroundColor: colors.namePill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s,
    paddingLeft: spacing.xs - borderWidth.pill + 1,
    paddingRight: spacing.md,
  },
  name: { ...typography.value, color: colors.ink, flexShrink: 1 },
  line: { ...typography.calendarLine, color: colors.ink, marginTop: spacing.base, marginHorizontal: spacing.xxs },
  divider: { marginTop: spacing.base, marginHorizontal: spacing.xxs },
  note: { marginTop: spacing.md, marginHorizontal: spacing.xxs },
  noteText: { ...typography.calendarNote, color: colors.muted },
  noteDate: { ...typography.calendarNoteStrong, color: colors.danger },
});
