// F1h 계정 찾기 모양, 피그마 1208 F1h 새 판 1649:543
// 판은 화면 좌우 12(layout.plateX). s1 머리는 12.16 머리 말풍선 새 규격(BubbleHeader)을 쓴다.
// s2 는 만세 수달 184 를 판 위 가운데에 둔다(피그마 1649:543 「만세 수달」).

import { StyleSheet } from 'react-native';

import { layout, spacing } from '@/ui/theme';

export const styles = StyleSheet.create({
  body: { paddingHorizontal: layout.plateX, paddingTop: spacing.md, gap: spacing.lg },
  otterRow: { alignItems: 'center', marginBottom: -spacing.section },
  footer: { gap: spacing.s },
});
