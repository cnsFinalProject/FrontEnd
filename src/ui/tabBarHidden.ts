// 탭 화면이 스스로 하단 탭을 숨기기, 주인 진성민(src/ui), 12.24 탁유진이 만듦(17번 7j, 7k, 7l)
// tabBarVisibility.ts 는 주소로 숨긴다. 주소는 도우미 탭 그대로인데 서버 상태로 앱바가 있는 화면이 되는 7j, 7k, 7l 은 이 훅으로 숨긴다.
// 화면이 켜져 있고 보이는 동안만 숨는다: 다른 탭이나 화면으로 가거나 화면이 사라지면 저절로 다시 보인다(숨긴 화면 수를 셈).

import { useIsFocused } from 'expo-router';
import { useLayoutEffect } from 'react';
import { create } from 'zustand';

/** count 는 지금 하단 탭을 숨긴 화면 수. 0 보다 크면 TabBar 가 판을 그리지 않는다 */
type Hidden = { count: number; hide: () => void; show: () => void };

export const useTabBarHidden = create<Hidden>()((set) => ({
  count: 0,
  hide: () => set((state) => ({ count: state.count + 1 })),
  show: () => set((state) => ({ count: Math.max(0, state.count - 1) })),
}));

/** 이 화면이 보이는 동안 하단 탭을 숨긴다 */
export function useHideTabBar(): void {
  const focused = useIsFocused();
  const hide = useTabBarHidden((state) => state.hide);
  const show = useTabBarHidden((state) => state.show);
  useLayoutEffect(() => {
    if (!focused) return;
    hide();
    return show;
  }, [focused, hide, show]);
}
