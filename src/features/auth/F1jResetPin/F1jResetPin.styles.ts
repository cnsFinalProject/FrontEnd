// F1j 새 PIN 설정 모양, 12.10 F1j 1681:287(s1), 1681:184(s2, s3, 아래 고정 숫자판), 1681:655(s4 완료 조각), 주인 탁유진
// 판 셋(1 본인인증, 2 새 PIN, 3 한 번 더)은 위에서 아래로. s1 은 숫자판 없이 「본인인증 하기」를 아래 고정, s2 와 s3 은 숫자판이 아래.

import { StyleSheet } from 'react-native';

import { colors, layout, spacing } from '@/ui/theme';

/**
 * 안전 영역을 뺀 높이가 이보다 낮으면 머리 말풍선과 끝난 판을 빼서 지금 차례 판의 점이 숫자판 위에 보이게 한다(F1d 와 같은 방법).
 * 웹 목업에서 잰 값: 다 펼친 모양의 점 아래 끝 + 여유 2 + 숫자판 높이 366(아래 안전 영역 제외)
 */
export const COMPACT_HEIGHT = { first: 860, again: 940 } as const;

/**
 * 이보다도 낮으면(320x568 등) 위 단계 막대(F1j 는 숫자판 위아래 회색 글도)를 빼고 판 위 여백을 줄인다(F1d 와 같은 방법, PR #52 리뷰).
 * 웹 목업에서 잰 값
 */
export const TIGHT_HEIGHT = 640;

/** s4 완료 만세 수달(F1d 완료와 같음) */
export const OTTER_DONE_WIDTH = 195;

export const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  body: { paddingHorizontal: layout.plateX, paddingTop: spacing.md, gap: spacing.md },
  /** TIGHT_HEIGHT 아래: 판 위 여백도 줄인다 */
  bodyTight: { paddingTop: spacing.xs },
  footer: { gap: spacing.s },
  done: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: layout.plateX, paddingVertical: spacing.xl },
});
