// 통신사 고르기(테스트 인증 창, 피그마 F1h s1 「통신사 SKT ▾」), 주인 탁유진
// 피그마는 고르기 칸 하나만 그렸다. 누르면 바로 아래에 통신사 칩을 펼치고, 고르면 접는다.

import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { CARRIERS, type Carrier } from '@/domain/identityForm';
import { Choice } from '@/ui/Choice';
import { colors } from '@/ui/theme';

import { styles } from './TestIdentityWindow.styles';

type Props = { value: Carrier; onChange: (value: Carrier) => void; disabled?: boolean };

const OPTIONS = CARRIERS.map((value) => ({ value, label: value }));

export function CarrierSelect({ value, onChange, disabled }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>통신사</Text>
      <Pressable
        style={[styles.select, disabled && styles.off]}
        onPress={() => setOpen((now) => !now)}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={`통신사 ${value}`}
        accessibilityHint="눌러서 통신사를 골라요"
        aria-expanded={open}
      >
        <Text style={styles.selectText}>{value}</Text>
        <Svg width={12} height={8} viewBox="0 0 12 8" aria-hidden>
          <Path d="M1 1.5 6 6.5 11 1.5" stroke={colors.muted} strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </Pressable>
      {/* 잠기면(보낸 뒤, 보내는 중) 펼쳐 둔 목록도 숨겨 통신사를 바꿀 수 없게 한다 */}
      {open && !disabled ? (
        <Choice
          options={OPTIONS}
          selected={[value]}
          required
          accessibilityLabel="통신사"
          onChange={([next]) => {
            if (next) onChange(next);
            setOpen(false);
          }}
        />
      ) : null}
    </View>
  );
}
