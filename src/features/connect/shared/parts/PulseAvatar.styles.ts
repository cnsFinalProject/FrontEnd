// PulseAvatar 모양, 피그마 F2a s3 B1(.rg 156 / .r2 124 / .r3 90 / .av 84), F2d s3 도 같음, 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, gradients, linearGradient, radius, shadow, size, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  outer: {
    width: size.pulseRing,
    height: size.pulseRing,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.pulseOuter,
  },
  inner: { position: 'absolute', width: size.pulseRingInner, height: size.pulseRingInner, borderRadius: radius.pill, backgroundColor: colors.pulseInner },
  core: { position: 'absolute', width: size.pulseRingCore, height: size.pulseRingCore, borderRadius: radius.pill, backgroundColor: colors.pulseCore },
  avatar: {
    width: size.pulseAvatar,
    height: size.pulseAvatar,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.pulseAvatar),
    boxShadow: shadow.pulseAvatar,
  },
  initial: { ...typography.pulseInitial, color: colors.action },
});
