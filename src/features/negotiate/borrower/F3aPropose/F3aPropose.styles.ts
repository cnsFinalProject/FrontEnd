// F3aPropose 모양(구역 파일 S1~S4 도 같이 씀): 본문 좌우 12(판), 판 아래 버튼 좌우 20, 버튼 두 개 나란히, 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, layout, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  body: { paddingHorizontal: layout.plateX, paddingTop: spacing.lg, paddingBottom: spacing.xl, gap: spacing.lg },
  section: { gap: spacing.lg },
  actions: { gap: spacing.md, paddingHorizontal: layout.bottomButtonX - layout.plateX },
  pair: { flexDirection: 'row', gap: spacing.m },
  half: { flex: 1 },
  message: { flex: 1, alignItems: 'stretch', justifyContent: 'center', gap: spacing.lg, paddingHorizontal: layout.bottomButtonX },
  messageTitle: { ...typography.headline, color: colors.ink, textAlign: 'center' },
});
