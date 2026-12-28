// 홈(F1e, F1f) 데이터: 계약 카드 목록 + 금액 요약을 합쳐 카드와 숫자를 만든다. 주인 탁유진
// 화면 파일은 이 값을 그리기만 한다. 계산은 src/domain/homeCards.ts(테스트 있음).

import { useCallback, useEffect, useMemo, useState } from 'react';

import { appToday, useHomeData } from '@/api/repay';
import { useMe } from '@/api/user';
import { buildHomeCards, homeCounts } from '@/domain/homeCards';
import { includeChangeFailed, settledPair, type HomePair } from '@/domain/homePair';
import { callName } from '@/domain/people';
import type { ContractListResponse, MeSummary } from '@/types';
import { toast } from '@/ui/toast';

export function useHome() {
  // 「완납 포함」. 켜면 목록과 요약을 includeCompleted=true 로 다시 부른다(API-CTR-01, API-TR-01)
  const [includeCompleted, setIncludeCompleted] = useState(false);
  const { list, summary } = useHomeData(includeCompleted);
  const me = useMe();
  const today = appToday();

  // 목록과 요약은 둘 다 같은 조건으로 성공해 끝난 짝만 쓴다(src/domain/homePair.ts).
  // 한쪽만 새로 오거나 한쪽이 실패하면 앞 짝을 그대로 둔다. 다시 읽어 둘 다 되면 그때 함께 바뀐다.
  const [pair, setPair] = useState<HomePair<ContractListResponse, MeSummary> | null>(null);
  const settled = settledPair(list, summary, includeCompleted);
  if (settled && (pair?.list !== settled.list || pair.summary !== settled.summary || pair.includeCompleted !== settled.includeCompleted)) {
    setPair(settled);
  }

  // 「완납 포함」을 바꿨는데 새로 읽기가 실패: 화면은 앞 짝 그대로라 스위치를 되돌리고 알린다. 다시 누르면 다시 읽는다
  const [includeFailures, setIncludeFailures] = useState(0);
  if (pair && includeChangeFailed(pair.includeCompleted, includeCompleted, list, summary)) {
    setIncludeCompleted(pair.includeCompleted);
    setIncludeFailures((count) => count + 1);
  }
  useEffect(() => {
    // 글은 새로 지음(당겨서 새로 읽기 실패 토스트와 같은 결)
    if (includeFailures > 0) toast('완납 포함을 바꾸지 못했어요', { sub: '잠시 뒤 다시 눌러 주세요' });
  }, [includeFailures]);

  // TODO(탁유진): 목록 다음 쪽(nextCursor). 지금은 서버 기본 한 쪽만 그린다(홈 약속은 보통 몇 건이라 1차는 한 쪽)
  const views = useMemo(() => (pair ? buildHomeCards(pair.list.items, pair.summary, today) : null), [pair, today]);
  const counts = useMemo(() => (views && pair ? homeCounts(views, pair.summary) : null), [views, pair]);

  const { refetch: refetchList } = list;
  const { refetch: refetchSummary } = summary;
  const { refetch: refetchMe } = me;
  const nameFailed = me.isError && !me.data;
  /**
   * 둘 다 다시 읽는다. 둘 다 됐으면 true(앞 결과가 있으면 실패해도 화면은 앞 값을 그대로 보이므로, 알림은 부른 쪽이 띄운다).
   * 이름을 못 읽은 채 끝났으면 같이 다시 읽는다. 이름은 결과에 넣지 않고 기다리지도 않는다(약속 숫자는 새것이라)
   */
  const refetch = useCallback(async () => {
    if (nameFailed) void refetchMe();
    const results = await Promise.all([refetchList(), refetchSummary()]);
    return results.every((result) => !result.isError);
  }, [refetchList, refetchSummary, refetchMe, nameFailed]);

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
    /** 앞 결과 없이 실패. 앞 결과가 있으면 그것을 그대로 보여 주고, 실패는 당겨서 새로 읽기(refetch 의 false)와 「완납 포함」 토스트로 알린다 */
    error: views === null ? (list.error ?? summary.error) : null,
    refetch,
  };
}

export type HomeData = ReturnType<typeof useHome>;
