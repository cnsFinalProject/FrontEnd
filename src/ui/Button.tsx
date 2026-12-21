// 버튼 세 가지: 큰 주 버튼(primary), 흰 입체 버튼(white), 밑줄 글자 버튼(text), 주인 진성민
// 12.15 결: 주 버튼 350x58 Do Hyeon 22, 꺼진 버튼 #E4E6DA, 흰 버튼 Do Hyeon 20, 글자 버튼 16 Bold 밑줄(위험은 빨강).
// 화면 좌우 여백(layout.bottomButtonX 20)은 쓰는 화면이 준다. 버튼 자체에는 바깥 여백이 없다.
// busy 는 처리 중 표시 + 잠금(frontend.md 「화면 규칙」 서명, 송금, 갚기, 보내기).
// faded 는 잠그면서 꺼진 회색 대신 평소 모양을 40% 흐리게 보인다(12.18 F5a b2 「일정 바꾸자고 하기」, 12.19 F5c 갚기 버튼).
// 이유 글을 같이 보여 줄 때 쓴다. 이유 글은 쓰는 화면이 버튼 위에 둔다.
// compact 는 두 버튼을 나란히 둘 때의 좁은 흰 버튼: 글 Bold 15, 좌우 12(12.19 F5c 「일정 바꾸기 요청」 142, 12.20 F6f 「PDF 저장」 124).
// renderLabel 은 글을 쓰는 화면이 그린다(버튼 글 모양 style 을 넘겨 받음). 좁은 화면에서 한 줄을 지키려고 글자만 줄일 때 쓴다
// (F5c 「2-2회차 3만원 갚기」, 화면 쪽 FitText). 읽기 도구 글은 그대로 label 이다.

import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, Text, type StyleProp, type TextStyle } from 'react-native';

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
  /** 잠그고 평소 모양을 흐리게(opacity.faded). 지금은 못 누르는 이유를 같이 보일 때 */
  faded?: boolean;
  /** 좁은 흰 버튼(두 버튼 나란히). white 에만 쓴다 */
  compact?: boolean;
  /** 글자 앞 그림(흰 버튼의 집 아이콘 등) */
  icon?: ReactNode;
  accessibilityHint?: string;
  /** 글을 직접 그린다(버튼 글 모양을 받음). 없으면 label 을 한 덩이 글로 */
  renderLabel?: (style: StyleProp<TextStyle>) => ReactNode;
};

export function Button({ label, onPress, kind = 'primary', danger, disabled, busy, faded, compact, icon, accessibilityHint, renderLabel }: ButtonProps) {
  const locked = Boolean(disabled || busy || faded);
  const off = Boolean(disabled) && !busy && !faded;

  const box =
    kind === 'primary'
      ? [styles.primary, off && styles.off]
      : kind === 'white'
        ? [styles.white, compact && styles.whiteCompact, off && styles.off]
        : [styles.text];
  const pressedStyle = kind === 'primary' ? styles.primaryPressed : kind === 'white' ? styles.whitePressed : styles.textPressed;
  const labelStyle: StyleProp<TextStyle> = [
    kind === 'primary' ? styles.primaryLabel : kind === 'white' ? [styles.whiteLabel, compact && styles.whiteCompactLabel] : styles.textLabel,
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
      style={({ pressed }) => [...box, faded && !busy && styles.faded, pressed && !locked && pressedStyle]}
    >
      {busy ? (
        <ActivityIndicator color={spinnerColor} accessibilityLabel="처리 중" />
      ) : (
        <>
          {icon}
          {renderLabel ? renderLabel(labelStyle) : <Text style={labelStyle}>{label}</Text>}
        </>
      )}
    </Pressable>
  );
}
