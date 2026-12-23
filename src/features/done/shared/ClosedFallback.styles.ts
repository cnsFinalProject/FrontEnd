// ClosedFallback 모양, 피그마 12.20 F9c a2 2362:962, F9e a1 2370:1106, F9d a1 2366:368 「아래 화면 (불러오기 전, 빈 틀)」. 주인 탁유진
// 머리: 흰 말풍선 98 높이(모서리 18/18/18/6) 안에 #ECEBE3 빈 줄 셋(라벨 84x12 r6, 줄 120x18, 150x18 r9, 사이 12와 8) + 오른쪽 수달 140.
// 판(plate) 위끝은 말풍선 위끝 + 112. 판 안: 빈 제목 줄 220x26 r8 → 12 → 빈 덩어리 r22(높이는 화면마다).

import { StyleSheet } from 'react-native';

import { bubbleCorners, colors, gradients, layout, linearGradient, radius, shadow, spacing } from '@/ui/theme';

export const styles = StyleSheet.create({
  body: { paddingHorizontal: layout.plateX, paddingTop: spacing.base },
  head: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', height: 112 },
  bubble: {
    height: 98,
    paddingTop: 16,
    paddingHorizontal: spacing.base + 2,
    gap: spacing.md,
    ...bubbleCorners,
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.bubble),
    boxShadow: shadow.bubble,
  },
  lineLabel: { width: 84, height: 12, borderRadius: 6, backgroundColor: colors.sunken },
  line1: { width: 120, height: 18, borderRadius: 9, backgroundColor: colors.sunken, marginTop: -spacing.xs },
  line2: { width: 150, height: 18, borderRadius: 9, backgroundColor: colors.sunken, marginTop: -spacing.xs },
  otter: { marginTop: -spacing.s },
  plate: {
    borderRadius: radius.plate,
    backgroundColor: colors.soft,
    backgroundImage: linearGradient(gradients.plate),
    boxShadow: shadow.plate,
    padding: spacing.md,
    gap: spacing.md,
  },
  titleBar: { width: 220, height: 26, borderRadius: 8, backgroundColor: colors.sunken, boxShadow: shadow.inputInset },
  block: { borderRadius: radius.cardLg, backgroundColor: colors.sunken, boxShadow: shadow.inputInset },
});
