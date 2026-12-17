// AccountChip 모양, 12.10 F1i 칩 내 주계좌 1649:1066(연한 올리브 #E3E7D2, 글 #3F4730), 칩 하린님 주계좌 1649:1069(올리브 #4E5738, 흰 글).
// 높이 29 = 글 14 Bold(줄 17) + 위아래 6, 좌우 12, 알약. 테두리 없음. 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, radius, spacing, typography } from './theme';

export const styles = StyleSheet.create({
  chip: {
    alignSelf: 'flex-start',
    flexShrink: 1,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
  },
  chipLight: { backgroundColor: colors.chipOlive },
  chipDark: { backgroundColor: colors.action },
  label: { ...typography.chip },
  labelLight: { color: colors.labelStrong },
  labelDark: { color: colors.surface },
});
