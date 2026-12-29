// 도우미 화면(F5d, 7j, 7k, 7l)이 읽는 값 모음, 주인 탁유진(15번, 17번)
// 마지막 실행(API-AI-03)으로 화면을 고르고(domain helperView), 고르기 목록의 약속마다 회차(API-TR-03)를,
// 필요한 약속(만드는 중, 요청안, 고를 수 없는 약속)만 상세(API-CTR-02)를 읽는다.
// 거절됐으면 변경 이력(API-CTR-33), 여러 장을 보냈으면 묶음(API-CTR-37), 서명할 차례면 문서 목록(API-DOC-02)도 읽는다.
// 보냄인데 열린 요청이 없으면(앱을 새로 켠 사이 끝남) 한 번 더 새로 읽고, 이력에서 끝난 묶음을 찾아 7l, 없으면 s1.
// 묶음이 끝난 것을 마지막 실행보다 먼저 알았으면 보냄이어도 바로 7l, 확정(CONFIRMED)된 것이면 요청안이 DONE 일 때와 같은 s1. 내가 거둔 것이면 7j 로 돌아오기를 기다리되, 한 번 새로 읽어도 보냄이면 s1.
// 끝난 묶음(7l)은 이력의 그 요청에 있는 묶음 번호로 다시 읽는다. 못 읽으면 약속 고르기(b7)로 두어 화면이 막히지 않는다.
// 다시 읽기: 만드는 중 2초, 답 기다림과 보냈는지 모르는 동안 5초(다른 기다림 화면과 같음). 화면이 보일 때만 하고, 다시 보이면 한 번 새로 읽는다.
// 약속 하나의 읽기가 실패해도 그 줄만 값 없이 그린다. 마지막 실행을 못 읽으면 화면 전체가 실패(a11).
// 7k 를 보는 사이 묶음이나 약속 상세가 볼 수 없음(403, 404)이 되면 못 읽은 것과 똑같이 그리고(묶음 a11, 약속은 그 자리만), 새로 읽힐 때까지 앞 내용을 되살리지 않는다(useSeenRead).
// 열린 묶음(7k)을 그리는 값만 감춘다. 화면 고르기는 그대로라 묶음이 끝나면 7l 로 간다.

import { skipToken, useQueries } from '@tanstack/react-query';
import { useFocusEffect, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { helperNow, helperToday, useAssistantLatest } from '@/api/assistant';
import { changeKeys, getChangeHistory, useChangeBatch, useChangeHistory } from '@/api/change';
import { contractKeys, getContract, getInstallments } from '@/api/contract';
import { documentKeys, getContractDocuments } from '@/api/document';
import { signKeys } from '@/api/sign';
import { CONFIRMING_POLL_MS } from '@/features/contract/shared/hooks/detailPoll';
import { draftItems, endedBatchOf, endedRequest, helperPollMs, helperView, onlySent, sentAlone, sentMissing, type HelperView } from '@/domain/helper';
import { useSeenRead, useSeenReads } from '@/features/done/shared/hooks/useSeenRead';
import { batchSignStage, isSigned, paperTurn } from '@/domain/bundleSign';
import type { SavedPaper } from '@/domain/changeSigned';
import { useHelperSeen } from '@/store/helperSeen';
import type { AssistantDraft, AssistantLatest, ChangeRequest, Contract, DocumentList, InstallmentList } from '@/types';
import { useNow } from '@/ui/useNow';

import { batchError } from '../../BatchSign/hooks/useBatchSignData';
import { useReadyAt } from '../../hooks/useReadyAt';
import type { HelperActions } from './useHelperActions';

/** 남은 시간은 분까지만 보여 30초마다 다시 그린다 */
const CLOCK_MS = 30_000;

const NO_IDS: readonly number[] = [];

function detailIdsOf(latest: AssistantLatest | undefined): number[] {
  if (!latest) return [];
  const blocked = latest.contracts.filter((item) => !item.selectable).map((item) => item.contractId);
  const drafted = latest.draft ? draftItems(latest.draft).map((item) => item.contractId) : [];
  return [...new Set([...(latest.run?.contractIds ?? []), ...drafted, ...blocked])];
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
  const draftId = latest?.draft?.draftId;
  // 같은 약속이 다시 거절되면 앞에 읽은 이력에는 이번 요청이 없다. 요청안마다 새로 읽은 것이 올 때까지 기다린다
  // 새로 읽지 못했으면(fresh 거짓) 더 기다리지는 않되, 캐시에 남은 앞 이력을 이번 요청으로 보지 않는다
  const [historyOf, setHistoryOf] = useState<{ draftId: string; fresh: boolean } | null>(null);
  if (rejectedId === undefined && historyOf) setHistoryOf(null);
  // 거절된 요청안을 본 채 다른 요청안의 거절로 바뀌면 약속이 같아 저절로 새로 읽지 않는다. 바뀐 뒤에 한 번 읽은 것만 이번 이력으로 본다(실패해도 거기서 끝)
  const historyOld = rejectedId !== undefined && historyOf !== null && historyOf.draftId !== draftId;
  const { refetch: rereadHistory } = history;
  useEffect(() => {
    if (!historyOld || draftId === undefined) return;
    let current = true;
    void rereadHistory().then(({ isSuccess }) => {
      if (current) setHistoryOf({ draftId, fresh: isSuccess });
    });
    return () => {
      current = false;
    };
  }, [historyOld, draftId, rereadHistory]);
  const historyKnown = historyOf !== null && (historyOf.fresh || !history.isSuccess);
  if (rejectedId !== undefined && draftId !== undefined && !historyOld && !historyKnown && history.isFetched && !history.isFetching) setHistoryOf({ draftId, fresh: history.isSuccess });
  const historyRead = rejectedId === undefined || historyOf?.draftId === draftId;
  const ended = historyOf?.fresh && historyOf.draftId === draftId ? endedRequest(history.data, latest?.lastRejection?.date) : undefined;
  // 끝난 묶음(overIds)의 번호가 다시 못 읽은 약속 상세에 남아 있을 수 있다. 그 뒤에 보낸 요청(다른 묶음, 한 분께만)이 있으면 그것이 먼저다
  const [overIds, setOverIds] = useState(NO_IDS);
  const batchIds = waiting ? [...draftItems(latest.draft as AssistantDraft).map((item) => changeOf(item.contractId)?.batchId), sent?.batchId].filter((id) => id != null) : NO_IDS;
  const alone = waiting && sentAlone(latest.draft as AssistantDraft, changeOf) !== undefined;
  const foundBatchId = batchIds.find((id) => !overIds.includes(id)) ?? (alone ? undefined : batchIds[0]);
  // 묶음이 끝나면 약속 상세의 열린 요청이 마지막 실행보다 먼저 사라질 수 있어, 기다리는 동안 본 번호를 기억한다.
  // 거절로 바뀐 뒤에도 남겨, 이력을 다시 읽는 동안 7l 이 불러오는 중으로 돌아가지 않게 한다
  const [knownBatch, setKnownBatch] = useState<{ draftId: string; id: number } | null>(null);
  if (knownBatch && (!((waiting || rejectedId !== undefined) && knownBatch.draftId === draftId) || (alone && overIds.includes(knownBatch.id)))) setKnownBatch(null);
  if (foundBatchId !== undefined && draftId !== undefined && knownBatch?.id !== foundBatchId) setKnownBatch({ draftId, id: foundBatchId });
  const waitingBatchId = foundBatchId ?? (waiting && knownBatch?.draftId === draftId ? knownBatch?.id : undefined);
  /** 거둔 것(WITHDRAWN)을 읽어서 안 묶음. 요청안이 아직 보냄이면 번호를 모를 때처럼 한 번 새로 읽고 정한다 */
  const [withdrawnId, setWithdrawnId] = useState<number | null>(null);
  // 보냄인데 열린 요청이 하나도 없으면(응답도 앞에 본 묶음도 없이 새로 켬) 방금 보내 아직 안 보이는 것일 수 있다.
  // 그것을 안 뒤에(missingAt) 마지막 실행과 약속 상세를 모두 새로 읽고도 없을 때만 끝난 것으로 본다(sentGone)
  const missing = waiting && (waitingBatchId === undefined || waitingBatchId === withdrawnId) && sentMissing(latest.draft as AssistantDraft, changeOf);
  const missingIds = useMemo(() => (missing ? draftItems(latest.draft as AssistantDraft).map((item) => item.contractId) : NO_IDS), [missing, latest]);
  const missingReads = [latestQuery, ...missingIds.map((id) => details[detailIds.indexOf(id)])];
  const [missingAt, setMissingAt] = useState<number | null>(null);
  if (missing && missingAt === null) setMissingAt(Math.max(...missingReads.map((query) => query.dataUpdatedAt)));
  if (!missing && missingAt !== null) setMissingAt(null);
  useEffect(() => {
    if (missingAt !== null) refresh();
  }, [missingAt, refresh]);
  const sentGone = missing && missingAt !== null && missingReads.every((query) => query.dataUpdatedAt > missingAt);
  const goneIds = sentGone ? missingIds : NO_IDS;
  const goneHistories = useQueries({
    queries: goneIds.map((id) => ({ queryKey: changeKeys.history(id), queryFn: () => getChangeHistory(id), staleTime: 0, networkMode: 'always' as const })),
  });
  // 캐시에 남은 앞 이력에는 이번 묶음이 없을 수 있다. 새로 읽은 것이 다 올 때까지 기다리고, 한 번 다 읽었으면 다시 읽는 동안 기다리지 않는다
  const [goneKnown, setGoneKnown] = useState(false);
  if (sentGone && !goneKnown && goneHistories.every((query) => query.isSuccess && !query.isFetching)) setGoneKnown(true);
  if (!sentGone && goneKnown) setGoneKnown(false);
  const goneBatchId = sentGone && goneKnown ? endedBatchOf(latest.draft as AssistantDraft, (id) => goneHistories[goneIds.indexOf(id)]?.data) : undefined;
  const goneRead = !missing || (sentGone && goneKnown);
  /** 새로 읽지 못해(마지막 실행, 약속 상세, 이력) 아직 모름. 다시 읽히면 저절로 풀린다 */
  const missingFailed = !goneRead && (sentGone ? goneHistories : missingReads).some((query) => query.isError);
  /** 거절된 이 요청안을 보내고 기다리는 동안 본 묶음 */
  const knownEndedId = rejectedId !== undefined && knownBatch?.draftId === draftId ? knownBatch?.id : undefined;
  // 새 이력이 오기 전의 이력에는 앞 묶음만 있을 수 있어 쓰지 않는다. 온 뒤에는 이력이 먼저다(다른 기기에서 거두고 다시 보냈으면 앞에 본 번호가 옛것)
  const rejectedBatchId = ended ? (ended.request.batchId ?? undefined) : knownEndedId;
  const foundEndedId = rejectedId === undefined ? goneBatchId : rejectedBatchId;
  const batchId = waitingBatchId ?? foundEndedId;
  const batch = useChangeBatch(batchId, focused && waiting ? CONFIRMING_POLL_MS : false);
  if (batchId !== undefined && batch.data && batch.data.status !== 'OPEN' && !overIds.includes(batchId)) setOverIds([...overIds, batchId]);
  const waitingOver = waitingBatchId !== undefined && batch.data?.status === 'CANCELLED';
  const withdrawn = waitingOver && batch.data?.endReason === 'WITHDRAWN';
  if (withdrawn && withdrawnId !== waitingBatchId) setWithdrawnId(waitingBatchId);
  /** 요청안은 아직 보냄인데 묶음이 거절이나 기한 때문에 끝났음 */
  const sentOver = waitingOver && !withdrawn;
  /** 요청안은 아직 보냄인데 묶음이 확정됨. 보여 줄 진행 상황이 없어 요청안이 DONE 일 때와 같은 s1 */
  const confirmed = waitingBatchId !== undefined && batch.data?.status === 'CONFIRMED';
  /** 거절되거나 기한이 지나 끝난 묶음 */
  const endedBatchId = sentOver ? waitingBatchId : foundEndedId;
  // 마지막 실행이 먼저 끝난 것을 알려 주면 앞에 읽은 묶음은 아직 OPEN 이다. 한 번 더 읽는다
  const [rereadBatchId, setRereadBatchId] = useState<number | null>(null);
  const oldBatch = endedBatchId !== undefined && batch.data?.status === 'OPEN' && rereadBatchId !== endedBatchId;
  const { refetch: rereadBatch } = batch;
  useEffect(() => {
    if (!oldBatch) return;
    let current = true;
    void rereadBatch().finally(() => {
      if (current) setRereadBatchId(endedBatchId);
    });
    return () => {
      current = false;
    };
  }, [oldBatch, endedBatchId, rereadBatch]);
  const batchRead = endedBatchId === undefined || (batch.isFetched && !oldBatch);
  const seenBatchId = useHelperSeen((state) => state.endedBatchId);
  const batchEnded = endedBatchId !== undefined && endedBatchId !== seenBatchId && batch.data?.status === 'CANCELLED' && batch.data.endReason !== 'WITHDRAWN';
  /** 7l 카드가 쓰는 약속마다의 이력(바꾸기 전 일정, 거절 이유 칩) */
  const endedIds = batchEnded ? (batch.data?.items.map((item) => item.contractId) ?? NO_IDS) : NO_IDS;
  const histories = useQueries({
    queries: endedIds.map((id) => ({ queryKey: changeKeys.history(id), queryFn: () => getChangeHistory(id), staleTime: 0, networkMode: 'always' as const })),
  });
  /** 끝난 묶음에 든 그 약속의 요청. 못 읽었으면 undefined */
  const endedRequestOf = (id: number): ChangeRequest | undefined =>
    histories[endedIds.indexOf(id)]?.data?.groups.flatMap((group) => group.requests).find((request) => request.batchId === endedBatchId);
  /** 보낸 뒤 화면(s5, b8)과 거절 뒤 고르기(b7)의 요청안: 실제로 보낸 약속만. 거절됐으면 이력의 끝난 요청으로 안다 */
  const sentDraft = latest?.draft && (waiting || rejectedId !== undefined) ? { ...latest.draft, items: onlySent(latest.draft, waiting ? changeOf : (id) => (id === rejectedId ? ended?.request : null), batch.data) } : null;

  const today = helperToday(clock);
  const now = helperNow(clock);
  const isLate = useCallback((id: number) => listOf(id)?.installments.some((item) => item.status === 'OVERDUE') ?? false, [listOf]);
  // 처음 열 때는 화면에 쓰는 읽기를 한 번씩 다 기다린다(화면이 한 번 바뀌어 보이지 않게). 만드는 중과 질문은 상세를 기다리지 않는다.
  // 한 번 그린 뒤에는 화면을 고르는 데 꼭 필요한 읽기만 기다린다. 한 번이라도 끝났으면(실패도, isFetched) 다시 기다리지 않는다:
  // 데이터 없이 실패한 읽기는 다시 할 때마다 isPending 으로 돌아가서, 그걸로 기다리면 화면이 불러오는 중으로 돌아가 체크와 고른 답이 사라진다
  const running = latest?.run?.status === 'RUNNING' || latest?.run?.status === 'NEEDS_USER';
  const listsRead = lists.every((query) => query.isFetched);
  const [opened, setOpened] = useState(false);
  if (!opened && latest && listsRead && historyRead && (running || details.every((query) => query.isFetched))) setOpened(true);
  // 요청안이 한 장이면 「다른 안」 두 장을 보냈는지까지 상세로 안다
  const sentIds = waiting && latest.draft?.items.length === 1 ? draftItems(latest.draft).map((item) => item.contractId) : NO_IDS;
  const sentRead = sentIds.every((id) => details[detailIds.indexOf(id)]?.isFetched);
  const settling = !opened || !(historyRead || (batchEnded && knownEndedId !== undefined)) || !batchRead || !sentRead || !goneRead || (Boolean(latest?.run?.noShortfall) && !listsRead);
  const view: HelperView | null =
    latest && !settling
      ? helperView({
          latest,
          changeOf: (id) => changeOf(id) ?? null,
          batchId: waitingBatchId ?? null,
          batchEnded,
          sentGone: sentGone || sentOver || confirmed,
          isLate,
          hasEntry,
          reproposeUntil: ended?.reproposeUntil ?? null,
          today,
        })
      : null;
  const { denied: batchDenied } = useSeenRead({ data: batch.data, error: batchError(batch.error), dataUpdatedAt: batch.dataUpdatedAt }, changeKeys.batch(batchId ?? 0));
  const detailsDenied = useSeenReads(detailIds.map((id, index) => ({ query: details[index], queryKey: contractKeys.detail(id) })));
  /** 열린 7k 를 그리는 중. 끝났거나 바뀐 것을 안 뒤와 다른 구역(7j, 7l, s5 등)에서는 볼 수 없음을 보지 않는다 */
  const drawsOpen = view?.kind === 'batch' && batch.data?.status === 'OPEN';
  const shownBatch = drawsOpen && batchDenied ? undefined : batch.data;
  const isHidden = (id: number) => drawsOpen && detailsDenied[detailIds.indexOf(id)] != null;
  const shownDetailOf = (id: number) => (isHidden(id) ? undefined : detailOf(id));
  /** 모두 수락하고 상대 서명도 끝나 내 서명만 남은 묶음(7k s3) */
  const batchItems = drawsOpen && shownBatch ? shownBatch.items : [];
  // 새 판 번호(문서 목록)는 내 차례가 된 뒤에 읽으므로 여기서는 할 일(myAction)로 본다
  const readyAt = useReadyAt(batchId, batch.data, batch.dataUpdatedAt);
  /** 서버가 이미 서명했다고 답한 판. 상세가 늦어도 서명한 것으로 본다 */
  const saved = useQueries({ queries: detailIds.map((id) => ({ queryKey: signKeys.saved(id), queryFn: skipToken, staleTime: Infinity })) });
  // 읽은 때와 저장된 판을 저장소에서 바로 꺼내면, 다시 읽은 값이 앞과 같을 때 화면이 다시 그려지지 않아 5초 뒤에야 바뀐다. 구독한 결과에서 읽는다
  const turnOf = (id: number) => {
    if (batchId === undefined) return null;
    const index = detailIds.indexOf(id);
    const old = readyAt !== null && (details[index]?.dataUpdatedAt ?? 0) <= readyAt;
    return paperTurn(batch.data, batchId, shownDetailOf(id), null, { saved: saved[index]?.data as SavedPaper | undefined, old });
  };
  // 한 장만 서명하고 끊겨도 남은 장을 이어서 할 수 있게 그대로 7k s3 이다
  const signStage = batchItems.length > 0 ? batchSignStage(batch.data, batchItems.map((item) => turnOf(item.contractId))) : null;
  const myTurn = signStage === 'sign';
  const signIds = view?.kind === 'sign' && sentDraft ? [sentDraft.items[0].contractId] : myTurn ? batchItems.map((item) => item.contractId) : NO_IDS;
  const documents = useQueries({
    queries: signIds.map((id) => ({ queryKey: documentKeys.list(id), queryFn: () => getContractDocuments(id), networkMode: 'always' as const })),
  });

  /** 거둔 묶음인데 요청안이 아직 보냄이라 약속 상세를 새로 읽어야 정하는데 못 읽음 */
  const withdrawnFailed = view?.kind === 'batch' && withdrawn && details.some((query) => query.isError);
  /** 보낸 묶음을 한 번 읽어 봤지만 보여 줄 것이 없음(7k). 묶음 번호를 모르면 약속 상세를 못 읽은 것 */
  const batchFailed = withdrawnFailed || (view?.kind === 'batch' && shownBatch === undefined && (batchId === undefined ? details.some((query) => query.isFetched && query.data === undefined) : batch.isFetched));
  const { refetch: rereadLatest } = latestQuery;
  const retry = useCallback(() => {
    if (!batchFailed && !missingFailed) return void rereadLatest();
    refresh();
    if (batchId !== undefined) void rereadBatch();
  }, [batchFailed, missingFailed, batchId, refresh, rereadBatch, rereadLatest]);

  // 다른 탭이나 화면에 다녀오면 새로 읽는다(처음 열 때는 위 읽기가 이미 돈다)
  const visited = useRef(false);
  /** 화면이 보이기 시작한 시각. 다른 화면에 가 있으면 null */
  const [shownAt, setShownAt] = useState<number | null>(() => Date.now());
  useFocusEffect(
    useCallback(() => {
      if (visited.current) {
        setShownAt(Date.now());
        refresh();
      }
      visited.current = true;
      return () => setShownAt(null);
    }, [refresh]),
  );

  return {
    focused,
    latest,
    view,
    /** 화면에 꼭 필요한 읽기(마지막 실행, 7k 는 묶음, 열린 요청이 안 보일 때 다시 읽기)를 못 읽었고 보여 줄 앞 결과도 없음 */
    failed: (latestQuery.isError && latest === undefined) || batchFailed || missingFailed,
    retrying: latestQuery.isFetching || batch.isFetching,
    retry,
    refresh,
    listOf,
    detailOf: shownDetailOf,
    changeOf: (id: number) => (isHidden(id) ? undefined : changeOf(id)),
    isLate,
    today,
    now,
    sentDraft,
    /** 보낸 묶음, 또는 거절되거나 기한이 지나 끝난 묶음 */
    batch: shownBatch,
    /** 화면이 보이고, 보이기 시작한 뒤에 묶음을 새로 읽었음. 거짓이면 다녀오기 전에 읽은 값이라 그사이 끝났을 수 있다 */
    batchFresh: focused && shownAt !== null && batch.dataUpdatedAt >= shownAt,
    batchId,
    confirmed,
    myTurn,
    /** 묶음에서 내가 할 일(7k 말풍선). 모르면 null */
    signStage,
    /** 묶음의 새 차용증에 내가 서명했는지(7k s3) */
    signedByMe: (id: number): boolean => isSigned(turnOf(id)),
    endedRequestOf,
    /** 서명할 차례인 약속의 문서 목록. 못 읽었으면 undefined */
    documentsOf: (id: number): DocumentList | undefined => documents[signIds.indexOf(id)]?.data,
    /** 거절되거나 기한이 지나 끝난 요청(b7). 변경 이력에서 못 찾았으면 undefined */
    rejection: { ended: ended?.request, until: ended?.reproposeUntil ?? null },
  };
}

export type HelperData = ReturnType<typeof useHelperData>;
