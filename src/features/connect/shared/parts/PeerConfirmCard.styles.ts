// PeerConfirmCard 모양, 피그마 F2a s4 C3(.yt 금색 면, .c 줄 62, 번호 원 28, 값 Jua 28/24), 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, gradients, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  card: {
    marginHorizontal: spacing.xxs,
    marginBottom: spacing.s,
    paddingVertical: spacing.s,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.cardLg,
    backgroundColor: colors.dueBg,
    backgroundImage: linearGradient(gradients.face),
    boxShadow: shadow.faceCard,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 62 },
  rowDivided: { borderTopWidth: 1.5, borderTopColor: colors.faceDivider },
  num: {
    width: size.numCircle,
    height: size.numCircle,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    boxShadow: shadow.goldRing,
  },
  numText: { ...typography.label, color: colors.faceText },
  label: { ...typography.bodyStrong, color: colors.muted },
  value: { ...typography.peerValue, flex: 1, color: colors.ink, textAlign: 'right' },
  phone: { ...typography.peerPhone, flex: 1, color: colors.ink, textAlign: 'right' },
});
