// LinkTile 모양, 12.18 F5a 2204:120: 흰 타일, 아이콘 원 40 #F3F4EC → 12 → 제목 Bold 15 + 설명 Medium 13 #5B6150 → 배지.
// 「AI 추천」 표시 #FFF1C2 r12 Bold 12 #5B6150(12.19 F5c 2243:2210).

import { StyleSheet } from 'react-native';

import { colors, radius, size, spacing, typography } from '@/ui/theme';

import { tileBase } from './tile.styles';

export const styles = StyleSheet.create({
  root: { ...tileBase, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  icon: {
    width: size.docIcon,
    height: size.docIcon,
    borderRadius: radius.pill,
    backgroundColor: colors.badgeQuiet,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texts: { flex: 1, gap: spacing.xxs },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { ...typography.ledgerName, color: colors.ink },
  mark: { borderRadius: radius.md, backgroundColor: colors.noticeBg, paddingHorizontal: 9, paddingVertical: spacing.xxs },
  markText: { ...typography.label, color: colors.muted },
  line: { ...typography.note, color: colors.muted },
});
