// EmptyTile 모양, 피그마 F9a b2 2353:372, b3: 타일 r20, 위아래 28, 제목 Jua 19, 설명 Regular 13 / 19 가운데(제목에서 8 아래). b2 「전체 보기」는 설명에서 18 아래.

import { StyleSheet } from 'react-native';

import { keepAll } from '@/ui/textWrap';
import { colors, gradients, linearGradient, radius, shadow, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  tile: {
    paddingVertical: spacing.section,
    paddingHorizontal: spacing.gutter,
    alignItems: 'center',
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.tile),
    boxShadow: shadow.tileHome,
  },
  title: { ...typography.bubbleHome, ...keepAll, color: colors.ink, textAlign: 'center' },
  body: { ...typography.noteRegular, ...keepAll, color: colors.muted, textAlign: 'center', marginTop: spacing.s },
  button: { marginTop: 18 },
});
