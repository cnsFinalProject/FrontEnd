// 초록 통과 칩 「방금 마쳤어요」, 「본인인증 완료」 (12.10 F1h s3, F1h 이어서 s1), 주인 탁유진

import { Text, View } from 'react-native';

import { CheckMark } from '@/ui/Marks';
import { colors, size } from '@/ui/theme';

import { styles } from './FoundPlates.styles';

export function PassChip({ text }: { text: string }) {
  return (
    <View style={styles.passChip}>
      <CheckMark size={size.checkIcon} color={colors.ok} />
      <Text style={styles.passText}>{text}</Text>
    </View>
  );
}
