// 하단 탭 4개, 주인 탁유진(처음 골격만 진성민)
// 홈 F1e/F1f, 도우미 F5d, 캘린더 F5f, 내 정보 F10
// 알림함 F9a/F9b(inbox)는 탭 묶음 안에 있어 하단 탭이 보이지만 칸은 없다(TabBar 가 네 칸만 그림).
// 하단 탭 v2(떠 있는 판)는 src/ui/TabBar.tsx 가 그린다. 판이 화면 위에 떠 있어서 탭 화면은 아래를 useTabBarSpace() 만큼 비운다.

import { Tabs } from 'expo-router/js-tabs';

import { TabBar } from '@/ui/TabBar';

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <TabBar {...props} />}>
      <Tabs.Screen name="home" options={{ title: '홈' }} />
      <Tabs.Screen name="helper" options={{ title: '도우미' }} />
      <Tabs.Screen name="calendar" options={{ title: '캘린더' }} />
      <Tabs.Screen name="me" options={{ title: '내 정보' }} />
      <Tabs.Screen name="inbox" options={{ title: '알림함' }} />
    </Tabs>
  );
}
