// BorrowerFooter 모양, 12.19 F5c 2243:2250: 흰 버튼 142 + 사이 10 + 주 버튼 198(폭 비율로 나눔),
// 이유 글 Bold 13 #5B6150 가운데, 줄 사이 6, 버튼 위 10(b4 2243:2746 y492, 2243:2737 y514, 버튼 y540).

import { StyleSheet } from 'react-native';

import { colors, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  root: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.m },
  buttons: { marginTop: spacing.xs },
  changeColumn: { flex: 142 },
  repayColumn: { flex: 198 },
  // 갚기 버튼 글 칸: 버튼 안 좌우 여백을 뺀 폭을 다 쓰고 글은 가운데. 모자라면 FitText 가 글자를 줄인다
  repayLabel: { flex: 1, justifyContent: 'center' },
  reason: { ...typography.rowPill, color: colors.muted, textAlign: 'center' },
});
