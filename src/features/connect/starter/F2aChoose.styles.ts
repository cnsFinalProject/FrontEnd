// F2aChoose 모양, 피그마 F2a s1 12.10 틀(머리 말풍선은 ui/BubbleHeader, 판 머리줄), 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, layout, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  body: { paddingHorizontal: layout.plateX, paddingTop: spacing.lg },
  note: { ...typography.rowSub, color: colors.muted, textAlign: 'center', marginTop: spacing.xs },
});
