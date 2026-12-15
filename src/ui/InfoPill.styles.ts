// InfoPill(정보 알약) 모양, 12.15 결 F7a .cnt2(높이 30 r15 흰 + 1.5 #CDD1B8, 13 Bold 회녹, 숫자 Black 15), 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, radius, shadow, size, spacing, typography } from './theme';

export const styles = StyleSheet.create({
  root: {
    height: size.infoPill,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    boxShadow: shadow.pillLine,
  },
  text: { ...typography.rowPill, color: colors.labelStrong },
  strong: { ...typography.amountSm, color: colors.ink },
});
