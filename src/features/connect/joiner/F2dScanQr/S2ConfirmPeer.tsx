// F2d s2 상대 확인(내가 먼저), 피그마 1208 프론트 F2d 1258:26431 (12.10 틀), 빌리는 사람(찍는 쪽)
// 판 머리줄 「상대 확인 2 / 4」, 「박도윤님이 맞나요?」, 이름과 휴대폰 일부, 내 주계좌(고르지 않고 보여 주기만, F-CTR-06).
// 빌릴 돈과 생년월일은 보여 주지 않는다. 「맞아요」, 「아니에요」는 하단 고정 영역(구역 2, F2dScanQr 의 footer).

import { Text, View } from 'react-native';

import { StepCard } from '@/ui/StepCard';
import { colors, size } from '@/ui/theme';

import { BankIcon } from '../../shared/parts/ConnectIcons';
import { PeerConfirmCard } from '../../shared/parts/PeerConfirmCard';
import { styles } from './S2ConfirmPeer.styles';

type Props = {
  /** 실명 전체 「박도윤」 */
  peerName: string;
  phoneMasked?: string | null;
  /** 「모의은행 110-***-***730」. 없으면 줄을 숨김 */
  myAccount: string | null;
};

export function S2ConfirmPeer({ peerName, phoneMasked, myAccount }: Props) {
  return (
    <StepCard header={{ index: 2, total: 4, title: '상대 확인' }} title={`${peerName}님이 맞나요?`}>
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
