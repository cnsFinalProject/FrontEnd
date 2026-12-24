// 홈(F1e, F1f) 당겨서 새로 읽기, 주인 탁유진
// 앞 결과가 있으면 실패해도 화면은 그대로라, 옛 값을 보고 있다는 것을 토스트로 알린다(글은 새로 지음).

import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';

import { noticeKeys } from '@/api/notice';
import { toast } from '@/ui/toast';

/** onRefresh: 목록과 요약을 다시 읽어 둘 다 됐으면 true(useHome refetch) */
export function useHomeRefresh(onRefresh: () => Promise<boolean>) {
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  const refresh = useCallback(async () => {
    setRefreshing(true);
    // 종의 안 읽은 수도 같이. 못 읽어도 홈 숫자는 새것이라 알리지 않는다
    void queryClient.invalidateQueries({ queryKey: noticeKeys.unreadCount });
    try {
      if (!(await onRefresh())) toast('새로 불러오지 못했어요', { sub: '잠시 뒤 다시 당겨 주세요' });
    } finally {
      setRefreshing(false);
    }
  }, [onRefresh, queryClient]);
  return { refreshing, refresh };
}
