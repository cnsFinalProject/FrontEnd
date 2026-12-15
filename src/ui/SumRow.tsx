// 합계 줄: 「남은 돈 / ✓ 그대로예요 / 20만 원」, 「합계 / ✓ 맞아요 / 10만 원」(12.15 결 F7a, F7b), 주인 진성민
// 바로 위 금액 칸과 같은 모양에 색만 연두. 안 맞으면 빨강 칸과 글(badText, 12.15 시안에 없어 기한 지남 칸 색).
// 맞는지는 화면이 서버 값이나 src/domain/schedule.ts 의 isBalanced, balanceGap 으로 정해 ok 로 넘긴다.

import { Text, View } from 'react-native';

import { CheckMark } from './Marks';
import { styles } from './SumRow.styles';
import { colors, size } from './theme';

type Props = {
  /** 「남은 돈」, 「합계」 */
  label: string;
  /** 「20만 원」 */
  amount: string;
  ok: boolean;
  /** 맞을 때 글. 기본 「맞아요」 */
  okText?: string;
  /** 안 맞을 때 글. 예: 「1만 원 모자라요」 */
  badText?: string;
};

export function SumRow({ label, amount, ok, okText = '맞아요', badText = '합계가 달라요' }: Props) {
  const state = ok ? okText : badText;
  return (
    <View style={styles.row} accessible accessibilityLabel={`${label}, ${state}, ${amount}`}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.box, styles.state, !ok && styles.bad]}>
        {ok ? (
          <View style={styles.check}>
            <CheckMark size={size.checkIcon - 2} color={colors.surface} />
          </View>
        ) : null}
        <Text style={[styles.stateText, !ok && styles.stateTextBad]} numberOfLines={1}>
          {state}
        </Text>
      </View>
      <View style={[styles.box, styles.amountBox, !ok && styles.bad]}>
        <Text style={styles.amount}>{amount}</Text>
      </View>
    </View>
  );
}
