// 끝난 약속 목록(API-CTR-01 scope=CLOSED)을 화면이 보일 때마다 새로 읽기, 주인 탁유진(13번, PR #83 리뷰)
// F9d 목록과 F10a 「끝난 약속 보기 n건」이 쓴다. 완납은 상대가 갚거나 서버가 늦게 바꿔 앱이 모르는 때에 생겨서,
// 스택에 남아 있던 화면이나 30초 안에 다시 연 화면이 캐시의 옛 목록을 그대로 보이면 방금 끝난 약속이 빠진다.
// 보던 목록은 새 목록이 올 때까지 그대로 두고, 읽지 못해도 그대로 둔다(지우지 않고 무효화만). 지금 쓰지 않는 조건의 목록은 다음에 고를 때 읽는다.
// 화면의 목록 읽기(useQuery)보다 뒤에 부른다. 처음 열어 이미 읽는 중이면 그 요청을 같이 써서 두 번 보내지 않는다(cancelRefetch: false).

import { useQueryClient } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { useEffect } from 'react';

import { contractKeys } from '@/api/contract';

export function useRereadClosedLists(): void {
  const client = useQueryClient();
  const focused = useIsFocused();
  useEffect(() => {
    if (!focused) return;
    void client.invalidateQueries({ queryKey: contractKeys.listsOf('CLOSED') }, { cancelRefetch: false });
  }, [client, focused]);
}
