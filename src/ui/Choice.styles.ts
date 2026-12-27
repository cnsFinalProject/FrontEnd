// Choice(고르기 칩) 모양, 12.15 결 F7b .chips2(2열, 높이 46 r14, 면 #F6F7EF + 1.5 #E1E4D3, 고른 칩은 주 버튼 그라데 + 흰 체크), 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, gradients, linearGradient, radius, shadow, size, spacing, typography } from './theme';

export const styles = StyleSheet.create({
  root: { gap: spacing.md },
  // 흰 타일 안 머리: 제목 왼쪽, 안내 오른쪽 (F7b .rs .h)
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: spacing.s },
  title: { ...typography.cardTitle, color: colors.ink },
  hint: { ...typography.note, color: colors.muted },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s },
  cell2: { flexBasis: '47%', flexGrow: 1 },
  cell1: { flexBasis: '100%' },
  chip: {
    // 글이 두 줄이 되면(좁은 화면, 큰 글자) 칩이 커지고, 옆 칩도 같은 높이가 된다
    minHeight: size.choice,
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xxs,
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
  label: { ...typography.toastTitle, flexShrink: 1, textAlign: 'center', color: colors.labelStrong },
  labelOn: { color: colors.surface },
});
