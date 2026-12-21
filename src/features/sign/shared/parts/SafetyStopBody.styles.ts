// SafetyStopBody 모양, 피그마 F4b 1856:2007(가운데 수달 118×149, 제목 Jua 30, 한 줄 14, 판 350, 번호 Black 28), 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, layout, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  body: { paddingHorizontal: layout.bottomButtonX, paddingTop: spacing.gutter, paddingBottom: spacing.xl, gap: spacing.section },
  head: { gap: spacing.s, marginTop: -spacing.base },
  title: { ...typography.endTitle, color: colors.ink, textAlign: 'center' },
  sub: { ...typography.body, color: colors.muted, textAlign: 'center' },
  number: { ...typography.helpNumber, color: colors.ink },
});
