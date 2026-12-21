// F5aLenderDetail 모양, 12.18 F5a 2204:24: 머리 말풍선(위 14), 판 좌우 12, 아래 고정 영역 이유 한 줄 Bold 13 #5B6150 가운데(2204:577) + 사이 10 + 큰 주 버튼.

import { StyleSheet } from 'react-native';

import { colors, layout, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  content: { paddingHorizontal: layout.plateX, paddingTop: spacing.base },
  footer: { gap: spacing.m },
  reason: { ...typography.rowPill, color: colors.muted, textAlign: 'center' },
});
