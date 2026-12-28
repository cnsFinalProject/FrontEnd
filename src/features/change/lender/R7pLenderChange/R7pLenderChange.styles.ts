// 7p 모양, 피그마 1208 프론트 1994:1108(s1 1994:23, 거절됨 1994:127, 서명 기다림 1994:264), 주인 진성민(4.6.14)

import { StyleSheet } from 'react-native';

import { colors, radius, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  // 머리 말풍선은 받은 쪽(ReceivedHead)과 같은 자리
  head: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, marginBottom: -spacing.sm },

  /** 서명 줄 오른쪽 글 「서명 전」, 「다음 차례」 */
  turn: { ...typography.rowPill, color: colors.muted },
  turnNext: { color: colors.dueText },

  // 거절 상태 칸
  rejected: { paddingTop: spacing.base, paddingBottom: spacing.md, paddingHorizontal: spacing.lg, gap: spacing.m },
  rejectedHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.m },
  cross: { width: size.checkCircle, height: size.checkCircle, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.dangerBg },
  rejectedTitle: { ...typography.rowTitle, color: colors.ink, flexShrink: 1 },
  said: { gap: spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.s },
  until: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  untilText: { ...typography.bodyStrong, color: colors.ink, flexShrink: 1 },
  blocked: { ...typography.body, color: colors.muted },
});
