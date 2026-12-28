// 고르기 탭: 둘이나 셋 중 하나. 예: F2a s1 「나는 빌려줘요 / 나는 빌려요」, F7a 「회차 나누기 / 날짜 미루기」, 주인 진성민
// 읽기 도구는 Choice 와 같게 radiogroup / radio + checked 로 읽는다.

import { Pressable, Text, View } from 'react-native';

import { styles } from './Segmented.styles';

export type SegmentedOption<T extends string> = { value: T; label: string; /** 지금은 고를 수 없음(흐리게). 까닭은 쓰는 화면이 보인다 */ disabled?: boolean };

type Props<T extends string> = {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** 읽기 도구가 읽는 묶음 이름. 예: 「역할 고르기」 */
  accessibilityLabel?: string;
};

export function Segmented<T extends string>({ options, value, onChange, accessibilityLabel }: Props<T>) {
  return (
    <View style={styles.track} accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel}>
      {options.map((option) => {
        const on = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            disabled={option.disabled}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ checked: on, disabled: option.disabled === true }}
            style={[styles.item, on && styles.itemOn]}
          >
            <Text style={[styles.label, on && styles.labelOn, option.disabled && styles.labelOff]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
