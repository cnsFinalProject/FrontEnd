// PeerHeader 모양, 12.18 F5a 2204:50: 342 폭 r22, 받을 #F4F8FF→#E6EEFC + 두께 4 #A9BCE2(갚을 #FFF8F2→#FDEBDD + #E0B98F).
// 안쪽 위 12, 왼쪽 11(이름 알약), 오른쪽 16, 아래 14. 총 금액 Bold 12 → 8 → 이름 줄(118x46, 금액 Black 38 + 「남음」 Bold 13)
// → 17 → 회차 막대(InstallmentBar) → 14 → 작은 알약 30(r15, 테두리 1.5, 칸 좌우 10, Bold 13) + 사이 10 + 「17만원 받았어요」(빌린 사람 「4번 중 2번 냈어요」) Medium 13.
// 이름 알약은 홈 NameSlot 과 같은 모양(흰 85%, 테두리 1.5 #CDD1B8, 이름 원 36). 오늘 갚아요 알약은 #FCEFC2 + 테두리 #E8D49A(F5c b1 2243:2659).

import { StyleSheet } from 'react-native';

import { borderWidth, colors, gradients, linearGradient, radius, shadow, size, spacing, statusPill, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  root: {
    borderRadius: radius.cardLg,
    paddingTop: spacing.md,
    paddingLeft: 11,
    paddingRight: spacing.lg,
    paddingBottom: spacing.base,
  },
  lend: { backgroundColor: colors.lendBg, backgroundImage: linearGradient(gradients.lend), boxShadow: shadow.lendCard },
  repay: { backgroundColor: colors.repayBg, backgroundImage: linearGradient(gradients.repay), boxShadow: shadow.repayCard },
  total: { ...typography.label, marginLeft: 3 },
  totalLend: { color: colors.lend },
  totalRepay: { color: colors.repay },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.m, marginTop: spacing.s },
  namePill: {
    width: size.namePillWidth,
    height: size.namePill,
    borderRadius: radius.pill,
    borderWidth: borderWidth.pill,
    borderColor: colors.line,
    backgroundColor: colors.namePill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s,
    paddingLeft: spacing.xs - borderWidth.pill + 1,
    paddingRight: spacing.md,
  },
  name: { ...typography.value, color: colors.ink, flexShrink: 1 },
  amount: { flex: 1, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'flex-end', gap: 3 },
  // 금액 칸은 「남음」 앞 남은 폭을 다 쓰고 금액을 오른쪽에 붙인다. 모자라면 FitText 가 글자를 줄인다(자르지 않음)
  bigBox: { flex: 1, justifyContent: 'flex-end' },
  big: { ...typography.amount, color: colors.ink, fontVariant: ['tabular-nums'] },
  // 「남음」은 줄지도 꺾이지도 않는다
  unit: { ...typography.unit, color: colors.unit, flexShrink: 0 },
  bars: { marginTop: 17 },
  foot: { flexDirection: 'row', alignItems: 'center', gap: spacing.m, marginTop: spacing.base },
  pill: {
    height: size.smallPill,
    borderRadius: radius.pill,
    borderWidth: borderWidth.pill,
    flexDirection: 'row',
    overflow: 'hidden',
  },
  pillLend: { borderColor: statusPill.lender.repaying.line },
  pillRepay: { borderColor: statusPill.borrower.repaying.line },
  pillToday: { borderColor: colors.stateLine, backgroundColor: colors.dueBadgeSoft },
  // 끝난 약속(들어옴에서 마지막 회차를 받은 뒤). 색은 홈 상태 알약 완납과 같다(두 역할 같은 색)
  pillDone: { borderColor: statusPill.lender.done.line },
  cell: { justifyContent: 'center', paddingHorizontal: spacing.m },
  frontLend: { backgroundColor: statusPill.lender.repaying.front },
  frontRepay: { backgroundColor: statusPill.borrower.repaying.front },
  backLend: { backgroundColor: statusPill.lender.repaying.back },
  backRepay: { backgroundColor: statusPill.borrower.repaying.back },
  frontDone: { backgroundColor: statusPill.lender.done.front },
  pillText: { ...typography.rowPill },
  textLend: { color: statusPill.lender.repaying.frontText },
  textRepay: { color: statusPill.borrower.repaying.frontText },
  textDone: { color: statusPill.lender.done.frontText },
  pillTextToday: { color: colors.dueBadgeText },
  paid: { ...typography.note, color: colors.muted, flexShrink: 1 },
});
