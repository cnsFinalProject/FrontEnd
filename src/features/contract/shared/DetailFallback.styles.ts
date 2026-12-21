// DetailFallback 모양: 피그마 12.18 F5a a1 2204:302 「빈 틀」. 말풍선 자리, 판(plate) 안에 카드 183, 타일 138, 원장 288 자리를 #ECEBE3 로.
// 들어옴(F5b a1 2235:1355): 판 둘(사이 16, 머리 「받은 돈」, 「남은 돈」)에 받은 돈 타일 323 r22, 영수증 줄 76 r20, 약속 카드 183 자리.
// 판 위끝 = 말풍선 위끝 + 98 + 14 = 112(피그마 114 → 226). 본 화면 머리(BubbleHeader otterCrop: 수달 칸 120 - 위로 8)와 같아
// 불러오는 중에서 본 화면으로 바뀔 때 판이 움직이지 않는다.

import { StyleSheet } from 'react-native';

import { colors, gradients, layout, linearGradient, radius, shadow, size, spacing } from '@/ui/theme';

export const styles = StyleSheet.create({
  body: { paddingHorizontal: layout.plateX, paddingTop: spacing.base, gap: spacing.base },
  bubble: { width: size.bubble, height: 98, borderRadius: radius.lg, backgroundColor: colors.sunken },
  plate: {
    borderRadius: radius.plate,
    backgroundColor: colors.soft,
    backgroundImage: linearGradient(gradients.plate),
    boxShadow: shadow.plate,
    padding: spacing.md,
    gap: spacing.base,
  },
  card: { height: 183, borderRadius: radius.cardLg, backgroundColor: colors.sunken },
  tile: { height: 138, borderRadius: radius.card, backgroundColor: colors.sunken },
  ledger: { height: 288, borderRadius: radius.card, backgroundColor: colors.sunken },
  plates: { gap: spacing.lg },
  moneyTile: { height: 323, borderRadius: radius.cardLg, backgroundColor: colors.sunken },
  receiptRow: { height: 76, borderRadius: radius.card, backgroundColor: colors.sunken },
});
