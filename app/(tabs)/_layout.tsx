// 하단 탭 4개 · 주인: 탁유진 (처음 골격만 진성민)
// 홈 F1e/F1f · 도우미 F5d · 캘린더 F5f · 내 정보 F10
// TODO(탁유진): 탭 아이콘과 디자인. 아이콘이 나오기 전에는 tabBarIcon 을 비워 기본 문자(⏷)가 안 보이게 한다

import { Tabs } from 'expo-router';

import { colors, fonts } from '@/ui/theme';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarIcon: () => null,
        tabBarActiveTintColor: colors.action,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 12 },
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.line },
      }}
    >
      <Tabs.Screen name="home" options={{ title: '홈' }} />
      <Tabs.Screen name="helper" options={{ title: '도우미' }} />
      <Tabs.Screen name="calendar" options={{ title: '캘린더' }} />
      <Tabs.Screen name="me" options={{ title: '내 정보' }} />
    </Tabs>
  );
}
