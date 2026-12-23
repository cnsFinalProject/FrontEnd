// 말 상자 타일: 라벨 Bold 13 올리브(+ 오른쪽 아이디) → 회색 상자 안 글 Medium 15 / 22, 주인 탁유진(12번)
// 피그마 12.20 F8b s3 2342:321 「도윤님께 가는 말」(미리보기), F8d s1 2349:256 「하린님이 보낸 말」 + 「harin_lee」.

import { Text, View } from 'react-native';

import { hangulWord, keepAll } from '@/ui/textWrap';

import { styles } from './MessageBox.styles';

type Props = {
  label: string;
  text: string;
  /** 라벨 오른쪽 작은 글(보낸 사람 아이디). 없으면 그리지 않는다 */
  side?: string | null;
};

export function MessageBox({ label, text, side }: Props) {
  return (
    <View style={styles.root} accessible accessibilityLabel={`${label}, ${text}`}>
      <View style={styles.top}>
        <Text style={styles.label}>{label}</Text>
        {side ? <Text style={styles.side}>{side}</Text> : null}
      </View>
      <View style={styles.box}>
        <Text style={[styles.text, keepAll]} {...hangulWord}>
          {text}
        </Text>
      </View>
    </View>
  );
}
