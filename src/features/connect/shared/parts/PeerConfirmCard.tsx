// 상대 확인 카드: 1 이름, 2 휴대폰 일부 (F2a s4, F2c, F2d 같이 씀), 주인 진성민
// 피그마 F2a s4 12.10 확정 시안 C3(금색 면 + 번호 원 + 오른쪽 큰 값). 빌려줄 돈, 생년월일은 넣지 않는다(F-CTR-06).

import { Text, View } from 'react-native';

import { styles } from './PeerConfirmCard.styles';

type Props = {
  /** 실명 전체(상대 확인에서는 서버가 실명을 준다) */
  name: string;
  /** 가린 휴대폰 「010-****-7730」. 없으면 그 줄을 그리지 않는다 */
  phoneMasked?: string | null;
};

export function PeerConfirmCard({ name, phoneMasked }: Props) {
  const rows = [
    { key: 'name', label: '이름', value: name, phone: false },
    ...(phoneMasked ? [{ key: 'phone', label: '휴대폰', value: phoneMasked, phone: true }] : []),
  ];
  return (
    <View style={styles.card}>
      {rows.map((row, index) => (
        <View key={row.key} style={[styles.row, index > 0 && styles.rowDivided]} accessible accessibilityLabel={`${row.label}, ${row.value}`}>
          <View style={styles.num} aria-hidden>
            <Text style={styles.numText}>{index + 1}</Text>
          </View>
          <Text style={styles.label}>{row.label}</Text>
          <Text style={row.phone ? styles.phone : styles.value} numberOfLines={1} adjustsFontSizeToFit>
            {row.value}
          </Text>
        </View>
      ))}
    </View>
  );
}
