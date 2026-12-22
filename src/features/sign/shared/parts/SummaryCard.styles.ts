// SummaryCard 모양, 피그마 F4c s1 1860:2123: 수달 128 + 말풍선(모서리 18/18/18/6, 안쪽 14), 사람 줄(원 22 Jua 12, 이름 Bold 13),
// 금액 Jua 28, 「이자 없이 빌려줘요」 Jua 21, 판 안 타일 줄(줄 높이 58: 위아래 8, 회차 13, 날짜 Bold 16, 금액 Black 18 → scheduleAmount 17), 주인 진성민

import { StyleSheet } from 'react-native';

import { bubbleCorners, colors, gradients, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.s, marginBottom: spacing.xl },
  otter: { flexShrink: 1, alignItems: 'center' },
  otterSize: { width: size.otterHead },
  bubble: {
    flex: 1,
    paddingVertical: spacing.base,
    paddingHorizontal: spacing.base,
    gap: spacing.xs,
    ...bubbleCorners,
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.bubble),
    boxShadow: shadow.bubble,
  },
  people: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm },
  person: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  personAvatar: {
    width: size.avatarXs,
    height: size.avatarXs,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.soft,
    backgroundImage: linearGradient(gradients.avatar),
  },
  personInitial: { ...typography.avatarXs, color: colors.action },
  personName: { ...typography.buttonText, color: colors.ink },
  arrow: { ...typography.label, color: colors.mutedSoft },
  amount: { ...typography.peerValue, color: colors.ink },
  verb: { ...typography.title, color: colors.ink },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.s, paddingHorizontal: spacing.lg },
  lineLeft: { flex: 1 },
  lineName: { ...typography.note, color: colors.muted },
  lineDate: { ...typography.value, color: colors.ink },
  lineAmount: { ...typography.scheduleAmount, color: colors.ink },
});
