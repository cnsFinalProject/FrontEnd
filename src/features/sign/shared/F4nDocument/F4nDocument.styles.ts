// F4nDocument 모양, 피그마 F4n 2027:23(판 x12, 구역 제목 26/24/10 Jua 24), 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, layout, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  body: { paddingHorizontal: layout.plateX, paddingTop: spacing.m, paddingBottom: spacing.xl },
  heading: { ...typography.headline, color: colors.ink, paddingTop: spacing.section, paddingBottom: spacing.m, paddingHorizontal: spacing.md },
  lockBody: { ...typography.body, marginTop: spacing.m, color: colors.muted, textAlign: 'center' },
  lockStrong: { ...typography.bodyStrong, color: colors.ink },
});
