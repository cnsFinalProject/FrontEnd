// BarDateRow 모양. 주인 탁유진(4.5.1 리뷰, PR #61)

import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  // 촘촘한 줄(7칸 이상)에서 칸 폭을 재기 전: 날짜 글을 투명하게(자리와 높이는 그대로)
  waiting: { opacity: 0 },
});
