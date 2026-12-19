// 인증번호 6칸(테스트 인증 창, 피그마 F1h s1 「인증번호 6자리」), 주인 탁유진
// 피그마 12.10 F1h 1649:543: 칸 46x60 r14, 채운 칸 올리브 테두리, 지금 칸 노랑 테두리 2 + 깜빡이는 줄, 빈칸 회색 테두리, 숫자 Do Hyeon 30.
// 칸 위에 투명한 입력칸 하나를 덮어 키보드, 붙여넣기, 문자 자동 채우기(oneTimeCode)를 그대로 받는다.

import { type Ref, useState } from 'react';
import { Pressable, Text, TextInput, type TextInputInstance, View } from 'react-native';

import { CODE_LENGTH, formatCode } from '@/domain/identityForm';

import { styles } from './CodeCells.styles';

type Props = {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  inputRef?: Ref<TextInputInstance>;
  /** 6자리를 다 넣었을 때 */
  onFilled?: (value: string) => void;
};

export function CodeCells({ value, onChange, disabled, inputRef, onFilled }: Props) {
  const [focused, setFocused] = useState(false);
  const cells = Array.from({ length: CODE_LENGTH }, (_, index) => value[index] ?? '');
  const change = (text: string) => {
    const next = formatCode(text);
    onChange(next);
    if (next.length === CODE_LENGTH && next !== value) onFilled?.(next);
  };
  return (
    <Pressable style={styles.root} disabled={disabled} accessible={false}>
      <View style={styles.row} aria-hidden>
        {cells.map((digit, index) => {
          const current = focused && !disabled && index === Math.min(value.length, CODE_LENGTH - 1) && value.length < CODE_LENGTH;
          return (
            <View key={index} style={[styles.cell, digit ? styles.cellFilled : null, current ? styles.cellCurrent : null]}>
              {digit ? <Text style={styles.digit}>{digit}</Text> : current ? <View style={styles.caret} /> : null}
            </View>
          );
        })}
      </View>
      <TextInput
        ref={inputRef}
        style={styles.input}
        value={value}
        onChangeText={change}
        editable={!disabled}
        maxLength={CODE_LENGTH}
        keyboardType="number-pad"
        inputMode="numeric"
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        caretHidden
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        accessibilityLabel="인증번호 6자리"
        accessibilityHint={`${value.length}자리 넣었어요`}
      />
    </Pressable>
  );
}
