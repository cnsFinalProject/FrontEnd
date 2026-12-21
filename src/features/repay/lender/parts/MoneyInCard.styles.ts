// MoneyInCard 모양, 12.19 F5b 2235:1277(342x323 r20 흰 타일): 위 16 「이번에 받은 돈」 Bold 13 올리브(y294) → 금액 Black 38(y320)
// → 「100,000원」 → 12 → 확인 한 줄 → 14 → 표 줄 40 넷(y425~585) → 아래 16. 라벨 글 상자는 피그마 16, 앱은 줄 높이 18 이라 금액 위 8 로 맞춘다.

import { StyleSheet } from 'react-native';

import { colors, spacing, typography } from '@/ui/theme';

import { tileBase } from '../../../contract/shared/parts/tile.styles';

export const styles = StyleSheet.create({
  root: tileBase,
  label: { ...typography.rowPill, color: colors.action },
  amountBox: { marginTop: spacing.s, marginBottom: spacing.base },
});
