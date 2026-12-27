// B3Empty 모양, 12.22 F5d b3 2444:1817: 흰 타일 342x150, 「도우미가 챙길 약속이 없어요」 Jua 21, 아래 두 줄 Medium 14 가운데

import { StyleSheet } from 'react-native';

import { colors, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  empty: { alignItems: 'center', justifyContent: 'center', minHeight: 118, gap: spacing.m },
  title: { ...typography.bubble, color: colors.ink, textAlign: 'center' },
  text: { ...typography.homeSub, color: colors.muted, textAlign: 'center' },
});
