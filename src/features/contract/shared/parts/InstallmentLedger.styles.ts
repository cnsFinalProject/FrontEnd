// InstallmentLedger 모양, 12.18 F5a 2204:85: 흰 타일(tile.styles), 「회차 원장」 Bold 13 올리브, 줄 60 높이.
// 세로 막대 8x30 r4(낸 회차 초록 그라데, 이번 차례 노란 고리 2, 나머지 비움) → 12 → 회차 이름 Bold 15 / 날짜 Medium 13 #5B6150
// → 금액 Bold 15 오른쪽 맞춤(x254) → 12 → 배지 자리 82(x266~348, 배지는 왼쪽 맞춤). 줄 사이 점선 1.5 #E2E4D4.

import { StyleSheet } from 'react-native';

import { colors, gradients, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

import { tileBase } from './tile.styles';

/** 배지 자리 폭(피그마 x266 ~ 타일 안 오른쪽 348) */
const BADGE_SLOT = 82;
/** 좁은 화면 배지 자리 폭: 가장 넓은 배지 「이번 차례」(Bold 13 + 좌우 11)가 들어가는 폭. 줄마다 배지가 달라도 금액 칸이 같은 곳에 선다 */
const BADGE_SLOT_NARROW = 78;

export const styles = StyleSheet.create({
  root: { ...tileBase, paddingBottom: spacing.xs },
  title: { ...typography.rowPill, color: colors.action, marginBottom: spacing.xs },
  // 줄 높이 60. 좁은 화면에서 날짜 줄이 두 줄이 되면 그만큼 늘어난다(390 폭은 한 줄이라 60 그대로)
  // 위아래 8 은 두 줄이 되었을 때 제목, 점선에 붙지 않게(한 줄이면 60 안에 들어가 높이는 그대로)
  row: { minHeight: size.ledgerRow, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.s },
  main: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  // 좁은 화면(380 미만): 줄 안 간격 12 → 8, 배지 자리 82 → 78(가장 넓은 배지 폭, 줄마다 금액이 같은 곳에 섬)
  rowNarrow: { gap: spacing.s },
  mainNarrow: { gap: spacing.s },
  bar: {
    width: size.ledgerBarWidth,
    height: size.ledgerBar,
    borderRadius: radius.xs,
    backgroundColor: colors.sunken,
    boxShadow: shadow.barInset,
    overflow: 'hidden',
  },
  barCurrent: { boxShadow: `${shadow.barInset}, ${shadow.dueRing}`, overflow: 'visible' },
  fill: { flex: 1, backgroundColor: colors.action, backgroundImage: linearGradient(gradients.paid), boxShadow: shadow.barPaid },
  names: { flex: 1, minWidth: 0, gap: spacing.xs },
  name: { ...typography.ledgerName, color: colors.ink },
  sub: { ...typography.note, color: colors.muted },
  late: { color: colors.danger },
  amount: { ...typography.ledgerName, color: colors.ink, fontVariant: ['tabular-nums'] },
  badge: { width: BADGE_SLOT, alignItems: 'flex-start' },
  badgeNarrow: { width: BADGE_SLOT_NARROW },
});
