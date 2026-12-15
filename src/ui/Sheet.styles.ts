// Sheet(알림창) 모양, 12.15 결 .dlg(흰 326 r26, 머리 11 Bold, 제목 Jua 21, 본문 14, 주 버튼 286x50 r15), 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, gradients, layout, linearGradient, radius, shadow, size, spacing, typography } from './theme';

export const styles = StyleSheet.create({
  dim: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: layout.dialogX,
  },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: colors.dim },
  card: {
    width: '100%',
    maxWidth: size.dialog,
    borderRadius: radius.dialog,
    paddingTop: spacing.gutter + 2,
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.s,
    backgroundColor: colors.surface,
    alignItems: 'stretch',
  },
  tag: { ...typography.meta, color: colors.dueText, textAlign: 'center' },
  title: { ...typography.bubble, marginTop: spacing.sm, color: colors.ink, textAlign: 'center' },
  body: { ...typography.body, marginTop: spacing.m, color: colors.muted, textAlign: 'center' },
  primary: {
    height: size.buttonDialog,
    marginTop: spacing.lg + 2,
    borderRadius: radius.btnSm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.action,
    backgroundImage: linearGradient(gradients.action),
    boxShadow: shadow.ctaSm,
  },
  primaryDanger: {
    backgroundColor: colors.danger,
    backgroundImage: linearGradient([colors.danger, colors.danger]),
    boxShadow: shadow.ctaSmDanger,
  },
  primaryPressed: { transform: [{ translateY: 2 }] },
  primaryLabel: { ...typography.buttonAlert, color: colors.surface },
  secondary: { minHeight: size.touch, marginTop: spacing.xs, alignItems: 'center', justifyContent: 'center' },
  secondaryPressed: { opacity: 0.6 },
  /** 주 버튼 처리 중에는 보조 버튼도 잠기고 흐려진다 */
  secondaryOff: { opacity: 0.4 },
  secondaryLabel: { ...typography.buttonAlert, color: colors.muted },
});
