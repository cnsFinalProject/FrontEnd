// F3fWithdrawn 모양: 머리 말풍선, 판, 버튼(화면 좌우 20 = 판 여백 12 + 8), 주인 진성민

import { StyleSheet } from 'react-native';

import { layout, spacing } from '@/ui/theme';

export const styles = StyleSheet.create({
  section: { gap: spacing.lg },
  actions: { gap: spacing.xs, paddingHorizontal: layout.bottomButtonX - layout.plateX },
});
