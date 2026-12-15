// Choice(고르기 칩) 모양, 12.15 결 F7b .chips2(2열, 높이 46 r14, 면 #F6F7EF + 1.5 #E1E4D3, 고른 칩은 주 버튼 그라데 + 흰 체크), 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, gradients, linearGradient, radius, shadow, size, spacing, typography } from './theme';

export const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s },
  cell2: { flexBasis: '47%', flexGrow: 1 },
  cell1: { flexBasis: '100%' },
  chip: {
    height: size.choice,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.field,
    boxShadow: shadow.choice,
  },
  chipOn: {
    backgroundColor: colors.action,
    backgroundImage: linearGradient(gradients.action),
    boxShadow: shadow.choiceOn,
  },
  chipOff: { opacity: 0.5 },
  label: { ...typography.toastTitle, color: colors.labelStrong },
  labelOn: { color: colors.surface },
});
