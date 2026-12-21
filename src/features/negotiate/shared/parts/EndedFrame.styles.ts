// EndedFrame 모양, 피그마 F3c, F3d, F3f(확인 타일 = 흰 타일 안 올리브 체크 칸 + 15 Bold 두 줄, 판 아래 작은 줄 12 + 오른쪽 링크 Bold), 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, gradients, layout, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  body: { paddingHorizontal: layout.plateX, paddingTop: spacing.lg, paddingBottom: spacing.xl, gap: spacing.lg },
  facts: {
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.tile),
    boxShadow: shadow.tile,
    paddingVertical: spacing.xs,
  },
  fact: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: size.touch + 4, paddingHorizontal: spacing.lg },
  check: {
    width: size.badge,
    height: size.badge,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.action,
    boxShadow: shadow.check,
  },
  factText: { ...typography.cardTitle, color: colors.ink },
  foot: { flexDirection: 'row', alignItems: 'center', gap: spacing.s, paddingHorizontal: spacing.xs },
  purge: { ...typography.caption, flex: 1, color: colors.muted },
  spacer: { flex: 1 },
  link: { minHeight: size.touch, justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  linkText: { ...typography.bodyStrong, color: colors.labelStrong },
  actions: { paddingHorizontal: layout.bottomButtonX - layout.plateX },
});
