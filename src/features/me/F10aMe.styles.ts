// F10aMe 모양, 12.10 F10a 1649:34 (상태바 아래 기준): 머리 「내 정보」 Jua 21(피그마 20) 왼쪽 24, 높이 56,
// 수달 168x154 왼쪽 45 + 말풍선 134x88(Jua 21, 오른쪽 33) 위를 맞춤, 수달 아래에 프로필 카드가 바로 붙는다.
// 판 사이 16~18, 프로필 카드와 첫 판 사이 24, 로그아웃(흰 버튼 342) 위 27, 「회원 탈퇴」 Medium 14 #8A8F7A 높이 44.

import { StyleSheet } from 'react-native';

import { bubbleCorners, colors, gradients, layout, linearGradient, shadow, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  title: {
    ...typography.title,
    color: colors.ink,
    paddingHorizontal: layout.screenX,
    paddingTop: spacing.base + 1,
    minHeight: layout.header,
  },
  hero: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'center', gap: spacing.m },
  bubble: {
    marginTop: -spacing.xxs,
    paddingVertical: spacing.lg + 2,
    paddingHorizontal: spacing.xl + 2,
    ...bubbleCorners,
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.bubble),
    boxShadow: shadow.bubble,
  },
  bubbleText: { ...typography.bubble, color: colors.ink },
  plates: { marginTop: spacing.gutter, gap: spacing.lg + 1 },
  bottom: { marginTop: spacing.gutter + 3, paddingHorizontal: layout.screenX, gap: spacing.sm },
  withdraw: { minHeight: size.touch, alignItems: 'center', justifyContent: 'center' },
  withdrawLabel: { ...typography.homeSub, color: colors.mutedSoft },
  pressed: { opacity: 0.7 },
});
