// F6aRepay 모양(구역이 같이 쓰는 것), 12.20 F6a 2308:26, F6g 2339:43, 주인 탁유진
// 머리 말풍선(위 14) → 판(좌우 12, 판 사이 16), 아래 고정 영역의 작은 안내 한 줄(Bold 13 #5B6150 가운데, 버튼 위 10),
// 버튼 둘 줄(흰 124 + 사이 10 + 주 216, F5b, F6f 와 같은 비율).
// F6b s4 「약속 끝」 판 안 링크(2316:1235): 카드 아래 18(판 안 사이 12 + 6), Bold 14 #5B6150 가운데.

import { StyleSheet } from 'react-native';

import { colors, layout, spacing, typography } from '@/ui/theme';

/** F6b s4 링크의 누르는 자리(글 둘레로 넓힘, 모양은 그대로) */
export const doneLinkHitSlop = { top: spacing.md, bottom: spacing.md, left: spacing.s, right: spacing.s };

export const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: layout.plateX, paddingTop: spacing.base },
  plates: { gap: spacing.lg },
  footer: { gap: spacing.m },
  footerHint: { ...typography.rowPill, color: colors.muted, textAlign: 'center' },
  buttons: { flexDirection: 'row', gap: spacing.m },
  detailButton: { flex: 124 },
  mainButton: { flex: 216 },
  doneLink: { alignSelf: 'center', marginTop: spacing.sm },
  doneLinkText: { ...typography.bodyStrong, color: colors.muted, textAlign: 'center' },
});
