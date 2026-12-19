// F1i 판 1 「보내기 전 확인」, 12.10 F1i 1649:1050, 주인 탁유진
// 보내는 돈(주인공 숫자 하나), 받는 사람(프로필 원 + 이름), 「내 주계좌」 → 「하린님 주계좌」(받는 쪽이 짙은 칩).
// 계좌번호는 보이지 않고 주계좌로만 보인다(시안 메모). 금액과 사람은 부른 화면(송금 F4f, 갚기 F6)이 서버 값으로 넘긴다.

import { Text, View } from 'react-native';

import { moneyText } from '@/domain/money';
import { callName } from '@/domain/people';
import { AccountChip } from '@/ui/AccountChip';
import { Avatar } from '@/ui/Avatar';
import { StepCard } from '@/ui/StepCard';

import { styles } from '../F1iConfirmPin.styles';

type Props = {
  /** 보내는 돈(원) */
  amount: number;
  /** 받는 사람 실명 */
  peerName: string;
  /** 낮은 화면: 금액 한 줄만 */
  tight?: boolean;
};

export function SendSummaryPlate({ amount, peerName, tight = false }: Props) {
  const money = moneyText(amount);
  return (
    <StepCard header={{ index: 1, title: '보내기 전 확인' }}>
      <View style={styles.tile}>
        <View style={styles.amountRow} accessible accessibilityLabel={`보내는 돈 ${money}`}>
          <Text style={styles.amountLabel}>보내는 돈</Text>
          <Text style={styles.amount}>{money}</Text>
        </View>
        {tight ? null : (
          <>
            <View style={styles.person}>
              <Avatar name={peerName} />
              <Text style={styles.personName}>{peerName}</Text>
            </View>
            <View style={styles.chips} accessible accessibilityLabel={`내 주계좌에서 ${callName(peerName)}님 주계좌로`}>
              <AccountChip owner="me" />
              <Text style={styles.arrow} aria-hidden>
                →
              </Text>
              <AccountChip owner="peer" peerName={callName(peerName)} destination />
            </View>
          </>
        )}
      </View>
    </StepCard>
  );
}
