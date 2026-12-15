// 버튼 세 가지: 큰 주 버튼(primary), 흰 입체 버튼(white), 밑줄 글자 버튼(text), 주인 진성민
// 12.15 결: 주 버튼 350x58 Do Hyeon 22, 꺼진 버튼 #E4E6DA, 흰 버튼 Do Hyeon 20, 글자 버튼 16 Bold 밑줄(위험은 빨강).
// 화면 좌우 여백(layout.bottomButtonX 20)은 쓰는 화면이 준다. 버튼 자체에는 바깥 여백이 없다.
// busy 는 처리 중 표시 + 잠금(frontend.md 「화면 규칙」 서명, 송금, 갚기, 보내기).

import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, Text } from 'react-native';

import { styles } from './Button.styles';
import { colors } from './theme';

export type ButtonKind = 'primary' | 'white' | 'text';

export type ButtonProps = {
  label: string;
  onPress: () => void;
  /** 기본 'primary' */
  kind?: ButtonKind;
  /** 취소, 끊기 같은 위험 동작. 글자를 빨강으로(white, text) */
  danger?: boolean;
  disabled?: boolean;
  /** 처리 중. 글자 대신 도는 표시를 보이고 누를 수 없다 */
  busy?: boolean;
  /** 글자 앞 그림(흰 버튼의 집 아이콘 등) */
  icon?: ReactNode;
  accessibilityHint?: string;
};

export function Button({ label, onPress, kind = 'primary', danger, disabled, busy, icon, accessibilityHint }: ButtonProps) {
  const locked = Boolean(disabled || busy);
  const off = Boolean(disabled) && !busy;

  const box =
    kind === 'primary' ? [styles.primary, off && styles.off] : kind === 'white' ? [styles.white, off && styles.off] : [styles.text];
  const pressedStyle = kind === 'primary' ? styles.primaryPressed : kind === 'white' ? styles.whitePressed : styles.textPressed;
  const labelStyle = [
    kind === 'primary' ? styles.primaryLabel : kind === 'white' ? styles.whiteLabel : styles.textLabel,
    danger && kind !== 'primary' && styles.danger,
    off && styles.offLabel,
  ];
  const spinnerColor = kind === 'primary' ? colors.surface : colors.action;

  return (
    <Pressable
      onPress={onPress}
      disabled={locked}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: locked, busy: Boolean(busy) }}
      style={({ pressed }) => [...box, pressed && !locked && pressedStyle]}
    >
      {busy ? (
        <ActivityIndicator color={spinnerColor} accessibilityLabel="처리 중" />
      ) : (
        <>
          {icon}
          <Text style={labelStyle}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}
