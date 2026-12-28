// 화면이 앞에 있을 때까지 기다리기, 주인 탁유진
// 요청이 도는 사이 위에 다른 화면이 열렸으면(F1c 위의 약관 원문 F1m) 그 위에 토스트나 은행 화면을 띄우지 않고, 돌아왔을 때 이어서 한다.
// 쓰는 법: const untilFocused = useUntilFocused(); await untilFocused();
// 화면이 사라지면 기다림은 끝나지 않는다. 그사이 세션이 바뀌었을 수 있으니 기다린 뒤 다시 본다.

import { useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';

export function useUntilFocused(): () => Promise<void> {
  const focused = useRef(false);
  const waiting = useRef<(() => void)[]>([]);
  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      for (const go of waiting.current.splice(0)) go();
      return () => {
        focused.current = false;
      };
    }, []),
  );
  return useCallback(() => (focused.current ? Promise.resolve() : new Promise<void>((resolve) => void waiting.current.push(resolve))), []);
}
