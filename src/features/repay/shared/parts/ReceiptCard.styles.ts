// ReceiptCard 모양, 12.20 F6f 2327:157: 흰 타일 342 r20(약속 상세 타일과 같은 면), 위 18 「상환 영수증」 Bold 16 + 번호 배지(#F3F4EC Bold 12),
// 금액 Black 38 가운데 → 「100,000원」 Medium 14 #5B6150 → 12 → 「바로바로가 이체를 확인하고 발급했어요」 Medium 13 올리브 → 14 →
// 표 줄 40(이름 Medium 13 #5B6150, 값 Bold 14 오른쪽, 설명 Medium 13), 줄 사이 점선 → 8 → 파인 줄 60(이름 Bold 14, 금액 Black 22 + 「2번 남음」 Bold 13).

import { StyleSheet } from 'react-native';

import { colors, size, spacing, typography } from '@/ui/theme';

import { tileBase, wellBase } from '../../../contract/shared/parts/tile.styles';

export const styles = StyleSheet.create({
  root: { ...tileBase, paddingTop: 18, paddingBottom: spacing.base },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.s },
  title: { ...typography.value, color: colors.ink },
  amountBox: { alignItems: 'center', marginTop: spacing.md, marginBottom: spacing.base },
  amount: { ...typography.amount, color: colors.ink, fontVariant: ['tabular-nums'] },
  amountFull: { ...typography.homeSub, color: colors.muted },
  issued: { ...typography.note, color: colors.action, marginTop: spacing.md },
  row: { minHeight: size.receiptRow, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, paddingVertical: spacing.m },
  label: { ...typography.note, color: colors.muted },
  values: { flexShrink: 1, alignItems: 'flex-end', gap: spacing.xxs },
  value: { ...typography.bodyStrong, color: colors.ink, textAlign: 'right' },
  sub: { ...typography.note, color: colors.muted, textAlign: 'right' },
  well: { ...wellBase, minHeight: size.wellLg, marginTop: spacing.s, marginHorizontal: -spacing.sm },
  wellLabel: { ...typography.bodyStrong, color: colors.muted },
  wellRight: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.xs },
  after: { ...typography.amountMd, color: colors.ink, fontVariant: ['tabular-nums'] },
  count: { ...typography.unit, color: colors.unit },
});
