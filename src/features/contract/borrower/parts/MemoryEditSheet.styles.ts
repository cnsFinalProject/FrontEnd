// MemoryEditSheet 모양: 「1208 프론트」에 없는 창이라 7j s2 보낼 말 시트(helper R7jBundleSend/MessageSheet.styles)의 값을 그대로 쓴다.
// 제목 Jua 23, 닫기 원 40, 물은 것 칸 358 r24(좌우 16), 입력칸 358 r22 #ECEBE3 Regular 16, 글자 수 Medium 13, 200자 넘음은 테두리 2 #B8382A.
// 물은 것 칸(본보기 「이 말과 함께 가는 일정」)은 라벨 Medium 13 아래 흰 타일(r18, 한 줄 48) 안에 물은 것 Bold 16. 여러 줄이면 타일이 늘어난다.
// 피그마에는 앱을 보고 뒤에 넣었다(「성미니 작업실~」 2647:65).

import { Platform, StyleSheet, type TextStyle } from 'react-native';

import { borderWidth, colors, gradients, layout, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.base, marginTop: spacing.gutter, marginHorizontal: spacing.xl },
  title: { ...typography.sheetTitle, color: colors.ink, flex: 1 },
  close: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.sheetSoft },
  closeMark: { ...typography.markLg, color: colors.muted },
  pressed: { opacity: 0.6 },

  asked: {
    marginTop: spacing.gutter,
    marginHorizontal: spacing.lg,
    padding: spacing.m,
    borderRadius: 24,
    borderWidth: borderWidth.pill,
    borderColor: colors.fieldLine,
    backgroundColor: colors.sheetSoft,
  },
  askedLabel: { ...typography.note, color: colors.muted, paddingHorizontal: spacing.sm, paddingBottom: spacing.m },
  questionTile: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    borderRadius: 18,
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.tile),
    boxShadow: shadow.sheetTile,
  },
  question: { ...typography.value, color: colors.ink },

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
  inputSize: { opacity: 0 },
  // 사파리는 위아래 0 만으로는 입력칸(textarea)을 늘리지 않아 크기도 적는다
  inputFill: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  foot: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: spacing.s },
  overNote: { flex: 1 },
  count: { ...typography.note, color: colors.mutedSoft },
  countOver: { ...typography.rowPill, color: colors.danger },
  note: { ...typography.homeSub, color: colors.muted, textAlign: 'center', marginTop: spacing.md, marginHorizontal: spacing.lg },
  noteFailed: { color: colors.danger },
  button: { marginTop: spacing.xl, marginHorizontal: layout.bottomButtonX, minHeight: size.button },
});
