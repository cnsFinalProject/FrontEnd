// NextDueTile 모양, 12.18 F5a 2204:76: 흰 타일, 제목 Bold 17 + 날짜 Medium 14 #5B6150(사이 7), 오른쪽 회차 Bold 13 올리브 + 금액 Black 24,
// 위 묶음 아래 17 → 파인 줄 44(사이 8, F5c 2243:1614, 2243:2193) → (들어옴만) 12 → 안내 Medium 13 / 20 #5B6150(12.20 F6e 2321:338).

import { StyleSheet } from 'react-native';

import { colors, spacing, typography } from '@/ui/theme';

import { tileBase, wellBase, wellLabel } from './tile.styles';

export const styles = StyleSheet.create({
  root: tileBase,
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: spacing.md },
  when: { flexShrink: 1, gap: spacing.xs },
  title: { ...typography.rowTitle, color: colors.ink },
  date: { ...typography.homeSub, color: colors.muted },
  late: { color: colors.danger },
  what: { alignItems: 'flex-end' },
  name: { ...typography.rowPill, color: colors.action },
  amount: { ...typography.amountNext, color: colors.ink, fontVariant: ['tabular-nums'] },
  // 파인 줄은 타일 안 12(글은 18)에서 시작한다(2204:81 x36)
  wells: { gap: spacing.s, marginHorizontal: -spacing.sm, marginTop: 17 },
  well: wellBase,
  wellLabel,
  note: { ...typography.noteLoose, color: colors.muted, marginTop: spacing.md },
});
