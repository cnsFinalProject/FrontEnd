// 협상 판 모양: 기다림 타일(금색 카드, F2a s5 와 같은 결), 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, gradients, linearGradient, radius, shadow, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  section: { gap: spacing.lg },
  wait: {
    alignItems: 'center',
    gap: spacing.s,
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.cardLg,
    backgroundColor: colors.dueBg,
    backgroundImage: linearGradient(gradients.face),
    boxShadow: shadow.profileCard,
  },
  waitBig: { ...typography.headline, color: colors.ink, textAlign: 'center' },
  waitNote: { ...typography.note, color: colors.muted, textAlign: 'center' },
});
