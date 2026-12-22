// CheckingSteps 모양, 12.20 F6a a7 세로 단계 3개 2308:1776(342x218 r20 흰 타일), 주인 탁유진
// 단계 표시 원 26(왼쪽 21, 위 20), 글은 원 오른쪽 13: 제목 Bold 15, 아래 5 설명 Regular 12 #5B6150. 단계 사이 64, 원 사이 잇는 선 2x30(위아래 4).
// 끝남 = 올리브 원 + 흰 체크, 잇는 선 #76805A. 지금 = #FCEFC2 + 금색 테두리 2 + 금색 점 10, 제목 #6B4E00, 잇는 선 #E2E4D4. 아직 = #ECEBE3 + 테두리 1.5 #CDD1B8, 제목 #5B6150.

import { StyleSheet } from 'react-native';

import { colors, gradients, radius, size, spacing, typography } from '@/ui/theme';

import { tileBase } from '../../../../contract/shared/parts/tile.styles';

const DOT = spacing.m;

export const styles = StyleSheet.create({
  root: { ...tileBase, paddingTop: spacing.xl, paddingBottom: spacing.xl, paddingLeft: spacing.xl + 1 },
  step: { flexDirection: 'row', gap: spacing.md + 1 },
  rail: { width: size.checkCircle, alignItems: 'center' },
  mark: { width: size.checkCircle, height: size.checkCircle, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  markDone: { backgroundColor: colors.action },
  markNow: { backgroundColor: colors.dueBadgeSoft, borderWidth: 2, borderColor: colors.due },
  markTodo: { backgroundColor: colors.sunken, borderWidth: 1.5, borderColor: colors.line },
  dot: { width: DOT, height: DOT, borderRadius: radius.pill, backgroundColor: colors.due },
  link: { width: 2, flex: 1, minHeight: spacing.section, marginVertical: spacing.xs },
  linkDone: { backgroundColor: gradients.paid[0] },
  linkLater: { backgroundColor: colors.ledgerLine },
  texts: { flex: 1, gap: spacing.xs + 1, paddingBottom: spacing.base },
  textsLast: { paddingBottom: 0 },
  title: { ...typography.ledgerName, color: colors.ink },
  titleNow: { color: colors.dueBadgeText },
  titleTodo: { color: colors.muted },
  sub: { ...typography.caption, color: colors.muted },
});
