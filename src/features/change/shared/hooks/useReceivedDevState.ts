// 받은 변경 요청 화면(7m)의 개발 모드 목업 상황(주소 값 ?devState=) 고르기, 주인 탁유진(18번)
// 끝난 약속의 useClosedDevState(done/shared/hooks)와 같은 방식이다: 그리기 전에 고르고, 상황이 바뀌었으면 앞 상황에서 읽은 캐시를 비운다.
// 실제 빌드나 실제 API 면 setReceivedDevState 가 아무것도 하지 않아 캐시도 비우지 않는다.

import { useQueryClient } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { useLayoutEffect, useReducer } from 'react';

import { changeKeys, setReceivedDevState } from '@/api/change';
import { contractKeys } from '@/api/contract';
import { documentKeys } from '@/api/document';
import { signKeys } from '@/api/sign';

type Applied = { devState: string; turn: number };

/** 그려도 되면 화면 key 에 넣을 값(상황을 새로 고르면 달라진다), 아직 고르기 전이면 null */
export function useReceivedDevState(contractId: number | undefined, devState: string | undefined): string | null {
  const client = useQueryClient();
  const focused = useIsFocused();
  const [applied, apply] = useReducer((now: Applied | null, next: string): Applied => ({ devState: next, turn: (now?.turn ?? 0) + 1 }), null);
  const waiting = __DEV__ && contractId !== undefined && devState !== undefined;
  const done = applied?.devState === devState;

  useLayoutEffect(() => {
    if (!waiting || !focused || done) return;
    if (setReceivedDevState(devState)) {
      const keys = [
        contractKeys.detail(contractId),
        contractKeys.installments(contractId),
        changeKeys.history(contractId),
        documentKeys.list(contractId),
        changeKeys.answerUnread(contractId),
        changeKeys.newDocumentAll,
        changeKeys.papers(contractId),
        signKeys.unread(contractId),
        signKeys.saved(contractId),
      ];
      for (const queryKey of keys) void client.resetQueries({ queryKey });
    }
    apply(devState);
  }, [client, contractId, devState, done, focused, waiting]);

  if (!waiting) return 'live';
  return applied !== null && done ? `mock-${applied.turn}` : null;
}
