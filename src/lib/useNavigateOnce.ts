// 두 번 눌러 같은 화면이 두 번 열리지 않게: 한 번 옮긴 뒤에는 이 화면이 다시 보일 때(포커스)까지 누름을 무시한다. 주인 탁유진
// 스택은 뒤 화면을 살려 두므로, 돌아오면 useFocusEffect 가 다시 열어 준다.
// 쓰는 법: const go = useNavigateOnce(); go(() => router.push('/connect'))

import { useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';

export function useNavigateOnce(): (navigate: () => void) => void {
  const moving = useRef(false);
  useFocusEffect(
    useCallback(() => {
      moving.current = false;
    }, []),
  );
  return useCallback((navigate: () => void) => {
    if (moving.current) return;
    moving.current = true;
    navigate();
  }, []);
}
