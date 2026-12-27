// FundTiles 모양, 피그마 F4f s1, F4i s1 길 타일(칩 44, 이름 Bold 16, 라벨 Bold 14, 금액 Black 26), 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, gradients, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  route: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg, paddingVertical: spacing.xl },
  account: { flex: 1, alignItems: 'center', gap: spacing.s },
  chip: {
    width: size.iconChip,
    height: size.iconChip,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.soft,
    backgroundImage: linearGradient(gradients.iconChip),
    boxShadow: shadow.iconChip,
  },
  accountName: { ...typography.value, color: colors.ink, textAlign: 'center' },
  arrow: { paddingBottom: spacing.gutter },
  amountRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.lineSoft,
  },
  amountLabel: { ...typography.bodyStrong, color: colors.labelStrong },
  amount: { ...typography.amountTile, color: colors.ink },
});
