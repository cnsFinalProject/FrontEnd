// 날짜 칸(F9d 기간 고르기 「시작 날짜」, 「끝 날짜」)과 상대 아이디 찾기 칸, 주인 탁유진(13번)
// 피그마 F9d 입력칸은 흰 51 칸이라 공통 입력칸(Field, 46 #F6F7EF)과 모양이 달라 이 화면 칸을 따로 둔다. Field 는 그대로 둔다.
// 날짜 칸은 숫자만 쳐도 「2027.01.01」 모양으로 점을 넣는다(F1h 생년월일 칸과 같은 formatBirthDate, 결정 10). 새 라이브러리 없음.
// 빨간 글은 칸 아래가 아니라 두 칸 줄 아래 한 줄로 그려서(F9d b4 2366:288) 칸만 둔다.

import { type ReactNode, useState } from 'react';
import { type TextInputProps, Text, TextInput, View } from 'react-native';

import { formatBirthDate } from '@/domain/identityForm';
import { colors } from '@/ui/theme';

import { styles } from './DateBox.styles';

type BoxProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  error?: boolean;
  /** 칸 안 오른쪽(지우기, 「찾기」) */
  right?: ReactNode;
  inputProps?: Omit<TextInputProps, 'value' | 'onChangeText' | 'placeholder' | 'style'>;
};

/** 흰 입력칸 하나(라벨 없음). 읽기 도구 이름은 label */
function Box({ label, value, onChange, placeholder, error = false, right, inputProps }: BoxProps) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.box, right ? styles.withRight : null, focused && styles.focus, error && styles.error]}>
      <TextInput
        {...inputProps}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.mutedSoft}
        accessibilityLabel={label}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[styles.input, value ? null : styles.placeholderFont]}
      />
      {right}
    </View>
  );
}

export function DateBox({ label, value, onChange, error }: { label: string; value: string; onChange: (value: string) => void; error: boolean }) {
  return (
    <Box
      label={label}
      value={value}
      onChange={(text) => onChange(formatBirthDate(text))}
      placeholder="2027.01.01"
      error={error}
      inputProps={{ maxLength: 10, keyboardType: 'number-pad', inputMode: 'numeric', autoComplete: 'off' }}
    />
  );
}

/** 「상대 아이디로 찾기」 라벨 + 흰 칸(오른쪽에 지우기와 「찾기」). 공통 Field 대신 피그마 F9d 2366:82 모양 */
export function SearchBox({ value, onChange, onSubmit, right }: { value: string; onChange: (value: string) => void; onSubmit: () => void; right: ReactNode }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>상대 아이디로 찾기</Text>
      <Box
        label="상대 아이디로 찾기"
        value={value}
        onChange={onChange}
        placeholder="예: harin_lee"
        right={right}
        inputProps={{ autoCapitalize: 'none', autoCorrect: false, spellCheck: false, autoComplete: 'off', returnKeyType: 'search', onSubmitEditing: onSubmit }}
      />
    </View>
  );
}
