// F10hNotifications 모양, 피그마 1208 F10h 새 시안 2188:3394 를 잰 값, 주인 탁유진
// 머리: 말풍선 205x98(왼쪽 12, 꼬리 모서리는 수달 쪽 아래 오른쪽), 라벨 Bold 13 올리브, 큰 문장 Jua 21. 수달(휴대폰) 143x181(오른쪽 25, 말풍선보다 38 위), 판까지 13.
// 판 사이 16, 판 안 타일 사이 16. 줄 타일 342x76: 제목 Bold 16 남색, 둘째 줄 Medium 13, 좌우 18. 미리 보기 342x98: 앱 표시 40 r12, 글 왼쪽 70.
// 약속 알림 342x98: 자물쇠와 「늘 켜짐」 Bold 13 #8A8F7A. 맨 아래 한 줄 Medium 13 가운데, 판과 24.

import { StyleSheet } from 'react-native';

import { bubbleCorners, colors, gradients, layout, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

const OTTER = 143;
const ROW = 76;
const DAYS = 118;
const APP = 40;

/** 말풍선 205 가 두 줄을 지키게 좁은 화면에서는 수달을 줄인다(390 화면 143, 360 화면 130) */
export function otterWidth(screenWidth: number): number {
  return Math.min(OTTER, Math.max(OTTER * 0.6, screenWidth - 230));
}

const tile = {
  borderRadius: radius.card,
  backgroundColor: colors.surface,
  backgroundImage: linearGradient(gradients.tile),
  boxShadow: shadow.tile,
} as const;

export const styles = StyleSheet.create({
  hero: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    paddingLeft: layout.plateX,
    paddingTop: spacing.xxs,
    marginBottom: spacing.md + 1,
  },
  bubble: {
    flexShrink: 1,
    marginTop: spacing.xl * 2 - spacing.xxs,
    paddingTop: spacing.md + 1,
    paddingBottom: spacing.s,
    paddingHorizontal: spacing.lg,
    gap: spacing.xs,
    ...bubbleCorners,
    // 수달이 오른쪽이라 꼬리(6)도 아래 오른쪽
    borderBottomLeftRadius: bubbleCorners.borderBottomRightRadius,
    borderBottomRightRadius: bubbleCorners.borderBottomLeftRadius,
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.bubble),
    boxShadow: shadow.bubble,
  },
  bubbleLabel: { ...typography.rowPill, color: colors.action },
  bubbleText: { ...typography.bubble, color: colors.ink },

  plates: { gap: spacing.lg },
  tiles: { gap: spacing.lg },
  row: { ...tile, minHeight: ROW, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md, paddingHorizontal: spacing.lg + spacing.xxs },
  pressed: { opacity: 0.7 },
  words: { flex: 1, gap: spacing.xxs + 1 },
  rowTitle: { ...typography.value, color: colors.ink },
  rowSub: { ...typography.note, color: colors.muted },
  reload: { ...typography.rowPill, color: colors.action, textDecorationLine: 'underline' },
  daysLoading: { minHeight: DAYS, justifyContent: 'center' },
  note: { ...typography.homeSub, color: colors.action, paddingHorizontal: spacing.xs },

  preview: { ...tile, flexDirection: 'row', gap: spacing.base, paddingTop: spacing.base + 1, paddingBottom: spacing.lg + 1, paddingLeft: spacing.lg, paddingRight: spacing.lg + spacing.xxs },
  app: {
    width: APP,
    height: APP,
    marginTop: spacing.xxs + 1,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.action,
    backgroundImage: linearGradient(gradients.action),
    boxShadow: shadow.barPaid,
  },
  appText: { ...typography.title, color: colors.surface },
  previewWords: { flex: 1, gap: spacing.xxs },
  previewHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  previewApp: { ...typography.rowPill, color: colors.muted },
  previewTime: { ...typography.caption, color: colors.mutedSoft },
  previewText: { ...typography.body, color: colors.previewText },

  fixedRow: { minHeight: ROW + size.avatarXs },
  fixed: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  fixedText: { ...typography.rowPill, color: colors.mutedSoft },
  foot: { ...typography.note, color: colors.mutedSoft, textAlign: 'center', marginTop: spacing.gutter, paddingHorizontal: layout.bottomButtonX },
});
