// MethodCard 모양, 피그마 F2a s1 12.10(금색 면 #FFFDF4→#FBF3D8 + 올리브 2 테두리, 연파랑 면, 칩 52, 단계 원 28), 주인 진성민

import { StyleSheet } from 'react-native';

import { borderWidth, colors, gradients, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  card: {
    borderRadius: radius.cardLg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.md,
    marginTop: spacing.base,
    marginHorizontal: spacing.xxs,
    gap: spacing.base,
  },
  faceOn: { backgroundColor: colors.dueBg, backgroundImage: linearGradient(gradients.face), boxShadow: shadow.faceCard },
  faceOff: { backgroundColor: colors.dueBg, backgroundImage: linearGradient(gradients.face), boxShadow: shadow.faceCardOff },
  nonFaceOn: { backgroundColor: colors.lendBg, backgroundImage: linearGradient(gradients.nonFace), boxShadow: shadow.nonFaceCard },
  nonFaceOff: { backgroundColor: colors.lendBg, backgroundImage: linearGradient(gradients.nonFace), boxShadow: shadow.nonFaceCardOff },
  pressed: { transform: [{ translateY: 2 }] },

  // 왼쪽 위 칩(카드 윗선에 걸침, 살짝 기울임)
  chip: {
    position: 'absolute',
    top: -spacing.base,
    left: spacing.lg,
    width: size.methodChip,
    height: size.methodChip,
    borderRadius: radius.lg,
    borderWidth: 3,
    borderColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-6deg' }],
  },
  chipFace: { backgroundColor: colors.due, backgroundImage: linearGradient(gradients.goldChip), boxShadow: shadow.goldChip },
  chipId: { backgroundColor: colors.lend, backgroundImage: linearGradient(gradients.idChip), boxShadow: shadow.idChip },
  chipText: { ...typography.display, color: colors.ink },
  chipTextId: { color: colors.surface },

  // 오른쪽 위 고른 표시
  mark: { position: 'absolute', top: spacing.lg, right: spacing.lg, width: size.checkCircle, height: size.checkCircle, zIndex: 1 },
  check: {
    width: size.checkCircle,
    height: size.checkCircle,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.action,
    boxShadow: shadow.check,
  },
  ring: { width: size.checkCircle, height: size.checkCircle, borderRadius: radius.pill, backgroundColor: colors.surface, boxShadow: shadow.ringEmpty },
  ringId: { boxShadow: shadow.nonFaceRing },

  title: { ...typography.methodTitle, color: colors.ink, textAlign: 'center' },

  // 단계 3개: 원 3개를 잇는 줄 + 아래 글
  steps: { flexDirection: 'row', alignItems: 'flex-start' },
  line: {
    position: 'absolute',
    top: size.numCircle / 2 - borderWidth.selected / 2,
    left: '16%',
    right: '16%',
    height: borderWidth.selected + 1,
    borderRadius: radius.pill,
    backgroundColor: colors.dueBadgeLine,
  },
  lineId: { backgroundColor: colors.nonFaceLine },
  step: { flex: 1, alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.xxs },
  num: {
    width: size.numCircle,
    height: size.numCircle,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    boxShadow: shadow.goldRing,
  },
  numOn: { backgroundColor: colors.due, backgroundImage: linearGradient(gradients.goldChip), boxShadow: shadow.goldFill },
  numId: { boxShadow: shadow.nonFaceRing },
  numText: { ...typography.bodyStrong, color: colors.faceText },
  numTextId: { color: colors.lend },
  stepText: { ...typography.rowSub, color: colors.muted, textAlign: 'center' },
  stepTextStrong: { ...typography.fieldLabel, color: colors.ink },
});
