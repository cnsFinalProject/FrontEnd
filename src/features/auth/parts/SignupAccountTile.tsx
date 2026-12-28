// 가입 주계좌 타일(F1c s1 「본인 명의」, s4 「주계좌」), 주인 탁유진
// 피그마 1208 F1c 새 판 1648:479, 1685:49: 은행 원(은행 이름 첫 글자) + 상품 이름 + 가린 계좌번호(서버 값 그대로) + 오른쪽 위 칩.
// 이름이 길거나 화면이 좁으면 칩을 비켜 두 줄까지 넘어간다(4.2.2).

import { Text, View } from 'react-native';

import { PassChip } from '@/features/auth/F1hFindAccount/parts/PassChip';
import type { AccountView } from '@/types';
import { hangulWord, keepAll } from '@/ui/textWrap';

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
        <View style={styles.productRow}>
          <Text style={[styles.product, keepAll]} {...hangulWord} numberOfLines={2}>
            {account.productName}
          </Text>
          <View style={styles.chipSlot}>
            {chip === 'owner' ? (
              <PassChip text={chipText} />
            ) : (
              <View style={styles.mainChip}>
                <Text style={styles.mainChipText}>{chipText}</Text>
              </View>
            )}
          </View>
        </View>
        <Text style={styles.number} numberOfLines={1} adjustsFontSizeToFit>
          {account.maskedNumber}
        </Text>
      </View>
    </View>
  );
}
