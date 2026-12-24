// ConfirmCard 모양, 12.16 7j s1 「rp」 366x274 r24: 겹친 이름 원 40(사이 -10), 제목 Jua 19.5, 설명 Medium 15 줄 22.5,
// 위아래 선 사이 확인 세 줄(Bold 15.5, 간격 34.5), 시계 20 + 답 기한 15.

import { StyleSheet } from 'react-native';

import { colors, gradients, layout, linearGradient, shadow, spacing, statusPill, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  card: {
    marginTop: spacing.xl,
    marginHorizontal: layout.plateX,
    paddingTop: 18,
    paddingBottom: spacing.lg,
    paddingHorizontal: 18,
    borderRadius: 24,
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.tile),
    boxShadow: shadow.bundleCard,
  },
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: spacing.lg },
  faces: { flexDirection: 'row', flexWrap: 'wrap', paddingTop: spacing.xxs },
  face: { borderRadius: 18, backgroundColor: colors.surface },
  faceNext: { marginLeft: -spacing.m },
  texts: { flex: 1, minWidth: 160 },
  title: { ...typography.planTitle, color: colors.ink },
  note: { ...typography.calendarNote, lineHeight: 22.5, color: colors.muted },
  checks: { marginTop: spacing.base, paddingTop: spacing.lg, paddingBottom: spacing.m, gap: 15, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.lineSoft },
  check: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  mark: { width: 22, alignItems: 'flex-start' },
  checkText: { ...typography.cardTitle, color: colors.ink, flex: 1 },
  checkBad: { color: statusPill.borrower.overdue.line },
  due: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.m, marginTop: spacing.md },
  dueText: { ...typography.calendarNote, color: colors.ink, flex: 1 },
  dueStrong: { ...typography.calendarNoteStrong },
});
