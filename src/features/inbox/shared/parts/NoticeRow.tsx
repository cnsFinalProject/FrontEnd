// 알림 한 줄(피그마 F9a 2355:55): 안 읽음 점, 종류 알약, 시각, 제목, 설명, 「›」. 주인 탁유진(16번)
// 읽기 도구는 줄 전체를 버튼 하나로 읽는다(noticeLabel). 여는 동안 「›」 자리에 도는 표시.

import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { KIND_LABEL, keepTurnName, noticeKind, noticeLabel, noticeTime } from '@/domain/inbox';
import type { Notice } from '@/types';
import { hangulWord } from '@/ui/textWrap';
import { colors } from '@/ui/theme';

import { styles } from './NoticeRow.styles';

const KIND_STYLE = {
  receive: [styles.receive, styles.receiveText],
  repay: [styles.repay, styles.repayText],
  change: [styles.change, styles.changeText],
  todo: [styles.todo, styles.todoText],
  helper: [styles.helper, styles.helperText],
} as const;

type Props = {
  notice: Notice;
  today: string;
  /** 이 알림을 여는 중 */
  opening: boolean;
  onPress: (notice: Notice) => void;
};

export function NoticeRow({ notice, today, opening, onPress }: Props) {
  const kind = noticeKind(notice);
  const [pill, pillText] = KIND_STYLE[kind];
  return (
    <Pressable
      onPress={() => onPress(notice)}
      style={({ pressed }) => [styles.root, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={noticeLabel(notice, today)}
      accessibilityState={{ busy: opening }}
    >
      {notice.read ? null : <View style={styles.dot} />}
      <View style={styles.texts}>
        <View style={styles.head}>
          <View style={[styles.pill, pill]}>
            <Text style={[styles.pillText, pillText]}>{KIND_LABEL[kind]}</Text>
          </View>
          <Text style={styles.time}>{noticeTime(notice.createdAt, today)}</Text>
        </View>
        <Text style={styles.title} {...hangulWord}>
          {keepTurnName(notice.title)}
        </Text>
        {notice.body ? (
          <Text style={styles.body} {...hangulWord}>
            {keepTurnName(notice.body)}
          </Text>
        ) : null}
      </View>
      <View style={styles.side}>
        {opening ? <ActivityIndicator size="small" color={colors.action} accessibilityLabel="여는 중" /> : <Text style={styles.chevron}>›</Text>}
      </View>
    </Pressable>
  );
}
