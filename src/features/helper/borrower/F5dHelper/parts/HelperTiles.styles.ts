// F5d 조각 모양, 12.22 F5d 2444:71. 흰 타일과 파인 줄은 약속 상세(tile.styles)와 같고, 타일 사이 14.
// 이름 알약 118x46(PeerHeader 와 같음), 작은 알약 30(테두리 1.5, 칸 좌우 10, Bold 13), 노란 안내 r16 #FFF8DC(좌우 16, 위 11),
// 말 상자 r16/16/16/6 #F3F4EC 안쪽 14/12 Medium 15 줄 22, 확인 원 22(안 됨 #C9672A + 「!」 Black 14),
// 버튼: 흰 48 r16 Bold 15(「고치기」), 밑줄 없는 글자 버튼 40 Bold 14 #5B6150(둘이면 사이 32).

import { StyleSheet } from 'react-native';

import { borderWidth, colors, fonts, gradients, linearGradient, opacity, radius, shadow, size, spacing, statusPill, typography } from '@/ui/theme';

import { tileBase, wellBase, wellLabel } from '../../../../contract/shared/parts/tile.styles';

/** 파인 줄이 타일 안쪽보다 6 씩 넓다(타일 342, 파인 줄 318) */
const WELL_OUT = -spacing.sm;

export const styles = StyleSheet.create({
  stack: { gap: spacing.base },
  tile: { ...tileBase },
  label: { ...typography.rowPill, color: colors.action },
  note: { ...typography.homeSub, color: colors.action, textAlign: 'center', marginTop: spacing.xxs, paddingHorizontal: spacing.sm },
  noteSmall: { ...typography.note },
  noteMuted: { color: colors.muted },
  noteStrong: { ...typography.ledgerName, color: colors.ink },

  well: { ...wellBase, marginHorizontal: WELL_OUT },
  wellLabel: { ...wellLabel },
  wellValue: { ...typography.ledgerName, color: colors.ink, flexShrink: 1, textAlign: 'right', fontVariant: ['tabular-nums'] },
  wellValueSmall: { ...typography.bodyStrong },

  person: {
    minWidth: size.namePillWidth,
    minHeight: size.namePill,
    flexShrink: 1,
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    borderWidth: borderWidth.pill,
    borderColor: colors.line,
    backgroundColor: colors.namePill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s,
    paddingLeft: spacing.xs - borderWidth.pill + 1,
    paddingRight: spacing.lg,
  },
  personName: { ...typography.value, color: colors.ink, flexShrink: 1 },

  pill: { minHeight: size.smallPill, borderRadius: radius.pill, borderWidth: borderWidth.pill, flexDirection: 'row', overflow: 'hidden', alignSelf: 'flex-start', flexShrink: 0 },
  pillCell: { justifyContent: 'center', paddingHorizontal: spacing.m },
  pillText: { ...typography.rowPill },
  pillOlive: { backgroundColor: colors.soft, borderColor: colors.line },
  pillOliveText: { color: colors.labelStrong },
  pillQuiet: { backgroundColor: colors.badgeQuiet, borderColor: colors.line },
  pillQuietText: { color: colors.muted },
  pillWait: { backgroundColor: colors.dueBadgeSoft, borderColor: colors.stateLine },
  pillWaitText: { color: colors.dueBadgeText },
  pillWaitBack: { backgroundColor: gradients.stateTile[0] },
  pillLack: { backgroundColor: statusPill.borrower.repaying.front, borderColor: statusPill.borrower.repaying.line },
  pillLackText: { color: statusPill.borrower.repaying.frontText },

  notice: { borderRadius: radius.btn, backgroundColor: gradients.stateTile[0], paddingHorizontal: spacing.lg, paddingVertical: 11, gap: spacing.xs },
  noticeQuiet: { backgroundColor: colors.badgeQuiet },
  noticeTitle: { ...typography.bodyStrong, color: colors.dueBadgeText },
  noticeLine: { ...typography.note, color: colors.dueBadgeText },
  noticeQuietTitle: { color: colors.ink },
  noticeQuietLine: { color: colors.muted },

  message: {
    borderRadius: radius.btn,
    borderBottomLeftRadius: 6,
    backgroundColor: colors.badgeQuiet,
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
  },
  messageText: { ...typography.homeSub, fontSize: typography.ledgerName.fontSize, lineHeight: 22, color: colors.ink },

  checkRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.m, minHeight: 22 },
  checkRing: { width: 22, height: 22, borderRadius: radius.pill, borderWidth: borderWidth.selected, borderColor: colors.pinDotLine, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  checkOn: { borderColor: colors.action, backgroundColor: colors.action },
  checkBad: { borderColor: statusPill.borrower.overdue.front, backgroundColor: statusPill.borrower.overdue.front },
  checkBadMark: { fontFamily: fonts.black, fontSize: typography.bodyStrong.fontSize, lineHeight: 18, color: colors.surface },
  checkText: { ...typography.ledgerName, lineHeight: 22, color: colors.ink, flex: 1 },
  checkBadText: { color: statusPill.borrower.overdue.line },

  footer: { gap: spacing.m },
  footerTight: { gap: spacing.s },
  reason: { ...typography.rowPill, color: colors.muted, textAlign: 'center' },
  small: {
    minHeight: 48,
    borderRadius: radius.btn,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.whiteButton),
    boxShadow: shadow.chipWhite,
  },
  smallPressed: { boxShadow: shadow.whiteButton, transform: [{ translateY: 2 }] },
  smallText: { ...typography.buttonAlert, color: colors.ink },
  links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: spacing.dialog },
  link: { minHeight: 40, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', paddingHorizontal: spacing.xs },
  linkText: { ...typography.bodyStrong, color: colors.muted, textAlign: 'center' },
  pressed: { opacity: 0.6 },
  off: { opacity: opacity.faded },
});
