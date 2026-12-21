// F2c s2 초대 확인(2 / 3), 피그마 1208 프론트 F2c 1258:26035, 주인 진성민
// 보낸 사람의 실명과 휴대폰 일부, 내 역할, 남은 시간. 금액은 보여 주지 않는다(F-CTR-06).
// 「내 주계좌」 줄은 피그마 F2c 에 없지만 기능명세 F-CTR-06 「주계좌를 바로 보여 준다」에 따라 F2a s4, F2d s2 와 같게 넣는다.

import { Text, View } from 'react-native';

import { StepCard } from '@/ui/StepCard';

import { MyAccountRow } from '../../shared/parts/MyAccountRow';
import { PeerConfirmCard } from '../../shared/parts/PeerConfirmCard';
import { styles } from './F2cOpenInvite.styles';

type Props = {
  senderName: string;
  phoneMasked?: string | null;
  /** 「빌리는 사람」 */
  myRole: string;
  /** 「2:59」. 만료 시각을 읽을 수 없으면 null(줄 숨김) */
  clock: string | null;
  /** 「모의은행 110-***-***482」. 없으면 줄을 숨김 */
  myAccount: string | null;
};

export function S2ConfirmInvite({ senderName, phoneMasked, myRole, clock, myAccount }: Props) {
  return (
    <StepCard header={{ index: 2, total: 3, title: '초대 확인' }}>
      <View style={styles.titleRow}>
        <Text style={styles.title} accessibilityRole="header">
          {`${senderName}님이 맞나요?`}
        </Text>
        {clock ? (
          <Text style={styles.time} accessibilityLabel={`남은 시간 ${clock}`}>
            {'남은 시간 '}
            <Text style={styles.timeValue}>{clock}</Text>
          </Text>
        ) : null}
      </View>
      <PeerConfirmCard tone="blue" name={senderName} phoneMasked={phoneMasked} myRole={myRole} />
      {myAccount ? <MyAccountRow account={myAccount} /> : null}
    </StepCard>
  );
}
