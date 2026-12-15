// 원형 뒤로 버튼 44, Page 앱바 안, 주인 진성민

import { Pressable } from 'react-native';

import BackIcon from '../../assets/icons/icon-back.svg';
import { styles } from './RoundBackButton.styles';
import { size } from './theme';

type Props = {
  onPress: () => void;
  /** 기본 「뒤로」 */
  accessibilityLabel?: string;
};

export function RoundBackButton({ onPress, accessibilityLabel = '뒤로' }: Props) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={4}
      style={({ pressed }) => [styles.root, pressed && styles.pressed]}
    >
      <BackIcon width={size.backIcon} height={size.backIcon} />
    </Pressable>
  );
}
