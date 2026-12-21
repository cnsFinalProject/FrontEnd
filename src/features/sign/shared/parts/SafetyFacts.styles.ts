// SafetyFacts 모양, 피그마 F4a s5 판 아래 한 줄 1848:1765, 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  note: { ...typography.note, color: colors.muted, paddingHorizontal: spacing.sm },
});
