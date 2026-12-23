// EndedRecord 모양, 피그마 12.20 F9e s2 2370:472(큰 안내 파인 줄 342 r14 #ECEBE3, 위 13 좌 16, 제목 Bold 15 lh22, 아래 글 Medium 13 lh19),
// 2370:475(기록 타일: 줄 48, 이름 Medium 13 #5B6150, 값 Bold 15 오른쪽, 상대 줄은 이름 원 26 + 이름 + 아이디 Medium 13 #8A8F7C,
// 상태 줄은 알약 24 r12 테두리 1.5 Bold 12). 주인 탁유진

import { StyleSheet } from 'react-native';

import { borderWidth, colors, gradients, linearGradient, radius, shadow, size, spacing, statusPill, typography } from '@/ui/theme';

import { tileBase } from '../../../contract/shared/parts/tile.styles';

export const styles = StyleSheet.create({
  band: { borderRadius: radius.lg, backgroundColor: colors.sunken, boxShadow: shadow.inputInset, paddingTop: 13, paddingBottom: spacing.base, paddingHorizontal: spacing.lg, gap: spacing.xs },
  bandTitle: { ...typography.ledgerName, lineHeight: 22, color: colors.ink },
  bandSub: { ...typography.note, lineHeight: 19, color: colors.muted },
  tile: { ...tileBase, paddingVertical: 0 },
  row: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  label: { ...typography.note, color: colors.muted },
  value: { ...typography.ledgerName, color: colors.ink, textAlign: 'right' },
  peer: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexShrink: 1 },
  face: {
    width: size.checkCircle,
    height: size.checkCircle,
    borderRadius: radius.pill,
    borderWidth: borderWidth.selected,
    borderColor: colors.surface,
    backgroundColor: colors.soft,
    backgroundImage: linearGradient(gradients.avatar),
    alignItems: 'center',
    justifyContent: 'center',
  },
  faceText: { ...typography.avatarXs, color: colors.action },
  loginId: { ...typography.note, color: colors.mutedSoft, flexShrink: 1 },
  pill: { height: 24, borderRadius: radius.md, borderWidth: borderWidth.pill, borderColor: colors.line, paddingHorizontal: spacing.m - borderWidth.pill, justifyContent: 'center' },
  pillDone: { backgroundColor: statusPill.lender.done.front },
  pillQuiet: { backgroundColor: colors.badgeQuiet },
  pillText: { ...typography.label, lineHeight: 14 },
  pillTextDone: { color: statusPill.lender.done.frontText },
  pillTextQuiet: { color: colors.muted },
});
