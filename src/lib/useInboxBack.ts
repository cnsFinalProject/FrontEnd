// 알림함(F9a, F9b)에서 연 화면의 뒤로: 앱바 뒤로와 안드로이드 뒤로가 알림함으로 돌아간다(다른 알림을 이어서 봄, 12.24 결정). 주인 진성민
// 협상 종료(F3c, F3d, F3f)와 안전 확인 멈춤(F4b, F4m)이 쓴다. 영수증(F6fReceipt)의 from=inbox 와 같은 방식.
// 쌓인 알림함으로 돌아가 칸, 칩, 스크롤이 그대로다. 주소로 바로 열어 돌아갈 곳이 없으면 알림함을 연다.

import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { BackHandler } from 'react-native';

/** 화면을 연 곳(주소 값 from): inbox = 알림함 */
export type InboxFrom = 'inbox';

/**
 * 앱바 뒤로에 넘길 함수를 준다. on 일 때만 안드로이드 뒤로 키도 맡고, 아니면 기기 기본 동작 그대로다.
 * once 는 그 화면의 useNavigateOnce(다른 버튼과 함께 한 번만 옮기게)
 */
export function useInboxBack(on: boolean, once: (navigate: () => void) => void): () => void {
  const toInbox = useCallback(
    () =>
      once(() => {
        if (router.canGoBack()) router.back();
        else router.replace('/(tabs)/inbox');
      }),
    [once],
  );
  useFocusEffect(
    useCallback(() => {
      if (!on) return undefined;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        toInbox();
        return true;
      });
      return () => sub.remove();
    }, [on, toInbox]),
  );
  return toInbox;
}
