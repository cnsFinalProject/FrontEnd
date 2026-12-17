// F2dScanQr 모양, 피그마 F2d 12.10 틀(판 좌우 12, 하단 고정 영역 주 버튼 + 글자 버튼), F2a 와 같은 값, 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, layout, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  body: { paddingHorizontal: layout.plateX, paddingTop: spacing.lg, gap: spacing.lg },
  footer: { gap: spacing.xs },
  message: { flex: 1, alignItems: 'stretch', justifyContent: 'center', gap: spacing.lg, paddingHorizontal: layout.bottomButtonX },
  messageTitle: { ...typography.headline, color: colors.ink, textAlign: 'center' },
  messageText: { ...typography.body, color: colors.muted, textAlign: 'center' },
});
