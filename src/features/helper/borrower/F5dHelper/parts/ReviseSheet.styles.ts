// ReviseSheet 모양: 피그마에 없는 화면이라 기존 값만 쓴다(판 r28 흰 바탕, 덮개 dim, 안쪽 24, 제목 Jua 22).

import { StyleSheet } from 'react-native';

import { colors, radius, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.dim },
  cover: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  sheet: {
    maxHeight: '90%',
    flexGrow: 0,
    borderTopLeftRadius: radius.plate,
    borderTopRightRadius: radius.plate,
    backgroundColor: colors.surface,
  },
  content: { padding: spacing.gutter, gap: spacing.lg },
  title: { ...typography.display, color: colors.ink },
});
