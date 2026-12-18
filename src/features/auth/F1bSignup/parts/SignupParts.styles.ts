// F1b 판 조각 모양(s1 알약, s2 약관 줄, s3 번호 줄, s5 수달), 피그마 1208 F1b 새 판 1648:90, 주인 탁유진
// 초록 글 「쓸 수 있는 아이디예요」 Medium 13 #3F6B2A, 알약 #E2EED8 테두리 #B5CC9F 글 #2F5A1E,
// 「모두 동의해요」 줄 #EEF1E1, 상자 28, 「필수」 배지 #4E5738, 개인정보 요약 상자 #F4F5EC.

import { StyleSheet } from 'react-native';

import { borderWidth, colors, gradients, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

const BOX = 28;
const DOT = 6;

export const styles = StyleSheet.create({
  block: { gap: spacing.s },
  pressed: { opacity: 0.7 },

  // s1
  okRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.xs },
  okText: { ...typography.note, color: colors.okText },
  rules: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  rule: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: size.rowPill,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: borderWidth.hairline,
    borderColor: colors.lineChip,
    backgroundColor: colors.surface,
  },
  ruleOk: { borderColor: colors.okLine, backgroundColor: colors.okBg },
  ruleDot: { width: DOT, height: DOT, borderRadius: radius.pill, backgroundColor: colors.waitDot },
  ruleText: { ...typography.notice, color: colors.muted },
  ruleTextOk: { color: colors.ok },

  // 흰 타일(s2, s3)
  tile: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.cardLg,
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.tile),
    boxShadow: shadow.tile,
  },
  tileText: { ...typography.body, color: colors.muted, textAlign: 'center' },

  // s2
  allRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: size.touch + spacing.s,
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: gradients.plate[0],
  },
  allText: { ...typography.rowTitle, color: colors.ink },
  box: {
    width: BOX,
    height: BOX,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    boxShadow: shadow.ringEmpty,
  },
  boxOn: { backgroundColor: colors.action, boxShadow: shadow.check },
  termsRow: { flexDirection: 'row', alignItems: 'center', minHeight: size.touch },
  termsCheck: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.s, minHeight: size.touch, paddingLeft: spacing.md },
  requiredBadge: { paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs, borderRadius: radius.pill, backgroundColor: colors.action },
  requiredText: { ...typography.meta, color: colors.surface },
  termsTitle: { ...typography.bodyStrong, color: colors.ink, flexShrink: 1 },
  chevronButton: { width: size.touch, height: size.touch, alignItems: 'center', justifyContent: 'center' },
  chevron: { ...typography.chevron, color: colors.mutedSoft },
  summary: { gap: spacing.s, marginTop: spacing.xs, padding: spacing.base, borderRadius: radius.lg, backgroundColor: colors.keepBg },
  summaryRow: { flexDirection: 'row', gap: spacing.md },
  summaryKey: { ...typography.label, width: 56, color: colors.stepMeta },
  summaryValue: { ...typography.caption, flex: 1, color: colors.inkStrong },
  summaryNote: { ...typography.label, color: colors.muted, marginTop: spacing.xs },

  // s3
  numRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  num: {
    width: size.numCircle,
    height: size.numCircle,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.chipOlive,
  },
  numText: { ...typography.bodyStrong, color: colors.action },
  numLine: { ...typography.value, color: colors.ink, flexShrink: 1 },

  // s5
  otterRow: { alignItems: 'center', marginBottom: -spacing.section },
});
