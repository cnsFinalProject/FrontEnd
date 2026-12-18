// OfferForm 모양: 판 안 타일 사이 8, 빈 회차 안내 타일, 금액 알림창 안 칸, 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, radius, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  root: { gap: spacing.s },
  empty: { padding: spacing.lg, borderRadius: radius.card, backgroundColor: colors.lineSoft },
  emptyText: { ...typography.note, color: colors.muted, textAlign: 'center' },
  amountBody: { marginTop: spacing.md },
});
