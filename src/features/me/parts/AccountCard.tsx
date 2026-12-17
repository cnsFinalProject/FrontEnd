// F10b 계좌 카드: 은행 이름 + 가린 계좌번호(큰 글) + 「박도윤 명의」, 주인 탁유진
// 12.10 F10b s1 「지금 주계좌 타일」(흰 타일)과 s2 「고른 새 계좌 카드」(금색, 테두리 2). 계좌번호는 서버가 가린 값 그대로.
// onPress 가 있으면 고르는 카드(후보가 여러 개일 때). 고른 카드는 금색, 나머지는 흰 타일.

import { Pressable, Text, View } from 'react-native';

import { holderText } from '@/domain/me';
import type { AccountView } from '@/types';

import { styles } from './AccountCard.styles';

type Props = {
  account: AccountView;
  holderName: string;
  /** 고른 새 계좌(금색) */
  picked?: boolean;
  onPress?: () => void;
};

export function AccountCard({ account, holderName, picked = false, onPress }: Props) {
  const label = `${account.bankName}, ${account.maskedNumber}, ${holderText(holderName)}`;
  const content = (
    <>
      <Text style={styles.bank}>{account.bankName}</Text>
      <Text style={styles.number} adjustsFontSizeToFit numberOfLines={1}>
        {account.maskedNumber}
      </Text>
      <Text style={styles.holder}>{holderText(holderName)}</Text>
    </>
  );
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="radio"
        accessibilityLabel={label}
        aria-checked={picked}
        style={({ pressed }) => [styles.root, picked ? styles.picked : styles.tile, pressed && styles.pressed]}
      >
        {content}
      </Pressable>
    );
  }
  return (
    <View style={[styles.root, picked ? styles.picked : styles.tile]} accessible accessibilityLabel={label}>
      {content}
    </View>
  );
}
