// F1h s1, F1b s4 본인인증 판 모양, 주인 탁유진
// 흰 타일은 F1b s3 안내 판(SignupParts.styles tile)과 같은 면과 두께.

import { StyleSheet } from 'react-native';

import { colors, gradients, linearGradient, radius, shadow, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  testNote: { ...typography.notice, color: colors.dueText, paddingHorizontal: spacing.sm },
  tile: {
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.cardLg,
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.tile),
    boxShadow: shadow.tile,
  },
  line: { ...typography.value, color: colors.ink, textAlign: 'center' },
});
