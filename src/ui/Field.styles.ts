// Field(입력칸) 모양, 12.15 결 F7a .msg(라벨 13.5 Bold, 면 #F6F7EF + 1.5 #E1E4D3 r14, 글자 수 12.5), 주인 진성민

import { Platform, StyleSheet, type TextStyle } from 'react-native';

import { colors, radius, shadow, size, spacing, typography } from './theme';

export const styles = StyleSheet.create({
  root: { gap: spacing.s },
  label: { ...typography.fieldLabel, color: colors.labelStrong },
  box: {
    minHeight: size.field,
    justifyContent: 'center',
    paddingHorizontal: spacing.base,
    borderRadius: radius.md,
    backgroundColor: colors.field,
    boxShadow: shadow.field,
  },
  // 피그마 F7b s2 「덧붙이는 말」: 안쪽 좌우 16, 위아래 13
  boxMulti: { paddingVertical: spacing.md + 1, paddingHorizontal: spacing.lg, borderRadius: radius.lg, justifyContent: 'flex-start' },
  // 7m s2 「덧붙이는 말」: 안쪽 위아래 14, 칸 최소 50, 글자 수는 칸 아래 4
  boxLarge: { minHeight: 50, paddingVertical: spacing.base },
  // 오른쪽 덧붙임이 있으면 글칸과 한 줄로
  boxRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  boxFocus: { boxShadow: shadow.fieldFocus },
  boxError: { boxShadow: shadow.fieldError },
  boxOff: { opacity: 0.5 },
  input: {
    ...typography.value,
    color: colors.ink,
    padding: 0,
    // 웹 브라우저의 검은 포커스 테두리를 없앤다. 포커스는 칸의 올리브 테두리(boxFocus)로 보인다
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none', wordBreak: 'keep-all' } as unknown as TextStyle) : null),
  },
  // minWidth 0: 웹 input 은 제 기본 폭 아래로 줄지 않아, 오른쪽 버튼이 넓으면(F2b 「찾기」) 칸 밖으로 밀려난다
  inputGrow: { flex: 1, minWidth: 0 },
  inputMulti: { ...typography.fieldText, minHeight: typography.fieldText.lineHeight, textAlignVertical: 'top' },
  inputLarge: { ...typography.noteText, minHeight: typography.noteText.lineHeight },
  foot: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.s },
  footLarge: { marginTop: -spacing.xs },
  help: { ...typography.caption, flex: 1, color: colors.muted },
  error: { ...typography.caption, flex: 1, color: colors.error },
  count: { ...typography.count, marginLeft: 'auto', color: colors.faint },
});
