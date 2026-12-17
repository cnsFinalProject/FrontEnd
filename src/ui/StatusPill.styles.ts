// StatusPill 모양, 12.10 F1f 상태 알약 1649:400: 118x46 알약, 테두리 1.5, 앞칸 : 뒤칸 = 1 : 1(「상환 중」은 1.25 : 1), 글 Noto Bold 14 가운데

import { StyleSheet } from 'react-native';

import { borderWidth, radius, size, typography } from './theme';

export const styles = StyleSheet.create({
  root: {
    width: size.namePillWidth,
    height: size.namePill,
    borderRadius: radius.pill,
    borderWidth: borderWidth.pill,
    flexDirection: 'row',
    overflow: 'hidden',
  },
  cell: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  frontWide: { flex: 1.25 },
  text: { ...typography.bodyStrong, textAlign: 'center' },
});
