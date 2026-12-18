// 비밀번호 칸(가림 입력 + 오른쪽 눈 버튼), F10d 세 칸과 F10f s2 가 같이 쓴다. 주인 탁유진
// 12.10 F10d 1649:677, F10f 1649:1152: 칸 오른쪽에 눈 아이콘(#8A8F7A). 누르면 글자를 보이고 다시 누르면 가린다.
// 지금 비밀번호는 current-password, 새 비밀번호는 new-password 로 자동 완성(비밀번호 관리자)에 알린다.
// 대문자 자동, 맞춤법, 자동 고침을 끈다(비밀번호 규칙은 영문 소문자 기준).

import { useState, type Ref } from 'react';
import { Pressable, type TextInputInstance } from 'react-native';

import { Field } from '@/ui/Field';
import { EyeMark } from '@/ui/Marks';
import { colors, size } from '@/ui/theme';

import { styles } from './PasswordInput.styles';

type Props = {
  label?: string;
  value: string;
  onChangeText: (value: string) => void;
  /** current = 지금 비밀번호, new = 새 비밀번호와 한 번 더 */
  kind: 'current' | 'new';
  error?: string;
  disabled?: boolean;
  /** 키보드 「다음」, 「완료」를 눌렀을 때 */
  onSubmit?: () => void;
  /** 키보드 오른쪽 아래 글. 기본 done */
  returnKeyType?: 'next' | 'done' | 'go';
  inputRef?: Ref<TextInputInstance>;
};

export function PasswordInput({ label, value, onChangeText, kind, error, disabled, onSubmit, returnKeyType = 'done', inputRef }: Props) {
  const [shown, setShown] = useState(false);
  const current = kind === 'current';
  return (
    <Field
      label={label}
      value={value}
      onChangeText={onChangeText}
      error={error}
      disabled={disabled}
      inputRef={inputRef}
      right={
        <Pressable
          onPress={() => setShown((on) => !on)}
          style={styles.eye}
          hitSlop={size.touch / 4}
          accessibilityRole="button"
          accessibilityLabel={shown ? '비밀번호 가리기' : '비밀번호 보기'}
        >
          <EyeMark size={size.icon} color={colors.mutedSoft} off={shown} />
        </Pressable>
      }
      inputProps={{
        // 칸 위 제목(판 제목)은 칸과 이어져 있지 않아 화면 읽기에 쓸 이름을 따로 준다
        accessibilityLabel: label ?? (current ? '지금 비밀번호' : '새 비밀번호'),
        secureTextEntry: !shown,
        autoCapitalize: 'none',
        autoCorrect: false,
        spellCheck: false,
        autoComplete: current ? 'current-password' : 'new-password',
        textContentType: current ? 'password' : 'newPassword',
        returnKeyType,
        onSubmitEditing: onSubmit,
        // 「다음」으로 다음 칸에 갈 때 키보드가 내려갔다 올라오지 않게
        submitBehavior: returnKeyType === 'next' ? 'submit' : 'blurAndSubmit',
      }}
    />
  );
}
