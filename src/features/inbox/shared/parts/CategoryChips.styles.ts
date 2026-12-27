// CategoryChips 모양, 피그마 F9a 2353:86: 높이 34, 좌우 16, 사이 8, 글 Bold 13.
// 켜짐 올리브 그라데 + 흰 글, 꺼짐 흰 그라데 + 두께 3 + 남색 글(F9d 칩과 같은 토큰).

import { StyleSheet } from 'react-native';

import { colors, gradients, linearGradient, radius, shadow, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.s, rowGap: spacing.md },
  chip: {
    minHeight: 34,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.kindOn),
    boxShadow: shadow.kindOn,
  },
  on: { backgroundColor: colors.action, backgroundImage: linearGradient(gradients.action), boxShadow: shadow.choiceOn },
  text: { ...typography.notice, color: colors.ink },
  textOn: { color: colors.surface },
  pressed: { opacity: 0.7 },
});
