// 홈(F1e, F1f) 데이터: 계약 카드 목록 + 금액 요약을 합쳐 카드와 숫자를 만든다. 주인 탁유진
// 화면 파일은 이 값을 그리기만 한다. 계산은 src/domain/homeCards.ts(테스트 있음).

import { useCallback, useMemo, useState } from 'react';

import { appToday, useHomeData } from '@/api/repay';
import { useMe } from '@/api/user';
import { buildHomeCards, homeCounts } from '@/domain/homeCards';
import type { ContractListResponse, MeSummary } from '@/types';
import { callName } from '@/domain/people';

export function useHome() {
  // 「완납 포함」. 켜면 목록과 요약을 includeCompleted=true 로 다시 부른다(API-CTR-01, API-TR-01)
  const [includeCompleted, setIncludeCompleted] = useState(false);
  const { list, summary } = useHomeData(includeCompleted);
  const me = useMe();
  const today = appToday();

  // 목록과 요약은 같은 「완납 포함」 값으로 받은 짝만 쓴다. 바꾸는 사이 한쪽만 먼저 오면(다른 쪽은 앞 값) 앞 짝을 그대로 둔다.
  // 짝이 어긋나면 완납 카드에 요약 줄이 없어 막대가 비어 보인다.
  const [pair, setPair] = useState<{ list: ContractListResponse; summary: MeSummary } | null>(null);
  const matched = list.data && summary.data && list.isPlaceholderData === summary.isPlaceholderData;
  if (matched && (pair?.list !== list.data || pair?.summary !== summary.data)) {
    setPair({ list: list.data, summary: summary.data });
  }

  // TODO(탁유진): 목록 다음 쪽(nextCursor). 지금은 서버 기본 한 쪽만 그린다(홈 약속은 보통 몇 건이라 1차는 한 쪽)
  const views = useMemo(() => (pair ? buildHomeCards(pair.list.items, pair.summary, today) : null), [pair, today]);
  const counts = useMemo(() => (views && pair ? homeCounts(views, pair.summary) : null), [views, pair]);

  const { refetch: refetchList } = list;
  const { refetch: refetchSummary } = summary;
  /** 둘 다 다시 읽는다. 둘 다 됐으면 true(앞 결과가 있으면 실패해도 화면은 앞 값을 그대로 보이므로, 알림은 부른 쪽이 띄운다) */
  const refetch = useCallback(async () => {
    const results = await Promise.all([refetchList(), refetchSummary()]);
    return results.every((result) => !result.isError);
  }, [refetchList, refetchSummary]);

  return {
    views,
    counts,
    summary: pair?.summary ?? null,
    /** 「도윤님」. 내 정보를 아직 못 받았으면 null(말풍선 첫 줄은 「안녕하세요」만) */
    firstName: me.data ? callName(me.data.name) : null,
    includeCompleted,
    setIncludeCompleted,
    /** 처음 불러오는 중(앞 결과가 없음) */
    loading: views === null && (list.isPending || summary.isPending),
    /** 앞 결과 없이 실패. 앞 결과가 있으면 그것을 그대로 보여 준다 */
    error: views === null ? (list.error ?? summary.error) : null,
    refetch,
  };
}

export type HomeData = ReturnType<typeof useHome>;
