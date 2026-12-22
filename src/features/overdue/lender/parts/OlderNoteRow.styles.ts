// OlderNoteRow 모양, 12.20 F8d 2349:945: 줄 44 흐림 0.55, 라벨 #ECEBE3 알약(좌우 10, 위아래 4, Bold 12 #5B6150) → 13 → 글 Bold 14 #5B6150

import { StyleSheet } from 'react-native';

import { colors, radius, size, spacing, typography } from '@/ui/theme';

/** 피그마 「지난 알림」 줄 흐림(2349:945 op 0.55). 버튼 흐림(opacity.faded 0.4)과 다른 값 */
const OLD_OPACITY = 0.55;

export const styles = StyleSheet.create({
  root: { opacity: OLD_OPACITY },
  row: { minHeight: size.well, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  tag: { borderRadius: radius.pill, backgroundColor: colors.sunken, paddingHorizontal: spacing.m, paddingVertical: spacing.xs },
  tagText: { ...typography.label, color: colors.muted },
  text: { ...typography.bodyStrong, color: colors.muted, flexShrink: 1 },
});
