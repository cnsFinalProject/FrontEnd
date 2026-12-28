// InstallmentList(회차 목록 칸) 모양, 12.15 결 F7a 최종 목록(.ul .tile.u .sr .kid), F7c 거절된 안, 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, gradients, linearGradient, radius, shadow, size, spacing, typography } from './theme';

export const styles = StyleSheet.create({
  list: { gap: spacing.s },
  tile: {
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.tile),
    boxShadow: shadow.tile,
    paddingBottom: spacing.xxs,
  },
  tileChange: { backgroundColor: colors.changeBottom, backgroundImage: linearGradient(gradients.change), boxShadow: shadow.change },
  tileKeep: { backgroundColor: colors.keepBg, backgroundImage: linearGradient([colors.keepBg, colors.keepBg]), boxShadow: shadow.keep },

  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.m, paddingVertical: spacing.md + 1, paddingHorizontal: spacing.lg },
  rowHasKids: { paddingBottom: spacing.sm },
  left: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.m },
  // 배지는 이름과 날짜 묶음 오른쪽, 세로 가운데(피그마 F7a s2, F7c)
  nameCol: { flexShrink: 1 },
  name: { ...typography.scheduleName, color: colors.ink },
  // 7m 받은 일정: 이름 Bold 15, 지운 금액 Bold 14, 「그대로예요」 Bold 14 #7A806C (1971:97, 1971:103, 1971:127)
  nameSmall: { ...typography.toastTitle },
  nameChange: { color: colors.repay },
  date: { ...typography.note, color: colors.dateText },
  oldDate: { color: colors.faint, textDecorationLine: 'line-through' },
  amount: { ...typography.scheduleAmount, color: colors.ink },
  strike: { ...typography.toastTitle, color: colors.faint, textDecorationLine: 'line-through' },
  strikeSmall: { ...typography.bodyStrong },
  sameLabel: { ...typography.bodyStrong, color: colors.dateText },
  paidText: { color: colors.faint },
  // 낸(받은) 회차: 금액 자리에 꼬리표 없는 회색 글자 (F7a .sr.paid .a 14 Bold #A3A792)
  paidLabel: { ...typography.bodyStrong, color: colors.faint },

  kid: { flexDirection: 'row', alignItems: 'center', gap: spacing.m, paddingVertical: spacing.sm + 1, paddingLeft: size.kidX, paddingRight: spacing.lg },
  kidName: { ...typography.scheduleKid, color: colors.newText },
  kidNameRejected: { color: colors.mutedSoft },
  kidAmount: { ...typography.scheduleKidAmount, color: colors.ink },
  kidAmountRejected: { ...typography.toastTitle, color: colors.faint, textDecorationLine: 'line-through' },
  kidLeft: { flex: 1, minWidth: 0 },
  // 줄기: 위에서 내려와 오른쪽으로 꺾이는 ㄴ 자(.kid:before), 다음 회차가 있으면 아래로 이어짐(.kid.mid:after)
  stem: {
    position: 'absolute',
    left: size.stemX,
    top: -spacing.xxs,
    bottom: '50%',
    width: size.stemWidth,
    borderLeftWidth: size.stemLine,
    borderBottomWidth: size.stemLine,
    borderBottomLeftRadius: spacing.s,
    borderColor: colors.newStem,
  },
  stemDown: { position: 'absolute', left: size.stemX, top: '50%', bottom: -spacing.xxs, borderLeftWidth: size.stemLine, borderColor: colors.newStem },
  stemRejected: { borderColor: colors.line },

  badge: { paddingVertical: spacing.xxs + 1, paddingHorizontal: spacing.s + 1, borderRadius: radius.badge },
  badgeText: { ...typography.badge },
  badge_split: { backgroundColor: colors.newBg },
  badgeText_split: { color: colors.newText },
  badge_rejected: { backgroundColor: colors.rejectBg, boxShadow: shadow.rejectBadge },
  badgeText_rejected: { color: colors.muted },
  badge_change: { backgroundColor: colors.changeBadgeBg, boxShadow: shadow.changeBadge },
  badgeText_change: { color: colors.repay },
});
