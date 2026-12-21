// 약속 상세 흰 타일 공통 면(12.18 F5a 2204:76 「다음 받을 날」, 2204:85 「회차 원장」, 2204:120 「차용증」), 주인 탁유진
// 342 폭 r20, 흰→#FAFAF5, 두께 4 #CDD1B8 + 퍼짐(shadow.tileHome), 안쪽 왼쪽 18, 위 16. 파인 줄(well)도 여러 타일이 같이 쓴다.

import { colors, gradients, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

/** 타일 안 왼쪽 여백(타일 24 → 글 42) */
export const TILE_X = 18;

export const tileBase = {
  borderRadius: radius.card,
  backgroundColor: colors.surface,
  backgroundImage: linearGradient(gradients.tile),
  boxShadow: shadow.tileHome,
  paddingHorizontal: TILE_X,
  paddingVertical: spacing.lg,
} as const;

/** 파인 줄 318x44 r14 #F4F5EC + 안쪽 그림자, 안쪽 좌우 14 (2204:81) */
export const wellBase = {
  minHeight: size.well,
  borderRadius: radius.lg,
  backgroundColor: colors.well,
  boxShadow: shadow.inputInset,
  paddingHorizontal: spacing.base,
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: spacing.s,
} as const;

export const wellLabel = { ...typography.rowPill, color: colors.muted } as const;
