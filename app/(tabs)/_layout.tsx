// 하단 탭 4개 · 주인: 탁유진 (처음 골격만 진성민)
// 홈 F1e/F1f · 도우미 F5d · 캘린더 F5f · 내 정보 F10
// TODO(탁유진): 하단 탭 v2 디자인(docs/design-tokens.md 「하단 탭 v2」). 아이콘은 assets/icons/tab-v2-*.svg 에 있다.
// 지금은 tabBarIcon 을 비워 기본 문자(⏷)가 안 보이게 하고 색·글꼴만 토큰에 맞췄다

import { Tabs } from 'expo-router';

import { colors, fonts } from '@/ui/theme';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarIcon: () => null,
        tabBarActiveTintColor: colors.action,
        tabBarInactiveTintColor: colors.tabLabel,
        tabBarLabelStyle: { fontFamily: fonts.bold, fontSize: 12 },
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.lineSoft },
      }}
    >
      <Tabs.Screen name="home" options={{ title: '홈' }} />
      <Tabs.Screen name="helper" options={{ title: '도우미' }} />
      <Tabs.Screen name="calendar" options={{ title: '캘린더' }} />
      <Tabs.Screen name="me" options={{ title: '내 정보' }} />
    </Tabs>
  );
}
