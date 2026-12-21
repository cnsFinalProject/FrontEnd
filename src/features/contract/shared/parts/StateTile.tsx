// 판 위 노란 상태 타일: 「변경 요청 중」(보낸 요청 답 기다림, 받은 요청), 「확인 중」(갚기 결과를 기다림), 주인 탁유진
// 피그마 12.18 F5a b2 2204:541, b3 2204:585, 12.19 F5c b3, b4. 글은 domain(changeTile, confirmingTile)이 정한다.
// 오른쪽 위 배지(「보낸 요청 보기 ›」)는 링크가 있을 때만.

import { Text, View } from 'react-native';

import type { StateTileView } from '@/domain/contractDetail';
import { Badge } from '@/ui/Badge';

import { styles } from './StateTile.styles';

type Props = { view: StateTileView; onLink?: () => void };

export function StateTile({ view, onLink }: Props) {
  return (
    <View style={styles.root}>
      <View style={styles.top}>
        <View style={styles.tag}>
          <Text style={styles.tagText}>{view.tag}</Text>
        </View>
        {view.link && onLink ? <Badge label={view.link.text} onPress={onLink} /> : null}
      </View>
      <View accessible accessibilityLabel={[view.tag, view.title, view.body, view.note].filter(Boolean).join(', ')}>
        <Text style={styles.title}>{view.title}</Text>
        {view.body ? <Text style={styles.body}>{view.body}</Text> : null}
        {view.note ? <Text style={styles.note}>{view.note}</Text> : null}
      </View>
    </View>
  );
}
