// R7kBundleProgress 모양, 12.16 7k 1258:43809: 약속 카드 342(안쪽 위 12, 좌우 14, 사이 10), 남은 시간 Bold 13(칩 아래 4),
// 보낸 말 한 줄(라벨 Bold 13.5 + Medium 14, 넘치면 줄임), s3 「새 차용증 2장」 Jua 24(좌우 24, 위 22, 아래 10), 서명 두 칸 38 r12(사이 6).

import { StyleSheet } from 'react-native';

import { borderWidth, colors, radius, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  card: { paddingTop: spacing.md, paddingBottom: spacing.base, paddingHorizontal: spacing.base, gap: spacing.m },
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.s },
  answer: { alignItems: 'flex-end', gap: spacing.xs, marginLeft: 'auto' },
  left: { ...typography.rowPill, color: colors.answerLeft, fontVariant: ['tabular-nums'] },
  // 회차 칸 두께 4 만큼 더 띄운다
  message: { flexDirection: 'row', alignItems: 'center', gap: spacing.s, marginTop: spacing.xs },
  messageLabel: { ...typography.fieldLabel, color: colors.labelStrong },
  messageText: { ...typography.homeSub, color: colors.muted, flex: 1 },

  papers: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: spacing.s, marginTop: spacing.gutter, marginBottom: spacing.m, marginHorizontal: spacing.gutter },
  papersTitle: { ...typography.headline, color: colors.ink },
  progress: { ...typography.bodyStrong, color: colors.muted },
  progressDone: { ...typography.amountSm, color: colors.ink },
  paperNo: { ...typography.bodyStrong, color: colors.ink },
  replaces: { ...typography.note, color: colors.dateText },
  signs: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
  sign: { flexGrow: 1, flexBasis: '45%', minHeight: 38, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xs, paddingHorizontal: spacing.m, borderRadius: radius.md },
  signDone: { backgroundColor: colors.okSoft },
  signMine: { backgroundColor: colors.surface, borderWidth: borderWidth.pill, borderColor: colors.line },
  // 좁으면 이름과 「내 차례」 사이에서만 줄이 바뀐다(4 는 빈칸 하나 폭)
  signTexts: { flex: 1, minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.xs },
  signText: { ...typography.fieldLabel, color: colors.ink },
  signDoneText: { color: colors.answerOkText },
  buttonLabel: { flex: 1, justifyContent: 'center' },
});
