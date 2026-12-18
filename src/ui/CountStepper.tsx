// 수 고르기 줄: 라벨 + 설명 + 「−」 수 「+」, 주인 진성민
// 피그마 F3a s1 「몇 번에 나눠 갚을까요 / 처음엔 똑같이 나눠요, 최대 12회까지」, F3b s2 「몇 번에 나눠 받을까요」. 흰 타일(Card) 안에 넣는다.
// 끝에 닿으면 그쪽 버튼을 흐리게 막는다. 읽기 도구는 adjustable 로 올리고 내린다.

import { Pressable, Text, View } from 'react-native';

import { styles } from './CountStepper.styles';
import { hangulWord, keepAll } from './textWrap';

type Props = {
  label: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  /** 수 뒤 단위. 예: 「회」 */
  unit?: string;
  onChange: (value: number) => void;
  disabled?: boolean;
};

export function CountStepper({ label, hint, value, min, max, unit = '', onChange, disabled }: Props) {
  const canDown = !disabled && value > min;
  const canUp = !disabled && value < max;
  return (
    <View
      style={styles.root}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min, max, now: value, text: `${value}${unit}` }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === 'increment' && canUp) onChange(value + 1);
        if (event.nativeEvent.actionName === 'decrement' && canDown) onChange(value - 1);
      }}
    >
      <View style={styles.top}>
        <Text style={[styles.label, keepAll]} {...hangulWord}>
          {label}
        </Text>
        <View style={styles.control}>
          <Pressable
            onPress={() => onChange(value - 1)}
            disabled={!canDown}
            style={({ pressed }) => [styles.button, !canDown && styles.off, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="하나 줄이기"
          >
            <Text style={styles.sign}>−</Text>
          </Pressable>
          <Text style={styles.value}>
            {value}
            <Text style={styles.unit}>{unit}</Text>
          </Text>
          <Pressable
            onPress={() => onChange(value + 1)}
            disabled={!canUp}
            style={({ pressed }) => [styles.button, !canUp && styles.off, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="하나 늘리기"
          >
            <Text style={styles.sign}>+</Text>
          </Pressable>
        </View>
      </View>
      {hint ? (
        <Text style={[styles.hint, keepAll]} {...hangulWord}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}
