// F4cReadAndSign 모양, 피그마 F4c 1860:2122(요약 위 여백 16, 버튼 350, 구역 사이 회색 띠 8, 「원문을 끝까지 읽고 서명해요」 Jua 22, 판 366), 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, layout, opacity, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  summary: { paddingHorizontal: layout.plateX, paddingTop: spacing.lg },
  // 지문이 다를 때 요약을 흐리게(Button faded 와 같은 값)
  doubtful: { opacity: opacity.faded },
  actions: { paddingHorizontal: layout.bottomButtonX, paddingTop: spacing.lg, gap: spacing.m },
  last: { paddingBottom: spacing.xl },
  band: { height: spacing.s, marginTop: spacing.xl, backgroundColor: colors.sunken },
  heading: { ...typography.display, color: colors.ink, paddingHorizontal: layout.screenX, paddingTop: spacing.xl, paddingBottom: spacing.base },
  paper: { paddingHorizontal: layout.plateX },
  caption: { ...typography.caption, color: colors.muted, textAlign: 'center' },
  message: { alignItems: 'stretch', gap: spacing.s, paddingHorizontal: layout.bottomButtonX, paddingVertical: spacing.xl },
  messageTitle: { ...typography.headline, color: colors.ink, textAlign: 'center' },
  messageSub: { ...typography.body, color: colors.muted, textAlign: 'center' },
});
