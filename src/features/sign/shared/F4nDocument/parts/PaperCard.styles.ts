// PaperCard 모양, 피그마 F4n 2027:41(머리 14/16/10, 번호 줄 아래 12, 칸 r13 안쪽 10/13, 좌우 12), 주인 진성민

import { StyleSheet } from 'react-native';

import { borderWidth, colors, fonts, gradients, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

const strip = {
  flexDirection: 'row',
  alignItems: 'center',
  gap: spacing.s,
  paddingVertical: spacing.m,
  paddingHorizontal: spacing.md,
  borderRadius: radius.segment,
} as const;

export const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.m, paddingTop: spacing.base, paddingHorizontal: spacing.lg, paddingBottom: spacing.m },
  chip: {
    width: size.iconChip,
    height: size.iconChip,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.soft,
    backgroundImage: linearGradient(gradients.iconChip),
    boxShadow: shadow.iconChip,
  },
  name: { ...typography.rowTitle, flexGrow: 1, color: colors.ink },
  pill: {
    minHeight: size.rowPill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.m,
    borderRadius: radius.pill,
    borderWidth: borderWidth.pill,
    borderColor: colors.okSoftLine,
    backgroundColor: colors.okSoft,
  },
  pillText: { ...typography.rowPill, color: colors.action },
  /** 대체된 판(7d s2, 7n) */
  oldPill: { borderWidth: borderWidth.hairline, borderColor: colors.rejectLine, backgroundColor: colors.rejectBg },
  oldPillText: { color: colors.muted },
  numbers: { gap: spacing.xxs, paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
  docNo: { ...typography.ledgerName, color: colors.ink },
  signed: { ...typography.note, color: colors.muted },
  inner: { gap: spacing.md, paddingHorizontal: spacing.md, paddingBottom: spacing.md },
  fixed: { ...strip, backgroundColor: colors.field },
  fixedText: { ...typography.homeSub, flex: 1, color: colors.labelStrong },
  replaces: { ...typography.noteLoose, flex: 1, color: colors.labelStrong },
  replacesNo: { fontFamily: fonts.bold, color: colors.ink },
  making: { ...strip, backgroundColor: colors.dueBadgeBg },
  makingText: { ...typography.bodyStrong, flex: 1, color: colors.dueBadgeText },
  buttons: { flexDirection: 'row', gap: spacing.s },
  lock: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.xxs },
  lockText: { ...typography.note, flex: 1, color: colors.muted },
});
