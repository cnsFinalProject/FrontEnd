// 칸 전환 「받을 약속 / 갚을 약속」(피그마 F9a 2353:81), 주인 탁유진(16번)
// 홈의 고르기(KindFilter)와 같은 모양이지만 둘 중 하나만 고르는 탭이라 따로 둔다.

import { Pressable, Text, View } from 'react-native';

import { TAB_NAME } from '@/domain/inbox';
import type { InboxTab } from '@/types';

import { styles } from './InboxTabs.styles';

const TABS: readonly InboxTab[] = ['LEND', 'BORROW'];

export function InboxTabs({ value, onPick }: { value: InboxTab; onPick: (tab: InboxTab) => void }) {
  return (
    <View role="tablist" style={styles.track}>
      {TABS.map((tab) => {
        const on = tab === value;
        return (
          <Pressable
            key={tab}
            onPress={() => onPick(tab)}
            hitSlop={{ top: 4, bottom: 4 }}
            style={[styles.tab, on && styles.on]}
            accessibilityRole="tab"
            accessibilityLabel={TAB_NAME[tab]}
            aria-selected={on}
          >
            <Text style={[styles.text, !on && styles.textOff]}>{TAB_NAME[tab]}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
