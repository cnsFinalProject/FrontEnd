// 규칙 알약 모양 (12.10 F1h 이어서 1649:819, 1649:979), 주인 탁유진
// 알약 높이 30, 테두리 1.5, 사이 5. 초록 #E2EED8/#B5CC9F/#2F5A1E, 흰 #FFFFFF/#CDD1B8/#8A8F7A, 빨강 #FBEAE7/#B8382A.
// solid(F10d 1649:677): 높이 28, 안쪽 8, 사이 4, 글 Bold 13. 지킴 = 올리브 #6A7650→#4E5738 + 흰 글, 아직 = 흰 + 테두리 #D5D8C8.

import { StyleSheet } from 'react-native';

import { borderWidth, colors, gradients, linearGradient, radius, size, spacing, typography } from '@/ui/theme';

const DOT = 6;

export const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: size.infoPill,
    paddingHorizontal: spacing.m,
    borderRadius: radius.pill,
    borderWidth: borderWidth.pill,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  rowSolid: { flexWrap: 'nowrap', gap: spacing.xs },
  pillSolid: { minHeight: size.rowPill, gap: spacing.xs, paddingHorizontal: spacing.s, borderColor: colors.lineChip },
  pillOkSolid: { borderColor: colors.action, backgroundColor: colors.action, backgroundImage: linearGradient(gradients.action) },
  pillOk: { borderColor: colors.okLine, backgroundColor: colors.okBg },
  pillBad: { borderColor: colors.danger, backgroundColor: colors.dangerTileBg },
  dot: { width: DOT, height: DOT, borderRadius: radius.pill, backgroundColor: colors.mutedSoft },
  dotBad: { backgroundColor: colors.danger },
  text: { ...typography.notice, color: colors.mutedSoft },
  textSolid: { ...typography.rowPill },
  textOk: { color: colors.ok },
  textOkSolid: { color: colors.surface },
  textBad: { color: colors.danger },
});
