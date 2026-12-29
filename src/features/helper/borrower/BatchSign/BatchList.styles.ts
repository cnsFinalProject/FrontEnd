// BatchList 모양. 판, 새 차용증 줄, 안내는 7m s4(PaperSign.styles), 회차 칸은 7k 카드(좌우 14)와 같다.

import { StyleSheet } from 'react-native';

import { layout, spacing } from '@/ui/theme';

export const styles = StyleSheet.create({
  // 7m ReceivedParts head 와 paperHead 를 합친 값: 말풍선이 아래로 띄우는 16 에서 6 을 되돌리고, 수달 그림에서 판까지 21
  head: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, marginBottom: 21 - spacing.sm },
  /** 잠긴 서명 버튼의 두께 그림자와 흰 버튼 사이 */
  progress: { paddingTop: spacing.md },
  schedule: { paddingHorizontal: spacing.base, paddingBottom: spacing.base, gap: spacing.md },
  status: { flexDirection: 'row', justifyContent: 'flex-end', paddingRight: layout.plateX - spacing.md },
  // 긴 버튼 글은 한 줄로 줄인다(7k 와 같음)
  buttonLabel: { flex: 1, justifyContent: 'center' },
});
