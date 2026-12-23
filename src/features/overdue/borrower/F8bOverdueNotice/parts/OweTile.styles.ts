// OweTile 모양, 12.20 F8b 2342:191: 흰 타일 342x80 r20, 「밀린 돈」 Bold 17 → 「2/28(일) 지남」 Medium 14 #5B6150(날짜 #B8382A),
// 오른쪽 「2회차」 Bold 13 올리브 + 「10만원」 Black 24(NextDueTile 과 같은 크기)

import { StyleSheet } from 'react-native';

import { colors, spacing, typography } from '@/ui/theme';

import { tileBase } from '../../../../contract/shared/parts/tile.styles';

export const styles = StyleSheet.create({
  root: { ...tileBase, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  when: { flexShrink: 1, gap: spacing.xs },
  title: { ...typography.rowTitle, color: colors.ink },
  date: { ...typography.homeSub, color: colors.muted },
  late: { color: colors.danger },
  what: { alignItems: 'flex-end' },
  name: { ...typography.rowPill, color: colors.action },
  amount: { ...typography.amountNext, color: colors.ink, fontVariant: ['tabular-nums'] },
});
