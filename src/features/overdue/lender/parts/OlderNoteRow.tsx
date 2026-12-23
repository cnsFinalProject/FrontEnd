// F8d b1 옛 알림 한 줄: 회색 라벨 「지난 알림」 + 「3/5(금)으로 알렸어요, 3/1 오전 10:12」, 흐리게 0.55, 주인 탁유진(12번)
// 피그마 12.20 F8d b1 2349:945(줄 44, 위에 점선). 고쳐서 다시 보내도 옛 알림은 남는다(F-TR-10).

import { Text, View } from 'react-native';

import { DashedLine } from '@/ui/DashedLine';

import { styles } from './OlderNoteRow.styles';

export function OlderNoteRow({ text }: { text: string }) {
  return (
    <View style={styles.root}>
      <DashedLine />
      <View style={styles.row} accessible accessibilityLabel={`지난 알림, ${text}`}>
        <View style={styles.tag}>
          <Text style={styles.tagText}>지난 알림</Text>
        </View>
        <Text style={styles.text}>{text}</Text>
      </View>
    </View>
  );
}
