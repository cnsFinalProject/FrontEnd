// NextTurnTile 모양, 12.20 F6a s4 「다음은 3회차」 2308:484(342x80 r20 흰 타일): 왼쪽 제목 Bold 17 + 「3/31(수)」 Medium 14 #5B6150, 오른쪽 금액 Black 24. 주인 탁유진

import { StyleSheet } from 'react-native';

import { colors, spacing, typography } from '@/ui/theme';

import { tileBase } from '../../../../contract/shared/parts/tile.styles';

export const styles = StyleSheet.create({
  root: { ...tileBase, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  when: { flexShrink: 1, gap: spacing.xs },
  title: { ...typography.rowTitle, color: colors.ink },
  date: { ...typography.homeSub, color: colors.muted },
  amount: { ...typography.amountNext, color: colors.ink, fontVariant: ['tabular-nums'] },
});
