// 홈 처음 불러오는 중 / 불러오지 못함. 머리줄은 그대로 두고 가운데에 표시한다. 주인 탁유진
// 공통 LoadingScreen, ErrorScreen(src/ui, 아직 없음)이 생기면 그것으로 바꾼다.

import { ActivityIndicator, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { isApiError } from '@/api/client';
import { Button } from '@/ui/Button';
import { useTabBarSpace } from '@/ui/TabBar';
import { colors } from '@/ui/theme';

import { HomeHeader } from './HomeHeader';
import { styles } from './HomeState.styles';

type Props = { error: unknown; onRetry: () => void; retrying: boolean } | { error?: undefined };

export function HomeState(props: Props) {
  const insets = useSafeAreaInsets();
  const tabSpace = useTabBarSpace();
  return (
    <View style={[styles.root, { paddingTop: insets.top, paddingBottom: tabSpace }]}>
      <HomeHeader />
      <View style={styles.center}>
        {props.error === undefined ? (
          <ActivityIndicator color={colors.action} accessibilityLabel="약속을 불러오는 중" />
        ) : (
          <>
            <Text style={styles.title} accessibilityRole="alert">
              약속을 불러오지 못했어요
            </Text>
            {isApiError(props.error) ? <Text style={styles.sub}>{props.error.message}</Text> : null}
            <View style={styles.button}>
              <Button kind="white" label="다시 불러오기" onPress={props.onRetry} busy={props.retrying} />
            </View>
          </>
        )}
      </View>
    </View>
  );
}
