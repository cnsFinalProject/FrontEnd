// 영수증 카드와 들어옴 카드가 같이 쓰는 본문: 가운데 금액 묶음(「7만원」, 「70,000원」, 확인 한 줄)과 표 줄(이름 | 값, 줄 사이 점선). 주인 탁유진
// 피그마 12.20 F6f 2327:157(상환 영수증), 12.19 F5b 2235:1277, 12.20 F6e 2321:66(이번에 받은 돈). 두 카드는 머리와 아래만 다르고 이 부분은 같다.
// 값과 글은 domain(receiptView, moneyInView)이 정한다.

import { Fragment } from 'react';
import { Text, View, type StyleProp, type ViewStyle } from 'react-native';

import type { ReceiptRow } from '@/domain/contractDetail';
import { DashedLine } from '@/ui/DashedLine';

import { styles } from './ReceiptBody.styles';

type AmountProps = {
  /** 「7만원」 */
  amount: string;
  /** 「70,000원」 */
  amountFull: string;
  /** 금액 아래 올리브 한 줄. 예: 「바로바로가 이체를 확인했어요」 */
  note: string;
  /** 바깥 여백(카드마다 머리와의 거리가 다르다) */
  style?: StyleProp<ViewStyle>;
};

/** 가운데 금액 묶음: Black 38 → 「70,000원」 Medium 14 → 12 → 확인 한 줄 Medium 13 올리브 */
export function ReceiptAmount({ amount, amountFull, note, style }: AmountProps) {
  return (
    <View style={[styles.amountBox, style]} accessible accessibilityLabel={`${amountFull}, ${note}`}>
      <Text style={styles.amount}>{amount}</Text>
      <Text style={styles.amountFull}>{amountFull}</Text>
      <Text style={styles.note}>{note}</Text>
    </View>
  );
}

/** 표 줄 40(이름 Medium 13 #5B6150, 값 Bold 14 오른쪽, 설명 Medium 13), 줄 사이 점선 */
export function ReceiptRows({ rows }: { rows: readonly ReceiptRow[] }) {
  return (
    <View>
      {rows.map((row, index) => (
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
  );
}
