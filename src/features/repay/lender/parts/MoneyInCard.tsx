// 「이번에 받은 돈」 카드: 라벨, 큰 금액 「7만원」 + 「70,000원」 + 「바로바로가 이체를 확인했어요」, 표(회차, 원래 받을 날, 받은 날, 보낸 사람). 주인 탁유진
// 피그마 12.19 F5b 2235:1277, 12.20 F6e 2321:66. 금액 묶음과 표 줄은 영수증 카드(ReceiptCard)와 같은 ReceiptBody 를 쓴다.
// 늦게 받았어도 두 날짜만 다르고 연체 표시, 빨강, 「늦었어요」는 없다(F5b b2, F6e b1). 계좌는 없다. 값과 글은 domain(moneyInView)이 정한다.

import { Text, View } from 'react-native';

import type { MoneyInView } from '@/domain/moneyIn';

import { ReceiptAmount, ReceiptRows } from '../../shared/parts/ReceiptBody';
import { styles } from './MoneyInCard.styles';

export function MoneyInCard({ view }: { view: MoneyInView }) {
  return (
    <View style={styles.root}>
      <Text style={styles.label} accessibilityRole="header">
        이번에 받은 돈
      </Text>
      <ReceiptAmount amount={view.amount} amountFull={view.amountFull} note="바로바로가 이체를 확인했어요" style={styles.amountBox} />
      <ReceiptRows rows={view.rows} />
    </View>
  );
}
