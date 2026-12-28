// 알림 하나 = 카드 하나(12-28 고른 시안 A): 안 읽음 점, 「받을 약속 / 갚을 약속 / 내 계정」 알약, 분류, 시각, 제목, 설명, 「›」. 주인 탁유진(16번)
// 받을 약속 파랑, 갚을 약속 살구, 내 계정 흰색. 읽어도 색은 같고 점과 제목 굵기만 바뀐다. 알약은 채우지 않는다(진한 파랑, 진한 살구는 홈에서 연체라는 뜻).
// 읽기 도구는 카드 전체를 버튼 하나로 읽는다(noticeLabel). 여는 동안 「›」 자리에 도는 표시.

import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { keepTurnName, noticeCategory, noticeLabel, noticeSide, noticeTime, SIDE_LABEL } from '@/domain/inbox';
import type { Notice } from '@/types';
import { hangulWord } from '@/ui/textWrap';
import { colors } from '@/ui/theme';

import { styles } from './NoticeCard.styles';

const PILL_STYLE = {
  receive: [styles.receivePill, styles.receiveText],
  repay: [styles.repayPill, styles.repayText],
  account: [styles.accountPill, styles.accountText],
} as const;

type Props = {
  notice: Notice;
  today: string;
  /** 이 알림을 여는 중 */
  opening: boolean;
  onPress: (notice: Notice) => void;
};

export function NoticeCard({ notice, today, opening, onPress }: Props) {
  const side = noticeSide(notice);
  const category = noticeCategory(notice);
  const [pill, pillText] = PILL_STYLE[side];
  return (
    <Pressable
      onPress={() => onPress(notice)}
      style={({ pressed }) => [styles.root, styles[side], pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={noticeLabel(notice, today)}
      accessibilityState={{ busy: opening }}
    >
      <View style={styles.head}>
        {notice.read ? null : <View style={styles.dot} />}
        <View style={[styles.pill, pill]}>
          <Text style={[styles.pillText, pillText]}>{SIDE_LABEL[side]}</Text>
        </View>
        {category ? <Text style={styles.category}>{category}</Text> : null}
        <Text style={styles.time}>{noticeTime(notice.createdAt, today)}</Text>
      </View>
      <View style={styles.row}>
        <View style={styles.texts}>
          <Text style={[styles.title, notice.read && styles.titleRead]} {...hangulWord}>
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
      </View>
    </Pressable>
  );
}
