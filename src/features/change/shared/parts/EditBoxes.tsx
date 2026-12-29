// 고치는 날짜 칸(누르면 달력)과 금액 칸. 7a, 7f 의 고치기와 7o 직접 고치기가 같이 쓴다. 주인 진성민(4.6.1, 4.6.13)

import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { longDate } from '@/domain/dates';
import { moneyText } from '@/domain/money';
import { FitText } from '@/features/contract/shared/parts/FitText';
import { parseWon, shownDraft, wonDigits } from '@/ui/installmentDraft';
import { colors } from '@/ui/theme';

import { styles } from './EditBoxes.styles';

/** 이보다 좁으면 날짜 칸과 금액 칸이 이름 옆에 다 들어가지 않는다 */
export const NARROW_WIDTH = 360;
/** 이보다 긴 금액(「123만 4,567원」)은 작은 글자로 */
const LONG_AMOUNT = 9;

type DateProps = { name: string; /** 아직 안 골랐으면 null */ date: string | null; disabled?: boolean; bad?: boolean; onPress: () => void };

export function DateBox({ name, date, disabled = false, bad = false, onPress }: DateProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityState={{ disabled }}
      accessibilityRole="button"
      accessibilityLabel={`${name} 날짜, ${date === null ? '아직 안 골랐어요' : longDate(date)}`}
      accessibilityHint="눌러서 날짜를 골라요"
      style={({ pressed }) => [styles.box, date === null && styles.boxEmpty, bad && styles.boxBad, disabled && styles.boxLocked, pressed && styles.pressed]}
    >
      <FitText style={[styles.boxDate, date === null && styles.boxEmptyText, bad && styles.boxBadText, disabled && styles.quiet]} boxStyle={styles.boxFit}>
        {date === null ? '날짜' : longDate(date)}
      </FitText>
      <View style={styles.boxArrow} />
    </Pressable>
  );
}

type AmountProps = { name: string; amount: number; /** 0 이면 「금액」 안내를 보인다(7o 새 회차) */ fresh?: boolean; bad?: boolean; onChange: (amount: number) => void };

/** 평소에는 「7만 2천 원」, 누르면 숫자로 고친다. 쓰는 대로 바로 안에 들어간다 */
export function AmountBox({ name, amount, fresh = false, bad = false, onChange }: AmountProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const empty = fresh && amount === 0;
  const shown = draft === null ? (empty ? '' : moneyText(amount)) : shownDraft(draft, amount);
  return (
    <View style={[styles.box, empty && styles.boxEmpty, bad && styles.boxBad]}>
      <TextInput
        value={shown}
        onFocus={() => setDraft(empty ? '' : String(amount))}
        onBlur={() => setDraft(null)}
        onChangeText={(text) => {
          setDraft(wonDigits(text));
          onChange(parseWon(text));
        }}
        placeholder={fresh ? '금액' : undefined}
        placeholderTextColor={colors.faint}
        keyboardType="number-pad"
        returnKeyType="done"
        selectTextOnFocus
        style={[styles.boxAmount, shown.length >= LONG_AMOUNT && styles.boxAmountLong, bad && styles.boxBadText]}
        accessibilityLabel={`${name} 금액, 원 단위`}
        accessibilityHint="눌러서 금액을 고쳐요"
      />
    </View>
  );
}
