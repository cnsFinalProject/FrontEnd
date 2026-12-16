// F2a s4 상대 확인, 피그마 1208 프론트 F2a 1258:23923 (12.10 틀, 확정 시안 C3), 빌려주는 사람
// 판 머리줄 「상대 확인 4 / 5」, 「이하린님이 맞나요?」, 이름과 휴대폰 일부, 내 주계좌(보여 주기만, F-CTR-06).
// 빌려줄 돈과 생년월일은 보여 주지 않는다. 「맞아요」, 「아니에요」는 하단 고정 영역(구역 4, F2aShowQr 의 footer).

import { Text, View } from 'react-native';

import { StepCard } from '@/ui/StepCard';
import { colors, size } from '@/ui/theme';

import { PeerConfirmCard } from '../../shared/parts/PeerConfirmCard';
import { BankIcon } from '../../shared/parts/ConnectIcons';
import { styles } from './S4ConfirmPeer.styles';

type Props = {
  peerName: string;
  phoneMasked?: string | null;
  /** 「모의은행 110-***-***482」. 없으면 줄을 숨김 */
  myAccount: string | null;
};

export function S4ConfirmPeer({ peerName, phoneMasked, myAccount }: Props) {
  return (
    <StepCard header={{ index: 4, total: 5, title: '상대 확인', done: true }} title={`${peerName}님이 맞나요?`}>
      <PeerConfirmCard name={peerName} phoneMasked={phoneMasked} />
      {myAccount ? (
        <View style={styles.account} accessible accessibilityLabel={`내 주계좌, ${myAccount}`}>
          <BankIcon size={size.icon - 4} color={colors.mutedSoft} />
          <Text style={styles.accountLabel}>내 주계좌</Text>
          <Text style={styles.accountValue} numberOfLines={1}>
            {myAccount}
          </Text>
        </View>
      ) : null}
    </StepCard>
  );
}
