// F10f s3 보관 동의 체크 한 줄 「맺은 차용증은 상대를 위해 보관돼요, 동의해요」, 주인 탁유진. 피그마 12.10 F10f 1649:1152

import { Pressable, Text, View } from 'react-native';

import { CheckMark } from '@/ui/Marks';
import { colors, size } from '@/ui/theme';

import { styles } from './ConsentCheck.styles';

type Props = { checked: boolean; disabled?: boolean; onToggle: () => void; label: string };

export function ConsentCheck({ checked, disabled, onToggle, label }: Props) {
  return (
    <Pressable
      onPress={onToggle}
      disabled={disabled}
      style={styles.row}
      accessibilityRole="checkbox"
      aria-checked={checked}
      accessibilityState={{ checked, disabled }}
      accessibilityLabel={label}
    >
      <View style={[styles.box, checked && styles.boxOn]}>{checked ? <CheckMark size={size.checkIcon} color={colors.surface} /> : null}</View>
      <Text style={styles.text}>{label}</Text>
    </Pressable>
  );
}
