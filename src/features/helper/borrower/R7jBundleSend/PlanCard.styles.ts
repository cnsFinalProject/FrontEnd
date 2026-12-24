// PlanCard 모양, 12.16 7j s1: 카드 346 r22(안쪽 위 14, 좌우 16, 아래 10), 제목 Jua 19.5(왼쪽 18, 위 70), 이유 Medium 14 줄 20.3,
// 회차 줄 56 간격: 점 12(왼쪽 28)와 줄 3x40, 날짜 Bold 17(왼쪽 56), 새 날짜 알약 36 r18, 금액 Bold 20(오른쪽 17).
// 보낼 말 줄 70 r20: 원 40, Bold 16 + Medium 14, 「›」 26. 좁은 화면과 큰 글자에서는 「새 날짜」가 알약 아래로 내려간다.

import { StyleSheet } from 'react-native';

import { borderWidth, colors, gradients, linearGradient, radius, shadow, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  card: {
    paddingTop: spacing.base,
    paddingBottom: spacing.m,
    borderRadius: radius.cardLg,
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.tile),
    boxShadow: shadow.bundleCard,
  },
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.lg },
  unpicked: { minHeight: 26, justifyContent: 'center', paddingHorizontal: spacing.s, borderRadius: radius.segment, borderWidth: borderWidth.pill, borderColor: colors.fieldLine, backgroundColor: colors.field },
  unpickedText: { ...typography.badge, color: colors.labelStrong },
  left: { marginLeft: 'auto' },
  title: { ...typography.planTitle, color: colors.ink, marginTop: spacing.base, paddingHorizontal: 18 },
  why: { ...typography.homeSub, lineHeight: 20.3, color: colors.muted, marginTop: spacing.xxs, paddingHorizontal: 18 },

  rail: { marginTop: spacing.s, paddingLeft: 28, paddingRight: 17 },
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  dates: { flex: 1, minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.s },
  date: { ...typography.rowTitle, color: colors.ink },
  faint: { color: colors.mutedSoft },
  // 알약 글이 다른 날짜와 같은 줄에 보이도록 알약을 왼쪽으로 빼지 않는다(피그마도 알약 왼쪽 끝이 56)
  newDate: { minHeight: 36, justifyContent: 'center', paddingHorizontal: spacing.base, borderRadius: radius.pill, backgroundColor: colors.newBg },
  newDateText: { ...typography.rowTitle, color: colors.newText },
  newLabel: { ...typography.bodyStrong, color: colors.dueText },
  amount: { ...typography.railAmount, color: colors.ink },
  sameAmount: { ...typography.cardTitle, color: colors.mutedSoft },

  message: {
    minHeight: 70,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingLeft: spacing.lg,
    paddingRight: spacing.base,
    paddingVertical: spacing.s,
    borderRadius: radius.card,
    backgroundColor: gradients.messageRow[1],
    backgroundImage: linearGradient(gradients.messageRow),
    boxShadow: shadow.messageRow,
  },
  messageIcon: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.action, boxShadow: shadow.iconChip },
  messageTexts: { flex: 1, minWidth: 0 },
  messageTitle: { ...typography.value, color: colors.ink },
  messageNote: { ...typography.homeSub, color: colors.muted },
  chevron: { ...typography.markLg, color: colors.muted },
  pressed: { opacity: 0.6 },
});
