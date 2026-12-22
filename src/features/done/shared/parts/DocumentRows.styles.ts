// DocumentRows 모양, 피그마 12.20 F9e 2370:338(문서 네 개), F9c 2362:652(문서 두 개, 접힌 모양). 주인 탁유진
// 흰 타일 342 r20, 줄 76(설명이 있으면 94): 아이콘 원 40 #F3F4EC → 12 → 제목 Bold 15(+ 작은 알약 24 r12 테두리 1.5 Bold 12)
// + 번호 Medium 13 #5B6150 + 설명 Medium 13 → 배지 「보기 ›」. 줄 사이 점선. 아래 한 줄 Medium 12 #5B6150(「도윤님과 같은 문서예요」).

import { StyleSheet } from 'react-native';

import { borderWidth, colors, fonts, radius, size, spacing, statusPill, typography } from '@/ui/theme';

import { tileBase } from '../../../contract/shared/parts/tile.styles';

export const styles = StyleSheet.create({
  root: { ...tileBase, paddingVertical: 0 },
  row: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.lg },
  icon: {
    width: size.docIcon,
    height: size.docIcon,
    borderRadius: radius.pill,
    backgroundColor: colors.badgeQuiet,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texts: { flex: 1, gap: spacing.xxs },
  titleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.s },
  title: { ...typography.ledgerName, color: colors.ink },
  line: { ...typography.note, color: colors.muted },
  pill: { height: 24, borderRadius: radius.md, borderWidth: borderWidth.pill, borderColor: colors.line, paddingHorizontal: spacing.m - borderWidth.pill, justifyContent: 'center' },
  pillDone: { backgroundColor: statusPill.lender.done.front },
  pillQuiet: { backgroundColor: colors.badgeQuiet },
  pillText: { ...typography.label, lineHeight: 14 },
  pillTextDone: { color: statusPill.lender.done.frontText },
  pillTextQuiet: { color: colors.muted },
  // 여는 중 「보기 ›」 자리(배지와 같은 크기 28 x 58)
  busy: { height: size.smallBadge, minWidth: 58, borderRadius: radius.pill, backgroundColor: colors.soft, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  foot: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 18, color: colors.muted, paddingBottom: spacing.base, marginTop: -spacing.s },
});
