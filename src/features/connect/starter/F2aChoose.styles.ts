// F2aChoose 모양, 피그마 F2a s1 12.10 틀(수달 + 말풍선, 판 머리줄), 주인 진성민

import { StyleSheet } from 'react-native';

import { bubbleCorners, colors, gradients, layout, linearGradient, shadow, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  body: { paddingHorizontal: layout.plateX, paddingTop: spacing.lg },
  // 수달이 판 윗선에 걸치게 판보다 앞(zIndex)
  hero: { zIndex: 1, flexDirection: 'row', alignItems: 'flex-end', gap: spacing.s, paddingLeft: spacing.xs },
  otter: { width: size.otterCenter },
  bubble: {
    flex: 1,
    alignSelf: 'flex-start',
    marginTop: spacing.s,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    ...bubbleCorners,
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.bubble),
    boxShadow: shadow.bubble,
    gap: spacing.xxs,
  },
  bubbleLead: { ...typography.note, color: colors.muted },
  bubbleText: { ...typography.bubble, color: colors.ink },
  note: { ...typography.rowSub, color: colors.muted, textAlign: 'center', marginTop: spacing.xs },
});
