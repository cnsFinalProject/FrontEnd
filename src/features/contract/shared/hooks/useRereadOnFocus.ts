// 화면이 보일 때마다 그 약속의 값 하나(회차, 날짜 알림)를 새로 읽기, 주인 탁유진(PR #124 리뷰)
// 약속 상세(useDetailData)와 연체 화면 F8b, F8d 가 쓴다. 상대가 바꾼 값이 신호로 오지 않아도 돌아오면 보이게 한다.
// 들어올 때는 이 화면의 읽기(useQuery)가 막 시작한 요청을 같이 써서 두 번 보내지 않는다.
// 그 밖에 이미 돌던 요청(다시 보일 때, 나갔다 바로 다시 들어온 때, 뒤에 깔린 화면이 먼저 시작한 때)은 옛 값일 수 있어 버리고 새로 보낸다.
// 첫 값이 오기 전의 요청은 cancelRefetch 로 버려지지 않아(TanStack Query 는 data 가 있을 때만 버림) 먼저 취소한다. 취소는 읽기 전 상태로 되돌릴 뿐이라 보던 값은 그대로다.
// 화면은 그대로인데 안의 구역만 바뀌면 이 훅이 돌지 않는다. 그때는 돌려준 함수를 부른다(F5c 「기억한 답」에서 상세로, PR #127 리뷰).
// 읽기가 꺼져 있으면(enabled false) 요청은 나가지 않는다. 끝난 약속 목록은 useRereadClosedLists 가 같은 방법으로 읽는다.

import { type QueryKey, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

/** 돌려주는 함수는 돌던 요청을 버리고 지금 새로 읽는다. keyOf 는 쿼리 열쇠 만드는 함수 그대로(contractKeys.installments, overdueKeys.notes). 그릴 때마다 새로 만든 함수를 넘기면 그때마다 다시 읽는다 */
export function useRereadOnFocus(keyOf: (contractId: number) => QueryKey, contractId: number): () => void {
  const client = useQueryClient();
  // 이 화면의 읽기가 시작되기 전(첫 그리기)에 이미 돌던 요청이 있었는지
  const [alreadyReading] = useState(() => client.isFetching({ queryKey: keyOf(contractId) }) > 0);
  const entering = useRef(true);
  const read = useCallback(
    (ownRead: boolean) => {
      const queryKey = keyOf(contractId);
      if (!ownRead) void client.cancelQueries({ queryKey });
      void client.invalidateQueries({ queryKey }, { cancelRefetch: false });
    },
    [client, keyOf, contractId],
  );
  useFocusEffect(
    useCallback(() => {
      const ownRead = entering.current && !alreadyReading;
      entering.current = false;
      read(ownRead);
    }, [read, alreadyReading]),
  );
  return useCallback(() => read(false), [read]);
}
