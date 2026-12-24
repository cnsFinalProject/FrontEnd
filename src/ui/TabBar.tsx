// 하단 탭 v2(떠 있는 4칸 판), 주인 진성민(src/ui), 12.16 탁유진이 만듦. 1397:629, 1397:646, 12.10 F1f 1649:342
// 홈, 도우미, 캘린더, 내 정보. 흰 판 358x64 가 화면 아래에 떠 있고, 칸 86x54 안에 선택 알약 54x28 + 아이콘 24 + 라벨.
// expo-router Tabs 의 tabBar 로 쓴다(app/(tabs)/_layout.tsx). 판이 화면 위에 떠서 탭 화면은 아래를 useTabBarSpace() 만큼 비운다.
// 누름은 기본 탭 막대와 같은 순서: tabPress 알림(useScrollToTop 등이 받음) → 막지 않았고 다른 탭이면 옮김.
// 탭 안 세부 화면(내 정보 아래 F10b 등)과 앱바가 있는 탭 화면(7j, 7k, 7l)에서는 판을 그리지 않는다(tabBarVisibility.ts, tabBarHidden.ts).
// 선택 표시는 aria-selected 로 준다. accessibilityState 는 웹(react-native-web)에서 aria 로 그려지지 않는다.

import { useSegments } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { styles } from './TabBar.styles';
import { TabIcon, type TabIconName } from './TabIcons';
import { colors, layout, size } from './theme';
import { useTabBarHidden } from './tabBarHidden';
import { isTabDetailOpen } from './tabBarVisibility';

/** 탭 주소 이름 → 아이콘. 선택된 칸은 선이 올리브(action), 나머지는 tabIcon. 여기 없는 주소(알림함 inbox)는 칸을 그리지 않는다 */
const ICONS: Record<string, TabIconName | undefined> = { home: 'home', helper: 'helper', calendar: 'calendar', me: 'me' };

/** 판 아래 여백. 피그마 844 안의 홈 표시줄(34)보다 안전 영역이 크면 그만큼 더 올린다 */
export function tabBarBottom(insetBottom: number): number {
  return layout.tabBarBottom + Math.max(0, insetBottom - layout.homeIndicator);
}

/** 탭 화면 아래에서 판이 가리는 높이(판 + 아래 여백). 화면은 이만큼(+ 필요한 사이) 아래를 비운다 */
export function useTabBarSpace(): number {
  const insets = useSafeAreaInsets();
  return tabBarBottom(insets.bottom) + size.tabBar;
}

export function TabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const segments = useSegments();
  const hidden = useTabBarHidden((state) => state.count > 0);
  if (hidden || isTabDetailOpen(segments)) return null;
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: tabBarBottom(insets.bottom) }]}>
      <View role="tablist" style={styles.plate}>
        {state.routes.map((route, index) => {
          const focused = index === state.index;
          const { options } = descriptors[route.key];
          const label = typeof options.title === 'string' ? options.title : route.name;
          const icon = ICONS[route.name];
          if (!icon) return null;
          const onPress = () => {
            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigateToTab(route.key);
          };
          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
              accessibilityRole="tab"
              accessibilityLabel={label}
              aria-selected={focused}
              style={styles.cell}
            >
              <View style={[styles.pill, focused && styles.pillOn]}>
                <TabIcon name={icon} size={size.tabIcon} color={focused ? colors.action : colors.tabIcon} />
              </View>
              <Text style={[styles.label, focused && styles.labelOn]} numberOfLines={1}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
