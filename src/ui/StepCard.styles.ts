// StepCard(판) 모양, 12.15 결 판(r28, #EEF1E1→#DDE2C9, 두께 6), 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, gradients, linearGradient, radius, shadow, size, spacing, typography } from './theme';

export const styles = StyleSheet.create({
  root: {
    borderRadius: radius.plate,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.lg,
    backgroundColor: colors.chipOlive,
    backgroundImage: linearGradient(gradients.plate),
    boxShadow: shadow.plate,
  },
  body: { gap: spacing.md },

  // 판 머리 글 14 Bold (F4b 「도움받을 곳」 등)
  label: { ...typography.bodyStrong, color: colors.labelStrong, paddingHorizontal: spacing.sm, marginBottom: spacing.m },

  // 판 제목 Jua 22 + 왼쪽 체크 원 (F4a s4)
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.m, paddingHorizontal: spacing.sm, paddingBottom: spacing.base },
  title: { ...typography.display, flex: 1, color: colors.ink },
  check: {
    width: size.checkCircle,
    height: size.checkCircle,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.action,
    boxShadow: shadow.check,
  },

  // 옛 머리줄(F2a~F2d 12.10 틀): 배지 + Jua 17 + 「n / N」
  // 배지가 없어도(F5b 「받은 돈」) 줄 높이는 배지 24 그대로라 판 위에서 타일까지 거리가 같다
  header: {
    minHeight: size.badge,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s,
    paddingHorizontal: spacing.sm,
    paddingBottom: spacing.md,
  },
  badge: {
    width: size.badge,
    height: size.badge,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.khaki,
  },
  badgeDone: { backgroundColor: colors.action },
  badgeText: { ...typography.meta, color: colors.surface },
  badgeTextStrong: { ...typography.notice },
  headerTitle: { ...typography.section, flex: 1, color: colors.inkStrong },
  // 이름 옆 표시가 있으면 이름은 글만큼만 차지하고 「n / N」은 오른쪽 끝 그대로
  headerTitleTight: { flexGrow: 0, flexShrink: 1, flexBasis: 'auto' },
  headerMark: { flex: 1, flexDirection: 'row' },
  headerMeta: { ...typography.meta, color: colors.stepMeta },
});
