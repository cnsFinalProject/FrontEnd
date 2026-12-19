// 테스트 인증 창 모양, 주인 탁유진
// 입력칸과 노랑 인증번호 카드는 12.19 포트원 창으로 바꾸기 전 F1h s1 본인인증 판(피그마 12.10 F1h 1649:543)과 같다.
// 입력칸은 12.15 결 Field 부품 모양을 따른다(F1g 와 같음). 통신사 고르기 칸도 Field 와 같은 면과 테두리.

import { Platform, StyleSheet, type ViewStyle } from 'react-native';

import { borderWidth, colors, gradients, linearGradient, opacity, radius, shadow, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  root: { flex: 1 },
  // 피그마 F1b s4 「테스트 인증 창, 실제 본인인증이 아니에요」
  testNote: { ...typography.notice, color: colors.dueText, paddingHorizontal: spacing.sm },
  realNote: { ...typography.note, color: colors.muted, textAlign: 'center', paddingHorizontal: spacing.sm },
  fields: { gap: spacing.md },
  field: { gap: spacing.s },
  label: { ...typography.fieldLabel, color: colors.labelStrong },
  select: {
    minHeight: size.field,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.base,
    borderRadius: radius.md,
    backgroundColor: colors.field,
    boxShadow: shadow.field,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : null),
  },
  selectText: { ...typography.value, color: colors.ink },
  off: { opacity: 0.5 },

  // 휴대폰 칸 + 「인증번호 받기」 한 줄
  phoneRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.s },
  phoneField: { flex: 1 },
  sendButton: {
    minHeight: size.field,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: colors.action,
    backgroundImage: linearGradient(gradients.action),
    boxShadow: shadow.ctaSm,
  },
  sendOff: { backgroundColor: colors.disabled, backgroundImage: 'none', boxShadow: shadow.disabled },
  sendText: { ...typography.buttonAlert, color: colors.surface },
  sendTextOff: { color: colors.disabledText },
  sentChip: {
    minHeight: size.field,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.md,
    borderWidth: borderWidth.pill,
    borderColor: colors.okLine,
    backgroundColor: colors.okBg,
  },
  sentText: { ...typography.buttonAlert, color: colors.ok },

  // 노랑 인증번호 카드: 면 #FFFDF4→#FBF3D8, 테두리 1.5 #E8C65A, 두께 6 #D9BE62, r22
  codeCard: {
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.cardLg,
    borderWidth: borderWidth.pill,
    borderColor: colors.dueBadgeLine,
    backgroundColor: colors.dueBg,
    backgroundImage: linearGradient(gradients.face),
    boxShadow: shadow.pickedAccount,
  },
  codeHelp: { ...typography.note, color: colors.dueText },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  track: { flex: 1, height: size.timeBar, borderRadius: radius.pill, backgroundColor: colors.noticeBg, boxShadow: shadow.goldTrack, overflow: 'hidden' },
  fill: { height: size.timeBar, borderRadius: radius.pill, backgroundColor: colors.due, backgroundImage: linearGradient(gradients.goldChip) },
  clock: { ...typography.qrClock, minWidth: 64, textAlign: 'right', color: colors.ink, fontVariant: ['tabular-nums'] },
  expired: { ...typography.note, color: colors.danger },
  divider: { height: 1, backgroundColor: colors.faceDivider },
  resendRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.s },
  resendAsk: { ...typography.note, flexShrink: 1, color: colors.inkStrong },
  resendButton: {
    minHeight: size.buttonDialog,
    paddingHorizontal: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.btn,
    backgroundColor: colors.action,
    backgroundImage: linearGradient(gradients.action),
    boxShadow: shadow.ctaSm,
  },
  resendPressed: { transform: [{ translateY: 2 }] },
  resendOff: { opacity: opacity.locked },
  resendText: { ...typography.buttonWhiteLg, color: colors.surface },
  footer: { gap: spacing.s },
});
