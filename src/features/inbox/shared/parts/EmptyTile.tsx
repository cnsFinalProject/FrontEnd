// 알림이 없을 때 타일(피그마 F9a s2 2353:182, b2 2353:372, b3, F9b b1), 주인 탁유진(16번). 글은 domain/inbox inboxEmpty

import { Text, View } from 'react-native';

import type { InboxEmpty } from '@/domain/inbox';
import { Otter } from '@/ui/Otter';
import { hangulWord } from '@/ui/textWrap';
import { size } from '@/ui/theme';

import { styles } from './EmptyTile.styles';
import { TextButton } from './TextButton';

type Props = {
  view: InboxEmpty;
  /** 타일 위에 걸친 편안한 수달(s2) */
  otter: boolean;
  onShowAll: () => void;
};

export function EmptyTile({ view, otter, onShowAll }: Props) {
  return (
    <View>
      {otter ? (
        <View style={styles.otter}>
          <Otter pose="peek" place="center" width={size.otterHand} />
        </View>
      ) : null}
      <View style={[styles.tile, otter && styles.tileOtter]}>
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
    </View>
  );
}
