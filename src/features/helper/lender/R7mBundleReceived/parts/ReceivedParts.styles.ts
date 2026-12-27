// ReceivedParts 모양, 12.16 7m 1971:53(s1), 1971:197(서명함), 1971:721(s4).
// 판은 366(좌우 12) 안 위 14 아래 16, 타일 사이 12. 머리 말풍선은 진행바 아래 10, 수달 칸 128(휴대폰 98, 종이 113 을 가운데).
// 「바뀐 곳」 카드: 머리 Bold 14 줄 20 (16,12), 줄 38 사이 나눔 줄 1. 라벨 34 + 12 + 값(사이 6).

import { Platform, StyleSheet, type TextStyle } from 'react-native';

import { colors, gradients, highlightMark, layout, linearGradient, radius, shadow, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  // BubbleHeader 가 아래로 띄우는 16 에서 6 을 되돌려 판까지 10. 진행바 줄이 피그마보다 2 낮아 위에 더한다
  head: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, marginBottom: -spacing.sm },

  plate: {
    marginHorizontal: layout.plateX,
    paddingTop: spacing.base,
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.md,
    gap: spacing.md,
    borderRadius: radius.plate,
    backgroundColor: gradients.plate[1],
    backgroundImage: linearGradient(gradients.plate),
    boxShadow: shadow.plate,
  },
  /** 회차 칸, 바뀐 곳, 합계 묶음(사이 8) */
  schedule: { gap: spacing.s },
  sum: { paddingVertical: 1 },

  changed: { paddingTop: spacing.md, paddingBottom: spacing.s, paddingHorizontal: spacing.lg },
  changedHead: { ...typography.bodyStrong, lineHeight: 20, color: colors.labelStrong },
  changedLine: { minHeight: 38, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  changedNext: { minHeight: 39, borderTopWidth: 1, borderTopColor: colors.lineSoft },
  changedLabel: { ...typography.fieldLabel, minWidth: 34, color: colors.dateText },
  changedValues: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.sm },
  changedText: { ...typography.changedValue, color: colors.ink },
  changedOld: { ...typography.changedOld, color: colors.faint },
  strike: { textDecorationLine: 'line-through' },
  changedMark: {
    ...typography.changedValue,
    color: colors.newText,
    paddingHorizontal: spacing.xxs,
    // 웹은 글자 아래쪽만, 앱(RN Text)은 글자 상자 전체를 칠한다(ui/Highlight 와 같음)
    ...Platform.select<TextStyle>({ web: { backgroundImage: highlightMark } as TextStyle, default: { backgroundColor: colors.highlight } }),
  },
  message: { paddingVertical: spacing.base, paddingHorizontal: spacing.lg, gap: spacing.s },
  messageHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  messageLabel: { ...typography.fieldLabel, color: colors.labelStrong, flexShrink: 1 },
  messageBox: { paddingVertical: spacing.base, paddingHorizontal: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.field, boxShadow: shadow.field },
  messageText: { ...typography.noteText, color: colors.ink },
});
