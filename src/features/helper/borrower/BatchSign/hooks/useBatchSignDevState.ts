// 묶음 서명 화면의 개발 모드 목업 상황(주소 값 ?devState=) 고르기. 7m 의 useReceivedDevState 와 같은 방식이다. 주인 탁유진(27번)
// 도우미 화면을 거치지 않고 바로 열어도 묶음이 있게 상황을 만들고, 상황이 바뀌었으면 앞 상황에서 읽은 캐시를 비운다. 실제 빌드나 실제 API 면 아무것도 하지 않는다.

import { useQueryClient } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { useLayoutEffect, useReducer } from 'react';

import { assistantKeys, setBatchSignDevState } from '@/api/assistant';
import { contractKeys } from '@/api/contract';
import { documentKeys } from '@/api/document';
import { signKeys } from '@/api/sign';

type Applied = { devState: string; turn: number };

/** 그려도 되면 화면 key 에 넣을 값, 아직 고르기 전이면 null */
export function useBatchSignDevState(devState: string | undefined): string | null {
  const client = useQueryClient();
  const focused = useIsFocused();
  const [applied, apply] = useReducer((now: Applied | null, next: string): Applied => ({ devState: next, turn: (now?.turn ?? 0) + 1 }), null);
  const waiting = __DEV__ && devState !== undefined;
  const done = applied?.devState === devState;

  useLayoutEffect(() => {
    if (!waiting || !focused || done) return;
    if (setBatchSignDevState(devState)) {
      for (const queryKey of [contractKeys.all, documentKeys.all, assistantKeys.all, signKeys.all, ['changePaper']]) void client.resetQueries({ queryKey });
    }
    apply(devState);
  }, [client, devState, done, focused, waiting]);

  if (!waiting) return 'live';
  return applied !== null && done ? `mock-${applied.turn}` : null;
}
