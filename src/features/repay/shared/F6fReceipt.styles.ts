// F6fReceipt 모양, 12.20 F6f 2327:41: 머리 말풍선, 판 좌우 12, 아래 고정 흰 「PDF 저장」 124 + 사이 10 + 주 「회차 원장 보기」 216(2327:195).

import { StyleSheet } from 'react-native';

import { layout, spacing } from '@/ui/theme';

export const styles = StyleSheet.create({
  content: { paddingHorizontal: layout.plateX, paddingTop: spacing.base },
  buttons: { flexDirection: 'row', gap: spacing.m },
  pdfButton: { flex: 124 },
  ledgerButton: { flex: 216 },
});
