// 일정 바꾸기 주소(/contract/[id]/change)의 갈래, 주인 진성민(4.6.1, 4.6.3, 4.6.4, 4.6.6, 4.6.14)
// 빌린 사람: 내가 보낸 요청이 열려 있으면 답 기다림과 서명(R7aWaiting), 마지막 요청이 거절됐고 다시 제안할 수 있으면 거절 결과(R7cRejected), 그 밖에는 고치기(R7aSendRequest).
// 여러 약속을 묶어 보낸 요청이면 도우미(7k)로, 갚는 중이 아니면 약속 상세로 보낸다.
// 빌려준 사람: 바꿔 주기(R7fOffer), 보낸 뒤에는 7p(R7pLenderChange, 거절 결과는 R7pRejected). 고르는 규칙은 같다.
// 주소의 requestId 가 새 일정이 된 내 요청이면 두 역할 모두 변경 완료(7d).
// 약속, 회차, 이력을 새로 읽은 뒤에만 고른다. 한 번 고른 화면은 서버 값이 바뀌어도 저절로 갈아 끼우지 않고, 그 화면이 까닭을 말하고 부른다.

import { useQueryClient } from '@tanstack/react-query';
import { router, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { changeKeys, refreshAfterChange, useChangeHistory } from '@/api/change';
import { apiError } from '@/api/client';
import { contractKeys, useContract, useInstallments } from '@/api/contract';
import { openSchedule, rejectedResult, type RejectedResult } from '@/domain/changeRequest';
import { peerCall } from '@/domain/contractDetail';
import { CONFIRMING_POLL_MS } from '@/features/contract/shared/hooks/detailPoll';
import { DetailFallback } from '@/features/contract/shared/DetailFallback';
import { goHome } from '@/features/contract/shared/hooks/useDetailLinks';
import { useSeenRead } from '@/features/done/shared/hooks/useSeenRead';
import { useNavigateOnce } from '@/lib/useNavigateOnce';
import type { ChangeRequest, ChangeType, Contract } from '@/types';

import { R7fOffer } from '../lender/R7fOffer';
import { R7pLenderChange } from '../lender/R7pLenderChange/R7pLenderChange';
import { R7pRejected } from '../lender/R7pLenderChange/R7pRejected';
import { SEND_TITLE } from '../shared/parts/ChangeParts';
import { R7dChanged } from '../shared/R7dChanged';
import { R7aSendRequest } from './R7aSendRequest/R7aSendRequest';
import { R7aWaiting } from './R7aSendRequest/R7aWaiting';
import { R7cRejected } from './R7cRejected';

const NOT_FOUND = apiError('CONTRACT_NOT_FOUND', '약속을 찾을 수 없어요.', 404);

type Props = {
  contractId: number | undefined;
  /** 주소 값 type. 없거나 모르는 값이면 회차 나누기 */
  type: ChangeType;
  /** 거절된 요청을 바로 볼 때(끝난 변경이어도 이유를 보인다) */
  requestId: number | undefined;
};

type Shown = { kind: 'compose'; from: ChangeRequest | null } | { kind: 'waiting'; detail: Contract; change: ChangeRequest } | { kind: 'rejected'; result: RejectedResult } | { kind: 'done'; change: ChangeRequest };

export function SendChangeRoute({ contractId, type, requestId }: Props) {
  const client = useQueryClient();
  const focused = useIsFocused();
  const go = useNavigateOnce();
  const query = useContract(contractId, { networkMode: 'always', refetchOnMount: 'always' });
  const list = useInstallments(contractId, {
    networkMode: 'always',
    refetchOnMount: 'always',
    // 결과를 기다리는 갚기가 있으면 보낼 수 없어, 결과가 나올 때까지 다시 읽어 잠금을 푼다(받은 제안 RespondChange 와 같음)
    refetchInterval: (query) => (focused && query.state.data?.pendingRepayment ? CONFIRMING_POLL_MS : false),
  });
  const history = useChangeHistory(contractId);
  // 볼 수 없음(403, 404)이 한 번 오면 그 뒤 통신 오류로 끝나도 새로 읽힐 때까지 약속을 감춘다(FundRoute, F4n 과 같음)
  const seenDetail = useSeenRead(query, contractKeys.detail(contractId ?? 0));
  const seenList = useSeenRead(list, contractKeys.installments(contractId ?? 0));
  const seenHistory = useSeenRead(history, changeKeys.history(contractId ?? 0));
  const denied = seenDetail.denied ?? seenList.denied ?? seenHistory.denied;
  const [shown, setShown] = useState<Shown | null>(null);
  // 들어올 때 캐시에 있던 값으로는 고르지 않는다. 고른 뒤에는 다시 읽기가 실패해도 고치던 화면을 닫지 않는다
  const read = ({ isFetchedAfterMount, isError }: { isFetchedAfterMount: boolean; isError: boolean }) => isFetchedAfterMount && !isError;
  const detail = shown !== null || read(query) ? query.data : undefined;

  const pending = detail?.pendingChange ?? null;
  const lender = detail?.myRole === 'LENDER';
  const mine = pending !== null && pending.requesterRole === detail?.myRole;
  const historyRead = read(history) && history.data !== undefined;
  const ready = detail !== undefined && read(list) && list.data !== undefined && historyRead;
  /** 주소로 온 번호가 지금 열린 요청이 아니면 이력에서 먼저 찾는다. 새 요청이 열려 있거나 다 갚은 약속이어도 같다 */
  const past = requestId !== undefined && requestId !== pending?.changeId;
  /** 주소로 온 번호가 이미 새 일정이 된 내 요청 */
  const applied = past && detail && historyRead ? (history.data?.groups.flatMap(({ requests }) => requests).find((one) => one.changeId === requestId && one.status === 'APPLIED' && one.batchId === null && one.requesterRole === detail.myRole) ?? null) : null;
  /** 그 번호를 이력에서 찾기 전이라 아직 고르지 않음 */
  const looking = past && !historyRead;
  /** 여기서 볼 것이 없음 */
  const away =
    shown !== null || !detail || looking || applied
      ? null
      : mine && pending.batchId !== null
        ? 'helper'
        : detail.status !== 'REPAYING' || (ready && !pending && openSchedule(list.data?.installments ?? []).length === 0)
          ? 'detail'
          : null;
  if (shown === null && detail && !looking && away === null) {
    if (applied) setShown({ kind: 'done', change: applied });
    else if (mine) setShown({ kind: 'waiting', detail, change: pending });
    else if (ready) {
      const result = pending ? null : rejectedResult(history.data, detail.myRole, requestId);
      setShown(result ? { kind: 'rejected', result } : { kind: 'compose', from: null });
    }
  }

  const leave = useCallback(() => {
    if (contractId === undefined) return;
    // 새 일정으로 바뀌었거나 요청이 끝난 것일 수 있어 회차도 새로 읽는다
    refreshAfterChange(client, contractId);
    go(() => router.dismissTo({ pathname: '/contract/[id]', params: { id: String(contractId) } }));
  }, [client, contractId, go]);
  const toHelper = useCallback(() => go(() => router.replace({ pathname: '/(tabs)/helper', params: { contractId: String(contractId) } })), [contractId, go]);
  const back = useCallback(() => (router.canGoBack() ? router.back() : goHome()), []);
  const sentAway = useRef(false);
  useEffect(() => {
    if (!focused || away === null || sentAway.current) return;
    sentAway.current = true;
    if (away === 'helper') toHelper();
    else leave();
  }, [away, focused, leave, toHelper]);

  const onSent = useCallback(
    (change: ChangeRequest) => {
      if (change.batchId !== null) return toHelper();
      if (detail) setShown({ kind: 'waiting', detail, change });
    },
    [detail, toHelper],
  );
  const onRevise = useCallback(({ change }: RejectedResult) => setShown({ kind: 'compose', from: change }), []);
  const onRejected = useCallback((result: RejectedResult) => setShown({ kind: 'rejected', result }), []);

  if (contractId === undefined || !detail || shown === null || denied || ((shown.kind === 'compose' || shown.kind === 'rejected') && !list.data)) {
    const error = contractId === undefined ? NOT_FOUND : away ? null : (denied ?? query.error ?? list.error ?? history.error);
    const reading = query.isFetching || list.isFetching || history.isFetching;
    return (
      <DetailFallback
        title={SEND_TITLE}
        error={error}
        retrying={reading}
        onBack={back}
        onRetry={() => {
          void query.refetch();
          void list.refetch();
          void history.refetch();
        }}
      />
    );
  }

  if (shown.kind === 'done') return <R7dChanged contractId={contractId} detail={detail} change={shown.change} onBack={back} />;
  if (shown.kind === 'waiting' && lender) return <R7pLenderChange key={shown.change.changeId} contractId={contractId} detail={shown.detail} change={shown.change} onRevise={onRevise} onLeave={leave} onBack={back} />;
  if (shown.kind === 'waiting') return <R7aWaiting key={shown.change.changeId} contractId={contractId} detail={shown.detail} change={shown.change} onRejected={onRejected} onLeave={leave} onBack={back} />;
  if (!list.data) return null;
  if (shown.kind === 'rejected') {
    // 보는 사이 이력을 다시 읽어 변경이 끝났으면 그 결과로 바꿔 보인다
    const result = rejectedResult(history.data, detail.myRole, shown.result.change.changeId) ?? shown.result;
    if (lender) return <R7pRejected contractId={contractId} detail={detail} list={list.data} result={result} onRevise={onRevise} onLeave={leave} onBack={back} />;
    return <R7cRejected contractId={contractId} detail={detail} list={list.data} result={result} onRevise={() => onRevise(result)} onLeave={leave} onBack={back} />;
  }
  const { from } = shown;
  const compose = {
    contractId,
    detail,
    readAt: query.dataUpdatedAt,
    list: list.data,
    history: history.data,
    type,
    onLeave: leave,
    onReread: () => {
      void query.refetch();
      void list.refetch();
    },
    rereading: query.isFetching,
    from,
    // 거절 결과에서 고치러 왔으면 그 화면으로
    onBack: from ? () => setShown({ kind: 'rejected', result: rejectedResult(history.data, detail.myRole, from.changeId) ?? { change: from, reproposeUntil: null, state: 'open' } }) : back,
  };
  if (lender) return <R7fOffer {...compose} call={peerCall(detail.peer?.name)} onSeeSent={onSent} />;
  return <R7aSendRequest {...compose} onSent={onSent} />;
}
