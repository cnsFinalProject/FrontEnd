// 입력칸: 라벨 + 칸 + 도움말 또는 오류 + 글자 수(선택), 주인 진성민
// 12.15 결 F7a, F7b(「도윤님께 보낼 말」 「28 / 100」). 한 줄은 높이 46 r12, 여러 줄(multiline)은 r14.
// 입력 중에는 올리브 테두리, 오류면 빨강 테두리와 아래 글. 글자 수 계산은 fieldCount.ts(테스트 있음).
// 여러 줄은 한 줄 높이에서 시작해 글이 늘면 칸도 늘어난다(F7b 「덧붙이는 말」). 글자 수 제한은 clampChars 로만 한다.

import { type ReactNode, type Ref, useState } from 'react';
import { Text, TextInput, View, type TextInputInstance, type TextInputProps } from 'react-native';

import { clampChars, countLabel } from './fieldCount';
import { styles } from './Field.styles';
import { colors } from './theme';

type Props = {
  label?: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  multiline?: boolean;
  /** 최대 글자 수(코드 포인트 단위, fieldCount.ts). 넘치게 붙여넣으면 잘라낸다 */
  maxLength?: number;
  /** 오른쪽 아래 「28 / 100」 */
  showCount?: boolean;
  /** 오류 글. 있으면 빨강 테두리 */
  error?: string;
  /** 도움말(오류가 없을 때) */
  help?: string;
  disabled?: boolean;
  /** 여러 줄 글을 15 로(12.16 7m s2 「덧붙이는 말」 1971:578). 기본은 14(F7b) */
  large?: boolean;
  /** 칸을 코드로 누르게(focus) 할 때. 예: F1g 아이디 칸에서 「다음」을 누르면 비밀번호 칸으로 */
  inputRef?: Ref<TextInputInstance>;
  /** 칸 오른쪽 안 작은 버튼(비밀번호 보기 눈 등, 탁유진 12.17 더함) */
  right?: ReactNode;
  /** 키보드 종류, 자동 완성 등 그 밖의 TextInput 설정 */
  inputProps?: Omit<TextInputProps, 'value' | 'onChangeText' | 'multiline' | 'maxLength' | 'editable' | 'placeholder' | 'style'>;
};

export function Field({ label, value, onChangeText, placeholder, multiline, maxLength, showCount, error, help, disabled, large, inputRef, inputProps, right }: Props) {
  const [focused, setFocused] = useState(false);
  const [contentHeight, setContentHeight] = useState(0);
  const note = error ?? help;
  return (
    <View style={styles.root}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={[styles.box, right ? styles.boxRow : null, multiline && styles.boxMulti, large && styles.boxLarge, focused && styles.boxFocus, error ? styles.boxError : null, disabled && styles.boxOff]}>
        <TextInput
          {...inputProps}
          ref={inputRef}
          value={value}
          onChangeText={(next) => onChangeText(clampChars(next, maxLength))}
          placeholder={placeholder}
          placeholderTextColor={colors.placeholder}
          multiline={multiline}
          editable={!disabled}
          accessibilityLabel={inputProps?.accessibilityLabel ?? label ?? placeholder}
          accessibilityHint={error ?? inputProps?.accessibilityHint}
          onContentSizeChange={(event) => {
            if (multiline) setContentHeight(event.nativeEvent.contentSize.height);
            inputProps?.onContentSizeChange?.(event);
          }}
          onFocus={(event) => {
            setFocused(true);
            inputProps?.onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            inputProps?.onBlur?.(event);
          }}
          style={[styles.input, right ? styles.inputGrow : null, multiline && styles.inputMulti, multiline && large && styles.inputLarge, multiline && contentHeight > 0 ? { height: contentHeight } : null]}
        />
        {right}
      </View>
      {note || showCount ? (
        <View style={[styles.foot, large && styles.footLarge]}>
          {note ? (
            <Text style={error ? styles.error : styles.help} accessibilityLiveRegion={error ? 'polite' : undefined}>
              {note}
            </Text>
          ) : null}
          {showCount ? <Text style={styles.count}>{countLabel(value, maxLength)}</Text> : null}
        </View>
      ) : null}
    </View>
  );
}
