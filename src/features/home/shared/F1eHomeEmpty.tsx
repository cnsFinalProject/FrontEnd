// F1e 홈(약속 없음), 피그마 1208 프론트 12.10 판 1681:810, 둘 다 보는 화면, 주인 탁유진
// 로고와 종 → 가운데 수달(판 위로 고개) + 판 「첫 약속을 기다리고 있어요 / 빌려줄 때도, 빌릴 때도 여기서 시작해요 / + 가족한테 돈 빌리기」 → 하단 탭.
// 이동: 「가족한테 돈 빌리기」 → /connect(F2a s1).

import { router } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useNavigateOnce } from '@/lib/useNavigateOnce';
import { Otter } from '@/ui/Otter';
import { useTabBarSpace } from '@/ui/TabBar';
import { size } from '@/ui/theme';

import { styles } from './F1eHomeEmpty.styles';
import { BorrowButton } from './parts/BorrowButton';
import { HomeHeader } from './parts/HomeHeader';

export function F1eHomeEmpty() {
  const insets = useSafeAreaInsets();
  const tabSpace = useTabBarSpace();
  const go = useNavigateOnce();
  return (
    <ScrollView style={styles.root} contentContainerStyle={[styles.content, { paddingTop: insets.top, paddingBottom: tabSpace }]}>
      <HomeHeader />
      <View style={styles.middle}>
        <View style={styles.otter}>
          <Otter pose="peek" place="center" width={size.otterHomeEmpty} />
        </View>
        <View style={styles.plate}>
          <Text style={styles.title} accessibilityRole="header">
            첫 약속을 기다리고 있어요
          </Text>
          <Text style={styles.sub}>빌려줄 때도, 빌릴 때도 여기서 시작해요</Text>
          <View style={styles.button}>
            <BorrowButton onPress={() => go(() => router.push('/connect'))} />
          </View>
        </View>
      </View>
    </ScrollView>
  );
}
