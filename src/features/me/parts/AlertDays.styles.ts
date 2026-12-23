// AlertDays 모양, 피그마 1208 F10h 2188:3425 를 잰 값(342x118 r20). 주인 탁유진
// 머리 글 Bold 13 올리브(위 16, 왼쪽 18). 점 12 올리브 + 흰 테두리 2, 줄 굵기 4 #D9DDC6, 마지막 점에서 갚는 날까지 점선 2 #B9BEA3,
// 갚는 날 원 22 흰 면 + 테두리 2 #E8B21C, 글 Medium 12(갚는 날은 Bold 12 #B7791F). 칸은 같은 폭(65.5). 꺼지면 카드 전체 40%.

import { StyleSheet } from 'react-native';

import { borderWidth, colors, fonts, gradients, linearGradient, opacity, radius, shadow, spacing, typography } from '@/ui/theme';

const GOAL = 22;
/** 점 12 + 흰 테두리 2 */
const DOT = 16;
const BAR = 4;

export const styles = StyleSheet.create({
  root: {
    paddingTop: spacing.base + 1,
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.sm + 1,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.tile),
    boxShadow: shadow.tile,
  },
  off: { opacity: opacity.faded },
  title: { ...typography.rowPill, color: colors.action, paddingHorizontal: spacing.m + 1 },
  line: { flexDirection: 'row', marginTop: spacing.xl },
  cell: { flex: 1, alignItems: 'center', gap: spacing.s + 1 },
  track: { alignSelf: 'stretch', height: GOAL, alignItems: 'center', justifyContent: 'center' },
  // 이 칸 가운데에서 다음 칸 가운데까지. 다음 칸의 점이 위에 그려진다
  bar: { position: 'absolute', left: '50%', width: '100%', height: BAR, top: (GOAL - BAR) / 2, borderRadius: BAR / 2, backgroundColor: colors.track },
  dash: {
    position: 'absolute',
    left: '50%',
    width: '100%',
    top: (GOAL - borderWidth.selected) / 2,
    paddingLeft: DOT / 2,
    paddingRight: GOAL / 2 + 1,
  },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, borderWidth: borderWidth.selected, borderColor: colors.surface, backgroundColor: colors.action },
  goal: { width: GOAL, height: GOAL, borderRadius: GOAL / 2, borderWidth: borderWidth.selected, borderColor: colors.due, backgroundColor: colors.surface },
  day: { ...typography.label, fontFamily: fonts.medium, color: colors.muted, textAlign: 'center' },
  goalText: { fontFamily: fonts.bold, color: colors.dueText },
});
