// F10g PIN 바꾸기 모양, 12.10 F10g 1681:438(390x1179, 아래 고정 숫자판, 숫자판 위 회색 글 없음), 주인 탁유진
// 머리 말풍선(수달 「노트북 + 비밀번호」, 「내 정보」), 판 셋(1 지금 PIN, 2 새 PIN, 3 한 번 더). 끝난 판은 접힌 한 줄.

import { StyleSheet } from 'react-native';

import { colors, layout, spacing } from '@/ui/theme';

/**
 * 안전 영역을 뺀 높이가 이보다 낮으면 머리 말풍선(과 s3 에서는 접힌 새 PIN 판)을 빼서 지금 차례 판의 점이 숫자판 위에 보이게 한다.
 * 웹 목업에서 잰 값: 다 펼친 모양의 점 아래 끝 + 여유 2 + 숫자판 높이(아래 안전 영역 제외)
 */
export const COMPACT_HEIGHT = { current: 780, first: 860, again: 900 } as const;

/**
 * 이보다도 낮으면(320x568 등) 위 단계 막대(F1j 는 숫자판 위아래 회색 글도)를 빼고 판 위 여백을 줄인다(F1d 와 같은 방법, PR #52 리뷰).
 * 웹 목업에서 잰 값
 */
export const TIGHT_HEIGHT = 640;

export const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  body: { paddingHorizontal: layout.plateX, paddingTop: spacing.md, gap: spacing.md },
  /** TIGHT_HEIGHT 아래: 판 위 여백도 줄인다 */
  bodyTight: { paddingTop: spacing.xs },
});
