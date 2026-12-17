// MePlate 모양, 12.10 F10a 판(366 r28 머리 Jua 17 #2B2F22, 머리 위 15 왼쪽 18, 첫 타일 위 52, 타일 사이 8, 아래 16),
// F10b 번호 원 24 #4E5738 + 숫자 Bold 13 흰색, 원과 글 사이 8. 판 면, 두께는 12.15 결 판 토큰. 주인 탁유진

import { StyleSheet } from 'react-native';

import { colors, gradients, layout, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  root: {
    marginHorizontal: layout.plateX,
    paddingTop: spacing.base + 1,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.lg,
    borderRadius: radius.plate,
    backgroundColor: colors.chipOlive,
    backgroundImage: linearGradient(gradients.plate),
    boxShadow: shadow.plate,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.s, paddingHorizontal: spacing.sm, minHeight: size.badge },
  badge: {
    width: size.badge,
    height: size.badge,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.action,
  },
  badgeText: { ...typography.notice, color: colors.surface },
  title: { ...typography.section, color: colors.inkStrong },
  body: { marginTop: spacing.md + 1, gap: spacing.s },
});
