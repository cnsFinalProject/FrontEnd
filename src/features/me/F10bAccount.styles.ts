// F10bAccount 모양, 12.10 F10b 1649:143: 머리 말풍선(새 규격 ui/BubbleHeader, 수달 「서류와 통장」), 판 사이 16,
// 판 안 한 줄 설명 Medium 14 #4E5738(왼쪽 4), 계좌 카드와 버튼은 판 안 폭 342. 주인 탁유진

import { StyleSheet } from 'react-native';

import { colors, layout, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  head: { paddingHorizontal: layout.plateX, paddingTop: spacing.lg },
  plates: { gap: spacing.lg },
  note: { ...typography.homeSub, color: colors.action, paddingHorizontal: spacing.xs },
  choices: { gap: spacing.md },
  loading: { paddingVertical: spacing.gutter },
  message: { alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.lg },
  messageText: { ...typography.bodyStrong, color: colors.ink, textAlign: 'center' },
});
