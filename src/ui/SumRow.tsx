// 합계 줄: 「남은 돈 / ✓ 그대로예요 / 20만 원」, 「합계 / ✓ 맞아요 / 10만 원」(12.15 결 F7a, F7b), 주인 진성민
// 바로 위 금액 칸과 같은 모양에 색만 연두. 안 맞으면 빨강 칸과 글(badText, 12.15 시안에 없어 기한 지남 칸 색).
// 화면이 좁거나(375 미만) 큰 글자면 이름 칸을 글 폭으로 줄이고 두 칸을 글 폭부터 나눈다. 그래도 안 들어가면 금액 칸이 아랫줄로 간다. 안 맞는 줄은 폭과 상관없이 같다(글을 자르거나 낱말 중간에서 끊지 않게, 탁유진 12.24 더함).
// 맞는지는 화면이 서버 값이나 src/domain/schedule.ts 의 isBalanced, balanceGap 으로 정해 ok 로 넘긴다.

import { Text, useWindowDimensions, View } from 'react-native';

import { CheckMark } from './Marks';
import { styles } from './SumRow.styles';
import { hangulWord, keepAll } from './textWrap';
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

/** 이 폭 아래이거나 이 글자 배율 위면 글 폭에 맞춰 나눈다. 넉넉하면 피그마 폭 그대로 */
const NARROW = 375;
const LARGE_FONT = 1.1;

export function SumRow({ label, amount, ok, okText = '맞아요', badText = '합계가 달라요' }: Props) {
  const { width, fontScale } = useWindowDimensions();
  const tight = width < NARROW || fontScale > LARGE_FONT;
  const state = ok ? okText : badText;
  return (
    <View style={[styles.row, !ok && styles.rowWrap, tight && styles.rowTight]} accessible accessibilityLabel={`${label}, ${state}, ${amount}`}>
      <Text style={[styles.label, tight && styles.labelTight]}>{label}</Text>
      <View style={[styles.box, styles.state, !ok && styles.bad, !ok && styles.stateFit, tight && styles.stateTight]}>
        {ok ? <CheckMark size={size.sumCheck} color={colors.action} /> : null}
        <Text style={[styles.stateText, !ok && styles.stateTextBad, keepAll]} {...hangulWord}>
          {state}
        </Text>
      </View>
      <View style={[styles.box, styles.amountBox, !ok && styles.bad, (!ok || tight) && styles.amountFit]}>
        <Text style={styles.amount}>{amount}</Text>
      </View>
    </View>
  );
}
