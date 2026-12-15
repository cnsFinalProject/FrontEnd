// StepProgress 모양, 12.15 결 진행바(칸 6 높이 r3, 라벨 11 Bold), 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, radius, size, spacing, typography } from './theme';

export const styles = StyleSheet.create({
  root: { flexDirection: 'row', gap: spacing.sm },
  step: { flex: 1 },
  bar: { height: size.progressBar, borderRadius: radius.bar, backgroundColor: colors.dotEmpty },
  barDone: { backgroundColor: colors.action },
  barCurrent: { backgroundColor: colors.due },
  label: { ...typography.meta, marginTop: spacing.xs + 1, color: colors.mutedSoft },
  labelCurrent: { color: colors.ink },
});
