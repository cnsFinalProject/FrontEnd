// 홈 머리줄: 「바로바로 / BaroBorrow」 로고 + 오른쪽 종(알림함). 12.10 F1f 1649:227~230, F1e 1681:822~825. 주인 탁유진
// 알림함 위치는 팀 결정 대기(docs/structure.md 10절 app/inbox.tsx). 그 전에는 종을 그림으로만 두고 누르는 일은 비워 둔다.

import { Text, View } from 'react-native';

import { size } from '@/ui/theme';

import Bell from '../../../../../assets/icons/bell.svg';
import { styles } from './HomeHeader.styles';

export function HomeHeader() {
  return (
    <View style={styles.root}>
      <View accessible accessibilityRole="header" accessibilityLabel="바로바로">
        <Text style={styles.logo}>바로바로</Text>
        <Text style={styles.sub}>BaroBorrow</Text>
      </View>
      {/* TODO(탁유진): 알림함(F9a, F9b) 위치가 정해지면 누르면 열기. 지금은 그림만 */}
      <View style={styles.bell} aria-hidden>
        <Bell width={size.icon} height={size.icon} />
      </View>
    </View>
  );
}
