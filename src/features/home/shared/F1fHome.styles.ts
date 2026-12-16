// F1fHome 모양, 12.10 F1f s1 홈(1649:226, 상태 표시줄 아래 기준 y):
// 수달 132x128 x36 y66, 말풍선 179x66 x195 y86(18/18/18/6, 안쪽 위 10 좌우 14 아래 11, 첫 줄 Bold 12 올리브, 사이 8, 큰 줄 Jua 18)
// 돈 타일 판 358 r28 x16 y178(안쪽 위 26 좌우 14 아래 16, 타일 사이 8). 수달 아래 16 이 판 위에 겹쳐 판 앞에 그린다.
// 「내 약속」 판 358 x16 y329, 위만 r28(그라데 #EEF1E1→#E3E7D2), 제목 Jua 21 위 22 왼쪽 18, 「완납 포함」 Bold 11 + 작은 스위치 오른쪽 18.
// 고르기 바닥 좌우 12 위 10, 카드 좌우 12 위 12 사이 14. 버튼 342x54 x24, 하단 탭 위 14. 흰 가림판은 버튼 위 40 부터.

import { StyleSheet } from 'react-native';

import { bubbleCorners, colors, fadeToWhite, gradients, layout, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

/** 머리줄(위 14 + 종 44) 아래부터 판 위까지 = 178 - 58 */
const GREET_HEIGHT = 120;

export const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  scroll: { flex: 1 },
  content: { flexGrow: 1 },
  greet: { height: GREET_HEIGHT, zIndex: 1 },
  otter: { position: 'absolute', left: 36, top: spacing.s },
  bubble: {
    position: 'absolute',
    right: layout.screenXHome,
    top: spacing.section,
    width: size.homeBubble,
    paddingTop: spacing.m,
    paddingHorizontal: spacing.base,
    paddingBottom: 11,
    gap: spacing.s,
    ...bubbleCorners,
    backgroundColor: gradients.bubble[1],
    backgroundImage: linearGradient(gradients.bubble),
    boxShadow: shadow.bubble,
  },
  hello: { ...typography.label, lineHeight: 14, color: colors.action },
  line: { ...typography.homeLine, color: colors.ink },
  tilePlate: {
    flexDirection: 'row',
    gap: spacing.s,
    marginHorizontal: layout.screenXHome,
    paddingTop: 26,
    paddingHorizontal: spacing.base,
    paddingBottom: spacing.lg,
    borderRadius: radius.plate,
    backgroundColor: gradients.plate[1],
    backgroundImage: linearGradient(gradients.plate),
    boxShadow: shadow.homePlate,
  },
  panel: {
    flexGrow: 1,
    marginTop: 22,
    marginHorizontal: layout.screenXHome,
    paddingTop: 22,
    paddingHorizontal: spacing.md,
    borderTopLeftRadius: radius.plate,
    borderTopRightRadius: radius.plate,
    backgroundColor: gradients.panel[1],
    backgroundImage: linearGradient(gradients.panel),
    boxShadow: shadow.homePanel,
  },
  panelHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 6, marginBottom: spacing.m },
  panelTitle: { ...typography.title, color: colors.ink },
  completed: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  completedText: { ...typography.meta, color: colors.muted },
  cards: { marginTop: spacing.md, gap: spacing.base },
  empty: { ...typography.note, color: colors.muted, textAlign: 'center', paddingVertical: spacing.gutter },
  cover: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundImage: fadeToWhite },
  button: { position: 'absolute', left: spacing.gutter, right: spacing.gutter },
});
