// 7n 새 차용증 보기 모양, 피그마 1208 프론트 1993:23, 대체된 판 1993:222. 판과 구역 제목은 F4n 과 같은 값. 주인 진성민(4.6.12)

import { StyleSheet } from 'react-native';

import { borderWidth, colors, gradients, layout, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  /** 판 고르기 칩 */
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.s, paddingHorizontal: spacing.xs, paddingBottom: spacing.base },
  chip: { minHeight: size.touch, justifyContent: 'center', paddingHorizontal: spacing.lg, borderRadius: radius.lg, borderWidth: borderWidth.pill, borderColor: colors.line, backgroundColor: colors.surface },
  chipOn: { borderColor: colors.action, backgroundColor: colors.action, backgroundImage: linearGradient(gradients.action), boxShadow: shadow.badge },
  chipText: { ...typography.toastTitle, color: colors.ink },
  chipTextOn: { color: colors.surface },
  pressed: { opacity: 0.7 },
  /** 대체된 판의 띠. 화면 폭 전체 */
  band: {
    minHeight: size.field,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.m,
    marginHorizontal: -layout.plateX,
    marginBottom: spacing.lg,
    paddingVertical: spacing.s,
    paddingHorizontal: layout.bandX,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.lineSoft,
    backgroundColor: colors.sunken,
  },
  bandText: { ...typography.bodyStrong, flex: 1, color: colors.muted },
  /** 고른 판을 다시 읽는 자리 */
  reading: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.section },
  readingText: { ...typography.body, color: colors.muted, textAlign: 'center' },
});
