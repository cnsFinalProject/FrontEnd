// 상환 영수증 카드: 「상환 영수증」 + 영수증 번호, 금액, 표(회차, 원래 날짜, 시각, 보낸 사람, 받은 사람, 거래번호, 차용증), 「갚은 뒤 남은 돈」, 주인 탁유진
// 피그마 12.18 F5a 2204:140(받은 사람), 12.20 F6f 2327:157(갚은 사람). 1차 영수증에는 이자, 지연손해금, 원금 줄과 계좌가 없다(12.20 결정).
// 값과 글은 domain(receiptView)이 정한다. 금액 묶음과 표 줄은 들어옴 카드(F5b, F6e MoneyInCard)와 같아 ReceiptBody 로 같이 쓴다.

import { Text, View } from 'react-native';

import type { ReceiptView } from '@/domain/contractDetail';
import { Badge } from '@/ui/Badge';

import { ReceiptAmount, ReceiptRows } from './ReceiptBody';
import { styles } from './ReceiptCard.styles';

export function ReceiptCard({ view }: { view: ReceiptView }) {
  return (
    <View style={styles.root}>
      <View style={styles.head}>
        <Text style={styles.title} accessibilityRole="header">
          상환 영수증
        </Text>
        <Badge label={view.docNo} tone="quiet" accessibilityLabel={`영수증 번호 ${view.docNo}`} />
      </View>
      <ReceiptAmount amount={view.amount} amountFull={view.amountFull} note="바로바로가 이체를 확인하고 발급했어요" style={styles.amountBox} />
      <ReceiptRows rows={view.rows} />
      <View style={styles.well} accessible accessibilityLabel={[view.afterLabel, view.after, view.afterCount].filter(Boolean).join(' ')}>
        <Text style={styles.wellLabel}>{view.afterLabel}</Text>
        <View style={styles.wellRight}>
          <Text style={styles.after}>{view.after}</Text>
          {view.afterCount ? <Text style={styles.count}>{view.afterCount}</Text> : null}
        </View>
      </View>
    </View>
  );
}
