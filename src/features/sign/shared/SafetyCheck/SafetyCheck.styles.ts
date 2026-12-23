// SafetyCheck 모양, 피그마 F4a 1848:1650(판 366, 판 사이 11, 링크 알약 171×44 테두리 1.5, 버튼 350), 주인 진성민

import { StyleSheet } from 'react-native';

import { borderWidth, colors, layout, radius, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  band: { marginTop: spacing.base },
  privacy: { ...typography.note, color: colors.muted, paddingHorizontal: layout.screenX, paddingTop: spacing.base, paddingBottom: spacing.xs },
  plate: { paddingHorizontal: layout.plateX, paddingTop: spacing.md },
  rules: { paddingHorizontal: layout.screenX, paddingTop: spacing.lg, gap: spacing.xs },
  rule: { ...typography.note },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s, paddingHorizontal: layout.bottomButtonX, paddingTop: spacing.xl, paddingBottom: spacing.base },
  link: {
    flexBasis: '47%',
    flexGrow: 1,
    minHeight: size.touch,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.base,
    borderRadius: radius.lg,
    borderWidth: borderWidth.pill,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  linkText: { ...typography.bodyStrong, flex: 1, color: colors.ink },
  chevron: { ...typography.chevron, color: colors.mutedSoft },
  pressed: { opacity: 0.6 },
  actions: { paddingHorizontal: layout.bottomButtonX, gap: spacing.m },
  caption: { ...typography.caption, color: colors.muted, textAlign: 'center' },
  facts: { paddingTop: spacing.xl, gap: spacing.lg },
  plateButton: { paddingHorizontal: layout.bottomButtonX - layout.plateX },
  last: { paddingBottom: spacing.xl },
});
