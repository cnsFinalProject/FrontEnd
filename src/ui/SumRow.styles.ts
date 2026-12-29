// SumRow(합계 줄) 모양, 12.15 결 F7a .f2.sumr(라벨 14 Bold, 연두 칸 #E4ECD4 + 1.5 #B9CC9C 높이 44 r12, 체크 svg 16 선 3 + 글 15 Bold, 금액 칸 Black 17), 주인 진성민
// 굵기: 피그마 F7a s3 「그대로예요」는 Noto Bold 15(결과_F7a 189행, 시안 800 은 Bold), 체크는 시안 svg 16 선 3 그대로.
// 칸 폭은 피그마 F7a s3 남은 돈 줄을 잰 값(상태 칸 124 : 금액 칸 110, size.sumState, size.sumAmount).
// 안 맞음(「1만 원 모자라요」, 「1만 원 넘어요」, 피그마 F7a 3차 시안 문구)은 글이 길어 상태 칸을 글 폭 이상으로 두고 남는 폭을 나눈다.

import { StyleSheet } from 'react-native';

import { colors, radius, shadow, size, spacing, typography } from './theme';

export const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.m, paddingVertical: spacing.m, paddingHorizontal: spacing.base },
  label: { ...typography.bodyStrong, minWidth: size.sumLabel, color: colors.action },
  box: {
    // 좁은 화면(320)이나 큰 글자에서 글이 두 줄이 되면 칸이 같이 커진다
    minHeight: size.sumBox,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.s,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.okSoft,
    boxShadow: shadow.okSoft,
  },
  state: { flex: size.sumState },
  amountBox: { flex: size.sumAmount, justifyContent: 'flex-end' },
  // 안 맞음: 두 칸을 글 폭부터 나누고, 금액이 커서 한 줄에 안 들어가면(1억 원 넘음 등) 금액 칸이 아랫줄로 간다
  rowWrap: { flexWrap: 'wrap' },
  stateFit: { flexBasis: 'auto', maxWidth: '100%' },
  amountFit: { flexBasis: 'auto' },
  // 좁은 화면, 큰 글자
  rowTight: { flexWrap: 'wrap', gap: spacing.s },
  labelTight: { minWidth: 0 },
  stateTight: { flexBasis: 'auto', flexShrink: 1, maxWidth: '100%' },
  bad: { backgroundColor: colors.dangerTileBg, boxShadow: shadow.sumBad },
  stateText: { ...typography.toastTitle, flexShrink: 1, color: colors.action },
  stateTextBad: { color: colors.danger },
  amount: { ...typography.scheduleAmount, flexShrink: 1, color: colors.ink, textAlign: 'right' },
});
