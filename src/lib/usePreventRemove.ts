// 뒤로 가기, 밀기 가로채기(expo-router usePreventRemove)에 「로그인이 끝나 돌아가는 중에는 막지 않음」을 더한 것, 주인 탁유진 (4.1.4)
// expo-router 는 사라질 화면이 하나라도 가로채면 이동을 통째로 막는다. QR 을 띄운 화면, 초대를 기다리는 화면 등에서 로그인이 끝나면
// 토큰은 지워졌는데 로그인 화면으로 못 가고 갇히므로, 가로채는 화면은 expo-router 대신 이것을 쓴다(F2c 는 스스로 처리해 빼 둠).

import { usePreventRemove as useRouterPreventRemove } from 'expo-router';
import { useSyncExternalStore } from 'react';

import { isReturningToLogin, subscribeReturningToLogin } from '@/lib/sessionEnd';

export function usePreventRemove(...[prevent, callback, options]: Parameters<typeof useRouterPreventRemove>): ReturnType<typeof useRouterPreventRemove> {
  const returning = useSyncExternalStore(subscribeReturningToLogin, isReturningToLogin, isReturningToLogin);
  return useRouterPreventRemove(prevent && !returning, callback, options);
}
