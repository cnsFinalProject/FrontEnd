// 상환 영수증 카드: 「상환 영수증」 + 영수증 번호, 금액, 표(회차, 원래 날짜, 시각, 보낸 사람, 받은 사람, 거래번호, 차용증), 「갚은 뒤 남은 돈」, 주인 탁유진
// 피그마 12.18 F5a 2204:140(받은 사람), 12.20 F6f 2327:157(갚은 사람). 1차 영수증에는 이자, 지연손해금, 원금 줄과 계좌가 없다(12.20 결정).
// 값과 글은 domain(receiptView)이 정한다. 뒤 묶음(F5b, F6e, F9c)도 이 카드를 쓴다.

import { Fragment } from 'react';
import { Text, View } from 'react-native';

import type { ReceiptView } from '@/domain/contractDetail';
import { Badge } from '@/ui/Badge';
import { DashedLine } from '@/ui/DashedLine';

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
      <View style={styles.amountBox} accessible accessibilityLabel={`${view.amountFull}, 바로바로가 이체를 확인하고 발급했어요`}>
        <Text style={styles.amount}>{view.amount}</Text>
        <Text style={styles.amountFull}>{view.amountFull}</Text>
        <Text style={styles.issued}>바로바로가 이체를 확인하고 발급했어요</Text>
      </View>
      <View>
        {view.rows.map((row, index) => (
          <Fragment key={row.label}>
            {index > 0 ? <DashedLine /> : null}
            <View style={styles.row} accessible accessibilityLabel={[row.label, row.value, row.sub].filter(Boolean).join(' ')}>
              <Text style={styles.label}>{row.label}</Text>
              <View style={styles.values}>
                <Text style={styles.value}>{row.value}</Text>
                {row.sub ? <Text style={styles.sub}>{row.sub}</Text> : null}
              </View>
            </View>
          </Fragment>
        ))}
      </View>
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
