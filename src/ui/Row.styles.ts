// Row(행 타일 안 줄) 모양, 12.15 결 .row(아이콘 칩 44 r14 + 제목 17 + 부연 13.5 + 오른쪽), 주인 진성민

import { StyleSheet } from 'react-native';

import { borderWidth, colors, gradients, linearGradient, radius, shadow, size, spacing, typography } from './theme';

export const styles = StyleSheet.create({
  root: { flexDirection: 'row', alignItems: 'center', gap: spacing.md + 1, paddingVertical: spacing.md + 1, paddingHorizontal: spacing.base },
  pressed: { opacity: 0.7 },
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
  chipWarn: {
    backgroundColor: colors.dueBadgeBg,
    backgroundImage: linearGradient(gradients.iconChipWarn),
    boxShadow: shadow.iconChipWarn,
  },
  text: { flex: 1, minWidth: 0 },
  title: { ...typography.rowTitle, color: colors.ink },
  sub: { ...typography.rowSub, color: colors.muted },
  right: { marginLeft: 'auto' },
  circle: {
    width: size.checkCircle,
    height: size.checkCircle,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  check: { backgroundColor: colors.action, boxShadow: shadow.check },
  wait: { flexDirection: 'row', gap: spacing.xxs, boxShadow: shadow.ringEmpty },
  waitDot: { width: size.waitDot, height: size.waitDot, borderRadius: radius.pill, backgroundColor: colors.waitDot },
  cross: { backgroundColor: colors.dangerBg },
  chevron: { ...typography.chevron, color: colors.mutedSoft },
  // 오른쪽 알약 「내 차례」: 높이 28, 흰 면 + 1.5 테두리 (F7b .me)
  pill: {
    minHeight: size.rowPill,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: borderWidth.pill,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  pillLabel: { ...typography.rowPill, color: colors.ink },
});
