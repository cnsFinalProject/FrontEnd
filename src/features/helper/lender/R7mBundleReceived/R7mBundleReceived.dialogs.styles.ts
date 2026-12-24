// 7m 알림창 본문 모양: 줄마다 14 줄 21 가운데, 보통은 Regular #5B6150, 강조는 Medium #101B38(12.16 1971:1327, 1971:1328).

import { StyleSheet } from 'react-native';

import { colors, fonts, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  body: { marginTop: spacing.m },
  line: { ...typography.body, color: colors.muted, textAlign: 'center' },
  strong: { fontFamily: fonts.medium, color: colors.ink },
});
