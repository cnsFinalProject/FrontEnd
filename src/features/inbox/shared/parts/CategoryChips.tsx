// 알림 종류 칩 「전체, 할 일, 상환, 변경」(피그마 F9a 2353:86), 주인 탁유진(16번). 받을 약속과 갚을 약속 모두에 적용한다
// 하나만 고르는 칩이라 라디오로 읽는다. 끝난 약속(F9d)의 칩과 같은 모양.

import { Pressable, Text, View } from 'react-native';

import { CATEGORY_CHIPS } from '@/domain/inbox';
import type { InboxCategory } from '@/types';

import { styles } from './CategoryChips.styles';

export function CategoryChips({ value, onPick }: { value: InboxCategory; onPick: (category: InboxCategory) => void }) {
  return (
    <View role="radiogroup" accessibilityLabel="알림 종류" style={styles.row}>
      {CATEGORY_CHIPS.map(({ key, label }) => {
        const on = key === value;
        return (
          <Pressable
            key={key}
            onPress={() => onPick(key)}
            // 보이는 높이 34, 누르는 높이 44
            hitSlop={{ top: 5, bottom: 5 }}
            style={({ pressed }) => [styles.chip, on && styles.on, pressed && styles.pressed]}
            accessibilityRole="radio"
            accessibilityLabel={label}
            aria-checked={on}
          >
            <Text style={[styles.text, on && styles.textOn]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
