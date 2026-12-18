// 협상 타일 조각 모양, 피그마 F3a, F3b(흰 타일 r20, 라벨 13.5 Bold, 큰 값 Black 22~24, 회차 줄 = 회차 12 + 날짜 15 Bold + 금액 17 Black), 주인 진성민
// 바뀐 칸은 노랑 칸(F7 새 일정 칸과 같은 색), 이전 값은 회색 줄 긋기 + 노랑 화살표.

import { StyleSheet } from 'react-native';

import { colors, gradients, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  tile: {
    gap: spacing.xs,
    paddingVertical: spacing.md + 2,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.tile),
    boxShadow: shadow.tile,
  },
  tileChanged: { backgroundColor: colors.newTile, backgroundImage: linearGradient([colors.newTile, colors.dueBg]), boxShadow: shadow.newTile },
  pressed: { opacity: 0.75 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.m },
  leftCol: { flex: 1, gap: spacing.xxs },
  rightCol: { flex: 1, alignItems: 'flex-end' },
  label: { ...typography.fieldLabel, color: colors.labelStrong },
  sub: { ...typography.caption, color: colors.mutedSoft },
  big: { ...typography.amountMd, color: colors.ink, textAlign: 'right' },
  bigEmpty: { ...typography.value, color: colors.placeholder },
  bigWarn: { color: colors.danger },
  meta: { ...typography.caption, color: colors.mutedSoft, textAlign: 'right' },
  metaChanged: { color: colors.newText, fontFamily: typography.bodyStrong.fontFamily },
  chevron: { ...typography.chevron, color: colors.mutedSoft },
  headRight: { ...typography.value, flex: 1, textAlign: 'right', color: colors.ink },
  message: { ...typography.bodyStrong, color: colors.ink },
  time: { ...typography.caption, alignSelf: 'flex-end', color: colors.mutedSoft },
  changedLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  before: { ...typography.bodyStrong, color: colors.faint, textDecorationLine: 'line-through' },
  arrow: { ...typography.value, color: colors.dueText },
  after: { flex: 1 },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: size.touch - 8 },
  lineName: { ...typography.caption, width: size.sumLabel - 14, color: colors.mutedSoft },
  lineDate: { ...typography.value, flex: 1, color: colors.ink },
  lineAmount: { ...typography.scheduleAmount, color: colors.ink },
});
