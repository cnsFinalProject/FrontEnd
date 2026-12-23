// F8d b3 띠 「받았어요 / 2회차 10만원을 받았어요⏎연체가 풀렸어요 / 하린님이 3/1에 2회차를 갚았어요」, 주인 탁유진(12번)
// 피그마 12.20 F8d b3 2349:1213(342x134, 받을 파랑 면). 노란 상태 타일(StateTile)과 같은 자리와 글 크기, 색만 받는 쪽.

import { Text, View } from 'react-native';

import { styles } from './SettledBand.styles';

export function SettledBand({ title, sub }: { title: string; sub: string }) {
  return (
    <View style={styles.root} accessible accessibilityLabel={`받았어요, ${title.replace(/\n/g, ' ')}, ${sub}`}>
      <View style={styles.tag}>
        <Text style={styles.tagText}>받았어요</Text>
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.sub}>{sub}</Text>
    </View>
  );
}
