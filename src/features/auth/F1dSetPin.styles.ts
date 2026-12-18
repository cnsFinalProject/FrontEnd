// F1d PIN 설정 모양, 피그마 1208 F1d 새 판 1681:46(s1, 아래 고정 숫자판 390x372), 1681:578(s3 가입 완료 390x844), 주인 탁유진
// s1, s2: 화면 틀(Page) 아래에 숫자판(PinPad)을 화면 폭 전체로 붙인다. s3: 앱바 없이 만세 수달 195 + 「가입을 마쳤어요」 + 판 + 「홈으로」.

import { StyleSheet } from 'react-native';

import { colors, gradients, layout, linearGradient, radius, shadow, spacing } from '@/ui/theme';

/** 이 높이보다 낮은 화면은 수달 머리를 뺀다(360x640 에서 PIN 점이 숫자판에 가렸음). 피그마 기준 844 */
export const COMPACT_HEIGHT = 760;

/** 피그마 s3 만세 수달 195 */
export const OTTER_DONE_WIDTH = 195;

export const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  body: { paddingHorizontal: layout.plateX, paddingTop: spacing.md, gap: spacing.md },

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
