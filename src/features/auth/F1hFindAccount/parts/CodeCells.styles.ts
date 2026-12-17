// 인증번호 6칸 모양 (12.10 F1h s1), 주인 탁유진

import { Platform, StyleSheet, type TextStyle } from 'react-native';

import { borderWidth, colors, radius, shadow, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  root: { position: 'relative' },
  row: { flexDirection: 'row', gap: spacing.s },
  cell: {
    flex: 1,
    height: size.codeCell,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.lg,
    borderWidth: borderWidth.pill,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    boxShadow: shadow.inputInset,
  },
  cellFilled: { borderColor: colors.action },
  cellCurrent: { borderWidth: borderWidth.selected, borderColor: colors.due, boxShadow: shadow.dueRing },
  digit: { ...typography.pinKey, color: colors.ink, fontVariant: ['tabular-nums'] },
  caret: { width: 2, height: size.icon, backgroundColor: colors.due },
  // 칸 전체를 덮는 투명 입력칸(누르면 키보드)
  input: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    opacity: 0,
    color: colors.surface,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none', cursor: 'text' } as unknown as TextStyle) : null),
  },
});
