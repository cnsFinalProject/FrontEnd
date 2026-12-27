// SignDocument(원문 종이) 모양, 피그마 F4c s2 1860:2153: 제목 Jua 24, 문서번호 Bold 13, 당사자 라벨 14 / 이름 Bold 15 / 값 14,
// 금액 상자(well 면, r14, 금액 Bold 19 → profileName 17), 조 제목 Bold 15, 본문 14 / 줄 높이 21, 표 머리 13 + 굵은 선, 안내 13.5, 계약일 Bold 15, 주인 진성민

import { StyleSheet } from 'react-native';

import { borderWidth, colors, radius, spacing, typography } from '../theme';

export const styles = StyleSheet.create({
  head: { alignItems: 'center', gap: spacing.xs, paddingBottom: spacing.base, borderBottomWidth: 1, borderBottomColor: colors.lineSoft },
  title: { ...typography.headline, color: colors.ink, letterSpacing: spacing.s },
  docNo: { ...typography.buttonText, color: colors.muted },
  party: { flexDirection: 'row', gap: spacing.md, paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.lineSoft },
  partyRole: { ...typography.body, width: spacing.dialog * 2 - spacing.s, color: colors.muted },
  partyBody: { flex: 1 },
  partyName: { ...typography.toastTitle, color: colors.ink },
  verified: { ...typography.bodyStrong, color: colors.okText },
  text: { ...typography.body, color: colors.ink },
  preamble: { paddingTop: spacing.base },
  amountBox: { marginTop: spacing.base, padding: spacing.base, borderRadius: radius.lg, backgroundColor: colors.well, gap: spacing.xxs },
  amountLabel: { ...typography.buttonText, color: colors.muted },
  amount: { ...typography.profileName, color: colors.ink },
  amountNote: { ...typography.bodyStrong, color: colors.muted },
  replaces: { marginBottom: spacing.xs, gap: spacing.xs + spacing.xxs },
  replacesLabel: { ...typography.buttonText, color: colors.labelStrong },
  article: { paddingTop: spacing.lg, gap: spacing.xs },
  articleTitle: { ...typography.toastTitle, color: colors.ink },
  table: { marginTop: spacing.md },
  changesNote: { paddingTop: spacing.s },
  tableRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.s, paddingVertical: spacing.s, borderBottomWidth: 1, borderBottomColor: colors.ink },
  tableHead: { borderBottomWidth: borderWidth.pill },
  tableHeadText: { ...typography.buttonText, color: colors.muted },
  colNo: { width: spacing.dialog + spacing.s },
  colDate: { flex: 1 },
  colAmount: { textAlign: 'right' },
  notes: { marginTop: spacing.xl, paddingTop: spacing.base, borderTopWidth: 1, borderTopColor: colors.lineSoft, gap: spacing.xs },
  note: { ...typography.rowSub, color: colors.muted },
  contractDate: { ...typography.toastTitle, color: colors.ink, textAlign: 'center', paddingVertical: spacing.lg },
  signers: { borderTopWidth: 1, borderTopColor: colors.lineSoft },
  signer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.s, paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.lineSoft },
  signerState: { ...typography.buttonText, color: colors.muted },
  signerTurn: { color: colors.dueText },
});
