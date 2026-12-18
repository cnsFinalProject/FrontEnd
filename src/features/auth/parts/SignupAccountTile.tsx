// 가입 주계좌 타일(F1c s1 「본인 명의」, s4 「주계좌」), 주인 탁유진
// 피그마 1208 F1c 새 판 1648:479, 1685:49: 은행 원(은행 이름 첫 글자) + 상품 이름 + 가린 계좌번호(서버 값 그대로) + 오른쪽 위 칩.

import { Text, View } from 'react-native';

import { PassChip } from '@/features/auth/F1hFindAccount/parts/PassChip';
import type { AccountView } from '@/types';

import { styles } from './SignupFinishParts.styles';

type Props = {
  account: AccountView;
  /** owner = 「본인 명의」(체크), main = 「주계좌」 */
  chip: 'owner' | 'main';
};

export function SignupAccountTile({ account, chip }: Props) {
  const chipText = chip === 'owner' ? '본인 명의' : '주계좌';
  return (
    <View style={styles.account} accessible accessibilityLabel={`${account.productName}, ${account.maskedNumber}, ${chipText}`}>
      <View style={styles.bank} aria-hidden>
        <Text style={styles.bankText}>{account.bankName.slice(0, 1)}</Text>
      </View>
      <View style={styles.accountText}>
        <Text style={styles.product} numberOfLines={1}>
          {account.productName}
        </Text>
        <Text style={styles.number} numberOfLines={1} adjustsFontSizeToFit>
          {account.maskedNumber}
        </Text>
      </View>
      <View style={styles.chipCorner}>
        {chip === 'owner' ? (
          <PassChip text={chipText} />
        ) : (
          <View style={styles.mainChip}>
            <Text style={styles.mainChipText}>{chipText}</Text>
          </View>
        )}
      </View>
    </View>
  );
}
