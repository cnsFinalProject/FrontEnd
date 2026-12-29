// PeerConfirmCard 모양, 피그마 F2a s4 C3(.yt 금색 면, .c 줄 62, 번호 원 28, 값 Jua 28/24), 비대면은 F2c s2(연파랑 면, 파랑 번호, 역할 알약 28), 주인 진성민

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
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignContent: 'center', columnGap: spacing.md, rowGap: spacing.xxs, minHeight: 62, paddingVertical: spacing.s },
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
  value: { ...typography.peerValue, flexGrow: 1, flexShrink: 1, color: colors.ink, textAlign: 'right' },
  phone: { ...typography.peerPhone, flexGrow: 1, flexShrink: 1, color: colors.ink, textAlign: 'right' },

  cardBlue: { backgroundColor: colors.lendBg, backgroundImage: linearGradient(gradients.nonFace), boxShadow: shadow.nonFaceCard },
  rowBlue: { borderTopColor: colors.lendShade },
  numBlue: { boxShadow: shadow.nonFaceRing },
  numTextBlue: { color: colors.lend },
  grow: { flexGrow: 1 },
  // 큰 글자에서 카드 밖으로 나가지 않게 줄어들고 글이 줄을 바꾼다
  role: {
    flexShrink: 1,
    minHeight: size.numCircle,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    justifyContent: 'center',
    backgroundColor: colors.lend,
    backgroundImage: linearGradient(gradients.idChip),
  },
  roleText: { ...typography.bodyStrong, color: colors.surface },
});
