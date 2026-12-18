// F10fWithdraw 모양, 12.10 F10f 1649:1152: 머리 말풍선(수달 「빼꼼 + 노란 체크 배지」 peek), 판 하나(StepCard 옛 머리줄 「n / 4」),
// 판 안 흰 타일(r22, 결과 타일과 같은 면), 줄 사이 가는 선, 판 안 버튼.
// s3 보관 표는 크림 카드(#FFFDF4→#FBF3D8, 테두리 1.5 #E8C65A, r24 → 가장 가까운 r22). 주인 탁유진

import { StyleSheet } from 'react-native';

import { borderWidth, colors, gradients, layout, linearGradient, radius, shadow, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  head: { paddingHorizontal: layout.plateX, paddingTop: spacing.lg },
  body: { paddingHorizontal: layout.plateX, paddingTop: spacing.md, gap: spacing.lg },
  stack: { gap: spacing.md },
  tile: {
    gap: spacing.s,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.cardLg,
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.tile),
    boxShadow: shadow.tile,
  },
  divider: { height: 1, backgroundColor: colors.pinDivider },
  creamTile: {
    backgroundColor: colors.dueBg,
    backgroundImage: linearGradient(gradients.face),
    borderWidth: borderWidth.pill,
    borderColor: colors.dueBadgeLine,
    boxShadow: 'none',
  },
  creamDivider: { backgroundColor: colors.dueBadgeBg },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, paddingVertical: spacing.s },
  lineKey: { ...typography.homeSub, color: colors.muted },
  lineValue: { ...typography.cardTitle, flexShrink: 1, color: colors.ink, textAlign: 'right' },
  countValue: { ...typography.title, color: colors.ink, fontVariant: ['tabular-nums'] },
  note: { ...typography.notice, color: colors.stepMeta, textAlign: 'center' },
  loading: { paddingVertical: spacing.gutter },
  message: { alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.lg },
  messageText: { ...typography.bodyStrong, color: colors.ink, textAlign: 'center' },
  doneTile: { alignItems: 'center', gap: spacing.s, paddingVertical: spacing.lg },
  doneTitle: { ...typography.headline, color: colors.ink },
});
