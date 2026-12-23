// SignSteps 모양, 피그마 F4c s5 1859:2032(머리 Jua 22, 지금 할 줄 테두리 2), s3 1859:2068, s4 1859:2089, 주인 진성민

import { StyleSheet } from 'react-native';

import { borderWidth, colors, layout, radius, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  heading: { ...typography.display, color: colors.ink, paddingHorizontal: layout.screenX, paddingTop: spacing.xl, paddingBottom: spacing.base },
  current: { borderRadius: radius.card + borderWidth.selected, borderWidth: borderWidth.selected, borderColor: colors.inkStrong, margin: -borderWidth.selected },
  note: { ...typography.note, color: colors.muted, paddingHorizontal: spacing.sm },
  bubble: { paddingHorizontal: layout.screenX, paddingTop: spacing.lg },
  plate: { paddingHorizontal: layout.plateX },
});
