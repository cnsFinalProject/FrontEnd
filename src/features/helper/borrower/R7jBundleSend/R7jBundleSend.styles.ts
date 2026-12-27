// R7jBundleSend 모양, 12.16 7j s1 1258:43296 (390 폭, 앱바 아래 기준):
// 수달 달력 203x150(왼쪽 11, 위 4)과 말풍선 158x105(왼쪽 216, 위 10, r20, 안쪽 16/13, 사이 11) → 판(154) r28 안쪽 10 에 살구 칸 r22(좌우 18, 라벨 Bold 14, 금액 Jua 26)
// → 「바꿀 약속 2개」 Jua 21(왼쪽 22) → 판 r28 안쪽 10(카드와 말 줄 사이 10, 사람 사이 14) → 확인 판(위 20) → 글자 버튼 두 개(사이 30) → 부탁 칸 48(좌우 20) → 안내 Medium 14 → 큰 버튼.

import { StyleSheet } from 'react-native';

import { colors, gradients, layout, linearGradient, opacity, radius, shadow, size, spacing, typography } from '@/ui/theme';

/** 수달 폭, 그리고 말풍선 158 + 양쪽 여백과 사이(11, 2, 16) */
export const OTTER_WIDTH = 203;
export const SIDE_WIDTH = 187;

const plateBase = {
  marginHorizontal: layout.plateX,
  padding: spacing.m,
  borderRadius: radius.plate,
  backgroundColor: gradients.plate[1],
  backgroundImage: linearGradient(gradients.plate),
  boxShadow: shadow.plate,
} as const;

export const styles = StyleSheet.create({
  // 수달 발이 판 윗선에 닿게 아래로 맞춘다
  head: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.xxs, paddingTop: spacing.xs, paddingLeft: 11, paddingRight: spacing.lg },
  bubble: {
    flex: 1,
    alignSelf: 'flex-start',
    minHeight: 105,
    marginTop: spacing.sm,
    marginBottom: spacing.base,
    paddingHorizontal: spacing.lg,
    paddingVertical: 13,
    gap: spacing.s,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.bubble),
    boxShadow: shadow.bundleBubble,
  },
  lead: { ...typography.rowPill, color: colors.action },
  line: { ...typography.planTitle, color: colors.ink },

  lackPlate: { ...plateBase },
  lack: {
    minHeight: 59,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    // 줄이 바뀔 수 있는 칸은 이것이 없으면 minHeight 안에서 글 줄이 위로 붙는다
    alignContent: 'center',
    justifyContent: 'space-between',
    columnGap: spacing.s,
    paddingHorizontal: 18,
    paddingVertical: spacing.s,
    borderRadius: radius.cardLg,
    backgroundColor: colors.changeBottom,
    backgroundImage: linearGradient(gradients.change),
    boxShadow: shadow.lackTile,
  },
  lackLabel: { ...typography.bodyStrong, color: colors.repay, flexShrink: 1 },
  lackAmount: { ...typography.headlineLg, color: colors.ink },

  section: { ...typography.title, color: colors.ink, marginTop: 31, marginBottom: 9, marginLeft: 22, marginRight: 22 },
  plate: { ...plateBase, gap: spacing.base },
  person: { gap: spacing.m },

  links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 14, marginTop: spacing.base },
  link: { minHeight: size.touch, justifyContent: 'center', paddingHorizontal: spacing.s },
  linkText: { ...typography.value, color: colors.action },
  ask: { marginTop: 9, marginHorizontal: layout.bottomButtonX },
  askButton: {
    width: 36,
    height: 36,
    marginRight: -spacing.s,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.action,
    backgroundImage: linearGradient(gradients.action),
  },
  notes: { ...typography.homeSub, lineHeight: 21, color: colors.muted, textAlign: 'center', marginTop: 18, paddingHorizontal: spacing.gutter },
  reason: { ...typography.rowPill, color: colors.muted, textAlign: 'center', marginBottom: spacing.m },
  sendLabel: { flex: 1, justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  off: { opacity: opacity.faded },
});
