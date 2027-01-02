// F1i 갚기 모양의 보내는 돈 카드, 12.20 F6a s3 2308:334(F6g s3 같음), 주인 탁유진
// 「2-2회차 갚기」, 보내는 돈(주인공 숫자 하나), 받는 사람 알약, 「내 주계좌」 → 「도윤님 주계좌」(받는 쪽이 짙은 칩).
// 받는 사람 알약은 이 카드만의 모양이라(원 28, 테두리 #D9D2B0, 2308:337) 공용 ProfilePill 대신 여기서 그린다.
// 원 안 글자는 부르는 이름 첫 글자다(「박도윤」 → 「도」, s4 남은 돈 카드와 같음).
// 이 카드는 높이가 넉넉한 화면(domain/pinCheck.ts CONFIRM_PIN_HEIGHT.compact 900 이상)에서만 그린다.
//   낮은 화면은 피그마 844 판처럼 카드 없이 그리고, 받는 사람과 금액은 위 제목에 올린다(confirmPinTitle).
// 금액은 늘 한 줄이다: 큰 금액(「9,999,999원」)과 긴 이름이 같이 오면 줄을 바꾸지 않고 금액 글자만 줄인다(FitText, 약속 카드 PeerHeader 와 같음, PR #69 리뷰).
//   칸이 넉넉하면 피그마 크기(Black 38) 그대로다.
// 계좌번호는 보이지 않는다. 금액, 회차, 사람은 부른 화면(갚기 F6a)이 서버 값으로 넘긴다.

import { Text, View } from 'react-native';

import { moneyTight } from '@/domain/money';
import { callName } from '@/domain/people';
import { FitText } from '@/features/contract/shared/parts/FitText';
import { AccountChip } from '@/ui/AccountChip';
import { initialOf } from '@/ui/Avatar';

import { styles } from './SendMoneyCard.styles';

type Props = {
  /** 카드 머리 「2-2회차 갚기」 */
  label: string;
  /** 보내는 돈(원) */
  amount: number;
  /** 받는 사람 실명 */
  peerName: string;
};

export function SendMoneyCard({ label, amount, peerName }: Props) {
  const money = moneyTight(amount);
  const peer = callName(peerName);
  return (
    <View style={styles.card}>
      <View accessible accessibilityLabel={`${label}, ${peerName}님께 ${money}`}>
        <Text style={styles.label}>{label}</Text>
        <View style={styles.amountRow}>
          <FitText style={styles.amount} boxStyle={styles.amountBox}>
            {money}
          </FitText>
          <View style={styles.pill}>
            <View style={styles.avatar} aria-hidden>
              <Text style={styles.initial}>{initialOf(peerName)}</Text>
            </View>
            <Text style={styles.name} numberOfLines={1}>
              {peerName}
            </Text>
          </View>
        </View>
      </View>
      <View style={styles.divider} />
      <View style={styles.chips} accessible accessibilityLabel={`내 주계좌에서 ${peer}님 주계좌로`}>
        <AccountChip owner="me" />
        <Text style={styles.arrow} aria-hidden>
          →
        </Text>
        <AccountChip owner="peer" peerName={peer} destination />
      </View>
    </View>
  );
}
