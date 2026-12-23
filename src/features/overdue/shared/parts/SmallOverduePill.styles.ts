// SmallOverduePill 모양, 12.20 F8b 2342:366: 높이 30 r15, 테두리 1.5, 칸 좌우 10, 글 Bold 13(약속 카드 작은 알약과 같은 크기)

import { StyleSheet } from 'react-native';

import { borderWidth, radius, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  root: { height: size.smallPill, borderRadius: radius.pill, borderWidth: borderWidth.pill, flexDirection: 'row', overflow: 'hidden' },
  cell: { justifyContent: 'center', paddingHorizontal: spacing.m },
  text: { ...typography.rowPill },
});
