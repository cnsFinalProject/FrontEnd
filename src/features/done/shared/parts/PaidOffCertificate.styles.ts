// PaidOffCertificate 모양, 피그마 12.20 F9c 2362:188(완납 확인서), 2362:258(거래 내역 증명서). 주인 탁유진
// 흰 타일 342 r20(약속 상세 타일과 같은 면), 위 18 제목 Bold 16 + 번호 배지 → 14 → 가운데 묶음(작은 이름 Medium 13, 큰 수 Black 38,
// 「300,000원」 Medium 14, 확인 한 줄 Medium 13 올리브) → 표 줄 40(영수증 표 줄과 같음) → 16 → 「회차 표」 Bold 13 올리브 →
// 10 → 표 318 r14 #F6F7F0(머리 Medium 11 #8A8F7C, 줄 30 Bold 12.5 / Medium 12.5, 점선) → 14 → 파인 줄 318x60 「남은 돈」 →
// 16 → 확인 문구 Medium 13 lh20 ink. 증명서 송금 칸은 146 높이: 이름 Bold 15 + 금액, 보낸 쪽 → 받은 쪽 Medium 13,
// 칸 넷(이름 Medium 11 #8A8F7C, 값 Bold 12.5) 두 줄, 칸 사이 점선. 합계 띠 318x140(이름 Bold 14 #5B6150, 값 Black 17).

import { StyleSheet } from 'react-native';

import { colors, radius, spacing, typography } from '@/ui/theme';

import { tileBase, wellBase } from '../../../contract/shared/parts/tile.styles';

/** 송금 칸 두 번째 열 시작(피그마 42 → 190) */
const GRID_COL = 148;

/** 회차 표 칸 폭. wide = 390 폭 피그마(회차 48~106, 날짜 106~194, 금액 오른쪽 끝 232, 번호 242), narrow = 좁은 화면 */
export const tableCols = {
  wide: StyleSheet.create({ name: { width: 58 }, date: { width: 88 }, amount: { width: 38, alignItems: 'flex-end' } }),
  narrow: StyleSheet.create({ name: { width: 48 }, date: { width: 70 }, amount: { width: 40, alignItems: 'flex-end' } }),
};

export const styles = StyleSheet.create({
  root: { ...tileBase, paddingTop: 18, paddingBottom: spacing.base },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.s },
  title: { ...typography.value, color: colors.ink },
  center: { alignItems: 'center', marginTop: spacing.base, marginBottom: spacing.s },
  centerLabel: { ...typography.note, color: colors.muted },
  centerBig: { ...typography.amount, color: colors.ink, fontVariant: ['tabular-nums'] },
  centerFull: { ...typography.homeSub, color: colors.muted },
  issued: { ...typography.note, color: colors.action, marginTop: spacing.m, textAlign: 'center' },
  sub: { ...typography.notice, color: colors.action, marginTop: spacing.lg },
  table: { marginTop: spacing.m, marginHorizontal: -6, borderRadius: radius.lg, backgroundColor: colors.field, paddingHorizontal: spacing.md, paddingVertical: spacing.m },
  // 회차 표 칸(피그마 2362:221, 표 안쪽 294): 회차 48 → 날짜 106 → 금액 오른쪽 끝 232 → 10 → 영수증 번호 242~345.
  // 영수증 번호는 자르지 않는다. 좁은 화면(380 미만)은 칸을 좁히고 번호를 11 로 줄인다. 그래도 모자라면 두 줄
  tableRow: { minHeight: 30, flexDirection: 'row', alignItems: 'center', paddingVertical: 3 },
  tableHead: { minHeight: 18, flexDirection: 'row', alignItems: 'center' },
  // 피그마도 번호(103)가 점선 끝(342)을 3 넘는다. 표 안쪽 여백으로 4 를 더 써서 390 폭에서 한 줄
  colNo: { flex: 1, minWidth: 0, marginLeft: spacing.m, marginRight: -spacing.xs },
  cellNoNarrow: { fontSize: 11, lineHeight: 15 },
  headText: { ...typography.tileCount, color: colors.mutedSoft },
  cellStrong: { ...typography.badge, color: colors.ink },
  cell: { ...typography.count, color: colors.ink },
  cellMuted: { ...typography.count, color: colors.muted },
  well: { ...wellBase, minHeight: 60, marginTop: spacing.base, marginHorizontal: -6 },
  wellLabel: { ...typography.bodyStrong, color: colors.muted },
  wellRight: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.xs },
  wellValue: { ...typography.amountMd, color: colors.ink, letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
  wellUnit: { ...typography.unit, color: colors.unit },
  statement: { ...typography.noteLoose, color: colors.ink, marginTop: spacing.lg },
  block: { paddingVertical: spacing.md, gap: spacing.xs },
  blockHead: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.s },
  blockTitle: { ...typography.ledgerName, color: colors.ink },
  blockRoute: { ...typography.note, color: colors.muted },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.md, marginTop: spacing.m },
  gridCell: { width: GRID_COL, gap: 3 },
  gridLabel: { ...typography.tileCount, color: colors.mutedSoft },
  gridValue: { ...typography.badge, color: colors.ink },
  totals: { ...wellBase, flexDirection: 'column', alignItems: 'stretch', marginTop: spacing.s, marginHorizontal: -6, paddingVertical: spacing.base, gap: spacing.md },
  totalRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  totalLabel: { ...typography.bodyStrong, color: colors.muted },
  totalValue: { ...typography.scheduleAmount, color: colors.ink, fontVariant: ['tabular-nums'] },
});
