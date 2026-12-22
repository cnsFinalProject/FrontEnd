// 다음 회차 타일 「다음 받을 날 / 다음에 갚을 날」: 날짜(연체면 날짜 빨강 + 「 지남」), 회차와 금액, 파인 줄 「받는 곳 | 내 주계좌」, 주인 탁유진
// 빌린 사람은 파인 줄 「변경 요청 남은 횟수 | 2번 (약속마다 3번까지)」를 더 둔다(서버 changeLimits 그대로).
// 피그마 12.18 F5a 2204:76, 12.19 F5c 2243:1609, 오늘 갚는 날 F5c b1 2243:2662, 연체 F5a b1, F5c b2. 계좌번호는 보이지 않고 「내 주계좌」만.
// 들어옴(12.20 F6e 2321:338)은 파인 줄 아래 안내 한 줄(note) 「2회차를 2-1회차, 2-2회차로 나눴어요」를 더한다(글은 domain/moneyIn).

import { Text, View } from 'react-native';

import { LATE_DATE_RED_IN_TILES, type NextDueView } from '@/domain/contractDetail';
import type { Role } from '@/types';
import { Badge } from '@/ui/Badge';
import { roleText } from '@/ui/roleText';
import { hangulWord, keepAll } from '@/ui/textWrap';

import { styles } from './NextDueTile.styles';

type Props = {
  role: Role;
  next: NextDueView;
  quota?: string | null;
  /** 파인 줄 아래 안내 한 줄(F6e 나눈 회차). 없으면 그리지 않는다 */
  note?: string | null;
};

export function NextDueTile({ role, next, quota, note }: Props) {
  const words = roleText[role];
  // 연체 날짜만 빨강, 「지남」은 회색(빌려준 사람 F5a b1, 빌린 사람 12.20 F6g b2 2339:1270)
  const red = next.late && LATE_DATE_RED_IN_TILES[role];
  return (
    <View style={styles.root}>
      <View style={styles.head} accessible accessibilityLabel={`${words.next} ${next.date}${next.tail}, ${next.name} ${next.amount}`}>
        <View style={styles.when}>
          <Text style={styles.title}>{words.next}</Text>
          <Text style={styles.date}>
            <Text style={red ? styles.late : null}>{next.date}</Text>
            {next.tail}
          </Text>
        </View>
        <View style={styles.what}>
          <Text style={styles.name}>{next.name}</Text>
          <Text style={styles.amount}>{next.amount}</Text>
        </View>
      </View>
      <View style={styles.wells}>
        <View style={styles.well} accessible accessibilityLabel={`${words.account} 내 주계좌`}>
          <Text style={styles.wellLabel}>{words.account}</Text>
          <Badge label="내 주계좌" tone="white" />
        </View>
        {quota ? (
          <View style={styles.well} accessible accessibilityLabel={`변경 요청 남은 횟수 ${quota}`}>
            <Text style={styles.wellLabel}>변경 요청 남은 횟수</Text>
            <Badge label={quota} tone="white" />
          </View>
        ) : null}
      </View>
      {note ? (
        <Text style={[styles.note, keepAll]} {...hangulWord}>
          {note}
        </Text>
      ) : null}
    </View>
  );
}
