// F1c 주계좌 등록 모양, 피그마 1208 F1c 새 판 1648:448. 판은 화면 좌우 12(layout.plateX), F1b 와 같은 여백. 주인 탁유진
// 판 조각(계좌 타일, 동의 타일)은 parts/SignupFinishParts.styles.

import { StyleSheet } from 'react-native';

import { layout, size, spacing } from '@/ui/theme';

export const styles = StyleSheet.create({
  body: { paddingHorizontal: layout.plateX, paddingTop: spacing.md, gap: spacing.lg },
  loading: { minHeight: size.touch * 2, alignItems: 'center', justifyContent: 'center' },
  empty: { alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.md },
});
