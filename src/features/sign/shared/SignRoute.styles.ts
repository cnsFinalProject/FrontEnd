// SignRoute 모양: 불러오는 중, 못 불러옴, 찾을 수 없음 안내(협상 NegotiateRoute 와 같은 값), 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, layout, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  message: { flex: 1, alignItems: 'stretch', justifyContent: 'center', gap: spacing.lg, paddingHorizontal: layout.bottomButtonX },
  messageTitle: { ...typography.headline, color: colors.ink, textAlign: 'center' },
  messageText: { ...typography.body, color: colors.muted, textAlign: 'center' },
});
