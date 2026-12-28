// Segmented(고르기 탭) 모양, 12.15 결 F7a .tabs(바닥 #ECEBE3 r16 안쪽 그림자, 켜진 칸 흰 입체 r13 높이 40), 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, gradients, linearGradient, radius, shadow, size, spacing, typography } from './theme';

export const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    padding: spacing.xs,
    borderRadius: radius.lg + 2,
    backgroundColor: colors.sunken,
    boxShadow: shadow.segmentTrack,
  },
  item: { flex: 1, height: size.segment, borderRadius: radius.segment, alignItems: 'center', justifyContent: 'center' },
  itemOn: {
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.segmentOn),
    boxShadow: shadow.segmentOn,
  },
  label: { ...typography.toastTitle, color: colors.muted },
  labelOn: { color: colors.ink },
  labelOff: { color: colors.disabledText },
});
