// NameSlot 모양, 12.10 F1f 1649:281: 이름 알약 118x46 r23, 흰 85% + 테두리 1.5 #CDD1B8(두께 없음, 12.01 결정),
// 안쪽 왼쪽 4, 이름 원 36, 사이 8, 이름 Noto Bold 16 남색. 자리 밖으로 밀려난 알약은 잘라 보이지 않게(overflow hidden).

import { StyleSheet } from 'react-native';

import { borderWidth, colors, radius, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  slot: { width: size.namePillWidth, height: size.namePill, borderRadius: radius.pill, overflow: 'hidden' },
  layer: { position: 'absolute', top: 0, left: 0 },
  namePill: {
    width: size.namePillWidth,
    height: size.namePill,
    borderRadius: radius.pill,
    borderWidth: borderWidth.pill,
    borderColor: colors.line,
    backgroundColor: colors.namePill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s,
    paddingLeft: spacing.xs - borderWidth.pill + 1,
    paddingRight: spacing.md,
  },
  name: { ...typography.value, color: colors.ink, flexShrink: 1 },
});
