// StateTile 모양, 12.18 F5a 2204:541: 342 폭 r20, #FFF8DC→#FCEFC2 + 두께 3 #E8D49A(shadow.stateTile), 안쪽 왼쪽 18, 위 16.
// 흰 라벨 26 r13(Bold 12 #6B4E00) → 10 → 제목 Bold 17 #6B4E00 → 6 → 둘째 줄 Medium 14 #6B4E00 → 8 → 셋째 줄 Medium 13 #8A6A1C.

import { StyleSheet } from 'react-native';

import { colors, gradients, linearGradient, radius, shadow, spacing, typography } from '@/ui/theme';

import { TILE_X } from './tile.styles';

export const styles = StyleSheet.create({
  root: {
    borderRadius: radius.card,
    backgroundColor: colors.dueBadgeSoft,
    backgroundImage: linearGradient(gradients.stateTile),
    boxShadow: shadow.stateTile,
    paddingHorizontal: TILE_X,
    paddingVertical: spacing.lg,
    gap: spacing.m,
  },
  // 좁은 화면에 글자까지 크면 배지가 라벨 아래 줄로 내려가 겹치지 않는다(LinkTile 과 같게)
  top: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.s },
  tag: {
    height: 26,
    borderRadius: radius.pill,
    paddingHorizontal: 11,
    justifyContent: 'center',
    backgroundColor: colors.surface,
    boxShadow: shadow.badge,
  },
  tagText: { ...typography.label, color: colors.dueBadgeText },
  title: { ...typography.rowTitle, color: colors.dueBadgeText },
  body: { ...typography.homeSub, color: colors.dueBadgeText, marginTop: spacing.sm },
  note: { ...typography.note, color: colors.stateSub, marginTop: spacing.s },
});
