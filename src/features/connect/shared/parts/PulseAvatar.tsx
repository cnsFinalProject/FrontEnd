// 연결 기다림 펄스 링(F2a s3, F2d s3): 노랑 고리 둘 + 가운데 이름 첫 글자 원, 주인 진성민
// 피그마 s3 B1(정지 고리). 원 안 글자는 부름말 첫 글자(「하린」 → 「하」, 피그마와 같게). 움직임은 넣지 않는다(피그마에 없음). 읽기 도구에서는 숨기고 이름은 옆 글이 읽는다.

import { Text, View } from 'react-native';

import { initialOf } from '@/ui/Avatar';

import { styles } from './PulseAvatar.styles';

export function PulseAvatar({ name }: { name: string }) {
  return (
    <View style={styles.outer} aria-hidden>
      <View style={styles.inner} />
      <View style={styles.core} />
      <View style={styles.avatar}>
        <Text style={styles.initial}>{initialOf(name)}</Text>
      </View>
    </View>
  );
}
