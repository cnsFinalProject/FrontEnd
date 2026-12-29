// 상대 확인 카드: 1 이름, 2 휴대폰 일부 (F2a s4, F2c, F2d 같이 씀), 주인 진성민
// 비대면(F2c s2)은 tone="blue" 연파랑 면에 셋째 줄 「내 역할」. 피그마 F2c s2 1258:26035.
// 피그마 F2a s4 12.10 확정 시안 C3(금색 면 + 번호 원 + 오른쪽 큰 값). 빌려줄 돈, 생년월일은 넣지 않는다(F-CTR-06).
// 상대를 확인하는 값이라 이름과 휴대폰을 「…」로 자르지 않는다. 좁으면 값이 다음 줄로 내려간다.

import { Text, View } from 'react-native';

import { CheckMark } from '@/ui/Marks';
import { colors, size } from '@/ui/theme';

import { styles } from './PeerConfirmCard.styles';

type Props = {
  /** 실명 전체(상대 확인에서는 서버가 실명을 준다) */
  name: string;
  /** 가린 휴대폰 「010-****-7730」. 없으면 그 줄을 그리지 않는다 */
  phoneMasked?: string | null;
  /** 면 색. gold(기본) 대면 F2a, F2d, blue 비대면 F2c */
  tone?: 'gold' | 'blue';
  /** 「내 역할」 알약 글. 없으면 줄을 그리지 않는다 */
  myRole?: string;
};

export function PeerConfirmCard({ name, phoneMasked, tone = 'gold', myRole }: Props) {
  const blue = tone === 'blue';
  const rows = [
    { key: 'name', label: '이름', value: name, phone: false },
    ...(phoneMasked ? [{ key: 'phone', label: '휴대폰', value: phoneMasked, phone: true }] : []),
  ];
  return (
    <View style={[styles.card, blue && styles.cardBlue]}>
      {rows.map((row, index) => (
        <View key={row.key} style={[styles.row, index > 0 && styles.rowDivided, blue && styles.rowBlue]} accessible accessibilityLabel={`${row.label}, ${row.value}`}>
          <View style={[styles.num, blue && styles.numBlue]} aria-hidden>
            <Text style={[styles.numText, blue && styles.numTextBlue]}>{index + 1}</Text>
          </View>
          <Text style={styles.label}>{row.label}</Text>
          <Text style={row.phone ? styles.phone : styles.value}>
            {row.value}
          </Text>
        </View>
      ))}
      {myRole ? (
        <View style={[styles.row, styles.rowDivided, blue && styles.rowBlue]} accessible accessibilityLabel={`내 역할, ${myRole}`}>
          <View style={[styles.num, blue && styles.numBlue]} aria-hidden>
            <CheckMark size={size.checkIcon - 3} color={blue ? colors.lend : colors.faceText} />
          </View>
          <Text style={[styles.label, styles.grow]}>내 역할</Text>
          <View style={styles.role}>
            <Text style={styles.roleText}>{myRole}</Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}
