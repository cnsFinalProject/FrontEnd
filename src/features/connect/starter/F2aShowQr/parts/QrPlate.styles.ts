// QrPlate 모양, 피그마 F2a s2 C3(금색 판 + 흰 속판 r16 #F1DE9C 테두리, 노랑 막대 12, Jua 30 시각), 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, gradients, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  card: {
    marginHorizontal: spacing.xxs,
    marginBottom: spacing.s,
    padding: spacing.lg,
    gap: spacing.md,
    borderRadius: radius.cardLg,
    backgroundColor: colors.dueBg,
    backgroundImage: linearGradient(gradients.face),
    boxShadow: shadow.faceCard,
  },
  board: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: size.qrCode + spacing.section * 2,
    paddingVertical: spacing.section,
    borderRadius: radius.btn,
    backgroundColor: colors.surface,
    boxShadow: shadow.qrBoard,
  },
  cover: { width: size.qrCode, height: size.qrCode, alignItems: 'center', justifyContent: 'center', gap: spacing.s, borderRadius: radius.lg, backgroundColor: colors.field },
  coverText: { ...typography.bodyStrong, color: colors.muted, textAlign: 'center' },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  track: { flex: 1, height: size.timeBar, borderRadius: radius.pill, backgroundColor: colors.sunken, boxShadow: shadow.goldTrack, overflow: 'hidden' },
  fill: {
    height: size.timeBar,
    borderRadius: radius.pill,
    backgroundColor: colors.due,
    backgroundImage: linearGradient(gradients.goldBar),
    boxShadow: shadow.goldFill,
  },
  clock: { ...typography.qrClock, minWidth: 64, textAlign: 'right', color: colors.ink, fontVariant: ['tabular-nums'] },
});
