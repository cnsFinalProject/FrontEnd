// 요청안과 보낸 요청이 같이 쓰는 큰 조각: 보낼 말, 남은 시간 타일(s5, b8). 주인 탁유진

import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { styles } from './DraftParts.styles';
import { MessageBubble, PersonPill, Tile } from './HelperTiles';
import { styles as tiles } from './HelperTiles.styles';

/** 「도윤님께 보낼 말」 + 말 상자(타일 안) */
export function MessagePart({ label, text }: { label: string; text: string }) {
  return (
    <View>
      <Text style={tiles.label}>{label}</Text>
      <View style={styles.gap8}>
        <MessageBubble text={text} />
      </View>
    </View>
  );
}

/** 이름 알약 + 「23시간 남음」, 아래 작은 알약들 */
export function TimeTile({ name, left, children }: { name: string; left: string | null; children: ReactNode }) {
  return (
    <Tile>
      <View style={styles.person}>
        <PersonPill name={name} />
        {left ? (
          <View style={styles.time} accessible accessibilityLabel={`${left} 남음`}>
            <Text style={styles.timeValue}>{left}</Text>
            <Text style={styles.timeUnit}>남음</Text>
          </View>
        ) : null}
      </View>
      <View style={styles.pills}>{children}</View>
    </Tile>
  );
}
