// InfoRow 모양, 12.20 F8b 2342:358: 줄 높이 44, 이름 Medium 13 #5B6150, 값 Bold 14 #101B38 오른쪽, 지난 날짜는 #B8382A

import { StyleSheet } from 'react-native';

import { colors, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  row: { minHeight: size.well, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  label: { ...typography.note, color: colors.muted, flexShrink: 0 },
  value: { ...typography.bodyStrong, color: colors.ink, flexShrink: 1, textAlign: 'right' },
  late: { color: colors.danger },
});
