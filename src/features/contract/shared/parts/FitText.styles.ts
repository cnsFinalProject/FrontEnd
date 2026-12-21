// FitText 모양: 글이 칸보다 넓어도 줄을 바꾸지 않게 가로 줄로 두고, 글은 줄지 않는다(폭을 재고 글자 크기로 맞춘다).
// 가장 작은 크기로도 넘칠 때(wrap)만 조각 사이에서 줄을 바꾼다.

import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  box: { flexDirection: 'row', minWidth: 0 },
  wrap: { flexWrap: 'wrap' },
  text: { flexShrink: 0 },
});
