// F5bMoneyIn 모양, 12.19 F5b 2235:1254: 머리 말풍선(위 14, 머리줄 100 → 말풍선 114), 잘라 그린 수달(106, BubbleHeader otterCrop),
// 판 위끝 226(말풍선 위끝 + 112), 판 좌우 12, 판 사이 16(2235:1275 아래 707 → 2235:1312 723),
// 아래 고정 흰 「약속 보기」 124 + 사이 10 + 주 「홈으로」 216(2235:1348, 2235:1346, F6f 버튼 줄과 같은 비율).

import { StyleSheet } from 'react-native';

import { layout, spacing } from '@/ui/theme';

export const styles = StyleSheet.create({
  content: { paddingHorizontal: layout.plateX, paddingTop: spacing.base },
  plates: { gap: spacing.lg },
  buttons: { flexDirection: 'row', gap: spacing.m },
  detailButton: { flex: 124 },
  homeButton: { flex: 216 },
});
