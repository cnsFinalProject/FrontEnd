// 「원래 → 알린 것」 비교 타일: 머리 줄(원래, 알린 것) + 날짜 줄(원래 날짜 빨강) + 금액 줄(「10만원 그대로」), 주인 탁유진(12번)
// 피그마 12.20 F8d s1 2349:260(342x140). 알림만 받은 거라 금액은 바뀌지 않는다(12.08 피드백 「그대로」).
// 390 보다 좁으면 이름 칸이 줄어 「10만원 그대로」가 낱말 중간에서 끊기지 않고 한 줄로 남는다(360 폰까지).

import { Text, View } from 'react-native';

import type { CompareView } from '@/domain/overdue';
import { DashedLine } from '@/ui/DashedLine';

import { styles } from './CompareTile.styles';

export function CompareTile({ view }: { view: CompareView }) {
  return (
    <View style={styles.root} accessible accessibilityLabel={`날짜 원래 ${view.before}, 알린 것 ${view.after}. 금액 원래 ${view.amount}, 알린 것 ${view.amount} 그대로`}>
      <View style={styles.head}>
        <View style={styles.name} />
        <Text style={[styles.headText, styles.before]}>원래</Text>
        <View style={styles.arrowBox} />
        <Text style={[styles.headText, styles.after]}>알린 것</Text>
      </View>
      <DashedLine />
      <View style={styles.row}>
        <Text style={styles.name}>날짜</Text>
        <Text style={[styles.value, styles.before, styles.late]}>{view.before}</Text>
        <Text style={styles.arrow}>→</Text>
        <Text style={[styles.value, styles.after]}>{view.after}</Text>
      </View>
      <DashedLine />
      <View style={styles.row}>
        <Text style={styles.name}>금액</Text>
        <Text style={[styles.value, styles.before]}>{view.amount}</Text>
        <Text style={styles.arrow}>→</Text>
        <Text style={[styles.value, styles.after]} numberOfLines={1}>
          {view.amount}
          <Text style={styles.same}> 그대로</Text>
        </Text>
      </View>
    </View>
  );
}
