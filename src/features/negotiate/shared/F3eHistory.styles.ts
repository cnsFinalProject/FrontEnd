// F3eHistory 모양, 피그마 F3e(판 x12 폭 366, 판과 카드 사이 14, 안내 줄 가운데), 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, layout, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  body: { paddingHorizontal: layout.plateX, paddingTop: spacing.lg, paddingBottom: spacing.xl, gap: spacing.base },
  note: { ...typography.note, color: colors.muted, textAlign: 'center', paddingHorizontal: spacing.md },
  actions: { paddingHorizontal: layout.bottomButtonX - layout.plateX },
  message: { flex: 1, alignItems: 'stretch', justifyContent: 'center', gap: spacing.lg, paddingHorizontal: layout.bottomButtonX },
  messageTitle: { ...typography.headline, color: colors.ink, textAlign: 'center' },
  messageText: { ...typography.body, color: colors.muted, textAlign: 'center' },
});
