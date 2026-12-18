// AccountHelpLinks 모양, 피그마 F1g 새 판 1649:497~501
// 글자 Noto Sans KR 14 Regular #5B6150(typography.body, colors.muted), 세로선 1x12, 글자와 세로선 사이 약 20.

import { StyleSheet } from 'react-native';

import { colors, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  root: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.s },
  // 누르는 자리는 44 높이(size.touch). 글자 줄 자체는 피그마처럼 낮게 보인다
  link: { minHeight: size.touch, justifyContent: 'center', paddingHorizontal: spacing.md },
  pressed: { opacity: 0.6 },
  label: { ...typography.body, color: colors.muted },
  strong: { ...typography.bodyStrong, color: colors.action },
  divider: { width: 1, height: spacing.md, backgroundColor: colors.lineDivider },
});

/** 글자 둘레로 조금 더 눌리게 */
export const hitSlop = { top: spacing.xs, bottom: spacing.xs, left: spacing.xs, right: spacing.xs };
