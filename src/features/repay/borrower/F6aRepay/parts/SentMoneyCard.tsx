// s4 「이번에 보낸 돈」 카드: 라벨, 큰 금액 「3만원」 + 「30,000원」 + 「도윤님에게 알림을 보냈어요⏎2-2회차 영수증이 나왔어요」, 표(회차, 받는 사람, 보낸 시각, 거래번호).
// 피그마 12.20 F6a 2308:378, F6g s4. 금액 묶음과 표 줄은 영수증 카드와 같은 ReceiptBody 를 쓴다. 값은 서버 송금 상태(API-TR-05), 글은 domain(repayDoneView). 주인 탁유진

import { Text, View } from 'react-native';

import type { RepayDoneView } from '@/domain/repay';

import { ReceiptAmount, ReceiptRows } from '../../../shared/parts/ReceiptBody';
import { styles } from './SentMoneyCard.styles';

export function SentMoneyCard({ view }: { view: RepayDoneView }) {
  return (
    <View style={styles.root}>
      <Text style={styles.label} accessibilityRole="header">
        이번에 보낸 돈
      </Text>
      <ReceiptAmount amount={view.amount} amountFull={view.amountFull} note={view.note} style={styles.amountBox} />
      <ReceiptRows rows={view.rows} />
    </View>
  );
}
