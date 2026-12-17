// F2eNotConnected 모양, 피그마 F2e 12.16 A2(말풍선 머리 + 판 안 행 타일 + 가운데 안내 한 줄 + 주 버튼 + 글자 버튼), 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, layout, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  body: { paddingHorizontal: layout.plateX, paddingTop: spacing.lg, gap: spacing.lg },
  note: { ...typography.body, color: colors.muted, textAlign: 'center' },
  actions: { gap: spacing.xs },
});
