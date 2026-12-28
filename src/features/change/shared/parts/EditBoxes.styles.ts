// 고치는 날짜 칸과 금액 칸 모양(7a, 7f s1, 7o), 피그마 1886:1681, 1990:52. 노랑 테두리 1.5, 높이 46 r12. 주인 진성민(4.6.1, 4.6.13)

import { Platform, StyleSheet, type TextStyle } from 'react-native';

import { borderWidth, colors, radius, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  pieceRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.s, paddingVertical: spacing.md, paddingHorizontal: spacing.base },
  pieceName: { ...typography.scheduleKid, minWidth: size.sumLabel, color: colors.newText },
  pieceWrap: { flexWrap: 'wrap' },
  pieceNameWide: { width: '100%' },
  box: {
    flex: 1,
    minWidth: 0,
    minHeight: size.field,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.m,
    borderRadius: radius.md,
    borderWidth: borderWidth.pill,
    borderColor: colors.newLine,
    backgroundColor: colors.surface,
  },
  boxLocked: { justifyContent: 'flex-end', borderColor: colors.fieldLine, backgroundColor: colors.field },
  /** 7f 미루기의 「지금」 줄 */
  boxStart: { justifyContent: 'flex-start' },
  struck: { textDecorationLine: 'line-through' },
  boxDate: { ...typography.toastTitle, flexShrink: 1, color: colors.ink },
  boxFit: { flex: 1 },
  boxAmountLong: { ...typography.fieldText },
  /** 아래 세모. 글자 「▾」는 글꼴마다 크기가 달라 도형으로 그린다 */
  boxArrow: { width: 0, height: 0, borderLeftWidth: 4.5, borderRightWidth: 4.5, borderTopWidth: 5, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: colors.newText },
  boxAmount: {
    ...typography.scheduleAmount,
    flex: 1,
    minWidth: 0,
    textAlign: 'right',
    color: colors.ink,
    // 웹 브라우저 포커스 테두리는 없앤다(Field 와 같음)
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : null),
  },
  /** 아직 안 채운 새 회차(7o) */
  boxEmpty: { borderWidth: borderWidth.selected, borderColor: colors.due, backgroundColor: colors.dueBg },
  boxEmptyText: { color: colors.faint },
  /** 고쳐야 하는 칸(7o) */
  boxBad: { borderWidth: borderWidth.selected, borderColor: colors.danger, backgroundColor: colors.dangerTileBg },
  boxBadText: { color: colors.danger },
  pressed: { opacity: 0.7 },
  quiet: { color: colors.faint },
});
