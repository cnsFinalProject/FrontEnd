// HelperFrame 모양, 12.22 F5d 2444:71 (390 폭, 상태바 44 아래 기준):
// 흰 바탕, 제목 Jua 26 왼쪽 20 위 12 → 말풍선 205x98(왼쪽 12, 모서리 18/18/6/18, 안쪽 위 14 좌우 16, 작은 줄 Bold 13 올리브, 큰 줄 Jua 21)
// (위 114, 판 윗선 226 에서 14 위)와 수달 칸(오른쪽 18, 위 101, 판 뒤라 아래 15 나 10 이 가려짐) → 판 366(좌우 12). 판과 아래 버튼 사이 20 이상.
// 아래 고정 영역: 흰 바탕, 좌우 20, 위 12, 아래는 하단 탭 판에서 24 위.

import { StyleSheet } from 'react-native';

import { keepAll } from '@/ui/textWrap';
import { bubbleCorners, colors, gradients, layout, linearGradient, radius, shadow, spacing, typography } from '@/ui/theme';

/** 수달 칸 위끝(101)에서 판 윗선(226)까지. 칸의 나머지는 판이 가린다 */
export const OTTER_REST = 125;
/** 수달 칸 위끝(101)에서 말풍선 위끝(114)까지 */
const BUBBLE_DROP = 13;
const BUBBLE_WIDTH = 205;
const BUBBLE_HEIGHT = 98;

export const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  scroll: { flex: 1 },
  title: { ...typography.headlineLg, color: colors.ink, marginTop: spacing.md, marginLeft: spacing.xl },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: spacing.md, paddingLeft: layout.plateX, paddingRight: 18 },
  bubble: {
    width: BUBBLE_WIDTH,
    flexShrink: 1,
    minHeight: BUBBLE_HEIGHT,
    marginTop: BUBBLE_DROP,
    marginBottom: spacing.base,
    paddingTop: spacing.base,
    paddingBottom: spacing.sm,
    paddingHorizontal: spacing.lg,
    gap: spacing.xs,
    ...bubbleCorners,
    borderBottomLeftRadius: bubbleCorners.borderBottomRightRadius,
    borderBottomRightRadius: bubbleCorners.borderBottomLeftRadius,
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.bubble),
    boxShadow: shadow.bubble,
  },
  lead: { ...typography.rowPill, ...keepAll, color: colors.action },
  line: { ...typography.bubble, ...keepAll, color: colors.ink },
  otterSlot: { alignSelf: 'stretch', flexShrink: 0 },
  otter: { position: 'absolute', left: 0, right: 0, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  otterTop: { justifyContent: 'flex-start' },
  plate: { marginHorizontal: layout.plateX },
  emptyPlate: { minHeight: 320, borderRadius: radius.plate, alignItems: 'center', justifyContent: 'center', backgroundColor: gradients.plate[1], backgroundImage: linearGradient(gradients.plate), boxShadow: shadow.plate },
  footer: { paddingHorizontal: layout.bottomButtonX, paddingTop: spacing.md, backgroundColor: colors.surface },
  footerFlow: { marginTop: spacing.base },
});
