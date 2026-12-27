// OptionSheet 모양, 12.16 7j s6(시트 390x514): 제목 Jua 23(왼쪽 24), 판 366 안 타일 342 r20, 안마다 고른 원 22(왼쪽 16)와 글(왼쪽 50),
// 이름 Bold 16, 「지금 안」 r8 노랑 Bold 11.5, 상세 Medium 13.5 줄 20.3, 확인 Bold 12.5(✓ Black), 한 분에게만 가는 꼬리표 r8 파랑, 안 사이 선.

import { StyleSheet } from 'react-native';

import { borderWidth, colors, fonts, gradients, layout, linearGradient, radius, shadow, spacing, statusPill, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  title: { ...typography.sheetTitle, color: colors.ink, marginTop: 17, marginBottom: spacing.xs, marginHorizontal: spacing.gutter },
  tile: { borderRadius: radius.card, backgroundColor: colors.surface, backgroundImage: linearGradient(gradients.tile), boxShadow: shadow.tile },
  option: { flexDirection: 'row', gap: spacing.md, paddingTop: spacing.base, paddingBottom: spacing.base, paddingHorizontal: spacing.lg },
  optionNext: { borderTopWidth: 1, borderTopColor: colors.lineSoft },
  pressed: { opacity: 0.6 },
  ring: { width: 22, height: 22, marginTop: 1, borderRadius: radius.pill, borderWidth: borderWidth.selected, borderColor: colors.ringEmpty, alignItems: 'center', justifyContent: 'center' },
  ringOn: { borderColor: colors.action, backgroundColor: colors.action },
  texts: { flex: 1, minWidth: 0 },
  titleLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.m },
  name: { ...typography.value, color: colors.ink, flexShrink: 1 },
  nameOn: { color: colors.action },
  now: { ...typography.optionNow, color: colors.newText, backgroundColor: colors.newBg, borderRadius: radius.sm, overflow: 'hidden', paddingHorizontal: spacing.s, paddingVertical: 3 },
  line: { ...typography.noteMd, lineHeight: 20.3, color: colors.muted },
  checks: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.xl, rowGap: spacing.xs, marginTop: spacing.sm, marginLeft: 13 },
  check: { ...typography.badge, color: colors.labelStrong },
  checkMark: { fontFamily: fonts.black, color: colors.action },
  checkBad: { color: statusPill.borrower.overdue.line },
  only: { ...typography.badge, alignSelf: 'flex-start', color: colors.onlyText, backgroundColor: colors.onlyBg, borderRadius: radius.sm, overflow: 'hidden', paddingHorizontal: spacing.s, paddingVertical: 3, marginTop: spacing.s },
  buttons: { marginTop: 18, paddingHorizontal: layout.bottomButtonX },
});
