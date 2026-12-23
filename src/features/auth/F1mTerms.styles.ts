// F1mTerms 모양, 피그마 1208 F1m 새 시안 2176:3162 를 잰 값, 주인 탁유진
// 머리: 말풍선 206x90(왼쪽 20, 꼬리 모서리는 수달 쪽 아래 오른쪽), 라벨 Bold 12 올리브, 큰 문장 Jua 19. 수달 칸 128x124(오른쪽 18, 말풍선보다 20 위, 아래끝이 판 윗선).
// 판 좌우 12, 흰 타일 안쪽 18/16, 글 덩이 사이 12, 글 Regular 14 줄 높이 22. 형광펜은 글자보다 좌우 2 넓고 줄 아래쪽 9.
// 「다 읽었어요」 350x58 r16 #EEF1E1(판과 16), 네모 28 r9 테두리 2 #B5BBA0, 글 Bold 17. 버튼과 사이 12.

import { StyleSheet } from 'react-native';

import { borderWidth, bubbleCorners, colors, gradients, layout, linearGradient, radius, shadow, size, spacing, typography } from '@/ui/theme';

const BUBBLE = 206;
const OTTER_BOX = 128;
/** 그림 키가 수달 칸 124 에 맞는 폭(원본 307x320) */
export const OTTER_WIDTH = 119;
const BOX = 28;
const ROW_KEY = 64;

export const styles = StyleSheet.create({
  hero: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingLeft: layout.bottomButtonX,
    paddingRight: spacing.lg + spacing.xxs,
    marginBottom: -spacing.xxs,
  },
  bubble: {
    width: BUBBLE,
    flexShrink: 1,
    alignSelf: 'flex-start',
    marginTop: spacing.xl,
    paddingTop: spacing.m,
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
  bubbleLabel: { ...typography.label, color: colors.action },
  bubbleText: { ...typography.bubbleHome, color: colors.ink },
  otter: { width: OTTER_BOX, flexShrink: 0 },

  plate: { paddingHorizontal: layout.plateX },
  tile: {
    gap: spacing.md,
    paddingVertical: spacing.lg + spacing.xxs,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.tile),
    boxShadow: shadow.tile,
  },
  text: { ...typography.terms, color: colors.ink },
  strong: { ...typography.termsStrong, color: colors.ink },
  markLine: { alignSelf: 'flex-start' },
  // 줄 높이 22 가운데 아래 9(글자를 크게 써도 같은 비율)
  mark: {
    position: 'absolute',
    left: -spacing.xxs,
    right: -spacing.xxs,
    top: '59%',
    bottom: 0,
    borderRadius: spacing.xxs,
    backgroundColor: colors.termsMark,
  },
  clause: { gap: spacing.xxs },
  rows: { gap: spacing.md, paddingBottom: spacing.md },
  rowWrap: { gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.md },
  rowKey: { ...typography.termsKey, width: ROW_KEY, color: colors.stepMeta },
  rowValue: { flex: 1 },

  actions: { paddingHorizontal: layout.bottomButtonX, paddingTop: spacing.lg, gap: spacing.md },
  check: {
    minHeight: size.button,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.btn,
    backgroundColor: gradients.plate[0],
  },
  pressed: { opacity: 0.7 },
  box: {
    width: BOX,
    height: BOX,
    borderRadius: radius.badge,
    borderWidth: borderWidth.selected,
    borderColor: colors.checkLine,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  boxOn: { borderWidth: 0, backgroundColor: colors.action, backgroundImage: linearGradient(gradients.action), boxShadow: shadow.check },
  checkText: { ...typography.rowTitle, color: colors.ink },
});
