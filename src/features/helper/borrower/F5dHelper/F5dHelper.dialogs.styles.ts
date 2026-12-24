// 7j, 7k 알림창 본문 모양: Sheet 본문(14 줄 21, #5B6150)과 같고, 강조는 남색 Bold(12.16 7j a1~a7, 7k a2, a6).

import { StyleSheet } from 'react-native';

import { colors, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  body: { ...typography.body, marginTop: spacing.m, color: colors.muted, textAlign: 'center' },
  strong: { ...typography.bodyStrong, color: colors.ink },
});
