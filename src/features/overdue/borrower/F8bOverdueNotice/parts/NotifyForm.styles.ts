// NotifyForm 모양, 12.20 F8b s3 2342:309: 흰 타일 342 r20, 안쪽 18, 라벨 Bold 13 #5B6150 → 10 → 날짜 칸 306x54 #F4F5EC r16 안쪽 그림자
// (안쪽 좌우 16, 값 Bold 17 #101B38, 달력 표시 24 올리브) → 24 → 「사정 (선택)」 여러 줄 칸(공통 Field).

import { StyleSheet } from 'react-native';

import { colors, radius, shadow, spacing, typography } from '@/ui/theme';

import { tileBase } from '../../../../contract/shared/parts/tile.styles';

export const styles = StyleSheet.create({
  root: { ...tileBase, paddingTop: 18, paddingBottom: 18, gap: spacing.gutter },
  group: { gap: spacing.m },
  label: { ...typography.rowPill, color: colors.muted },
  dateBox: {
    minHeight: 54,
    borderRadius: radius.btn,
    backgroundColor: colors.well,
    boxShadow: shadow.inputInset,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.s,
  },
  dateText: { ...typography.rowTitle, color: colors.ink },
  dateEmpty: { color: colors.placeholder },
});
