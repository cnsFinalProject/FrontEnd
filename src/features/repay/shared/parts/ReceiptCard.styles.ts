// ReceiptCard 모양, 12.20 F6f 2327:157: 흰 타일 342 r20(약속 상세 타일과 같은 면), 위 18 「상환 영수증」 Bold 16 + 번호 배지(#F3F4EC Bold 12),
// 12 → 금액 묶음(ReceiptBody) → 14 → 표 줄(ReceiptBody) → 8 → 파인 줄 60(이름 Bold 14, 금액 Black 22 + 「2번 남음」 Bold 13).

import { StyleSheet } from 'react-native';

import { colors, size, spacing, typography } from '@/ui/theme';

import { tileBase, wellBase } from '../../../contract/shared/parts/tile.styles';

export const styles = StyleSheet.create({
  root: { ...tileBase, paddingTop: 18, paddingBottom: spacing.base },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.s },
  title: { ...typography.value, color: colors.ink },
  amountBox: { marginTop: spacing.md, marginBottom: spacing.base },
  well: { ...wellBase, minHeight: size.wellLg, marginTop: spacing.s, marginHorizontal: -spacing.sm },
  wellLabel: { ...typography.bodyStrong, color: colors.muted },
  wellRight: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.xs },
  after: { ...typography.amountMd, color: colors.ink, fontVariant: ['tabular-nums'] },
  count: { ...typography.unit, color: colors.unit },
});
