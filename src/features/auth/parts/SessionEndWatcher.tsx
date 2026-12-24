// 로그인이 끝나면 불러온 값을 지우고 로그인 화면으로 보내는 부품(그리는 것 없음), 주인 탁유진 (4.1.4)
// app/_layout.tsx 에 하나 둔다. 언제 보낼지, 어느 주소인지, 토큰 지우기는 src/lib/sessionEnd.ts 가 정한다.

import { useQueryClient } from '@tanstack/react-query';
import { router, useRootNavigationState, useSegments } from 'expo-router';
import { useEffect, useRef } from 'react';

import { stackedLevels } from '@/features/auth/hooks/stackedLevels';
import { hostSessionEnd } from '@/lib/sessionEnd';

export function SessionEndWatcher() {
  const queryClient = useQueryClient();
  const segments = useSegments();
  const navigation = useRootNavigationState();
  const place = useRef({ segments, navigation });
  useEffect(() => {
    place.current = { segments, navigation };
  }, [segments, navigation]);

  useEffect(
    () =>
      hostSessionEnd({
        segments: () => place.current.segments,
        goToLogin: (href) => {
          queryClient.clear();
          // 쌓인 화면을 모두 걷고 마지막 하나를 바꿔치기해, 뒤로 눌러도 앞 사람 화면이 나오지 않게 한다
          for (let level = stackedLevels(place.current.navigation); level > 0; level -= 1) router.dismissAll();
          router.replace(href);
        },
      }),
    [queryClient],
  );
  return null;
}
