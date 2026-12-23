// ClosedCard 모양, 피그마 12.20 F9c 2362:80(받을, 파랑), F9e b1 2370:582(갚을, 살구), F9e s2 2370:404(취소, 회색), 주인 탁유진
// 342 폭 r22. 안쪽 위 12, 왼쪽 11(이름 알약), 오른쪽 16, 아래 14. 기간 Bold 12 → 8 → 이름 줄(알약 118x46 + 아이디 Medium 13 #8A8F7C,
// 오른쪽에 금액 Black 38 과 그 아래 「모두 받았어요」 Bold 13) → 13 → 회차 막대(InstallmentBar) → 14 → 작은 알약 30(r15, 테두리 1.5) + 사이 10
// + 겹친 이름 원 26 둘(흰 테두리 2, 18 간격) + 8 + 글 Medium 13 #5B6150. 취소 카드는 막대 없이 높이 146, 금액은 #8A8F7C.
// 알약과 이름 원 모양은 약속 카드(contract/shared/parts/PeerHeader)와 같다.

import { StyleSheet } from 'react-native';

import { borderWidth, colors, gradients, linearGradient, radius, shadow, size, spacing, statusPill, typography } from '@/ui/theme';

/** 겹친 이름 원 지름(피그마 26)과 겹침 간격(93 → 111) */
const FACE = size.checkCircle;
const FACE_STEP = 18;

export const styles = StyleSheet.create({
  root: { borderRadius: radius.cardLg, paddingTop: spacing.md, paddingLeft: 11, paddingRight: spacing.lg, paddingBottom: spacing.base },
  lend: { backgroundColor: colors.lendBg, backgroundImage: linearGradient(gradients.lend), boxShadow: shadow.lendCard },
  repay: { backgroundColor: colors.repayBg, backgroundImage: linearGradient(gradients.repay), boxShadow: shadow.repayCard },
  quiet: { backgroundColor: colors.sunken, backgroundImage: linearGradient([colors.bg, colors.sunken]), boxShadow: shadow.tileHome },
  period: { ...typography.label, marginLeft: 3 },
  periodLend: { color: colors.lend },
  periodRepay: { color: colors.repay },
  periodQuiet: { color: colors.muted },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.s, marginTop: spacing.s, position: 'relative' },
  who: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  namePill: {
    width: size.namePillWidth,
    flexShrink: 0,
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
  loginId: { ...typography.note, color: colors.mutedSoft, flexShrink: 1, minWidth: 0 },
  // 금액 칸은 줄지 않는다. 자리가 모자라면 ClosedCard 가 잰 폭으로 글자 크기만 줄인다
  amountBox: { flexShrink: 0, alignItems: 'flex-end' },
  big: { ...typography.amount, color: colors.ink, fontVariant: ['tabular-nums'] },
  hidden: { opacity: 0 },
  // 금액 원래 폭을 재는 숨긴 글. 크기 0 칸(넘치는 것은 숨김) 안의 넓은 칸에 두어 긴 금액도 줄바꿈 없이 원래 폭으로 재고, 화면 폭은 늘리지 않는다
  measure: { position: 'absolute', left: 0, top: 0, width: 0, height: 0, overflow: 'hidden', opacity: 0 },
  measureRoom: { width: 1000, flexDirection: 'row', alignItems: 'flex-start' },
  measureText: { flexShrink: 0 },
  bigQuiet: { color: colors.mutedSoft },
  doneText: { ...typography.rowPill },
  doneLend: { color: colors.lend },
  doneRepay: { color: colors.repay },
  doneQuiet: { color: colors.muted },
  bars: { marginTop: 13 },
  foot: { flexDirection: 'row', alignItems: 'center', gap: spacing.m, marginTop: spacing.base },
  footQuiet: { marginTop: spacing.m },
  pill: {
    height: size.smallPill,
    borderRadius: radius.pill,
    borderWidth: borderWidth.pill,
    borderColor: statusPill.lender.done.line,
    justifyContent: 'center',
    paddingHorizontal: spacing.m,
  },
  pillDone: { backgroundColor: statusPill.lender.done.front },
  pillQuiet: { backgroundColor: colors.badgeQuiet },
  pillText: { ...typography.rowPill },
  pillTextDone: { color: statusPill.lender.done.frontText },
  pillTextQuiet: { color: colors.muted },
  faces: { flexDirection: 'row', width: FACE + FACE_STEP },
  face: {
    width: FACE,
    height: FACE,
    borderRadius: radius.pill,
    borderWidth: borderWidth.selected,
    borderColor: colors.surface,
    backgroundColor: colors.soft,
    backgroundImage: linearGradient(gradients.avatar),
    alignItems: 'center',
    justifyContent: 'center',
  },
  faceNext: { marginLeft: FACE_STEP - FACE },
  faceText: { ...typography.avatarXs, color: colors.action },
  footText: { ...typography.note, color: colors.muted, flexShrink: 1 },
});
