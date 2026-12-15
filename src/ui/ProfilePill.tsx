// 사람 알약: 이름 첫 글자 원 + 이름, 옆에 Jua 문장(「님에게 먼저 제안해요」), 주인 진성민
// 입력 화면 맥락(결 규칙 1절 ②). 판단 화면은 ContextBand(맥락 띠)를 쓴다.

import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { Avatar } from './Avatar';
import { styles } from './ProfilePill.styles';

type Props = {
  name: string;
  /** 알약 옆 Jua 21 문장. 예: 「님에게 먼저 제안해요」 */
  after?: string;
  /** 줄 오른쪽 끝(정보 알약 등) */
  right?: ReactNode;
};

export function ProfilePill({ name, after, right }: Props) {
  return (
    <View style={styles.row}>
      {/* 알약과 옆 문장만 한 덩어리로 읽고, 오른쪽(정보 알약 등)은 읽기 도구가 따로 읽는다 */}
      <View style={styles.group} accessible accessibilityLabel={after ? `${name}${after}` : name}>
        <View style={styles.pill}>
          <Avatar name={name} />
          <Text style={styles.name}>{name}</Text>
        </View>
        {after ? <Text style={styles.after}>{after}</Text> : null}
      </View>
      {right ?? null}
    </View>
  );
}
