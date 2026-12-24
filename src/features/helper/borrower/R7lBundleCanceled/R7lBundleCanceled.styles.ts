// R7lBundleCanceled 모양, 12.16 7l 1258:44258: 끝난 시각 타일 70(시계 칩 44, Bold 16.5), 약속 카드(안쪽 위 12, 좌우 8, 사람 줄만 6 더),
// 회차 줄 50(점 12 왼쪽 16, 줄 3x34, 글 왼쪽 42, 오른쪽 10): 낸 회차 회색, 그대로인 회차 띠 #F6F7EF r14, 다음 회차 흐린 글,
// 「바꾸려던 일정」 칸 r12, 거절 이유 카드(안쪽 13/14, 이유 칩 30, 말 칸 r14), 판 아래 안내 14.5.

import { StyleSheet } from 'react-native';

import { borderWidth, colors, gradients, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  ended: { minHeight: 70, flexDirection: 'row', alignItems: 'center', gap: spacing.base, paddingHorizontal: spacing.base, paddingVertical: spacing.s },
  endedIcon: { width: size.iconChip, height: size.iconChip, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center', backgroundColor: gradients.iconChip[1], backgroundImage: linearGradient(gradients.iconChip), boxShadow: shadow.iconChip },
  endedText: { ...typography.endedDate, color: colors.ink, flex: 1 },

  card: { paddingTop: spacing.md, paddingBottom: spacing.md, paddingHorizontal: spacing.s, gap: spacing.s },
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.s, paddingHorizontal: spacing.sm },
  chip: { marginLeft: 'auto' },
  row: { minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: spacing.s, paddingLeft: spacing.lg, paddingRight: spacing.m, borderRadius: radius.lg },
  rowKept: { backgroundColor: colors.field },
  dates: { flex: 1, minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.s, rowGap: spacing.xxs },
  date: { ...typography.calendarNoteStrong, color: colors.mutedSoft },
  dateKept: { ...typography.endedDate, color: colors.ink },
  amountKept: { ...typography.endedAmount, color: colors.ink },
  paid: { color: colors.faint },
  same: { minHeight: 26, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.m, borderRadius: radius.segment, backgroundColor: colors.okSoft },
  sameText: { ...typography.rowPill, color: colors.answerOkText },
  wanted: { marginHorizontal: spacing.sm, paddingVertical: spacing.m, paddingHorizontal: spacing.md, gap: spacing.xxs, borderRadius: radius.md, borderWidth: 1, borderColor: colors.wantedLine, backgroundColor: colors.wantedBg },
  wantedLabel: { ...typography.fieldLabel, color: colors.labelStrong },
  wantedText: { ...typography.noteMd, color: colors.mutedSoft, textDecorationLine: 'line-through' },

  refusal: { paddingVertical: 13, paddingHorizontal: spacing.base, gap: spacing.m },
  refusalHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.s },
  refusalTitle: { ...typography.toastTitle, color: colors.ink, flex: 1, minWidth: 140 },
  reason: { minHeight: 30, justifyContent: 'center', paddingHorizontal: spacing.base, borderRadius: radius.pill, borderWidth: borderWidth.pill, borderColor: colors.personLine, backgroundColor: colors.field },
  reasonText: { ...typography.chip, color: colors.labelStrong },
  words: { paddingVertical: spacing.md, paddingHorizontal: spacing.base, borderRadius: radius.lg, borderWidth: borderWidth.pill, borderColor: colors.bandLine, backgroundColor: colors.field },
  wordsText: { ...typography.refusalText, color: colors.ink },

  notes: { ...typography.noteLg, color: colors.muted, textAlign: 'center', marginTop: spacing.base, paddingHorizontal: spacing.gutter },
  notesStrong: { ...typography.noteLgStrong, color: colors.ink },
});
