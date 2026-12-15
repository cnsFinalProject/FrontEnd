// 이름 첫 글자 원: 사람 알약(32), 서명 줄(36), 맥락 띠(44), 주인 진성민
// 사진은 쓰지 않는다(12.15 결은 모두 첫 글자 원). 읽기 도구에는 이름을 둘러싼 부품이 읽게 하고 이 원은 숨긴다.

import { Text, View } from 'react-native';

import { styles } from './Avatar.styles';

export type AvatarSize = 'sm' | 'md' | 'lg';

type Props = {
  /** 이름. 첫 글자만 보인다 */
  name: string;
  /** sm 32, md 36, lg 44. 기본 sm */
  size?: AvatarSize;
};

/** 이름 첫 글자(앞뒤 빈칸은 빼고, 한글 한 글자나 이모지 하나) */
export function initialOf(name: string): string {
  return Array.from(name.trim())[0] ?? '';
}

export function Avatar({ name, size = 'sm' }: Props) {
  const box = size === 'lg' ? styles.lg : size === 'md' ? styles.md : styles.sm;
  const text = size === 'lg' ? styles.textLg : size === 'md' ? styles.textMd : styles.textSm;
  return (
    <View style={[styles.root, box]} aria-hidden>
      <Text style={text}>{initialOf(name)}</Text>
    </View>
  );
}
