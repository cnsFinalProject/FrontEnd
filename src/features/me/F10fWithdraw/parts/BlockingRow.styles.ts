// BlockingRow 모양, 12.10 F10f 1649:1152 「줄 이하린」: 줄 높이 70, 이름 원 40, 이름 Bold 16, 알약 높이 23(안쪽 8, 테두리 1.5, Bold 13),
// 받을 돈 #F4F8FF→#E6EEFC + #A9BCE2 / 글 #1F3A70, 연체 #FCEBE8 + #E7A79E / 글 #B8382A, 상태 글 #5B6150, 금액 Black 22, 「›」 #8A8F7A.
// 색은 가장 가까운 토큰을 쓴다(lendShade, dangerTileBg, dangerLine). 주인 탁유진

import { StyleSheet } from 'react-native';

import { borderWidth, colors, gradients, linearGradient, radius, spacing, typography } from '@/ui/theme';

const CHIP = 23;
const ROW = 70;

export const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: ROW, paddingVertical: spacing.s },
  pressed: { opacity: 0.7 },
  middle: { flex: 1, gap: spacing.xs },
  name: { ...typography.value, color: colors.ink },
  chips: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm },
  role: { height: CHIP, justifyContent: 'center', paddingHorizontal: spacing.s, borderRadius: radius.pill, borderWidth: borderWidth.pill },
  roleLend: { borderColor: colors.lendShade, backgroundImage: linearGradient(gradients.lend), backgroundColor: colors.lendBg },
  roleRepay: { borderColor: colors.repayShade, backgroundImage: linearGradient(gradients.repay), backgroundColor: colors.repayBg },
  overdue: {
    height: CHIP,
    justifyContent: 'center',
    paddingHorizontal: spacing.s,
    borderRadius: radius.pill,
    borderWidth: borderWidth.pill,
    borderColor: colors.dangerLine,
    backgroundColor: colors.dangerTileBg,
  },
  chipText: { ...typography.rowPill },
  roleLendText: { color: colors.lend },
  roleRepayText: { color: colors.repay },
  overdueText: { color: colors.danger },
  statusText: { color: colors.muted },
  amount: { ...typography.amountMd, color: colors.ink, fontVariant: ['tabular-nums'] },
  chevron: { ...typography.title, color: colors.mutedSoft },
});
