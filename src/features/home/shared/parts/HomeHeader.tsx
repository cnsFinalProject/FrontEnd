// 홈 머리줄: 「바로바로 / BaroBorrow」 로고 + 오른쪽 종(알림함). 12.10 F1f 1649:227~230, F1e 1681:822~825. 주인 탁유진
// 종을 누르면 알림함(F9a, F9b). 안 읽은 알림이 있으면 종 오른쪽 위에 빨간 숫자(API-NTF-02). 수를 못 읽어도 종은 눌리고 숫자만 없다.

import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';
import { Pressable, Text, View } from 'react-native';

import { useUnreadCount } from '@/api/notice';
import { bellCount, bellLabel } from '@/domain/inbox';
import { useNavigateOnce } from '@/lib/useNavigateOnce';
import { size } from '@/ui/theme';

import Bell from '../../../../../assets/icons/bell.svg';
import { styles } from './HomeHeader.styles';

export function HomeHeader() {
  const go = useNavigateOnce();
  const { data: count, isError, refetch } = useUnreadCount();
  const unread = isError ? undefined : count?.total;
  const badge = bellCount(unread);

  // 홈으로 돌아올 때마다 다시 읽는다. 처음에는 useUnreadCount 가 이미 읽는다
  const opened = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (opened.current) void refetch();
      opened.current = true;
    }, [refetch]),
  );

  return (
    <View style={styles.root}>
      <View accessible accessibilityRole="header" accessibilityLabel="바로바로">
        <Text style={styles.logo}>바로바로</Text>
        <Text style={styles.sub}>BaroBorrow</Text>
      </View>
      <Pressable
        onPress={() => go(() => router.push('/(tabs)/inbox'))}
        accessibilityRole="button"
        accessibilityLabel={bellLabel(unread)}
        style={({ pressed }) => [styles.bell, pressed && styles.pressed]}
      >
        <Bell width={size.icon} height={size.icon} />
        {badge ? (
          // 수는 버튼 이름이 읽는다. 동그라미 높이가 정해져 있어 글자는 큰 글씨 설정에도 그대로 둔다
          <View style={styles.badge} aria-hidden>
            <Text style={styles.badgeText} maxFontSizeMultiplier={1} numberOfLines={1}>
              {badge}
            </Text>
          </View>
        ) : null}
      </Pressable>
    </View>
  );
}
