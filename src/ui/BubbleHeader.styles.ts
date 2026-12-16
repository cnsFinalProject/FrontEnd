// BubbleHeader 모양, 피그마 1208 머리 말풍선(폭 224, 안쪽 11/14/13/14, 사이 4, 모서리 18/18/18/6), 주인 진성민

import { StyleSheet } from 'react-native';

import { bubbleCorners, colors, gradients, linearGradient, radius, shadow, size, spacing, typography } from './theme';

export const styles = StyleSheet.create({
  root: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: spacing.s },
  // 수달이 판 윗선에 걸치게 판보다 앞에 그린다(12.10 틀)
  overlap: { zIndex: 1 },
  otter: { flexShrink: 1, alignItems: 'center' },
  otterOverlap: { marginBottom: -spacing.base },
  otterSize: { width: size.otterCenter },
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
  personText: { ...typography.label, color: colors.muted },
  title: { ...typography.bubble, color: colors.ink },
  titleSm: { ...typography.bubbleSm, color: colors.ink },
});
