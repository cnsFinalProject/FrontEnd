// F1i 갚기 모양 a1 틀린 횟수 모양, 12.20 F6a a1 2308:867(카드 326), 주인 탁유진
// 제목 아래 12 에 막대(2308:872, 칸 26x8 r4 사이 4, 가운데), 막대 아래 8 에 「틀린 횟수 2/5」(2308:878, Bold 14 #B8382A),
// 그 아래 8 에 설명(2308:869, Regular 14 lh21 #5B6150 가운데). 설명 아래 18 은 알림창 주 버튼 위 여백(Sheet primary)이다.
// 칸 빨강 #B8382A(danger), 빈 칸 #E4E6DA(disabled) + 안쪽 그림자(아래로 1.5 흐림 2, triesCellDialog).

import { StyleSheet } from 'react-native';

import { colors, radius, shadow, size, spacing, typography } from '@/ui/theme';

export const styles = StyleSheet.create({
  root: { marginTop: spacing.md, alignItems: 'center' },
  bar: { flexDirection: 'row', gap: spacing.xs },
  cell: { width: size.triesCellWidth, height: size.triesCellHeight, borderRadius: radius.xs },
  cellOn: { backgroundColor: colors.danger },
  cellOff: { backgroundColor: colors.disabled, boxShadow: shadow.triesCellDialog },
  count: { ...typography.chip, marginTop: spacing.s, color: colors.danger, textAlign: 'center' },
  text: { ...typography.body, alignSelf: 'stretch', marginTop: spacing.s, color: colors.muted, textAlign: 'center' },
});
