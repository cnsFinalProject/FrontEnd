// NoticeBar(도착 띠) 모양, 12.10 F2d 띠(어두운 #2B2F22 r16, 13 Bold 흰 글자, 「바로 보기」 #F2C230), 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, radius, size, spacing, typography } from './theme';

export const styles = StyleSheet.create({
  root: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.m,
    minHeight: size.touch,
    paddingVertical: spacing.m + 1,
    paddingHorizontal: spacing.base,
    borderRadius: radius.btn,
    backgroundColor: colors.dark,
    overflow: 'hidden',
  },
  pressed: { opacity: 0.85 },
  text: { ...typography.notice, flex: 1, color: colors.surface },
  action: { ...typography.notice, color: colors.accentYellow },
  actionBlue: { color: colors.nonFaceLine },
  progress: { position: 'absolute', left: 0, bottom: 0, height: size.noticeProgress, backgroundColor: colors.accentYellow },
  progressBlue: { backgroundColor: colors.nonFaceLine },
});
