// 「내 약속」 판의 받을 약속 / 갚을 약속 고르기. 12.10 F1f 1649:271 「약속 종류, 둘 다 고를 수 있어요」. 주인 탁유진
// 둘 다 켤 수 있고(처음엔 둘 다 켜짐), 마지막 하나는 끌 수 없다(src/domain/homeCards.ts toggleKind).
// 켜짐 여부는 aria-checked 로 준다(체크 칸). accessibilityState 는 웹에서 aria 로 그려지지 않는다.

import { Pressable, Text, View } from 'react-native';

import type { KindFilter as Filter } from '@/domain/homeCards';
import type { Role } from '@/types';

import { styles } from './KindFilter.styles';

type Props = {
  filter: Filter;
  counts: Record<Role, number>;
  onToggle: (role: Role) => void;
};

const KINDS: { role: Role; label: string }[] = [
  { role: 'lender', label: '받을 약속' },
  { role: 'borrower', label: '갚을 약속' },
];

export function KindFilter({ filter, counts, onToggle }: Props) {
  return (
    <View style={styles.track}>
      {KINDS.map(({ role, label }) => {
        const on = filter[role];
        return (
          <Pressable
            key={role}
            onPress={() => onToggle(role)}
            accessibilityRole="checkbox"
            accessibilityLabel={`${label} ${counts[role]}건`}
            aria-checked={on}
            style={[styles.kind, on && styles.on]}
          >
            <Text style={[styles.text, !on && styles.textOff]}>{label}</Text>
            <Text style={[styles.text, !on && styles.textOff]}>{counts[role]}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
