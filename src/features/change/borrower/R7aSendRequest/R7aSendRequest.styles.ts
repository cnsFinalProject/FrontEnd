// 7a 고치기(s1), 확인(s2) 모양, 피그마 1208 프론트 1886:1681, 1886:1788. 주인 진성민(4.6.1)
// 회차 고르기는 흰 타일 하나 안에 줄마다 라디오 원 22, 고른 줄은 살구. 새 일정 칸은 shared/parts/EditBoxes.

import { StyleSheet } from 'react-native';

import { borderWidth, colors, gradients, layout, linearGradient, radius, spacing, typography } from '@/ui/theme';

const RADIO = 22;

export const styles = StyleSheet.create({
  pick: { overflow: 'hidden', borderRadius: radius.card },
  pickRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg },
  pickLine: { borderTopWidth: 1, borderTopColor: colors.lineSoft },
  pickOn: { backgroundColor: colors.changeBottom, backgroundImage: linearGradient(gradients.change) },
  pressed: { opacity: 0.7 },
  radio: { width: RADIO, height: RADIO, borderRadius: radius.pill, borderWidth: borderWidth.selected, borderColor: colors.checkLine, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: colors.repay, backgroundColor: colors.repay },
  pickNameOn: { color: colors.repay },
  pickName: { ...typography.scheduleName, minWidth: 48, color: colors.ink },
  pickDate: { ...typography.body, flex: 1, color: colors.muted },
  pickLate: { color: colors.danger },
  pickAmount: { ...typography.scheduleAmount, flexShrink: 1, textAlign: 'right', color: colors.ink },
  quiet: { color: colors.faint },
  paidChip: { paddingVertical: spacing.xs, paddingHorizontal: spacing.m, borderRadius: radius.badge, backgroundColor: colors.okSoft },
  paidText: { ...typography.badge, color: colors.action },

  editor: { paddingTop: spacing.base, paddingBottom: spacing.xs },
  editorHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.s, paddingHorizontal: spacing.base },
  editorTitle: { ...typography.cardTitle, flexShrink: 1, color: colors.ink },
  newChip: { paddingVertical: spacing.xs, paddingHorizontal: spacing.m, borderRadius: radius.badge, backgroundColor: colors.newBg },
  newChipText: { ...typography.badge, color: colors.newText },
  note: { ...typography.note, color: colors.muted, textAlign: 'center', marginTop: spacing.base, paddingHorizontal: spacing.gutter },
  problem: { color: colors.danger },

  message: { paddingVertical: spacing.base, paddingHorizontal: spacing.lg },
  /** 둘째 판(24시간, 새 차용증) */
  secondPlate: { marginTop: spacing.lg },
  sendLabel: { alignSelf: 'stretch', alignItems: 'center' },
  sameNote: { marginHorizontal: layout.bottomButtonX, marginTop: spacing.lg, paddingVertical: spacing.base, borderRadius: radius.lg, backgroundColor: colors.newBg },
  sameTitle: { ...typography.cardTitle, color: colors.newText, textAlign: 'center' },
  sameSub: { ...typography.note, color: colors.newText, textAlign: 'center' },
});
