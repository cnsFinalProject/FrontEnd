// SentMoneyCard 모양, 12.20 F6a s4 보낸 돈 타일 2308:378(342x341 r20 흰 타일): 위 16 「이번에 보낸 돈」 Bold 13 올리브
// → 금액 Black 38 가운데 → 「30,000원」 → 12 → 알림 글 두 줄 가운데 → 16 → 표 줄 40 넷 → 아래 16. 주인 탁유진
// 들어옴 카드(MoneyInCard)와 같은 틀이다. 라벨 글 상자는 피그마 16, 앱은 줄 높이 18 이라 금액 위 8 로 맞춘다.

import { StyleSheet } from 'react-native';

import { colors, spacing, typography } from '@/ui/theme';

import { tileBase } from '../../../../contract/shared/parts/tile.styles';

export const styles = StyleSheet.create({
  root: tileBase,
  label: { ...typography.rowPill, color: colors.action },
  amountBox: { marginTop: spacing.s, marginBottom: spacing.lg },
});
