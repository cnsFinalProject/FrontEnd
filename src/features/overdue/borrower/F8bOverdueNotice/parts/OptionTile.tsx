// s2 방법 타일: 제목 Bold 16(+ 「AI 도우미」 배지) + 설명 Medium 13 / 19, 오른쪽 「›」, 주인 탁유진(12번)
// 피그마 12.20 F8b s2 2342:254~2342:275. 못 누르면 흐리게(0.4, b1, b3, b4). 누르는 동안 한 번만 가게 하는 것은 useOverdueLinks.

import { Pressable, Text, View } from 'react-native';

import type { OptionView } from '@/domain/overdue';
import { hangulWord, keepAll } from '@/ui/textWrap';

import { styles } from './OptionTile.styles';

type Props = {
  view: OptionView;
  onPress: () => void;
  /** 지금은 못 누름(흐리게). 이유 글은 화면이 타일 위에 둔다 */
  faded?: boolean;
};

export function OptionTile({ view, onPress, faded }: Props) {
  return (
    <Pressable
      onPress={onPress}
      disabled={faded}
      style={({ pressed }) => [styles.root, faded ? styles.faded : null, pressed && !faded ? styles.pressed : null]}
      accessibilityRole="button"
      accessibilityLabel={`${view.title}${view.mark ? `, ${view.mark}` : ''}`}
      accessibilityHint={view.desc.replace(/\n/g, ' ')}
      accessibilityState={{ disabled: Boolean(faded) }}
    >
      <View style={styles.texts}>
        <View style={styles.titleRow}>
          <Text style={[styles.title, keepAll]} {...hangulWord}>
            {view.title}
          </Text>
          {view.mark ? (
            <View style={styles.mark}>
              <Text style={styles.markText}>{view.mark}</Text>
            </View>
          ) : null}
        </View>
        <Text style={[styles.desc, keepAll]} {...hangulWord}>
          {view.desc}
        </Text>
      </View>
      <Text style={styles.chevron}>›</Text>
    </Pressable>
  );
}
