// F4fSendMoney 모양, 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, layout, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  bubble: { paddingHorizontal: layout.screenX, paddingTop: spacing.lg },
  plate: { paddingHorizontal: layout.plateX },
  actions: { paddingHorizontal: layout.bottomButtonX, paddingTop: spacing.xl, gap: spacing.md, alignItems: 'stretch' },
  why: { ...typography.rowSub, color: colors.muted, textAlign: 'center' },
  arrived: { alignItems: 'center', paddingHorizontal: layout.screenX, paddingTop: spacing.gutter, paddingBottom: spacing.xl, gap: spacing.s },
  arrivedTitle: { ...typography.headline, color: colors.ink, textAlign: 'center' },
});
