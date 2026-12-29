// 로그인이 끝나면 불러온 값을 지우고 로그인 화면으로, 가입을 덜 마친 계정이면 남은 가입 단계로 보내는 부품(그리는 것 없음), 주인 탁유진 (4.1.4, 4.1.3)
// app/_layout.tsx 에 하나 둔다. 언제 보낼지, 어느 주소인지, 토큰 지우기는 src/lib/sessionEnd.ts 가 정한다.

import { useQueryClient } from '@tanstack/react-query';
import { useRootNavigationState, useSegments } from 'expo-router';
import { useEffect, useRef } from 'react';

import { PENDING_EXPIRED_TOAST } from '@/domain/signup';
import { FIRST_SCREEN } from '@/features/auth/hooks/entry';
import { noteRootState, restartAt } from '@/features/auth/hooks/restartAt';
import { noteScreen } from '@/features/auth/hooks/returnPath';
import { hostSessionEnd, screenChanged } from '@/lib/sessionEnd';
import { toast } from '@/ui/toast';

export function SessionEndWatcher() {
  const queryClient = useQueryClient();
  const segments = useSegments();
  const navigation = useRootNavigationState();
  const place = useRef(segments);
  useEffect(() => {
    place.current = segments;
    screenChanged(segments);
    noteScreen(segments);
  }, [segments]);
  useEffect(() => noteRootState(navigation), [navigation]);

  useEffect(
    () =>
      hostSessionEnd({
        segments: () => place.current,
        goToLogin: (href, signupExpired) => {
          queryClient.clear();
          restartAt(href);
          if (signupExpired) toast(PENDING_EXPIRED_TOAST);
        },
        goToSignup: () => restartAt(FIRST_SCREEN.pending),
      }),
    [queryClient],
  );
  return null;
}
