// s1 「밀린 돈」 타일: 왼쪽 「밀린 돈」 + 「2/28(일) 지남」(날짜만 빨강), 오른쪽 회차 이름 + 금액, 주인 탁유진(12번)
// 피그마 12.20 F8b s1 2342:191(342x80, 약속 상세 「다음에 갚을 날」 타일과 같은 글 크기). 값은 서버 회차(domain overdueView).

import { Text, View } from 'react-native';

import type { OverdueView } from '@/domain/overdue';

import { styles } from './OweTile.styles';

export function OweTile({ view }: { view: OverdueView }) {
  return (
    <View style={styles.root} accessible accessibilityLabel={`밀린 돈 ${view.names} ${view.amount}, ${view.date} 지남`}>
      <View style={styles.when}>
        <Text style={styles.title}>밀린 돈</Text>
        <Text style={styles.date}>
          <Text style={styles.late}>{view.date}</Text> 지남
        </Text>
      </View>
      <View style={styles.what}>
        <Text style={styles.name}>{view.names}</Text>
        <Text style={styles.amount}>{view.amount}</Text>
      </View>
    </View>
  );
}
