// 알림이 없을 때 타일(피그마 F9a b2 2353:372, b3), 주인 탁유진(16번). 글은 domain/inbox inboxEmpty

import { Text, View } from 'react-native';

import type { InboxEmpty } from '@/domain/inbox';
import { hangulWord } from '@/ui/textWrap';

import { styles } from './EmptyTile.styles';
import { TextButton } from './TextButton';

export function EmptyTile({ view, onShowAll }: { view: InboxEmpty; onShowAll: () => void }) {
  return (
    <View style={styles.tile}>
      <Text style={styles.title} {...hangulWord}>
        {view.title}
      </Text>
      <Text style={styles.body} {...hangulWord}>
        {view.body}
      </Text>
      {view.showAll ? (
        <View style={styles.button}>
          <TextButton label="전체 보기" onPress={onShowAll} />
        </View>
      ) : null}
    </View>
  );
}
