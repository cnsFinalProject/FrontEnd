// 「내 주계좌 모의은행 110-***-***482」 줄: 고르지 않고 보여 주기만(F-CTR-06). F2a s4, F2c s2, F2d s2 가 같이 쓴다. 상대와 맞춰 보는 자리라 「…」로 자르지 않고, 좁으면 값이 다음 줄로 내려간다. 주인 진성민

import { Text, View } from 'react-native';

import { colors, size } from '@/ui/theme';

import { BankIcon } from './ConnectIcons';
import { styles } from './MyAccountRow.styles';

export function MyAccountRow({ account }: { account: string }) {
  return (
    <View style={styles.account} accessible accessibilityLabel={`내 주계좌, ${account}`}>
      <BankIcon size={size.icon - 4} color={colors.mutedSoft} />
      <Text style={styles.accountLabel}>내 주계좌</Text>
      <Text style={styles.accountValue}>
        {account}
      </Text>
    </View>
  );
}
