// 차용증 카드 안 나란한 버튼 44(r13, Bold 15): 올리브 「PDF 보기」, 흰 「내려받기」, 꺼진 회색, 주인 진성민
// 피그마 F4n 2027:56, 2027:58, 잠김 2027:258. off 는 회색 모양만이고, 누를 수 있는지는 disabled 로 따로 정한다(잠긴 「내려받기」는 눌러 a1 을 연다).

import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, Text } from 'react-native';

import { colors } from '@/ui/theme';

import { styles } from './PaperButton.styles';

type Props = {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'white';
  off?: boolean;
  disabled?: boolean;
  busy?: boolean;
  icon?: ReactNode;
  accessibilityHint?: string;
};

export function PaperButton({ label, onPress, kind = 'white', off = false, disabled = false, busy = false, icon, accessibilityHint }: Props) {
  const locked = disabled || busy;
  return (
    <Pressable
      onPress={onPress}
      disabled={locked}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: locked, busy }}
      style={({ pressed }) => [styles.box, kind === 'primary' ? styles.primary : styles.white, off && styles.off, pressed && !locked && styles.pressed]}
    >
      {busy ? (
        <ActivityIndicator color={kind === 'primary' ? colors.surface : colors.action} accessibilityLabel="처리 중" />
      ) : (
        <>
          {icon}
          <Text style={[styles.label, kind === 'primary' && styles.labelPrimary, off && styles.labelOff, off && disabled && styles.labelDisabled]}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}
