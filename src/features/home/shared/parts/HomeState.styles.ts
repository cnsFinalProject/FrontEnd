// HomeState 모양: 흰 바탕(홈 시안 v2 결), 가운데 제목 Jua 21 + 서버 안내 한 줄 + 흰 입체 버튼

import { StyleSheet } from 'react-native';

import { colors, layout, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: layout.screenX, gap: spacing.s },
  title: { ...typography.title, color: colors.ink, textAlign: 'center' },
  sub: { ...typography.body, color: colors.muted, textAlign: 'center' },
  button: { alignSelf: 'stretch', marginTop: spacing.lg },
});
