// 실시간 연결을 언제 잇고 끊을지 정하는 부품(그리는 것 없음), 주인 탁유진 (4.1.5)
// app/_layout.tsx 에 하나 둔다. 실제 서버를 쓰는 휴대폰 앱에서, 가입을 마친 회원이 로그인했고 앱이 앞에 있는 동안만 잇는다.
// - 뒤로 가면(background) 바로 끊고, 앞으로 오면 바로 잇는다. 알림 창을 내리는 등 잠깐 가려진 것(inactive)은 그대로 둔다.
//   뒤로 갈 때 아직 다시 읽지 않은 소식은 앞으로 온 뒤에 읽는다
// - 로그아웃, 세션 끝, 계정 바뀜이면 바로 끊고 모아 둔 소식도 버린다
// - 목업과 웹은 잇지 않는다. 웹 브라우저의 웹소켓은 토큰을 헤더로 보낼 수 없다
// 연결은 src/lib/realtime.ts, 소식을 받아 다시 읽는 것은 src/api/realtime.ts. 화면에 따로 알리는 것은 없다.

import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';

import { API_BASE_URL, USE_MOCK } from '@/api/client';
import { getUnreadCount } from '@/api/notice';
import { createReread } from '@/api/realtime';
import { createRealtime, realtimeUrl } from '@/lib/realtime';
import { loginKindNow, onSessionChange, readLoginKind } from '@/lib/session';

export function RealtimeWatcher() {
  const queryClient = useQueryClient();
  useEffect(() => {
    const url = USE_MOCK || Platform.OS === 'web' ? null : realtimeUrl(API_BASE_URL, __DEV__);
    if (!url) return undefined;
    const { drop, setAway, ...listeners } = createReread(queryClient);
    const realtime = createRealtime({ url, askServer: getUnreadCount, ...listeners });
    let inFront = AppState.currentState !== 'background';
    let closed = false;
    const follow = () => {
      if (closed) return;
      if (inFront && loginKindNow() === 'member') realtime.start();
      else realtime.stop();
    };
    void readLoginKind().then(follow);
    const stopSession = onSessionChange(() => {
      realtime.stop();
      drop();
      follow();
    });
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'inactive') return;
      inFront = state === 'active';
      follow();
      setAway(!inFront);
    });
    return () => {
      closed = true;
      stopSession();
      appState.remove();
      realtime.stop();
      drop();
    };
  }, [queryClient]);
  return null;
}
