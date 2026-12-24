// MessageSheet 모양, 12.16 7j s2(시트 390x537): 이름 원 40 + 제목 Jua 23, 닫기 원 40, 일정 칸 358 r24(좌우 16) 안 흰 칸 r18,
// 입력칸 358 r22 #ECEBE3 Regular 16, 글자 수 Medium 13. 100자 넘음: #FFF8F6 테두리 2 #B8382A, 글자 수 Bold 13.

import { Platform, StyleSheet, type TextStyle } from 'react-native';

import { borderWidth, colors, gradients, layout, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.base, marginTop: spacing.gutter, marginHorizontal: spacing.xl },
  title: { ...typography.sheetTitle, color: colors.ink, flex: 1 },
  close: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.sheetSoft },
  closeMark: { ...typography.markLg, color: colors.muted },
  pressed: { opacity: 0.6 },

  plan: { marginTop: spacing.gutter, marginHorizontal: spacing.lg, padding: spacing.m, borderRadius: 24, borderWidth: borderWidth.pill, borderColor: colors.fieldLine, backgroundColor: colors.sheetSoft },
  planHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.s, paddingHorizontal: spacing.sm, paddingBottom: spacing.m },
  planTitle: { ...typography.ledgerName, color: colors.ink, flex: 1 },
  rows: { paddingHorizontal: spacing.base, paddingVertical: spacing.xxs, borderRadius: 18, backgroundColor: colors.surface, backgroundImage: linearGradient(gradients.tile), boxShadow: shadow.sheetTile },
  row: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  dates: { flex: 1, minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.s },
  date: { ...typography.value, color: colors.ink },
  newDate: { minHeight: 32, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radius.pill, backgroundColor: colors.newBg },
  newDateText: { ...typography.value, color: colors.newText },
  newLabel: { ...typography.fieldLabel, color: colors.dueText },
  amount: { ...typography.calendarLine, color: colors.ink },

  box: {
    marginTop: spacing.base,
    marginHorizontal: spacing.lg,
    minHeight: 97,
    justifyContent: 'space-between',
    paddingTop: spacing.base,
    paddingBottom: spacing.md,
    paddingHorizontal: 18,
    gap: spacing.xs,
    borderRadius: radius.cardLg,
    borderWidth: borderWidth.selected,
    borderColor: colors.sunken,
    backgroundColor: colors.sunken,
  },
  boxOver: { borderColor: colors.danger, backgroundColor: colors.inputOver },
  input: {
    ...typography.messageInput,
    color: colors.ink,
    padding: 0,
    minHeight: typography.messageInput.lineHeight * 2,
    textAlignVertical: 'top',
    // 웹 브라우저의 검은 포커스 테두리를 없앤다(Field 와 같음)
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none', wordBreak: 'keep-all' } as unknown as TextStyle) : null),
  },
  foot: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: spacing.s },
  overNote: { flex: 1 },
  count: { ...typography.note, color: colors.mutedSoft },
  countOver: { ...typography.rowPill, color: colors.danger },
  note: { ...typography.homeSub, color: colors.muted, textAlign: 'center', marginTop: spacing.md, marginHorizontal: spacing.lg },
  button: { marginTop: spacing.xl, marginHorizontal: layout.bottomButtonX, minHeight: size.button },
});
