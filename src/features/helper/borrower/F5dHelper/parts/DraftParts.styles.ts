// DraftParts 모양, 12.22 F5d s4 2444:267 「바뀌는 회차」(파인 줄 뒤 줄 60), 2444:295 이유, 2444:298 보낼 말, 2444:302 보내기 전 확인(줄 간격 36),
// b9 2444:2388 사람마다 타일(이름 알약 + 오른쪽 Bold 15), s5 2444:342 남은 시간 타일(Black 30 + 「남음」).

import { StyleSheet } from 'react-native';

import { colors, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  gap8: { marginTop: spacing.s },
  before: { marginTop: spacing.s, marginBottom: spacing.m },
  why: { ...typography.homeSub, fontSize: typography.ledgerName.fontSize, lineHeight: 22, color: colors.ink, marginTop: spacing.sm },
  checks: { gap: spacing.base, marginTop: spacing.m, marginBottom: spacing.lg },
  person: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.s, marginBottom: spacing.base, marginLeft: -spacing.xs },
  personTitle: { ...typography.ledgerName, color: colors.ink },
  time: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  timeValue: { ...typography.amountCard, color: colors.ink, fontVariant: ['tabular-nums'] },
  timeUnit: { ...typography.unit, color: colors.unit },
  // 보내기 버튼 글 칸: 버튼 폭을 다 쓰고 가운데. 모자라면 FitText 가 글자를 줄인다(F5c BorrowerFooter 와 같은 방법)
  sendLabel: { flex: 1, justifyContent: 'center' },
  pills: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.s, marginLeft: -spacing.xs },
  pillNote: { ...typography.note, color: colors.muted, flexShrink: 1, marginLeft: spacing.xs },
  batchRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.s, paddingVertical: spacing.m, marginLeft: -spacing.xs },
});
