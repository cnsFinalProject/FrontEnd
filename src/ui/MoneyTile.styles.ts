// MoneyTile 모양, 12.10 F1f 1649:242: 161x87 r20, 받을 그라데 #F4F8FF→#E6EEFC + 두께 #BFCDEA 3, 갚을 #FFF8F2→#FDEBDD + #EBC6A8.
// 안쪽 위 10 좌우 12, 아이콘-라벨 4, 금액은 위에서 38(가운데, 숫자 Black 26 + 단위 Bold 17 글자 아래선 맞춤)

import { StyleSheet } from 'react-native';

import { colors, gradients, linearGradient, radius, shadow, size, spacing, typography } from './theme';

export const styles = StyleSheet.create({
  root: {
    flex: 1,
    height: size.moneyTile,
    borderRadius: radius.card,
    paddingTop: spacing.m,
    paddingHorizontal: spacing.md,
  },
  lend: { backgroundColor: colors.lendBg, backgroundImage: linearGradient(gradients.lend), boxShadow: shadow.lendTile },
  repay: { backgroundColor: colors.repayBg, backgroundImage: linearGradient(gradients.repay), boxShadow: shadow.repayTile },
  pressed: { transform: [{ translateY: 2 }] },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  title: { ...typography.label, flex: 1 },
  count: { ...typography.tileCount, color: colors.muted },
  amount: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', marginTop: spacing.xxs },
  num: { ...typography.amountTile, color: colors.ink, fontVariant: ['tabular-nums'] },
  unit: { ...typography.amountTileUnit, color: colors.ink },
});
