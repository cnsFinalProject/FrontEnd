// HistoryTalk 모양, 피그마 F3e(대화 판 366 r18 연올리브, 말풍선 300 r18 꼬리 6, 라벨 칸 74, 마지막 조건 카드 r20), 주인 진성민
// 피그마 색은 가장 가까운 토큰으로: 판 #E9ECDF 75% → chip, 줄 #E4E7D7 → bandLine, 라벨 칸 #F8F9F3, #F1F3E9 → field, rejectBg, 내 말풍선 #FBFCF7 → keepBg.

import { StyleSheet } from 'react-native';

import { bubbleCorners, colors, radius, spacing, typography } from '@/ui/theme';

/** 합의, 끝 줄 원 안 표시 */
export const MARK_ICON = 12;

export const styles = StyleSheet.create({
  talk: {
    paddingVertical: spacing.base,
    paddingHorizontal: spacing.m,
    gap: spacing.lg,
    borderRadius: bubbleCorners.borderTopLeftRadius,
    backgroundColor: colors.chip,
  },
  divider: { flexDirection: 'row', alignItems: 'center', gap: spacing.m },
  rule: { flex: 1, height: 1, minWidth: spacing.s, backgroundColor: colors.lineChip },
  day: { ...typography.badge, color: colors.stepMeta },
  markIcon: {
    width: 20,
    height: 20,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  markText: { ...typography.bodyStrong, flexShrink: 1, color: colors.ink },
  meta: { ...typography.count, color: colors.stepMeta },

  turn: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.s },
  turnMine: { justifyContent: 'flex-end' },
  avatar: {
    width: 30,
    height: 30,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  initial: { ...typography.avatarSm, color: colors.muted },
  column: { flex: 1, maxWidth: 300, gap: spacing.xs },
  head: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm, paddingHorizontal: spacing.xs },
  headMine: { flexDirection: 'row-reverse' },
  title: { ...typography.fieldLabel, color: colors.ink },
  who: { flex: 1 },
  whoMine: { textAlign: 'right' },
  bubble: {
    ...bubbleCorners,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.bandLine,
    backgroundColor: colors.surface,
  },
  bubbleMine: {
    borderBottomLeftRadius: bubbleCorners.borderBottomRightRadius,
    borderBottomRightRadius: bubbleCorners.borderBottomLeftRadius,
    backgroundColor: colors.keepBg,
  },

  row: { flexDirection: 'row' },
  rowLine: { borderTopWidth: 1, borderTopColor: colors.bandLine },
  labelCell: { width: 74, paddingVertical: spacing.s, paddingLeft: spacing.m, backgroundColor: colors.field },
  labelCellMine: { backgroundColor: colors.rejectBg },
  label: { ...typography.note, color: colors.muted },
  valueCell: { flex: 1, paddingVertical: spacing.s, paddingHorizontal: spacing.md },
  valueLine: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm },
  value: { ...typography.bodyStrong, color: colors.ink },
  before: { ...typography.count, color: colors.mutedSoft, textDecorationLine: 'line-through' },
  changed: {
    ...typography.meta,
    paddingHorizontal: spacing.sm,
    borderRadius: spacing.sm,
    overflow: 'hidden',
    backgroundColor: colors.rejectBg,
    color: colors.muted,
  },

  message: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.sm,
    padding: spacing.m,
    borderTopWidth: 1,
    borderTopColor: colors.bandLine,
  },
  messageLabel: { ...typography.label, color: colors.stepMeta },
  messageText: { ...typography.body, flex: 1, color: colors.labelStrong },
  withdrawn: { gap: spacing.xs, paddingVertical: spacing.m, paddingHorizontal: spacing.md },
  withdrawnSummary: { ...typography.bodyStrong, color: colors.mutedSoft, textDecorationLine: 'line-through' },
  withdrawnNote: { ...typography.note, color: colors.stepMeta },

  final: {
    borderRadius: radius.card,
    overflow: 'hidden',
    borderWidth: 1,
    borderBottomWidth: spacing.xs,
    borderColor: colors.bandLine,
    backgroundColor: colors.surface,
  },
  finalHead: { gap: spacing.xs, paddingTop: spacing.md, paddingBottom: spacing.m, paddingHorizontal: spacing.base, backgroundColor: colors.keepBg },
  finalTitleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.s },
  finalTitle: { ...typography.cardTitle, color: colors.ink },
  finalTag: {
    ...typography.label,
    marginLeft: 'auto',
    paddingHorizontal: spacing.s,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.bandLine,
    backgroundColor: colors.surface,
    color: colors.muted,
  },
  finalAmountRow: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: spacing.s },
  finalAmount: { ...typography.amountTile, color: colors.ink },
  finalSummary: { ...typography.bodyStrong, color: colors.muted },
  finalLabelCell: { width: 62 },
  finalValueCell: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.s },
});
