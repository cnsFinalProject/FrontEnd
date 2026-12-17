// ScanFrame 모양, 피그마 F2d s1(금색 판 r22 + 검은 칸 r16 + 노랑 모서리 4 + 가운데 노랑 선, 아래 「네모 안에 QR을 맞춰요」), 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, gradients, linearGradient, radius, shadow, spacing, typography } from '@/ui/theme';

/** 모서리 한 변 길이와 굵기, 칸 안쪽에서 떨어진 거리(피그마 s1 비율) */
const CORNER = 28;
const CORNER_WIDTH = 4;
const CORNER_INSET = '18%';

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
  box: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: radius.btn,
    overflow: 'hidden',
    backgroundColor: colors.dark,
  },
  camera: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  marks: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  corner: { position: 'absolute', width: CORNER, height: CORNER, borderColor: colors.due },
  topLeft: { top: CORNER_INSET, left: CORNER_INSET, borderTopWidth: CORNER_WIDTH, borderLeftWidth: CORNER_WIDTH, borderTopLeftRadius: radius.sm },
  topRight: { top: CORNER_INSET, right: CORNER_INSET, borderTopWidth: CORNER_WIDTH, borderRightWidth: CORNER_WIDTH, borderTopRightRadius: radius.sm },
  bottomLeft: {
    bottom: CORNER_INSET,
    left: CORNER_INSET,
    borderBottomWidth: CORNER_WIDTH,
    borderLeftWidth: CORNER_WIDTH,
    borderBottomLeftRadius: radius.sm,
  },
  bottomRight: {
    bottom: CORNER_INSET,
    right: CORNER_INSET,
    borderBottomWidth: CORNER_WIDTH,
    borderRightWidth: CORNER_WIDTH,
    borderBottomRightRadius: radius.sm,
  },
  line: {
    position: 'absolute',
    top: '50%',
    left: '22%',
    right: '22%',
    height: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.due,
  },
  caption: { ...typography.bodyStrong, color: colors.faceText, textAlign: 'center' },
  denied: { gap: spacing.md, paddingVertical: spacing.gutter, paddingHorizontal: spacing.xs, alignItems: 'stretch' },
  deniedTitle: { ...typography.section, color: colors.ink, textAlign: 'center' },
  deniedBody: { ...typography.body, color: colors.muted, textAlign: 'center' },
});
