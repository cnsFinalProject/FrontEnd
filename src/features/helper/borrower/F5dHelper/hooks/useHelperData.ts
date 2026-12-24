// F5d 가 읽는 값 모음, 주인 탁유진(15번)
// 마지막 실행(API-AI-03)으로 화면을 고르고(domain helperView), 고르기 목록의 약속마다 회차(API-TR-03)를,
// 필요한 약속(만드는 중, 요청안, 고를 수 없는 약속)만 상세(API-CTR-02)를 읽는다.
// 거절됐으면 변경 이력(API-CTR-33), 여러 장을 보냈으면 묶음(API-CTR-37), 서명할 차례면 문서 목록(API-DOC-02)도 읽는다.
// 다시 읽기: 만드는 중 2초, 답 기다림과 보냈는지 모르는 동안 5초(다른 기다림 화면과 같음). 화면이 보일 때만 하고, 다시 보이면 한 번 새로 읽는다.
// 약속 하나의 읽기가 실패해도 그 줄만 값 없이 그린다. 마지막 실행을 못 읽으면 화면 전체가 실패(a11).

import { useQueries } from '@tanstack/react-query';
import { useFocusEffect, useIsFocused } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';

import { helperNow, helperToday, useAssistantLatest } from '@/api/assistant';
import { useChangeBatch, useChangeHistory } from '@/api/change';
import { contractKeys, getContract, getInstallments } from '@/api/contract';
import { useContractDocuments } from '@/api/document';
import { CONFIRMING_POLL_MS } from '@/features/contract/shared/hooks/detailPoll';
import { endedRequest, helperPollMs, helperView, onlySent, type HelperView } from '@/domain/helper';
import type { AssistantLatest, ChangeRequest, Contract, InstallmentList } from '@/types';
import { useNow } from '@/ui/useNow';

import type { HelperActions } from './useHelperActions';

/** 남은 시간은 분까지만 보여 30초마다 다시 그린다 */
const CLOCK_MS = 30_000;

const NO_IDS: readonly number[] = [];

function detailIdsOf(latest: AssistantLatest | undefined): number[] {
  if (!latest) return [];
  const blocked = latest.contracts.filter((item) => !item.selectable).map((item) => item.contractId);
  return [...new Set([...(latest.run?.contractIds ?? []), ...(latest.draft?.items.map((item) => item.contractId) ?? []), ...blocked])];
}

export function useHelperData(hasEntry: boolean, { refresh, sent: answer, unsure }: Pick<HelperActions, 'refresh' | 'sent' | 'unsure'>) {
  const focused = useIsFocused();
  const clock = useNow(CLOCK_MS);
  /** 이 요청안을 보냈는지 모르는 동안(보낸 것이 보이면 SENT 가 된다) */
  const isUnsure = (value: AssistantLatest | undefined) => value?.draft?.status === 'READY' && value.draft.draftId === unsure?.draftId;
  const latestQuery = useAssistantLatest({
    refetchInterval: (query) => focused && (helperPollMs(query.state.data, CONFIRMING_POLL_MS) || (isUnsure(query.state.data) && CONFIRMING_POLL_MS)),
  });
  const latest = latestQuery.data;

  const listIds = useMemo(() => latest?.contracts.map((item) => item.contractId) ?? NO_IDS, [latest]);
  const lists = useQueries({
    queries: listIds.map((id) => ({ queryKey: contractKeys.installments(id), queryFn: () => getInstallments(id), networkMode: 'always' as const })),
  });
  const detailIds = useMemo(() => detailIdsOf(latest), [latest]);
  const waiting = latest?.draft?.status === 'SENT';
  const pollMs = focused && (waiting || isUnsure(latest)) ? CONFIRMING_POLL_MS : false;
  const details = useQueries({
    queries: detailIds.map((id) => ({
      queryKey: contractKeys.detail(id),
      queryFn: () => getContract(id),
      networkMode: 'always' as const,
      refetchInterval: pollMs,
    })),
  });
  const listOf = useCallback((id: number): InstallmentList | undefined => lists[listIds.indexOf(id)]?.data, [lists, listIds]);
  const detailOf = useCallback((id: number): Contract | undefined => details[detailIds.indexOf(id)]?.data, [details, detailIds]);
  /** 이 요청안을 보낸 응답. 다른 요청안 것이면 없음 */
  const sent = waiting && answer?.draftId === latest.draft?.draftId ? answer : null;
  /** 그 약속의 열린 요청. 상세를 못 읽었으면 보내기 응답, 그것도 없으면 undefined(모름) */
  const changeOf = useCallback(
    (id: number): ChangeRequest | null | undefined => {
      const detail = detailOf(id);
      return detail ? detail.pendingChange : sent?.contractId === id ? (sent.change ?? undefined) : undefined;
    },
    [detailOf, sent],
  );

  const rejectedId = latest?.draft?.status === 'REJECTED' ? latest.lastRejection?.contractId : undefined;
  const history = useChangeHistory(rejectedId);
  const ended = endedRequest(history.data, latest?.lastRejection?.date);
  const batchId = latest?.draft?.items.map((item) => changeOf(item.contractId)?.batchId).find((id) => id != null) ?? sent?.batchId;
  const batch = useChangeBatch(waiting ? batchId : undefined, focused ? CONFIRMING_POLL_MS : false);
  /** 보낸 뒤 화면(s5, b8, b10)과 거절 뒤 고르기(b7)의 요청안: 실제로 보낸 약속만. 거절됐으면 이력의 끝난 요청으로 안다 */
  const sentDraft = latest?.draft && (waiting || rejectedId !== undefined) ? { ...latest.draft, items: onlySent(latest.draft.items, waiting ? changeOf : (id) => (id === rejectedId ? ended?.request : null), waiting ? batch.data : undefined) } : null;

  const today = helperToday(clock);
  const now = helperNow(clock);
  const isLate = useCallback((id: number) => listOf(id)?.installments.some((item) => item.status === 'OVERDUE') ?? false, [listOf]);
  // 처음 열 때는 화면에 쓰는 읽기를 한 번씩 다 기다린다(화면이 한 번 바뀌어 보이지 않게). 만드는 중과 질문은 상세를 기다리지 않는다.
  // 한 번 그린 뒤에는 화면을 고르는 데 꼭 필요한 읽기만 기다린다. 한 번이라도 끝났으면(실패도, isFetched) 다시 기다리지 않는다:
  // 데이터 없이 실패한 읽기는 다시 할 때마다 isPending 으로 돌아가서, 그걸로 기다리면 화면이 불러오는 중으로 돌아가 체크와 고른 답이 사라진다
  const running = latest?.run?.status === 'RUNNING' || latest?.run?.status === 'NEEDS_USER';
  const listsRead = lists.every((query) => query.isFetched);
  const historyRead = rejectedId === undefined || history.isFetched;
  const [opened, setOpened] = useState(false);
  if (!opened && latest && listsRead && historyRead && (running || details.every((query) => query.isFetched))) setOpened(true);
  const sentId = waiting && latest.draft?.items.length === 1 ? latest.draft.items[0].contractId : undefined;
  const sentRead = sentId === undefined || Boolean(details[detailIds.indexOf(sentId)]?.isFetched);
  const settling = !opened || !historyRead || !sentRead || (Boolean(latest?.run?.noShortfall) && !listsRead);
  const view: HelperView | null =
    latest && !settling
      ? helperView({
          latest,
          changeOf: (id) => changeOf(id) ?? null,
          isLate,
          hasEntry,
          reproposeUntil: ended?.reproposeUntil ?? null,
          today,
        })
      : null;
  const signId = view?.kind === 'sign' ? sentDraft?.items[0].contractId : undefined;
  const documents = useContractDocuments(signId);

  // 다른 탭이나 화면에 다녀오면 새로 읽는다(처음 열 때는 위 읽기가 이미 돈다)
  const visited = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (visited.current) refresh();
      visited.current = true;
    }, [refresh]),
  );

  return {
    focused,
    latest,
    view,
    /** 마지막 실행을 못 읽었고 보여 줄 앞 결과도 없음 */
    failed: latestQuery.isError && latest === undefined,
    retrying: latestQuery.isFetching,
    retry: () => void latestQuery.refetch(),
    refresh,
    listOf,
    detailOf,
    changeOf,
    isLate,
    today,
    now,
    sentDraft,
    batch: batch.data,
    batchId,
    documents: documents.data,
    /** 거절되거나 기한이 지나 끝난 요청(b7). 변경 이력에서 못 찾았으면 undefined */
    rejection: { ended: ended?.request, until: ended?.reproposeUntil ?? null },
  };
}

export type HelperData = ReturnType<typeof useHelperData>;
