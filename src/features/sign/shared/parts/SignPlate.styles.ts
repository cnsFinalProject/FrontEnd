// SignPlate 모양, 피그마 F4c s2 1860:2153: 체크 줄(원 26 + 글 Bold 16, 위아래 16), 켜지면 올리브 원 + 흰 체크, 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, radius, shadow, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.lg },
  pressed: { opacity: 0.7 },
  circle: { width: size.checkCircle, height: size.checkCircle, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  circleOff: { boxShadow: shadow.ringEmpty },
  circleOn: { backgroundColor: colors.action, boxShadow: shadow.check },
  label: { ...typography.value, flex: 1, color: colors.ink },
});
