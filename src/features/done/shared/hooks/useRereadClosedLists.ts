// 끝난 약속 목록(API-CTR-01 scope=CLOSED)을 화면이 보일 때마다 새로 읽기, 주인 탁유진(13번, PR #83 리뷰)
// F9d 목록과 F10a 「끝난 약속 보기 n건」이 쓴다. 완납은 상대가 갚거나 서버가 늦게 바꿔 앱이 모르는 때에 생겨서,
// 스택에 남아 있던 화면이나 30초 안에 다시 연 화면이 캐시의 옛 목록을 그대로 보이면 방금 끝난 약속이 빠진다.
// 보던 목록은 새 목록이 올 때까지 그대로 두고, 읽지 못해도 그대로 둔다(지우지 않고 무효화만). 지금 쓰지 않는 조건의 목록은 다음에 고를 때 읽는다.
// 화면의 목록 읽기(useQuery)보다 뒤에 부른다. 처음 열 때 이 화면이 막 시작한 요청은 같이 써서 두 번 보내지 않는다(cancelRefetch: false).
// 그 밖에 이미 돌던 요청(다시 보일 때, 뒤에 깔린 F10a 가 먼저 시작한 때)은 완납 전에 만든 답일 수 있어 버리고 새로 보낸다(PR #83 코드래빗).
// 첫 목록이 오기 전의 요청은 cancelRefetch 로는 바뀌지 않아(TanStack Query 는 data 가 있을 때만 버림) 먼저 취소한다.
// 취소는 읽기 전 상태로 되돌릴 뿐이라 보던 목록이나 빈 틀이 그대로고 a1 이 뜨지 않는다.

import { useQueryClient } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { contractKeys } from '@/api/contract';

export function useRereadClosedLists(): void {
  const client = useQueryClient();
  const focused = useIsFocused();
  // 이 화면의 읽기가 시작되기 전(첫 그리기)에 이미 돌던 요청이 있었는지
  const [alreadyReading] = useState(() => client.isFetching({ queryKey: contractKeys.listsOf('CLOSED') }) > 0);
  const opening = useRef(true);
  useEffect(() => {
    const ownRead = opening.current && !alreadyReading;
    opening.current = false;
    if (!focused) return;
    const queryKey = contractKeys.listsOf('CLOSED');
    if (!ownRead) void client.cancelQueries({ queryKey });
    void client.invalidateQueries({ queryKey }, { cancelRefetch: false });
  }, [client, focused, alreadyReading]);
}
