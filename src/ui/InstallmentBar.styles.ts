// InstallmentBar 모양, 12.18 F5a 2204:60~69: 날짜 Noto Bold 12(#000, 이번 차례 #B7791F, 기한 지남 #B8382A), 날짜와 막대 사이 6,
// 막대 높이 8 r4 바닥 #ECEBE3 + 안쪽 그림자, 낸 회차 초록 그라데, 이번 차례 노란 고리 2. 칸 사이 4. 주인 진성민
// 막대 아래 글 12.20 F6e 2321:334: 막대 아래 4, Medium 10 / 12 #5B6150, 이번 차례 #B7791F.

import { StyleSheet } from 'react-native';

import { colors, gradients, linearGradient, radius, shadow, size, spacing, typography } from './theme';

export const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.xs },
  cell: { flex: 1, gap: spacing.sm },
  // 날짜 줄: 빈 칸도 한 줄 높이. 가로 줄 안의 날짜는 줄지 않아 칸보다 길면 오른쪽으로 넘친다(자르지 않음, 줄 바꾸지 않음).
  // 뒤 칸 날짜와 실제로 겹치면 앞 날짜를 비운다(BarDateRow). 겹침 어림에 date 의 fontSize 와 row 의 gap 을 쓴다
  dateRow: { flexDirection: 'row', minHeight: typography.label.lineHeight },
  date: { ...typography.label, flexShrink: 0, fontVariant: ['tabular-nums'] },
  dateDefault: { color: colors.roundDate },
  dateOverdue: { color: colors.danger },
  dateCurrent: { color: colors.dueText },
  under: { gap: spacing.xs },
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
  note: { ...typography.barNote, color: colors.muted, fontVariant: ['tabular-nums'] },
  noteCurrent: { color: colors.dueText },
});
