// ContractCard 모양, 12.10 F1f:
// 카드 334 폭 r22, 받을 그라데 #F4F8FF→#E6EEFC + 두께 #A9BCE2 4, 갚을 #FFF8F2→#FDEBDD + #E0B98F 4(shadow.lendCard, repayCard).
// 안쪽 위 14, 왼쪽 11, 오른쪽 16, 아래 16. 금액 Noto Black 38 자간 -1(서명 대기는 30) + 사이 3 + 「남음」 Bold 13 #4A4F3E.
// 회차 막대: 이름 줄 아래 18, 날짜 Bold 10/12, 사이 4, 막대 높이 8 r4, 칸 사이 4. 바닥 #ECEBE3 + 안쪽 그림자,
// 낸 회차 = 초록 그라데 채움, 이번 차례 = 노란 테두리 2(날짜 #B7791F), 기한 지남 = 비움(날짜 빨강 #B8382A), 예정 = 비움(날짜 #000000).
// 서명 전 = 점선 테두리 1.5 #8C97B8 막대 하나(이름 줄 아래 24). 카드 높이 118 / 109 가 피그마와 같다.

import { StyleSheet } from 'react-native';

import { borderWidth, colors, gradients, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  root: {
    borderRadius: radius.cardLg,
    paddingTop: spacing.base,
    paddingLeft: 11,
    paddingRight: spacing.lg,
    paddingBottom: spacing.lg,
  },
  lend: { backgroundColor: colors.lendBg, backgroundImage: linearGradient(gradients.lend), boxShadow: shadow.lendCard },
  repay: { backgroundColor: colors.repayBg, backgroundImage: linearGradient(gradients.repay), boxShadow: shadow.repayCard },
  pressed: { transform: [{ translateY: 2 }] },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.m },
  amount: { flex: 1, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'flex-end', gap: 3 },
  big: { ...typography.amount, color: colors.ink, flexShrink: 1, fontVariant: ['tabular-nums'] },
  mid: { ...typography.amountCard, color: colors.ink, flexShrink: 1, fontVariant: ['tabular-nums'] },
  note: { ...typography.unit, color: colors.unit },
  doneBox: { flex: 1, alignItems: 'flex-end' },
  done: { ...typography.doneMark, color: colors.action },
  bars: { flexDirection: 'row', gap: spacing.xs, marginTop: 18 },
  barCell: { flex: 1, gap: spacing.xs },
  // 날짜 줄: 날짜가 없는 칸(7회차 이상)도 한 줄 높이, 칸보다 긴 날짜는 자르지 않고 오른쪽으로 넘친다(InstallmentBar 와 같음).
  // 넘친 날짜가 뒤 칸 날짜와 실제로 겹치면 앞 날짜를 비운다(src/ui/BarDateRow)
  dateRow: { flexDirection: 'row', minHeight: typography.barDate.lineHeight },
  date: { ...typography.barDate, flexShrink: 0, fontVariant: ['tabular-nums'] },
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
  barFill: {
    flex: 1,
    backgroundColor: colors.action,
    backgroundImage: linearGradient(gradients.paid),
    boxShadow: shadow.barPaid,
  },
  unsigned: {
    height: size.homeBar,
    marginTop: spacing.gutter,
    borderRadius: radius.xs,
    borderWidth: borderWidth.pill,
    borderStyle: 'dashed',
    borderColor: colors.unsigned,
  },
});
