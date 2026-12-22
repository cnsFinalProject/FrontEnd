// 「보낼 돈」 타일: 큰 금액 「3만원」 + 「30,000원」 + 「회차 금액은 한 번에 보내요」, 표(받는 사람, 보내는 곳, 회차, 갚은 뒤 그 회차),
// 파인 줄 「갚은 뒤 남을 돈 | 10만원 1번 남음」. 주인 탁유진
// 피그마 12.20 F6a s2 2308:265, F6g s2. 한 번에 갚기(11번 F6b)도 이 타일을 쓴다. 금액 입력칸은 없다(회차 금액 그대로, 일부 납부 없음 12.07).
// 금액 묶음과 표 줄은 영수증 카드와 같은 ReceiptBody 를 쓴다. 값과 글은 domain(sendSummaryView)이 정한다. 계좌번호는 없다.

import { Text, View } from 'react-native';

import type { SendSummaryView } from '@/domain/repay';

import { ReceiptAmount, ReceiptRows } from './ReceiptBody';
import { styles } from './SendSummary.styles';

export function SendSummary({ view }: { view: SendSummaryView }) {
  return (
    <View style={styles.root}>
      <Text style={styles.title} accessibilityRole="header">
        보낼 돈
      </Text>
      <ReceiptAmount amount={view.amount} amountFull={view.amountFull} note="회차 금액은 한 번에 보내요" style={styles.amountBox} />
      <ReceiptRows rows={view.rows} />
      <View style={styles.well} accessible accessibilityLabel={`갚은 뒤 남을 돈 ${view.after.amount}, ${view.after.count}`}>
        <Text style={styles.wellLabel}>갚은 뒤 남을 돈</Text>
        <View style={styles.after}>
          <Text style={styles.afterAmount}>{view.after.amount}</Text>
          <Text style={styles.afterCount}>{view.after.count}</Text>
        </View>
      </View>
    </View>
  );
}
