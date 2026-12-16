// F2aShowQr 모양, 피그마 F2a 12.10 틀(판 좌우 12, 하단 고정 영역 주 버튼 + 글자 버튼, 도착 띠 종 칩), 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, layout, radius, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  body: { paddingHorizontal: layout.plateX, paddingTop: spacing.lg },
  footer: { gap: spacing.xs },
  bell: {
    width: size.checkCircle + 2,
    height: size.checkCircle + 2,
    borderRadius: radius.md - 3,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentYellow,
  },
  message: { flex: 1, alignItems: 'stretch', justifyContent: 'center', gap: spacing.lg, paddingHorizontal: layout.bottomButtonX },
  messageTitle: { ...typography.headline, color: colors.ink, textAlign: 'center' },
  messageText: { ...typography.body, color: colors.muted, textAlign: 'center' },
});
