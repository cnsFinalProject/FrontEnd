// SettledBand 모양, 12.20 F8d 2349:1213: 342 r20, #F4F8FF→#E6EEFC + 두께 3 #A9BCE2, 안쪽 왼쪽 18 위 16,
// 흰 라벨 26 r13(Bold 12 #1F3A70) → 10 → 제목 Bold 17 #1F3A70 두 줄 → 8 → 아래 줄 Medium 13 #5B6150.

import { StyleSheet } from 'react-native';

import { colors, gradients, linearGradient, radius, shadow, spacing, typography } from '@/ui/theme';

import { TILE_X } from '../../../contract/shared/parts/tile.styles';

export const styles = StyleSheet.create({
  root: {
    borderRadius: radius.card,
    backgroundColor: colors.lendBg,
    backgroundImage: linearGradient(gradients.lend),
    boxShadow: shadow.lendTile,
    paddingHorizontal: TILE_X,
    paddingVertical: spacing.lg,
    gap: spacing.m,
    alignItems: 'flex-start',
  },
  tag: {
    height: 26,
    borderRadius: radius.pill,
    paddingHorizontal: 11,
    justifyContent: 'center',
    backgroundColor: colors.surface,
    boxShadow: shadow.badge,
  },
  tagText: { ...typography.label, color: colors.lend },
  title: { ...typography.rowTitle, color: colors.lend },
  sub: { ...typography.note, color: colors.muted },
});
