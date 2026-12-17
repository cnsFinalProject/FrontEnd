// 받을 돈 / 갚을 돈 타일(홈), 12.10 F1f 1649:242, 1649:253. 주인 진성민
// 머리줄 = 아이콘 26 + 「받을 돈」(방향 색) + 오른쪽 「약속 2건」, 아래 가운데 큰 금액 「39」 + 「만 원」.
// 누르면(onPress) 화면이 정한 일을 한다. 홈은 아래 「내 약속」 목록을 그쪽만 보이게 한다(12.16 결정).

import { Pressable, Text, View } from 'react-native';

import { moneyParts } from '@/domain/money';
import type { Role } from '@/types';

import ReceiveIcon from '../../assets/icons/icon-receive.svg';
import RepayIcon from '../../assets/icons/icon-repay.svg';
import { styles } from './MoneyTile.styles';
import { roleColors } from './roleColors';
import { size } from './theme';

type Props = {
  role: Role;
  /** 남은 원금 합계(원) */
  won: number;
  /** 남은 돈이 있는 약속 수 */
  count: number;
  onPress?: () => void;
  /** 읽기 도구가 누른 뒤 일을 미리 듣는 글. 예: 「아래 목록에 받을 약속만 보여요」 */
  accessibilityHint?: string;
};

export function MoneyTile({ role, won, count, onPress, accessibilityHint }: Props) {
  const lend = role === 'lender';
  const title = lend ? '받을 돈' : '갚을 돈';
  const Icon = lend ? ReceiveIcon : RepayIcon;
  const { num, unit } = moneyParts(won);
  const tone = roleColors[role];
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${title} ${num}${unit}, 약속 ${count}건`}
      accessibilityHint={accessibilityHint}
      style={({ pressed }) => [styles.root, lend ? styles.lend : styles.repay, pressed && styles.pressed]}
    >
      <View style={styles.head}>
        <Icon width={size.tileIcon} height={size.tileIcon} />
        <Text style={[styles.title, { color: tone.text }]}>{title}</Text>
        <Text style={styles.count}>{`약속 ${count}건`}</Text>
      </View>
      <View style={styles.amount}>
        <Text style={styles.num}>{num}</Text>
        <Text style={styles.unit}>{unit}</Text>
      </View>
    </Pressable>
  );
}
