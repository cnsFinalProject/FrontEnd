// KindFilter 모양, 12.10 F1f 1649:271: 바닥 334x48 r16 #D9DDC6 + 안쪽 그림자, 안쪽 4, 칸 사이 4.
// 켜진 칸 161x40 r12, 흰 그라데 + 두께 #C9CDB4 3(shadow.kindOn), 글 Noto Black 14 남색, 이름과 숫자 사이 4.
// 꺼진 칸은 피그마에 없어 바닥 그대로 + 글 muted.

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
  kind: {
    flex: 1,
    height: size.kind,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  on: { backgroundColor: gradients.kindOn[1], backgroundImage: linearGradient(gradients.kindOn), boxShadow: shadow.kindOn },
  text: { ...typography.kind, color: colors.ink },
  textOff: { color: colors.muted },
});
