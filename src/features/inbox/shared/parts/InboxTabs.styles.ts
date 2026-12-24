// InboxTabs 모양, 피그마 F9a 2353:81: 바닥 342x48 r16 #D9DDC6 + 안쪽 그림자, 안쪽 4, 칸 165x40 r12 사이 4.
// 켜진 칸은 흰 그라데 + 두께 3, 글 Black 14 남색. 꺼진 칸은 바닥 그대로, 글 Bold 14 #4A4F3E.

import { StyleSheet } from 'react-native';

import { colors, gradients, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    gap: spacing.xs,
    padding: spacing.xs,
    borderRadius: radius.btn,
    backgroundColor: colors.track,
    boxShadow: shadow.segmentTrack,
  },
  tab: { flex: 1, minHeight: size.kind, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  on: { backgroundColor: gradients.kindOn[1], backgroundImage: linearGradient(gradients.kindOn), boxShadow: shadow.kindOn },
  text: { ...typography.kind, color: colors.ink, textAlign: 'center' },
  textOff: { fontFamily: typography.bodyStrong.fontFamily, color: colors.unit },
});
