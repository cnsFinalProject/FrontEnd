// MessageBox 모양, 12.20 F8b 2342:321: 흰 타일 342 r20, 위 18 라벨 Bold 13 #4E5738(아이디 Medium 12 #8A8F7C 오른쪽),
// 아래 10 → 상자 306 #F3F4EC, 안쪽 좌우 14 위아래 12, 글 Medium 15 / 22 #101B38.
// 상자 모서리는 말풍선 모양: 위 두 곳과 오른쪽 아래 14, 왼쪽 아래만 4(덤프에 r 없음, f8b_2342-55.png s3, f8d_2349-52.png s1 PNG 실측).

import { StyleSheet } from 'react-native';

import { colors, fonts, radius, spacing, typography } from '@/ui/theme';

import { tileBase } from '../../../contract/shared/parts/tile.styles';

export const styles = StyleSheet.create({
  root: { ...tileBase, paddingTop: 18, paddingBottom: 18, gap: spacing.m },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.s },
  label: { ...typography.rowPill, color: colors.action },
  side: { ...typography.label, fontFamily: fonts.medium, color: colors.mutedSoft, flexShrink: 1 },
  box: {
    backgroundColor: colors.badgeQuiet,
    borderRadius: radius.lg,
    borderBottomLeftRadius: radius.xs,
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
  },
  text: { ...typography.toastTitle, fontFamily: fonts.medium, lineHeight: 22, color: colors.ink },
});
