// ContextBand(맥락 띠) 모양, 결 규칙 2절(폭 전체 #F6F7EF, 위아래 1px #E6E8DA, 이름 원 44 + 16 Bold + 13 Medium + 테두리 태그), 주인 진성민

import { StyleSheet } from 'react-native';

import { borderWidth, colors, layout, radius, spacing, typography } from './theme';

export const styles = StyleSheet.create({
  root: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: layout.bandX,
    backgroundColor: colors.field,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.bandLine,
  },
  text: { flex: 1, minWidth: 0 },
  name: { ...typography.value, color: colors.ink },
  line: { ...typography.note, color: colors.muted },
  tag: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.m,
    borderRadius: radius.md,
    borderWidth: borderWidth.pill,
    borderColor: colors.line,
  },
  tagText: { ...typography.label, color: colors.action },
});
