// EmptyTile 모양, 피그마 F9a s2 2353:182: 수달 140x135 의 아래 31 을 타일이 덮는다. 타일 r20, 제목 Jua 19(위 26), 설명 Regular 13 / 19 가운데(제목에서 8 아래).
// 수달이 없는 빈 타일(b2, b3, F9b b1)은 위아래 28~30. b2 「전체 보기」는 설명에서 18 아래.

import { StyleSheet } from 'react-native';

import { keepAll } from '@/ui/textWrap';
import { colors, gradients, linearGradient, radius, shadow, spacing, typography } from '@/ui/theme';

const OTTER_OVERLAP = 31;

export const styles = StyleSheet.create({
  otter: { alignItems: 'center', marginBottom: -OTTER_OVERLAP },
  tile: {
    paddingVertical: spacing.section,
    paddingHorizontal: spacing.gutter,
    alignItems: 'center',
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.tile),
    boxShadow: shadow.tileHome,
  },
  tileOtter: { paddingVertical: 25 },
  title: { ...typography.bubbleHome, ...keepAll, color: colors.ink, textAlign: 'center' },
  body: { ...typography.noteRegular, ...keepAll, color: colors.muted, textAlign: 'center', marginTop: spacing.s },
  button: { marginTop: 18 },
});
