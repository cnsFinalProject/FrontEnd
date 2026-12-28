// F4iWaitMoney 모양(F4f 와 같은 여백), 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, layout, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  bubble: { paddingHorizontal: layout.screenX, paddingTop: spacing.lg },
  heading: { ...typography.headline, color: colors.ink, paddingHorizontal: layout.screenX, paddingTop: spacing.gutter, paddingBottom: spacing.lg },
  plate: { paddingHorizontal: layout.plateX },
  actions: { paddingHorizontal: layout.bottomButtonX, paddingTop: spacing.xl, gap: spacing.md, alignItems: 'stretch' },
  why: { ...typography.rowSub, color: colors.muted, textAlign: 'center' },
  stale: { paddingHorizontal: layout.bottomButtonX, paddingTop: spacing.lg, alignItems: 'center' },
});
