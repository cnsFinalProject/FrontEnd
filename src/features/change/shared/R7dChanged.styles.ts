// 7d s2 「약속 문서」 카드 모양, 피그마 1208 프론트 7d s2(12.16). 머리와 번호 줄은 F4n 차용증 카드와 같은 값. 주인 진성민(4.6.4)

import { StyleSheet } from 'react-native';

import { borderWidth, colors, opacity, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  second: { marginTop: spacing.lg },
  /** 대체된 차용증은 흐리게 */
  old: { opacity: opacity.replaced },
  oldPill: { borderWidth: borderWidth.hairline, borderColor: colors.rejectLine, backgroundColor: colors.rejectBg },
  oldPillText: { color: colors.muted },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 43, paddingVertical: spacing.s, paddingHorizontal: spacing.lg, borderTopWidth: 1, borderTopColor: colors.lineSoft },
  label: { ...typography.homeSub, color: colors.muted },
  value: { ...typography.scheduleKid, flex: 1, color: colors.ink, textAlign: 'right' },
  button: { flexDirection: 'row', paddingHorizontal: spacing.md, paddingBottom: spacing.sm },
  making: { ...typography.note, color: colors.muted, textAlign: 'center', paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
});
