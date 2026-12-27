// RepayCards 모양, 12.22 F5d s1 모자란 돈 2444:92(살구 342x140: 라벨 Bold 12 → Black 38 + 단위 Bold 13 → 막대), s4 갚을 약속 2444:247(342x170),
// 낼 돈 타일 2444:107(342x138: 제목 Bold 17, 둘째 줄 Medium 14, 오른쪽 Black 24, 파인 줄). 카드 면은 약속 카드(PeerHeader)와 같다.

import { StyleSheet } from 'react-native';

import { colors, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  amount: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: spacing.sm, marginLeft: 3 },
  note: { ...typography.note, color: colors.muted, marginTop: spacing.md },
  due: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.s },
  dueTexts: { flexGrow: 1, flexShrink: 1, flexBasis: 150, gap: spacing.sm },
  dueTitle: { ...typography.rowTitle, lineHeight: 22, color: colors.ink },
  dueSub: { ...typography.homeSub, color: colors.muted },
  dueLate: { color: colors.danger },
  dueAmount: { ...typography.amountNext, color: colors.ink, fontVariant: ['tabular-nums'] },
  /** b7 거절 칸 아래 두 줄 Medium 14 올리브(2444:2244) */
  rejectionNote: { ...typography.homeSub, color: colors.action },
  dueWell: { marginTop: spacing.base },
});
