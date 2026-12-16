// PinDots 모양, 12.10 F1d 1681:86, F1i 1649:1076 ~ 1649:1090. 주인 진성민
// 점 22 사이 20, 찬 점 올리브, 빈 점 흰 면 + 테두리 2. 나눔 줄은 점 아래 20, 막대는 줄 아래 16, 글은 막대 아래 8.
// 틀린 칸 빨강은 피그마 F1i 「틀린 횟수 2/5」 조각(1649:1341)의 칸 빨강 #B8382A.

import { StyleSheet } from 'react-native';

import { borderWidth, colors, radius, shadow, size, spacing, typography } from './theme';

export const styles = StyleSheet.create({
  root: { alignItems: 'center' },
  dots: { flexDirection: 'row', gap: spacing.xl },
  dot: { width: size.pinDot, height: size.pinDot, borderRadius: size.pinDot / 2 },
  dotOn: { backgroundColor: colors.action },
  dotOff: { backgroundColor: colors.surface, borderWidth: borderWidth.selected, borderColor: colors.pinDotLine },
  divider: { alignSelf: 'stretch', height: 1, marginTop: spacing.xl, backgroundColor: colors.pinDivider },
  bar: { flexDirection: 'row', gap: spacing.xs, marginTop: spacing.lg },
  cell: { width: size.triesCellWidth, height: size.triesCellHeight, borderRadius: radius.xs },
  cellOn: { backgroundColor: colors.danger },
  cellOff: { backgroundColor: colors.disabled, boxShadow: shadow.triesCell },
  triesText: { ...typography.note, color: colors.muted, marginTop: spacing.s, textAlign: 'center' },
  triesTextWarn: { color: colors.danger },
});
