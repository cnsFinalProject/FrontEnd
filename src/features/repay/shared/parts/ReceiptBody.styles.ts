// ReceiptBody 모양, 12.20 F6f 2327:157 과 12.19 F5b 2235:1277 의 같은 부분:
// 금액 Black 38 가운데 → 「100,000원」 Medium 14 #5B6150 → 12 → 확인 한 줄 Medium 13 올리브,
// 표 줄 40(이름 Medium 13 #5B6150, 값 Bold 14 #101B38 오른쪽 끝, 설명 Medium 13), 줄 사이 점선 1.5 #E2E4D4.

import { StyleSheet } from 'react-native';

import { colors, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  amountBox: { alignItems: 'center' },
  amount: { ...typography.amount, color: colors.ink, fontVariant: ['tabular-nums'] },
  amountFull: { ...typography.homeSub, color: colors.muted },
  // 두 줄이면(12.20 F6a s4 「도윤님에게 알림을 보냈어요⏎2-2회차 영수증이 나왔어요」) 줄마다 가운데
  note: { ...typography.note, color: colors.action, marginTop: spacing.md, textAlign: 'center' },
  row: { minHeight: size.receiptRow, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, paddingVertical: spacing.m },
  // 이름(「보낸 사람」)은 줄지 않고 값(긴 아이디)만 줄을 바꾼다(PR #65 진성민)
  label: { ...typography.note, color: colors.muted, flexShrink: 0 },
  values: { flexShrink: 1, alignItems: 'flex-end', gap: spacing.xxs },
  value: { ...typography.bodyStrong, color: colors.ink, textAlign: 'right' },
  sub: { ...typography.note, color: colors.muted, textAlign: 'right' },
});
