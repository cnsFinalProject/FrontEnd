// 알림 조각: 앱 아이콘 「바로」 + 「바로바로」 + 알림 시각 + 알림 글 한 줄, 주인 탁유진(12번)
// 피그마 12.20 F8b s1 2342:162 「2회차 갚는 날이 지났어요」, F8d s1 2349:222 「하린님이 갚을 날을 알렸어요」(b1 「다시 알렸어요」).
// 받은 알림을 화면 안에 다시 보여 주는 그림이라 누르지 않는다. 알림 글에는 금액을 넣지 않는다(baro-rules).

import { Text, View } from 'react-native';

import { styles } from './NoticeChip.styles';

type Props = {
  /** 「3/1 오전 9:00」. 모르면 빈 글(시각 칸을 비움) */
  time: string;
  text: string;
};

export function NoticeChip({ time, text }: Props) {
  return (
    <View style={styles.root} accessible accessibilityLabel={`바로바로 알림${time ? `, ${time}` : ''}, ${text}`}>
      <View style={styles.icon}>
        <Text style={styles.iconText}>바로</Text>
      </View>
      <View style={styles.texts}>
        <View style={styles.top}>
          <Text style={styles.app}>바로바로</Text>
          {time ? <Text style={styles.time}>{time}</Text> : null}
        </View>
        <Text style={styles.text}>{text}</Text>
      </View>
    </View>
  );
}
