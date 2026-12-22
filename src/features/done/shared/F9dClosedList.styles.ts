// F9dClosedList 모양, 피그마 12.20 F9d 2366:52(긴 화면 2366:55), 주인 탁유진
// 판 1 안: 「상대 아이디로 찾기」 Bold 13 #5B6150 → 입력칸(찾기 버튼 53x36 r11 올리브, Do Hyeon 16) → 12 → 기간 줄 342x48 r16 흰 버튼 면
// (「기간」 Bold 13 #5B6150 + 값 Bold 15 + 「›」 Medium 22 #8A8F7C) → 14 → 상태 칩 34 r999(켜짐 올리브 + 흰 글, 꺼짐 흰 면 + 남색 글, Bold 13, 사이 8)
// → 18 → 해 「2027년」 Bold 13 #5B6150(왼쪽 6) → 10 → 해마다 흰 타일, 줄 84(이름 원 36, 이름 Bold 16 + 아이디 Medium 13 #8A8F7C,
// 상태 알약 24 + 끝난 날 Medium 13 #5B6150, 금액 타일 80x52 r14: 라벨 Bold 11, 금액 Black 19 ls-0.5, 「›」).
// 판 2 「기간 고르기」: 기간 칩 → 시작 날짜 ~ 끝 날짜 칸 둘 → 「끝난 날 기준으로 걸러요」 Medium 13.

import { StyleSheet } from 'react-native';

import { borderWidth, colors, fonts, gradients, linearGradient, opacity, radius, shadow, size, spacing, statusPill, typography } from '@/ui/theme';

/** 「찾기」 버튼 폭(피그마 53) */
const FIND_WIDTH = 53;

export const styles = StyleSheet.create({
  label: { ...typography.notice, color: colors.muted, paddingHorizontal: 4 },
  fieldRight: { flexDirection: 'row', alignItems: 'center' },
  clear: { width: size.touch, height: size.touch, alignItems: 'center', justifyContent: 'center' },
  clearMark: {
    width: size.avatarXs,
    height: size.avatarXs,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.dotEmpty,
  },
  find: { minWidth: FIND_WIDTH, minHeight: size.touch, alignItems: 'stretch', justifyContent: 'center' },
  findFace: {
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.action,
    backgroundImage: linearGradient(gradients.action),
    boxShadow: shadow.choiceOn,
  },
  findText: { fontFamily: fonts.doHyeon, fontSize: 16, color: colors.surface },
  pressed: { opacity: 0.7 },
  period: {
    minHeight: 48,
    borderRadius: radius.btn,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    paddingLeft: spacing.lg,
    paddingRight: spacing.lg,
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.whiteButton),
    boxShadow: shadow.whiteButtonLg,
  },
  periodLabel: { ...typography.notice, color: colors.muted },
  periodValue: { ...typography.ledgerName, color: colors.ink, flex: 1 },
  chevron: { fontFamily: fonts.medium, fontSize: 22, lineHeight: 26, color: colors.mutedSoft },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s },
  chip: {
    minHeight: 34,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.whiteButton),
    boxShadow: shadow.kindOn,
  },
  chipOn: { backgroundColor: colors.action, backgroundImage: linearGradient(gradients.action), boxShadow: shadow.choiceOn },
  chipText: { ...typography.notice, color: colors.ink },
  chipTextOn: { color: colors.surface },
  year: { ...typography.notice, color: colors.muted, marginLeft: 6, marginTop: 6 },
  tile: {
    marginTop: spacing.m,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.tile),
    boxShadow: shadow.tileHome,
    paddingHorizontal: spacing.lg,
  },
  row: { minHeight: 84, flexDirection: 'row', alignItems: 'center', gap: spacing.m },
  rowPressed: { opacity: 0.7 },
  // 좁은 화면에서 글이 금액 타일 밑으로 들어가지 않게(minWidth 0), 끝난 날은 자리가 모자라면 알약 아래 줄로 내려간다
  rowTexts: { flex: 1, minWidth: 0, gap: spacing.s },
  nameLine: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm, minWidth: 0 },
  // 긴 이름과 아이디는 「…」로 준다(아이디가 먼저 줄고, 그래도 모자라면 이름). 금액 타일은 줄지 않는다
  // 이름은 제 폭을 먼저 쓰고(이름만으로 넘칠 때만 「…」), 아이디는 남은 자리만 쓴다(폭 0 에서 시작해 늘어남). 좁으면 아이디가 먼저 다 비킨다
  name: { ...typography.value, lineHeight: 19, color: colors.ink, flexShrink: 1, minWidth: 0 },
  loginId: { ...typography.note, color: colors.mutedSoft, flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0 },
  stateLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.s, rowGap: spacing.xs },
  pill: { flexShrink: 0, height: 24, borderRadius: radius.md, borderWidth: borderWidth.pill, borderColor: colors.line, paddingHorizontal: spacing.m - borderWidth.pill, justifyContent: 'center' },
  pillDone: { backgroundColor: statusPill.lender.done.front },
  pillQuiet: { backgroundColor: colors.badgeQuiet },
  pillText: { ...typography.label, lineHeight: 14 },
  pillTextDone: { color: statusPill.lender.done.frontText },
  pillTextQuiet: { color: colors.muted },
  endDate: { ...typography.note, color: colors.muted, flexShrink: 0 },
  amountTile: { width: 80, flexShrink: 0, minHeight: 52, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center', gap: 1, paddingHorizontal: spacing.xs },
  amountBox: { alignSelf: 'stretch', justifyContent: 'center' },
  amountLend: { backgroundColor: colors.lendBg, backgroundImage: linearGradient(gradients.lend), boxShadow: shadow.lendTile },
  amountRepay: { backgroundColor: colors.repayBg, backgroundImage: linearGradient(gradients.repay), boxShadow: shadow.repayTile },
  amountNone: { backgroundColor: colors.sunken, boxShadow: shadow.barInset },
  amountLabel: { fontFamily: fonts.bold, fontSize: 11, lineHeight: 13 },
  amountLabelLend: { color: colors.lend },
  amountLabelRepay: { color: colors.repay },
  amountLabelNone: { color: colors.muted },
  amount: { fontFamily: fonts.black, fontSize: 19, lineHeight: 23, letterSpacing: -0.5, color: colors.ink },
  amountMuted: { color: colors.mutedSoft },
  listLoading: { minHeight: 84, alignItems: 'center', justifyContent: 'center' },
  changing: { alignItems: 'center', paddingVertical: spacing.xs },
  faded: { opacity: opacity.faded },
  hint: { ...typography.note, color: colors.muted, textAlign: 'center', marginTop: spacing.xs },
  dateRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.s },
  dateField: { flex: 1, gap: spacing.s },
  tilde: { ...typography.value, color: colors.muted, marginTop: 40 },
  basis: { ...typography.note, color: colors.muted, paddingHorizontal: 4 },
  error: { ...typography.notice, color: colors.danger, paddingHorizontal: 4 },
  footer: { gap: spacing.m },
  reason: { ...typography.rowPill, color: colors.muted, textAlign: 'center' },
});
