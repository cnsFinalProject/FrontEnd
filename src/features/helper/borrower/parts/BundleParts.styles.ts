// BundleParts, BundlePage 모양, 12.16 7j 1258:43296, 7k 1258:43809, 7l 1258:44258.
// 판 366(좌우 12) r28 안쪽 위아래 14 좌우 12, 타일 사이 12. 이름 원 24(Jua 12), 30(Jua 15), 32(Jua 16), 40 r18(Jua 19).
// 사람 알약 38 #F6F7EF 테두리 1 #DDE0CF(원 30, Bold 15.5), 7j 는 40 흰 75% 테두리 1 #CDD1B8 두께 2(원 32, Bold 16).
// 머리 말풍선은 좌우 16, 앱바 아래 말풍선 10, 수달 18, 판 152(수달 아래 10).
// 답 상태 칩 30 테두리 1.5 좌우 14 Bold 13.5. 판 아래 안내 Medium 13.5 줄 19.5, 버튼 자리 좌우 20 위 18.

import { StyleSheet } from 'react-native';

import { borderWidth, colors, gradients, layout, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

const TAG_LINE = 1;
const DOT = 12;
const STEM_GAP = 8;

export const styles = StyleSheet.create({
  plate: {
    marginHorizontal: layout.plateX,
    paddingVertical: spacing.base,
    paddingHorizontal: spacing.md,
    gap: spacing.md,
    borderRadius: radius.plate,
    backgroundColor: gradients.plate[1],
    backgroundImage: linearGradient(gradients.plate),
    boxShadow: shadow.plate,
  },
  // BubbleHeader 가 아래로 띄우는 16 에서 6 을 되돌려 판까지 10
  bubbleHead: { paddingHorizontal: spacing.lg, paddingTop: spacing.m, marginBottom: -spacing.sm },
  loading: { minHeight: 320, alignItems: 'center', justifyContent: 'center' },

  circle: {
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    backgroundColor: colors.soft,
    backgroundImage: linearGradient(gradients.avatar),
  },
  circleXs: { width: 24, height: 24 },
  circleSm: { width: 30, height: 30 },
  circleMd: { width: size.avatarSm, height: size.avatarSm },
  circleLg: { width: 40, height: 40, borderRadius: 18 },
  initial: { color: colors.action },
  initialXs: { ...typography.avatarXs },
  initialSm: { ...typography.avatarSend },
  initialMd: { ...typography.avatarSm },
  initialLg: { ...typography.avatarPair },

  tag: {
    minHeight: 38,
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingLeft: spacing.xs,
    paddingRight: spacing.base,
    borderRadius: radius.pill,
    borderWidth: TAG_LINE,
    borderColor: colors.personLine,
    backgroundColor: colors.field,
  },
  tagRaised: { minHeight: 40, gap: spacing.s, paddingLeft: 3, borderColor: colors.line, backgroundColor: colors.personVeil, boxShadow: shadow.personPill },
  tagName: { ...typography.cardTitle, color: colors.ink, flexShrink: 1 },
  tagNameRaised: { ...typography.value },

  chip: { minHeight: 30, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: spacing.md, borderRadius: radius.pill, borderWidth: borderWidth.pill },
  chipText: { ...typography.fieldLabel },
  chipWait: { backgroundColor: colors.answerWaitBg, borderColor: colors.newLine },
  chipWaitText: { color: colors.dueBadgeText },
  chipOk: { backgroundColor: colors.okSoft, borderColor: colors.answerOkLine },
  chipOkText: { color: colors.answerOkText },
  chipNo: { backgroundColor: colors.answerNoBg, borderColor: colors.answerNoLine },
  chipNoText: { color: colors.answerNoText },
  chipQuiet: { backgroundColor: colors.rejectBg, borderColor: colors.personLine },
  chipQuietText: { color: colors.muted },

  // 회차 줄기: 점 12 와 폭 3 줄. 줄은 점 가운데에서 8(점 반 6 + 사이 2) 띄운 곳부터 줄 끝까지
  rail: { width: DOT, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  dot: { width: DOT, height: DOT, borderRadius: radius.pill, backgroundColor: colors.action },
  dotHollow: { backgroundColor: colors.surface, borderWidth: 2.5, borderColor: colors.railDot },
  stem: { position: 'absolute', width: 3, backgroundColor: colors.railLine },
  stemStrong: { backgroundColor: colors.action },
  stemAbove: { top: 0, bottom: '50%', marginBottom: STEM_GAP },
  stemBelow: { top: '50%', bottom: 0, marginTop: STEM_GAP },

  unread: { ...typography.homeSub, color: colors.muted, textAlign: 'center', paddingVertical: spacing.gutter },
  note: { ...typography.noteMd, color: colors.muted, textAlign: 'center', marginTop: spacing.base, paddingHorizontal: spacing.gutter },
  buttons: { paddingHorizontal: layout.bottomButtonX, paddingTop: 18 },
  reason: { ...typography.rowPill, color: colors.muted, textAlign: 'center', marginBottom: spacing.m },
});
