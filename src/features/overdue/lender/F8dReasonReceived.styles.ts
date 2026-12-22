// F8d 사정 알림 받기 모양(공통은 shared/overdue.styles), 12.20 F8d 2349:49
// 이미 답함 상태 줄 350x52 #ECEBE3 r16 안쪽 그림자, 글 Bold 15 #5B6150 가운데(b2 2349:1093).

import { StyleSheet } from 'react-native';

import { colors, radius, shadow, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  answered: {
    minHeight: 52,
    borderRadius: radius.btn,
    backgroundColor: colors.sunken,
    boxShadow: shadow.inputInset,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  answeredText: { ...typography.toastTitle, color: colors.muted, textAlign: 'center' },
});
