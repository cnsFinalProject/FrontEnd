// 형광 밑줄: 봐야 할 낱말에만(결 규칙 5절, 경고 상자 대신). <Text> 안에 넣는다, 주인 진성민
// 예: <Text style={...}>안 보내면 <Highlight>자동으로 취소</Highlight>돼요</Text>

import type { ReactNode } from 'react';
import { Text } from 'react-native';

import { styles } from './Highlight.styles';

export function Highlight({ children }: { children: ReactNode }) {
  return <Text style={styles.mark}>{children}</Text>;
}
