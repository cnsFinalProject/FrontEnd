// OkLine 모양: 체크 + Bold 14 초록(F1h 이어서 「똑같아요」와 같은 결), 주인 탁유진

import { StyleSheet } from 'react-native';

import { colors, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.xs },
  text: { ...typography.bodyStrong, color: colors.ok },
});
