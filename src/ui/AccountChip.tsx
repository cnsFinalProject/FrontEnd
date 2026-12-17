// 계좌 칩 「내 주계좌」, 「하린님 주계좌」, 12.10 F1i 돈 흐름 1649:1065. 주인 진성민
// 계좌번호는 내 계좌만, 서버가 가려 준 값(AccountView.maskedNumber)을 그대로 보인다. 상대 계좌는 타입에서부터 번호를 받지 않는다.
// 부품은 API 를 부르지 않는다. 내 계좌는 화면이 useMe() 의 primaryAccount 를 넘긴다.
// 색: 돈이 들어가는 쪽(destination)이 짙은 올리브 + 흰 글자, 나머지는 연한 올리브(F1i 「내 주계좌 → 하린님 주계좌」).
// 사이 화살표와 줄 배치는 쓰는 화면이 그린다. 가린 번호가 잘려 보이지 않게 글은 한 줄로 자르지 않는다(좁으면 줄을 바꾼다).

import { Text, View } from 'react-native';

import { styles } from './AccountChip.styles';
import { accountChipLabel, type AccountChipOwner } from './accountChipLabel';

type Props = AccountChipOwner & {
  /** 돈이 들어가는 쪽이면 짙은 칩 */
  destination?: boolean;
};

export function AccountChip(props: Props) {
  const dark = Boolean(props.destination);
  return (
    <View style={[styles.chip, dark ? styles.chipDark : styles.chipLight]}>
      <Text style={[styles.label, dark ? styles.labelDark : styles.labelLight]}>
        {accountChipLabel(props)}
      </Text>
    </View>
  );
}
