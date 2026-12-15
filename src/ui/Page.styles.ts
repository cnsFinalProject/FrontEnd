// Page 모양, 12.15 결 화면 틀(앱바 52, 좌우 16, 진행바 위 6), 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, layout, spacing, typography } from './theme';

export const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  appBar: {
    height: layout.appBar,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: layout.appBarX,
  },
  title: { ...typography.title, flex: 1, color: colors.ink },
  progress: { paddingHorizontal: layout.appBarX, paddingTop: spacing.sm },
  scroll: { flex: 1 },
  content: { flexGrow: 1, paddingBottom: spacing.gutter },
  footer: { paddingHorizontal: layout.bottomButtonX, paddingTop: spacing.md, backgroundColor: colors.surface },
});
