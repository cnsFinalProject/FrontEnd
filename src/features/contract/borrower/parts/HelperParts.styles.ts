// F5c s2, s3 모양, 12.19 F5c 2243:1668, 2243:1718: 판 안 제목 Jua 22 + 「AI 도우미」 #FFF1C2 r12 Bold 12,
// 흰 타일(제목 Bold 15 + 설명 Medium 13), 동의 줄 60(체크 원 22 올리브 + Bold 15), 안내 Medium 13 #5B6150,
// 기억한 답 타일(답 Bold 17 + 물은 것 Medium 14 + 배지 둘), 「도우미 끄기」 Bold 15 빨강.

import { StyleSheet } from 'react-native';

import { borderWidth, colors, radius, size, spacing, typography } from '@/ui/theme';

import { tileBase } from '../../shared/parts/tile.styles';

export const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.s, paddingHorizontal: spacing.xs, paddingBottom: spacing.xxs },
  title: { ...typography.display, color: colors.ink, flexShrink: 1 },
  mark: { borderRadius: radius.md, backgroundColor: colors.noticeBg, paddingHorizontal: 9, paddingVertical: spacing.xxs },
  titleMark: { marginBottom: spacing.xs },
  markText: { ...typography.label, color: colors.muted },
  tile: { ...tileBase, gap: spacing.s },
  tileTitle: { ...typography.ledgerName, color: colors.ink },
  tileText: { ...typography.note, color: colors.muted },
  consent: { ...tileBase, flexDirection: 'row', alignItems: 'center', gap: spacing.m, minHeight: size.ledgerRow, paddingVertical: spacing.md },
  check: {
    width: 22,
    height: 22,
    borderRadius: radius.pill,
    borderWidth: borderWidth.selected,
    borderColor: colors.ringEmpty,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { backgroundColor: colors.action, borderColor: colors.action },
  consentTexts: { flex: 1, gap: spacing.xs },
  consentText: { ...typography.toastTitle, color: colors.ink },
  notes: { gap: spacing.sm, paddingHorizontal: spacing.xs },
  noteText: { ...typography.note, color: colors.muted },
  memory: { flexDirection: 'row', alignItems: 'center' },
  memoryText: { flex: 1, gap: spacing.xs },
  memoryValue: { ...typography.rowTitle, color: colors.ink },
  memoryQuestion: { ...typography.homeSub, color: colors.muted },
  offTitle: { ...typography.ledgerName, color: colors.danger },
  empty: { ...typography.homeSub, color: colors.muted, textAlign: 'center', paddingVertical: spacing.md },
  failed: { alignItems: 'center' },
});
