// WriteOffer 모양: 머리 말풍선, 판, 판 아래 글과 버튼(화면 좌우 20 = 판 여백 12 + 8), 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, layout, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  root: { gap: spacing.lg },
  actions: { gap: spacing.md, paddingHorizontal: layout.bottomButtonX - layout.plateX },
  note: { ...typography.note, color: colors.muted, textAlign: 'center' },
  error: { ...typography.note, color: colors.error, textAlign: 'center' },
});
