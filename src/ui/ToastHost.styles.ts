// ToastHost(토스트) 모양, 12.15 결 F7b a6(어두운 띠 #2B2F22 r16, 첫 줄 15 Bold 흰, 둘째 줄 13 Medium #C9CBBE, 누를 것 #F2C230), 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, layout, radius, size, spacing, typography } from './theme';

export const styles = StyleSheet.create({
  root: { position: 'absolute', left: layout.screenXHome, right: layout.screenXHome },
  band: {
    minHeight: size.touch,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.m,
    paddingVertical: spacing.md + 1,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.btn,
    backgroundColor: colors.dark,
  },
  text: { flex: 1 },
  title: { ...typography.toastTitle, color: colors.surface },
  sub: { ...typography.note, marginTop: spacing.xxs, color: colors.toastSub },
  action: { minHeight: size.touch, justifyContent: 'center', paddingHorizontal: spacing.xs },
  actionText: { ...typography.toastTitle, color: colors.accentYellow },
});
