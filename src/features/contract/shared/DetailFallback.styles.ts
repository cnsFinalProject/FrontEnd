// DetailFallback 모양: 피그마 12.18 F5a a1 2204:302 「빈 틀」. 말풍선 자리, 판(plate) 안에 카드 183, 타일 138, 원장 288 자리를 #ECEBE3 로.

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
});
