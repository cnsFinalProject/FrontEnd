// Card(흰 타일) 모양, 12.15 결 타일(r20, 흰 그라데, 두께 4, 테두리 없음), 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, gradients, linearGradient, radius, shadow, spacing } from './theme';

export const styles = StyleSheet.create({
  root: {
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.tile),
    boxShadow: shadow.tile,
  },
  padded: { padding: spacing.lg },
  divider: { height: 1, backgroundColor: colors.lineSoft },
});
