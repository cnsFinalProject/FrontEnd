// 일정 바꾸기 주소(/contract/[id]/change)의 갈래, 주인 진성민(4.6.1, 4.6.3)
// 빌린 사람: 내가 보낸 요청이 열려 있으면 답 기다림과 서명(R7aWaiting), 마지막 요청이 거절됐고 다시 제안할 수 있으면 거절 결과(R7cRejected), 그 밖에는 고치기(R7aSendRequest).
// 여러 약속을 묶어 보낸 요청이면 도우미(7k)로, 갚는 중이 아니면 약속 상세로 보낸다. 빌려준 사람의 7f 는 아직 자리 표시(4.6.x).
// 약속, 회차, 이력을 새로 읽은 뒤에만 고른다. 한 번 고른 화면은 서버 값이 바뀌어도 저절로 갈아 끼우지 않고, 그 화면이 까닭을 말하고 부른다.

import { useQueryClient } from '@tanstack/react-query';
import { router, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { changeKeys, refreshAfterChange, useChangeHistory } from '@/api/change';
import { apiError } from '@/api/client';
import { contractKeys, useContract, useInstallments } from '@/api/contract';
import { ScreenPlaceholder } from '@/dev/ScreenPlaceholder';
import { openSchedule, rejectedResult, type RejectedResult } from '@/domain/changeRequest';
import { DetailFallback } from '@/features/contract/shared/DetailFallback';
import { goHome } from '@/features/contract/shared/hooks/useDetailLinks';
import { useSeenRead } from '@/features/done/shared/hooks/useSeenRead';
import { useNavigateOnce } from '@/lib/useNavigateOnce';
import type { ChangeRequest, ChangeType, Contract } from '@/types';

import { SEND_TITLE } from '../shared/parts/ChangeParts';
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

type Shown = { kind: 'compose'; from: ChangeRequest | null } | { kind: 'waiting'; detail: Contract; change: ChangeRequest } | { kind: 'rejected'; result: RejectedResult };

export function SendChangeRoute({ contractId, type, requestId }: Props) {
  const client = useQueryClient();
  const focused = useIsFocused();
  const go = useNavigateOnce();
  const query = useContract(contractId, { networkMode: 'always', refetchOnMount: 'always' });
  const list = useInstallments(contractId, { networkMode: 'always', refetchOnMount: 'always' });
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
  const borrower = detail?.myRole === 'BORROWER';
  const mine = pending !== null && pending.requesterRole === detail?.myRole;
  const ready = detail !== undefined && read(list) && list.data !== undefined && read(history) && history.data !== undefined;
  /** 여기서 볼 것이 없음 */
  const away =
    shown !== null || !detail || !borrower
      ? null
      : mine && pending.batchId !== null
        ? 'helper'
        : detail.status !== 'REPAYING' || (ready && !pending && openSchedule(list.data?.installments ?? []).length === 0)
          ? 'detail'
          : null;
  if (shown === null && detail && borrower && away === null) {
    if (mine) setShown({ kind: 'waiting', detail, change: pending });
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
  const onRejected = useCallback((result: RejectedResult) => setShown({ kind: 'rejected', result }), []);

  const lender = detail?.myRole === 'LENDER';
  // TODO: 7f 빌려준 사람이 먼저 바꾸자고 하기(진성민)
  if (lender && !denied) return <ScreenPlaceholder title="7f 조건 바꿔 주기 요청" owner="진성민" />;

  if (contractId === undefined || !detail || shown === null || denied || (shown.kind !== 'waiting' && !list.data)) {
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

  if (shown.kind === 'waiting') return <R7aWaiting key={shown.change.changeId} contractId={contractId} detail={shown.detail} change={shown.change} onRejected={onRejected} onLeave={leave} onBack={back} />;
  if (!list.data) return null;
  if (shown.kind === 'rejected') {
    // 보는 사이 이력을 다시 읽어 변경이 끝났으면 그 결과로 바꿔 보인다
    const result = rejectedResult(history.data, detail.myRole, shown.result.change.changeId) ?? shown.result;
    return <R7cRejected contractId={contractId} detail={detail} list={list.data} result={result} onRevise={() => setShown({ kind: 'compose', from: result.change })} onLeave={leave} onBack={back} />;
  }
  const { from } = shown;
  return (
    <R7aSendRequest
      contractId={contractId}
      detail={detail}
      readAt={query.dataUpdatedAt}
      list={list.data}
      history={history.data}
      type={type}
      from={from}
      onSent={onSent}
      onLeave={leave}
      // 거절 결과에서 고치러 왔으면 그 화면으로
      onBack={from ? () => setShown({ kind: 'rejected', result: rejectedResult(history.data, detail.myRole, from.changeId) ?? { change: from, reproposeUntil: null, state: 'open' } }) : back}
      onReread={() => {
        void query.refetch();
        void list.refetch();
      }}
      rereading={query.isFetching}
    />
  );
}
