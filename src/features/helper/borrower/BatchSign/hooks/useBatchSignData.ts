// 묶음 서명 화면(/change-batch/[batchId]/sign)이 읽는 값. 주인 탁유진(27번)
// 묶음(API-CTR-37)에서 약속 목록, 상대 서명, 서명 기한을, 약속 상세(API-CTR-02)에서 내 서명을, 문서 목록(API-DOC-02)에서 새 차용증의 번호와 판을 읽는다.
// 화면을 연 뒤에 새로 읽은 값으로만 시작한다. 열려 있고 화면이 보이는 동안 5초마다 다시 읽고(실시간 소식이 끊길 때 대비, 7k 와 같음), 서명을 보내는 동안은 쉰다.
// 볼 수 없음(403, 404)이 오면 감추고, 그 뒤 다시 읽기가 다른 오류로 끝나도 새로 읽힐 때까지 그대로 둔다(useSeenRead). 묶음이 끝난 뒤의 상세 오류는 보지 않는다.
// 묶음이 끝나면 상세에서 요청이 사라지므로, 마지막으로 그린 장들을 그대로 둔다(버튼은 stage 로 끈다).

import { skipToken, useIsMutating, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect, useIsFocused } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';

import { changeKeys, getChangeBatch } from '@/api/change';
import { apiError, isApiError } from '@/api/client';
import { contractKeys, getContract } from '@/api/contract';
import { documentKeys, getContractDocuments } from '@/api/document';
import { signKeys } from '@/api/sign';
import { paperOf, paperVersionOf, type NewPaper, type ReceivedView } from '@/domain/bundleReceived';
import { batchSignStage, isSigned, paperTurn, readyToSign, viewOfTurn, type PaperTurn } from '@/domain/bundleSign';
import type { SavedPaper } from '@/domain/changeSigned';
import { peerCall } from '@/domain/contractDetail';
import { CONFIRMING_POLL_MS } from '@/features/contract/shared/hooks/detailPoll';
import { useSeenRead, useSeenReads } from '@/features/done/shared/hooks/useSeenRead';
import type { ChangeBatch, ChangeRequest, Contract } from '@/types';

import { savedPaperOf } from '../../../shared/hooks/savedPaper';
import { isReadBefore, useReadyAt } from '../../hooks/useReadyAt';

/** 새 차용증 한 장 */
export type BatchPaper = {
  contractId: number;
  /** 「박도윤」, 「도윤님」 */
  peerName: string;
  call: string;
  detail: Contract | undefined;
  change: ChangeRequest | null;
  paper: NewPaper | null;
  version: number | null;
  turn: PaperTurn | null;
};

const NO_IDS: readonly number[] = [];
const NOT_MINE = apiError('NOT_PARTY', '약속을 맺은 두 사람만 볼 수 있어요.', 403);
/** 없는 묶음(404 BATCH_NOT_FOUND)은 없는 약속과 같은 「볼 수 없어요」로 보인다 */
export const NO_BATCH = { name: 'ApiError', ...apiError('CONTRACT_NOT_FOUND', '약속을 찾을 수 없어요.', 404) };
export const batchError = (error: Error | null): Error | null => (isApiError(error) && error.code === 'BATCH_NOT_FOUND' ? NO_BATCH : error);
/** 장 목록이 달라졌는지 견주는 글 */
const keyOf = (papers: readonly BatchPaper[]) => papers.map((one) => [one.contractId, one.turn, one.version, one.paper?.docNo, one.paper?.replaces, one.change?.changeId].join('|')).join(',');

export type BatchSignData = ReturnType<typeof useBatchSignData>;

export function useBatchSignData(batchId: number) {
  const client = useQueryClient();
  const focused = useIsFocused();
  const [openedAt] = useState(() => Date.now());
  /** 서명을 보내는 중. 이 화면은 한 장씩 보내므로 어느 약속이든 하나라도 있으면 쉰다 */
  const sending = useIsMutating({ mutationKey: [...signKeys.all, 'request'] }) > 0;
  const batchQuery = useQuery({
    queryKey: changeKeys.batch(batchId),
    queryFn: () => getChangeBatch(batchId),
    networkMode: 'always',
    refetchOnMount: 'always',
    refetchInterval: (query) => (focused && !sending && query.state.data?.status === 'OPEN' ? CONFIRMING_POLL_MS : false),
  });
  const batch = batchQuery.data;
  const ids = useMemo(() => batch?.items.map((item) => item.contractId) ?? NO_IDS, [batch]);
  const polling = focused && !sending && batch?.status === 'OPEN';
  const details = useQueries({
    queries: ids.map((id) => ({
      queryKey: contractKeys.detail(id),
      queryFn: () => getContract(id),
      networkMode: 'always' as const,
      refetchOnMount: 'always' as const,
      refetchInterval: polling ? CONFIRMING_POLL_MS : (false as const),
    })),
  });
  const accepted = batch?.status === 'OPEN' && batch.items.every((item) => item.status === 'ACCEPTED' || item.status === 'APPLIED');
  const documents = useQueries({
    queries: ids.map((id) => ({ queryKey: documentKeys.list(id), queryFn: () => getContractDocuments(id), networkMode: 'always' as const, enabled: accepted })),
  });
  const unreadMarks = useQueries({ queries: ids.map((id) => ({ queryKey: signKeys.unread(id), queryFn: skipToken })) });
  /** 서버가 이미 서명했다고 답한 판. 상세가 늦어도 서명한 것으로 본다 */
  const saved = useQueries({ queries: ids.map((id) => ({ queryKey: signKeys.saved(id), queryFn: skipToken, staleTime: Infinity })) });
  const readyAt = useReadyAt(batchId, batch, batchQuery.dataUpdatedAt);

  const batchFresh = batchQuery.dataUpdatedAt >= openedAt && batch !== undefined;
  const detailsFresh = details.length > 0 && details.every((query) => query.data !== undefined && query.dataUpdatedAt >= openedAt);
  // 한 번 그린 뒤에는 다시 읽는 동안 불러오는 중으로 돌아가지 않는다
  const [loaded, setLoaded] = useState(false);
  if (!loaded && batchFresh && (batch.status === 'OPEN' ? detailsFresh : details.every((query) => query.isFetched))) setLoaded(true);

  const live: BatchPaper[] = (batch?.items ?? []).map((item, index) => {
    const detail = details[index]?.data;
    const change = detail?.pendingChange?.batchId === batchId ? detail.pendingChange : null;
    const paper = change?.status === 'ACCEPTED' ? paperOf(documents[index]?.data, change.changeId, undefined) : null;
    const version = change?.status === 'ACCEPTED' ? paperVersionOf(paper, detail?.document) : null;
    const seen = { saved: saved[index]?.data as SavedPaper | undefined, old: readyAt !== null && (details[index]?.dataUpdatedAt ?? 0) <= readyAt };
    return { contractId: item.contractId, peerName: item.lenderName, call: peerCall(item.lenderName), detail, change, paper, version, turn: paperTurn(batch, batchId, detail, version, seen) };
  });
  const stage = batchSignStage(batch, live.map((one) => one.turn));
  const over = stage === 'ended' || stage === 'applied';
  /** 묶음이 끝났거나 다 바뀌었거나 아직 모름. 더 누를 수 없고, 마지막으로 그린 장들을 둔다 */
  const closed = stage === null || over;
  const [kept, setKept] = useState<{ key: string; papers: BatchPaper[] } | null>(null);
  const liveKey = keyOf(live);
  if (!closed && kept?.key !== liveKey) setKept({ key: liveKey, papers: live });
  const papers = closed ? (kept?.papers ?? live) : live;

  const readFailed = !loaded && (batchQuery.isError || (batch?.status === 'OPEN' && details.some((query) => query.isError)));
  const { denied: batchDenied } = useSeenRead({ data: batch, error: batchError(batchQuery.error), dataUpdatedAt: batchQuery.dataUpdatedAt }, changeKeys.batch(batchId));
  const detailsDenied = useSeenReads(ids.map((id, index) => ({ query: details[index], queryKey: contractKeys.detail(id) })));
  const lender = details.some((query) => query.data?.myRole === 'LENDER');
  const error: unknown =
    batchDenied ??
    // 아직 모름(null)이면 끝난 것이 아니므로 상세의 거부를 그대로 본다
    (over && loaded ? null : detailsDenied.find((denied) => denied !== null)) ??
    (lender ? NOT_MINE : readFailed ? (batchQuery.error ?? details.find((query) => query.isError)?.error) : null);

  const { refetch: rereadBatch } = batchQuery;
  // 묶음이 바뀔 때마다 새 함수가 되면 아래 「돌아오면 한 번」이 그때마다 다시 읽으므로, 약속 목록은 부를 때 저장소에서 꺼낸다
  const idsNow = useCallback(() => client.getQueryData<ChangeBatch>(changeKeys.batch(batchId))?.items.map((item) => item.contractId) ?? NO_IDS, [batchId, client]);
  const reread = useCallback(() => {
    void rereadBatch();
    for (const id of idsNow()) void client.refetchQueries({ queryKey: contractKeys.detail(id), exact: true });
  }, [client, idsNow, rereadBatch]);
  const rereadPapers = useCallback(() => {
    reread();
    for (const id of idsNow()) void client.refetchQueries({ queryKey: documentKeys.list(id), exact: true });
  }, [client, idsNow, reread]);
  // 다른 화면에서 돌아오면 한 번 새로 읽는다
  const visited = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (visited.current) reread();
      visited.current = true;
    }, [reread]),
  );

  return {
    batchId,
    batch,
    papers,
    /** 아직 서명하지 않은 장 */
    left: papers.filter((one) => !isSigned(one.turn)),
    stage,
    closed,
    /** 이 화면에서 열린 묶음을 본 적이 있음. 보는 동안 끝난 것만 까닭을 먼저 말한다 */
    watched: kept !== null,
    loaded,
    /** 볼 수 없거나 처음부터 읽지 못함 */
    error,
    sending,
    /** 서명을 보낸 뒤 약속을 다시 읽지 못함. 새 값을 받으면 풀린다 */
    unread: unreadMarks.some((mark, index) => typeof mark.data === 'number' && (details[index]?.dataUpdatedAt ?? 0) <= mark.data),
    reading: batchQuery.isFetching || details.some((query) => query.isFetching),
    reread,
    rereadBatch,
    /** 판 번호를 모를 때 다시 읽기 */
    rereadPapers,
    papersReading: documents.some((query) => query.isFetching),
    /** 보내기 직전과 서명이 실패한 뒤 저장소의 가장 새 값으로 그 약속의 차례를 다시 고른다. 모르면 null */
    fresh: (contractId: number): ReceivedView | null => {
      const now = client.getQueryData<ChangeBatch>(changeKeys.batch(batchId));
      const since = readyToSign(now) ? (readyAt ?? client.getQueryState(changeKeys.batch(batchId))?.dataUpdatedAt ?? 0) : null;
      const version = papers.find((one) => one.contractId === contractId)?.version ?? null;
      const seen = { saved: savedPaperOf(client, contractId), old: isReadBefore(client, contractId, since) };
      return viewOfTurn(paperTurn(now, batchId, client.getQueryData<Contract>(contractKeys.detail(contractId)), version, seen));
    },
  };
}
