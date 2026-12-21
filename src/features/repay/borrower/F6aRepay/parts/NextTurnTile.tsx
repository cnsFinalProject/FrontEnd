// s4 「다음은 3회차」 타일(12.20 F6a 2308:484, F6g 같은 자리). 값은 갚은 뒤 새로 읽은 회차(API-TR-03), 글은 domain(nextTurnView). 주인 탁유진

import { Text, View } from 'react-native';

import { styles } from './NextTurnTile.styles';

export function NextTurnTile({ next }: { next: { title: string; date: string; amount: string } }) {
  return (
    <View style={styles.root} accessible accessibilityLabel={`${next.title}, ${next.date}, ${next.amount}`}>
      <View style={styles.when}>
        <Text style={styles.title}>{next.title}</Text>
        <Text style={styles.date}>{next.date}</Text>
      </View>
      <Text style={styles.amount}>{next.amount}</Text>
    </View>
  );
}
