// 맥락 띠: 누구와의 어떤 약속인지 판 밖 위에 한 번(판단 화면, F4a, F4f, F4h), 주인 진성민
// 결 규칙 2절: 질문과 답이 있는 흰 타일과 같은 면에 두지 않는다. 화면 폭 전체로 그린다(판 좌우 여백 밖).

import { Text, View } from 'react-native';

import { Avatar } from './Avatar';
import { styles } from './ContextBand.styles';

type Props = {
  /** 상대 이름. 예: 「이하린」 */
  name: string;
  /** 한 줄. 예: 「30만 원 빌려주는 약속」 */
  line?: string;
  /** 오른쪽 테두리 태그. 예: 「처음 맺는 약속」, 「송금 전」 */
  tag?: string;
};

export function ContextBand({ name, line, tag }: Props) {
  return (
    <View style={styles.root} accessible accessibilityLabel={[name, line, tag].filter(Boolean).join(', ')}>
      <Avatar name={name} size="lg" />
      <View style={styles.text}>
        <Text style={styles.name}>{name}</Text>
        {line ? <Text style={styles.line}>{line}</Text> : null}
      </View>
      {tag ? (
        <View style={styles.tag}>
          <Text style={styles.tagText}>{tag}</Text>
        </View>
      ) : null}
    </View>
  );
}
