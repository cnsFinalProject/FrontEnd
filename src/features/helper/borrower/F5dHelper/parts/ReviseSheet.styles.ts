// ReviseSheet 모양: 피그마에 없는 화면이라 기존 값만 쓴다(안쪽 24, 제목 Jua 22). 창은 BottomSheet.

import { StyleSheet } from 'react-native';

import { colors, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  content: { paddingHorizontal: spacing.gutter, paddingTop: spacing.gutter, gap: spacing.lg },
  title: { ...typography.display, color: colors.ink },
});
