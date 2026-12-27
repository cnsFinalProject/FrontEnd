// F5fCalendar 모양, 피그마 F5f s1 2301:138 (390 폭, 상태바 44 아래 기준):
// 흰 바탕, 제목 Jua 26 왼쪽 20 위 12 → 22 → 말풍선 222x134(왼쪽 12, 모서리 18/18/6/18, 안쪽 16/18, 큰 줄 Jua 22, 6, 작은 줄 Medium 14 / 20)
// 와 수달 140(오른쪽 18, 아래 11 이 판 위에 겹쳐 판 앞) → 16 → 판 366 r28(좌우 12). 판 안 좌우 12, 아래 18.
// 달 넘기기 줄: 위 14, 원 40(판 끝에서 14), 가운데 Jua 22. 12 아래 달력 타일. 22 아래 그날 제목 Jua 19(왼쪽 18), 10 아래 약속 타일.
// 약속 없는 날 한 줄 Medium 16 은 타일 20 아래 높이 40(e1).

import { StyleSheet } from 'react-native';

import { keepAll } from '@/ui/textWrap';
import { bubbleCorners, colors, gradients, layout, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

/** 수달 그림 아래끝(273)이 판 윗선(262)에 걸치는 높이 */
const OTTER_OVERLAP = 11;
/** 말풍선 최소 높이. 글이 짧은 「불러오는 중」에도 판이 움직이지 않게 */
const BUBBLE_HEIGHT = 134;
/** 판 안쪽 12 에서 그날 제목(왼쪽 18)까지 */
const TEXT_INSET = 6;

export const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  title: { ...typography.headlineLg, color: colors.ink, marginTop: spacing.md, marginLeft: spacing.xl },
  // 말풍선 222 + 수달 140 이 2 겹친다(말풍선 오른끝 234, 수달 왼끝 232). 좁은 화면에서는 말풍선이 준다
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 22, paddingLeft: layout.plateX, paddingRight: 18, zIndex: 1 },
  bubble: {
    width: size.calendarBubble,
    flexShrink: 1,
    minHeight: BUBBLE_HEIGHT,
    marginRight: -spacing.xxs,
    marginBottom: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: 15,
    paddingHorizontal: 18,
    gap: spacing.sm,
    ...bubbleCorners,
    borderBottomLeftRadius: bubbleCorners.borderBottomRightRadius,
    borderBottomRightRadius: bubbleCorners.borderBottomLeftRadius,
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.bubble),
    boxShadow: shadow.bubble,
  },
  line: { ...typography.display, ...keepAll, color: colors.ink },
  sub: { ...typography.homeSub, ...keepAll, color: colors.muted },
  otter: { marginBottom: -OTTER_OVERLAP },
  plate: {
    marginHorizontal: layout.plateX,
    paddingTop: spacing.base,
    paddingHorizontal: spacing.md,
    paddingBottom: 18,
    borderRadius: radius.plate,
    backgroundColor: gradients.plate[1],
    backgroundImage: linearGradient(gradients.plate),
    boxShadow: shadow.firstPlate,
  },
  nav: { flexDirection: 'row', alignItems: 'center', marginHorizontal: spacing.xxs, marginBottom: spacing.md },
  navButton: {
    width: size.calendarNav,
    height: size.calendarNav,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: gradients.round[1],
    backgroundImage: linearGradient(gradients.round),
    boxShadow: shadow.whiteButton,
  },
  month: { ...typography.display, flex: 1, color: colors.ink, textAlign: 'center' },
  day: { marginTop: 22, gap: spacing.m },
  dayTitle: { ...typography.bubbleHome, color: colors.inkStrong, marginLeft: TEXT_INSET },
  none: { minHeight: 40, marginTop: spacing.xl, alignItems: 'center', justifyContent: 'center' },
  noneText: { ...typography.calendarNone, color: colors.muted, textAlign: 'center' },
});
