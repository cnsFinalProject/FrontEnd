// F1d PIN 설정 모양, 피그마 1208 F1d 새 판 1681:46(s1, 아래 고정 숫자판 390x372), 1681:578(s3 가입 완료 390x844), 주인 탁유진
// s1, s2: 화면 틀(Page) 아래에 숫자판(PinPad)을 화면 폭 전체로 붙인다. s3: 앱바 없이 만세 수달 195 + 「가입을 마쳤어요」 + 판 + 「홈으로」.

import { StyleSheet } from 'react-native';

import { colors, gradients, layout, linearGradient, radius, shadow, spacing } from '@/ui/theme';

/**
 * 안전 영역을 뺀 높이가 이보다 낮으면 접힌 모양(수달 머리를 빼고, s2 는 접힌 s1 판도 뺌)으로 그린다. 지금 차례 판의 PIN 점이 숫자판 위에
 * 늘 보이게 한다(PR #37 리뷰). 웹 목업에서 잰 값: 다 펼친 모양의 점 아래 끝 s1 392, s2 472, 숫자판 높이 366(아래 안전 영역 제외), 여유 2
 * s1: 392 + 2 + 366 = 760, s2: 472 + 2 + 366 = 840. 예) 390x844(위 47, 아래 34) 는 763 이라 s1 은 펼치고 s2 는 접는다
 */
export const COMPACT_HEIGHT = { first: 760, again: 840 } as const;

/**
 * 이보다도 낮으면(320x568 등) 단계 막대를 빼고 판 위 여백을 줄인다. 접힌 모양의 점 아래 끝 237 + 2 + 366 = 605.
 * 막대와 여백을 빼면 점 아래 끝이 195 로 올라가 568(점 195, 숫자판 위 202)에서도 보인다
 */
export const TIGHT_HEIGHT = 605;

/** 피그마 s3 만세 수달 195 */
export const OTTER_DONE_WIDTH = 195;

export const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  body: { paddingHorizontal: layout.plateX, paddingTop: spacing.md, gap: spacing.md },
  /** TIGHT_HEIGHT 아래: 판 위 여백도 줄인다 */
  bodyTight: { paddingTop: spacing.xs },

  doneRoot: { flex: 1, backgroundColor: colors.surface },
  doneScroll: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: layout.plateX, paddingVertical: spacing.xl, gap: spacing.xl },
  donePlate: {
    padding: spacing.md,
    borderRadius: radius.plate,
    backgroundColor: gradients.plate[0],
    backgroundImage: linearGradient(gradients.plate),
    boxShadow: shadow.plate,
  },
  doneFooter: { paddingHorizontal: layout.bottomButtonX, paddingTop: spacing.md, paddingBottom: spacing.gutter },
});
