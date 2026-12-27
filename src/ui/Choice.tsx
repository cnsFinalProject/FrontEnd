// 고르기 칩: 거절 이유처럼 여럿 중 고르기(F7b s2 「회차가 늘어나요 / 날짜 / 금액 / 기타」), 주인 진성민
// 기본은 하나만 고르고 다시 누르면 비운다(「고르지 않아도 돼요」). multiple 이면 여러 개. 선택 계산은 choiceState.ts(테스트 있음).
// 흰 타일(Card padded) 안에 넣는다. title, hint 를 주면 칩 위에 머리(「거절 이유」 / 「고르지 않아도 돼요」)를 같은 타일 안에 그린다.

import { Pressable, Text, View } from 'react-native';

import { toggleChoice } from './choiceState';
import { styles } from './Choice.styles';
import { CheckMark } from './Marks';
import { hangulWord, keepAll } from './textWrap';
import { colors, size } from './theme';

export type ChoiceOption<T extends string> = { value: T; label: string; disabled?: boolean };

type Props<T extends string> = {
  options: readonly ChoiceOption<T>[];
  selected: readonly T[];
  onChange: (selected: T[]) => void;
  multiple?: boolean;
  /** 하나는 꼭 골라야 하면 true(다시 눌러도 안 비움) */
  required?: boolean;
  /** 한 줄에 칩 몇 개. 기본 2 */
  columns?: 1 | 2;
  accessibilityLabel?: string;
  /** 타일 안 머리 제목. 예: 「거절 이유」 */
  title?: string;
  /** 머리 오른쪽 안내. 예: 「고르지 않아도 돼요」 */
  hint?: string;
};

export function Choice<T extends string>({ options, selected, onChange, multiple, required, columns = 2, accessibilityLabel, title, hint }: Props<T>) {
  return (
    <View style={styles.root}>
      {title || hint ? (
        <View style={styles.head}>
          {title ? (
            <Text style={styles.title} accessibilityRole="header">
              {title}
            </Text>
          ) : null}
          {hint ? <Text style={styles.hint}>{hint}</Text> : null}
        </View>
      ) : null}
      <View style={styles.grid} accessibilityRole={multiple ? undefined : 'radiogroup'} accessibilityLabel={accessibilityLabel ?? title}>
        {options.map((option) => {
          const on = selected.includes(option.value);
          return (
            <View key={option.value} style={columns === 1 ? styles.cell1 : styles.cell2}>
              <Pressable
                onPress={() => onChange(toggleChoice(selected, option.value, multiple, required))}
                disabled={option.disabled}
                accessibilityRole={multiple ? 'checkbox' : 'radio'}
                accessibilityLabel={option.label}
                accessibilityState={{ checked: on, disabled: Boolean(option.disabled) }}
                style={[styles.chip, on && styles.chipOn, option.disabled && styles.chipOff]}
              >
                {on ? <CheckMark size={size.checkIcon} color={colors.surface} /> : null}
                <Text style={[styles.label, on && styles.labelOn, keepAll]} {...hangulWord}>{option.label}</Text>
              </Pressable>
            </View>
          );
        })}
      </View>
    </View>
  );
}
