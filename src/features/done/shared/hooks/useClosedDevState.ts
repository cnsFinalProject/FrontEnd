// 끝난 약속 화면(F9c, F9d, F9e)의 개발 모드 목업 상황(주소 값 ?devState=) 고르기, 주인 탁유진(13번)
// 목업 상황은 화면을 그리기 전에 고른다(그린 뒤에 고르면 첫 읽기가 정본으로 나간다). 그래서 고르기 전 첫 그리기는 null 이다.
// 상황이 실제로 바뀌었으면 끝난 약속 목업에서 읽은 캐시(약속, 회차, 문서, 끝난 약속 목록)를 비워 새 상황으로 읽는다.
//   30초 안의 새것인 캐시가 앞 상황을 먼저 그리지 않게(정상 화면을 본 뒤 앱 안에서 ?devState=a2 로 갈 때, PR #83 코드래빗).
// 같은 화면에서 주소 값만 바뀌거나, 다른 상황의 화면에 갔다가 돌아와도 그 주소의 상황으로 다시 고른다.
// 캐시는 그리는 중이 아니라 effect 에서 비운다(뒤에 깔린 다른 화면의 상태를 그리는 중에 바꾸지 않게).
// 실제 빌드나 실제 API 면 상황이 없어 아무것도 하지 않고 처음부터 그린다.

import { useQueryClient } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { useLayoutEffect, useReducer } from 'react';

import { closedDevScenario, contractKeys, isClosedDevStateOn, isClosedMockKey, setClosedDevState, type ClosedDevScreen } from '@/api/contract';

/** 이 화면이 고른 목업 상황과, 고른 횟수(화면을 처음부터 그리는 key) */
type Applied = { scenario: string; turn: number };

/** 그려도 되면 화면 key 에 넣을 값(목업 상황을 새로 고르면 달라진다), 아직 상황을 고르기 전이면 null */
export function useClosedDevState(screen: ClosedDevScreen, devState: string | undefined): string | null {
  const client = useQueryClient();
  const focused = useIsFocused();
  const scenario = closedDevScenario(screen, devState);
  const [applied, apply] = useReducer((now: Applied | null, next: string): Applied => ({ scenario: next, turn: (now?.turn ?? 0) + 1 }), null);
  const done = applied?.scenario === scenario;

  useLayoutEffect(() => {
    if (scenario === null || !focused) return;
    // 영수증에 갔다 돌아온 때처럼 상황이 그대로면 아무것도 하지 않는다(화면 상태와 늦는 문서의 시각을 그대로 둠)
    if (done && isClosedDevStateOn(screen, devState)) return;
    if (setClosedDevState(screen, devState)) {
      // 이어 읽는 목록은 내 정보의 목록을 처음 값으로 받을 수 있어(useClosedContracts) 되돌리면 앞 상황이 남는다. 아예 지운다(화면은 key 가 바뀌어 새로 만든다)
      client.removeQueries({ queryKey: contractKeys.closedPages });
      void client.resetQueries({ predicate: (query) => isClosedMockKey(query.queryKey) });
    }
    apply(scenario);
  }, [client, devState, done, focused, scenario, screen]);

  if (scenario === null) return 'live';
  return applied !== null && done ? `mock-${applied.turn}` : null;
}
