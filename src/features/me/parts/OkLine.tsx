// 칸 아래 초록 체크 한 줄(「확인됐어요」, 「같아요」), 주인 탁유진. 피그마 12.10 F10d 1649:677, 1649:935

import { Text, View } from 'react-native';

import { CheckMark } from '@/ui/Marks';
import { colors, size } from '@/ui/theme';

import { styles } from './OkLine.styles';

export function OkLine({ text }: { text: string }) {
  return (
    <View style={styles.row} accessibilityRole="text" accessibilityLiveRegion="polite">
      <CheckMark size={size.checkIcon} color={colors.ok} />
      <Text style={styles.text}>{text}</Text>
    </View>
  );
}
