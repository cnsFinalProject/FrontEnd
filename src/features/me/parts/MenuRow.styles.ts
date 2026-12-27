// MenuRow 모양, 12.10 F10a 줄 타일(342x60 r18 흰 그라데, 아이콘 원 38 왼쪽 14 + 제목 사이 12, 오른쪽 여백 14),
// 제목 Bold 16 #101B38, 오른쪽 글 Medium 14 #5B6150, 큰 값 Do Hyeon 26, 「›」 #8A8F7A. 타일 두께는 12.15 결 토큰. 주인 탁유진

import { StyleSheet } from 'react-native';

import { colors, gradients, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  root: {
    minHeight: size.menuRow,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingLeft: spacing.base,
    paddingRight: spacing.lg,
    paddingVertical: spacing.s,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.tile),
    boxShadow: shadow.tile,
  },
  // 글 자리와 스위치를 따로 누르는 줄: 글 자리가 줄 높이와 왼쪽 여백까지 다 받는다
  split: { paddingLeft: 0, paddingVertical: 0 },
  lead: {
    flex: 1,
    minHeight: size.menuRow,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingLeft: spacing.base,
    paddingVertical: spacing.s,
  },
  pressed: { opacity: 0.7 },
  icon: {
    width: size.menuIcon,
    height: size.menuIcon,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.soft,
    backgroundImage: linearGradient(gradients.iconChip),
  },
  title: { ...typography.value, flex: 1, color: colors.ink },
  value: { ...typography.homeSub, color: colors.muted },
  count: { ...typography.menuCount, color: colors.ink },
  chevron: { ...typography.chevron, color: colors.mutedSoft },
});
