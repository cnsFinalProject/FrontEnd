// BubbleHeader 모양, 피그마 1208 「머리 말풍선 (12.16)」(폭 224, 큰 문장 196, 안쪽 11/14/13/14, 사이 4, 모서리 18/18/18/6, 수달 128×124, 아래 판까지 16), 주인 진성민

import { StyleSheet } from 'react-native';

import { bubbleCorners, colors, gradients, linearGradient, radius, shadow, size, spacing, typography } from './theme';

export const styles = StyleSheet.create({
  root: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: spacing.s, marginBottom: spacing.lg },
  // 수달 오른쪽(F10d): 순서만 뒤집는다
  rootRight: { flexDirection: 'row-reverse' },
  otter: { flexShrink: 1, alignItems: 'center' },
  // 옛 틀: 아래 판까지 띄우지 않고 수달을 판 윗선에 14 걸침
  overlap: { zIndex: 1, marginBottom: 0 },
  otterOverlap: { marginBottom: -spacing.base },
  otterSize: { width: size.otterHead },
  // 잘라 그린 수달(otterCrop, 12.19 F5b 2235:1274): 아래 판까지 띄우지 않고(수달 아래끝 = 판 위끝) 말풍선 옆에 사이 8 로 붙인다.
  // 수달이 오른쪽이면(row-reverse) 왼쪽으로 붙이는 쪽이 flex-end
  crop: { marginBottom: 0, justifyContent: 'flex-start' },
  cropRight: { marginBottom: 0, justifyContent: 'flex-end' },
  // 칸 밖은 자르고 위끝을 말풍선 위끝보다 8 위로 올린다(머리 줄 높이 = 칸 - 8). 칸은 줄지 않고 좁은 화면에서는 말풍선이 준다
  otterCrop: { overflow: 'hidden', marginTop: -spacing.s, flexShrink: 0 },
  otterCropImage: { position: 'absolute', left: 0, top: 0 },
  bubbleCrop: { flexShrink: 1 },
  bubble: {
    width: size.bubble,
    maxWidth: '62%',
    alignSelf: 'flex-start',
    paddingTop: spacing.m + 1,
    paddingBottom: spacing.md + 1,
    paddingHorizontal: spacing.base,
    gap: spacing.xs,
    ...bubbleCorners,
    backgroundColor: colors.surface,
    backgroundImage: linearGradient(gradients.bubble),
    boxShadow: shadow.bubble,
  },
  // 말풍선 아래에 알약이 있을 때(12.16 7m): 폭은 말풍선과 같고 알약은 오른쪽 끝, 사이 8.
  // 수달은 아래가 아니라 말풍선 위끝에서 otterTop 만큼에 둔다
  otterUnder: { alignSelf: 'flex-start' },
  column: { width: size.bubble, maxWidth: '62%', alignSelf: 'flex-start', alignItems: 'flex-end', gap: spacing.s },
  columnRight: { alignItems: 'flex-start' },
  bubbleFull: { width: '100%', maxWidth: '100%', alignSelf: 'stretch' },
  // 수달이 오른쪽이면 꼬리(6)도 아래 오른쪽(12.10 F10d 말풍선 18/18/6/18)
  bubbleRight: { borderBottomLeftRadius: bubbleCorners.borderBottomRightRadius, borderBottomRightRadius: bubbleCorners.borderBottomLeftRadius },
  note: { ...typography.label, color: colors.action },
  person: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  personAvatar: {
    width: size.avatarXs,
    height: size.avatarXs,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.soft,
    backgroundImage: linearGradient(gradients.avatar),
  },
  personInitial: { ...typography.avatarXs, color: colors.action },
  personName: { ...typography.buttonText, color: colors.ink },
  personText: { ...typography.label, color: colors.action },
  title: { ...typography.bubble, color: colors.ink },
  foot: { ...typography.count, color: colors.muted },
  titleSm: { ...typography.bubbleSm, color: colors.ink },
  // 큰 문장 안 금액(12.19 F5b 2235:1273 SEG #4E5738)
  accent: { color: colors.action },
});
