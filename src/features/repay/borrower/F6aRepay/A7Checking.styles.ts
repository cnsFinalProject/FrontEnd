// A7Checking 모양, 12.20 F6a a7 2308:1718: 판 「진행 상황」 안 세로 단계 타일 → 18 → 「결과는 알림으로 알려 드릴게요」 Bold 14 가운데
// → 「돈이 두 번 나가지 않아요. 이 화면을 닫아도 괜찮아요」 Regular 12 #5B6150 가운데 → 판 아래 22(송금 기록을 확인하기 전에는 글만 다르다). 주인 탁유진

import { StyleSheet } from 'react-native';

import { colors, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  notes: { alignItems: 'center', gap: spacing.xs, paddingTop: spacing.sm, paddingBottom: spacing.s },
  noteMain: { ...typography.bodyStrong, color: colors.ink, textAlign: 'center' },
  noteSub: { ...typography.caption, color: colors.muted, textAlign: 'center' },
});
