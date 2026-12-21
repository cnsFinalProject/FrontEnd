// InstallmentBar 모양, 12.18 F5a 2204:60~69: 날짜 Noto Bold 12(#000, 이번 차례 #B7791F, 기한 지남 #B8382A), 날짜와 막대 사이 6,
// 막대 높이 8 r4 바닥 #ECEBE3 + 안쪽 그림자, 낸 회차 초록 그라데, 이번 차례 노란 고리 2. 칸 사이 4. 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, gradients, linearGradient, radius, shadow, size, spacing, typography } from './theme';

export const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.xs },
  cell: { flex: 1, gap: spacing.sm },
  date: { ...typography.label, fontVariant: ['tabular-nums'] },
  dateDefault: { color: colors.roundDate },
  dateOverdue: { color: colors.danger },
  dateCurrent: { color: colors.dueText },
  bar: {
    height: size.homeBar,
    borderRadius: radius.xs,
    backgroundColor: colors.sunken,
    boxShadow: shadow.barInset,
    overflow: 'hidden',
  },
  barCurrent: { boxShadow: `${shadow.barInset}, ${shadow.dueRing}`, overflow: 'visible' },
  fill: {
    flex: 1,
    backgroundColor: colors.action,
    backgroundImage: linearGradient(gradients.paid),
    boxShadow: shadow.barPaid,
  },
});
