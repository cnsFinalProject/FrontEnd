// S2Running 모양, 12.22 F5d s2 2444:163 단계 타일(342x322). 갚기 확인 중 단계(CheckingSteps 12.20 F6a a7)와 같은 값이고 설명만 13.

import { StyleSheet } from 'react-native';

import { colors, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  stay: { gap: spacing.s, paddingTop: spacing.xs },
  sub: { ...typography.note, fontFamily: typography.caption.fontFamily, color: colors.muted },
});
