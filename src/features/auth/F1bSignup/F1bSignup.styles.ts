// F1b 가입 모양, 피그마 1208 F1b 새 판 1648:90
// 판은 화면 좌우 12(layout.plateX), s1 머리는 12.16 머리 말풍선 새 규격(BubbleHeader). F1h 와 같은 여백.
// a7 가입 중인 아이디 상자: 노랑(#FFF6D8, 테두리 #E8C65A), 라벨 Bold 12 + 아이디 Bold 16.

import { StyleSheet } from 'react-native';

import { borderWidth, colors, layout, radius, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  body: { paddingHorizontal: layout.plateX, paddingTop: spacing.md, gap: spacing.lg },
  footer: { gap: spacing.s },

  // a7
  resumeBody: { gap: spacing.md, alignSelf: 'stretch' },
  dialogText: { ...typography.body, color: colors.muted, textAlign: 'center' },
  resumeBox: {
    gap: spacing.xxs,
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    borderWidth: borderWidth.hairline,
    borderColor: colors.dueBadgeLine,
    backgroundColor: colors.dueBadgeBg,
  },
  resumeKey: { ...typography.label, color: colors.dueBadgeText },
  resumeValue: { ...typography.value, color: colors.ink },
});
