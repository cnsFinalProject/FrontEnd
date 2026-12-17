// S1ScanQr 모양, 피그마 F2d s1(가운데 큰 문장, F2a s3 과 같은 글자 단계), 주인 진성민

import { StyleSheet } from 'react-native';

import { colors, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  headline: { ...typography.headlineLg, color: colors.ink, textAlign: 'center', marginTop: spacing.xs },
});
