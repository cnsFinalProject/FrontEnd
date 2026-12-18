// 「+ 도윤님께 한마디 / 안 써도 돼요」 → 펼치면 보낼 말 칸(선택, 100자), 피그마 F3a 1646:197, F3b s2, 주인 진성민
// 보내기 전 앞뒤 빈칸은 화면이 자르고, 빈 글이면 싣지 않는다(useNegotiateFlow). 글자 수는 코드 포인트 단위(Field, fieldCount.ts).

import { Pressable, Text, View } from 'react-native';

import { Field } from '@/ui/Field';

import { styles } from './MessageField.styles';

/** 보낼 말 최대 글자 수 (API-CTR-15 message 100자) */
export const MESSAGE_MAX = 100;

type Props = {
  peerCall: string;
  value: string;
  onChange: (value: string) => void;
  open: boolean;
  onOpen: () => void;
  placeholder: string;
  disabled?: boolean;
};

export function MessageField({ peerCall, value, onChange, open, onOpen, placeholder, disabled }: Props) {
  if (!open) {
    return (
      <Pressable
        onPress={onOpen}
        disabled={disabled}
        style={({ pressed }) => [styles.pill, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel={`${peerCall}님께 한마디, 안 써도 돼요`}
      >
        <Text style={styles.plus}>+</Text>
        <Text style={styles.pillText}>{`${peerCall}님께 한마디`}</Text>
        <Text style={styles.optional}>안 써도 돼요</Text>
      </Pressable>
    );
  }
  return (
    <View style={styles.box}>
      <Field
        label={`${peerCall}님께 보낼 말`}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        multiline
        maxLength={MESSAGE_MAX}
        showCount
        help="안 써도 돼요"
        disabled={disabled}
        inputProps={{ autoFocus: true }}
      />
    </View>
  );
}
