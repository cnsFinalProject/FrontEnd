// 목록 끝 가까이(이어 읽을 때)까지 내렸는지, 주인 탁유진(16번). 화면보다 짧은 목록도 끝으로 본다. 알림함(F9a, F9b)과 끝난 약속 목록(F9d)이 쓴다

import { useCallback, useRef, useState } from 'react';
import type { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent } from 'react-native';

/** 끝에서 이만큼 남으면 다음 페이지를 읽는다 */
const NEAR = 400;

export function useNearEnd() {
  const [nearEnd, setNearEnd] = useState(false);
  const at = useRef({ top: 0, height: 0, content: 0 });
  const look = useCallback((next: Partial<{ top: number; height: number; content: number }>) => {
    at.current = { ...at.current, ...next };
    const { top, height, content } = at.current;
    setNearEnd(height > 0 && content > 0 && top + height >= content - NEAR);
  }, []);
  const onScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => look({ top: event.nativeEvent.contentOffset.y }), [look]);
  const onLayout = useCallback((event: LayoutChangeEvent) => look({ height: event.nativeEvent.layout.height }), [look]);
  const onContentSizeChange = useCallback((_width: number, content: number) => look({ content }), [look]);
  return { nearEnd, scrollProps: { onScroll, onLayout, onContentSizeChange, scrollEventThrottle: 100 } };
}
