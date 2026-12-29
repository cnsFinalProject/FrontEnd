// 받은 변경 요청 주소(/contract/[id]/change/review)의 갈래, 주인 탁유진(18번), 묶음이 아닌 요청(7b, 7e, 7h)은 진성민(4.6.2, 4.6.5, 4.6.7)
// 볼 요청 = 주소의 requestId(열린 요청이 아니면 변경 이력에서 찾음), 없으면 지금 열린 요청(pendingChange).
// 여러 약속을 함께 바꾸는 요청(batchId 있음)이면 7m, 아니면 빌려준 사람은 첫 제안이 7b, 같은 변경에서 다시 온 제안이 7e, 빌린 사람은 7h. 7m 은 빌려준 사람 화면이라 묶음인데 빌린 사람이면 약속 상세로 보낸다.
// 내가 보낸 요청이면 보낸 쪽 주소(/contract/[id]/change)로 보낸다. 이미 새 일정이 된 요청이면 번호를 붙여 완료 화면(7d)을 연다.
// 약속을 새로 읽은 뒤에만 고른다. 캐시의 옛 요청을 붙잡지 않고, 새로 읽지 못하면 다시 불러오게 한다.
// 볼 요청이 없으면(열린 요청 없음, 이력에도 없는 번호) 회차까지 새로 읽게 하고 약속 상세로 보낸다. 이미 아래에 열려 있으면 거기로 돌아간다(같은 상세가 겹치지 않게).
// 한 번 고르면 그 요청을 붙잡는다. 끝나서 열린 요청에서 사라져도 그 화면이 까닭을 말하고 나간다. 이미 끝난 요청으로 들어와도 같다.

import { useQueryClient } from '@tanstack/react-query';
import { router, useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { changeKeys, refreshAfterChange, useChangeHistory } from '@/api/change';
import { apiError } from '@/api/client';
import { contractKeys, useContract } from '@/api/contract';
import { pickChange } from '@/domain/bundleReceived';
import { DetailFallback } from '@/features/contract/shared/DetailFallback';
import { goHome } from '@/features/contract/shared/hooks/useDetailLinks';
import { useSeenRead } from '@/features/done/shared/hooks/useSeenRead';
import { R7hOfferReceived } from '@/features/change/borrower/R7hOfferReceived/R7hOfferReceived';
import { R7bRespond } from '@/features/change/lender/R7bRespond/R7bRespond';
import { R7eResent } from '@/features/change/lender/R7eResent/R7eResent';
import { R7mBundleReceived } from '@/features/helper/lender/R7mBundleReceived/R7mBundleReceived';
import type { ChangeRequest, Contract } from '@/types';

const TITLE = '일정 바꾸기 요청';
const NOT_FOUND = apiError('CONTRACT_NOT_FOUND', '약속을 찾을 수 없어요.', 404);

type Props = { contractId: number | undefined; requestId: number | undefined };

export function ReceivedChangeRoute({ contractId, requestId }: Props) {
  const client = useQueryClient();
  const focused = useIsFocused();
  const query = useContract(contractId, { networkMode: 'always', refetchOnMount: 'always' });
  // 들어올 때 캐시에 있던 약속은 쓰지 않는다
  const [cachedAt] = useState(query.dataUpdatedAt);
  const detail = query.dataUpdatedAt === cachedAt ? undefined : query.data;
  // 볼 수 없음(403, 404)이 한 번 오면 그 뒤 통신 오류로 끝나도 새로 읽힐 때까지 약속을 감춘다(DoneRoute 와 같음, 진성민 12.28)
  const seenDetail = useSeenRead(query, contractKeys.detail(contractId ?? 0));
  /** 이 주소에서 고른 요청(7m, 7b, 7e, 7h) */
  const [bundle, setBundle] = useState<{ detail: Contract; change: ChangeRequest } | null>(null);
  /** 볼 요청의 번호. 고른 뒤에는 그 요청 */
  const wanted = bundle?.change.changeId ?? requestId;
  // 고른 뒤에도 같이 본다: 7m, 7b 가 끝난 까닭을 찾으려고 읽은 이력이 볼 수 없음이면 약속을 감춘다
  const inHistory = detail !== undefined && wanted !== undefined && detail.pendingChange?.changeId !== wanted;
  /** 다시 온 제안(7e, 7h)은 지난 안과 견주려고 이력을 읽는다. 그 이력이 볼 수 없음이어도 감춘다 */
  const compared = bundle !== null && bundle.change.batchId == null && bundle.change.requestNo > 1;
  const historyOf = inHistory || compared ? contractId : undefined;
  const history = useChangeHistory(historyOf);
  const seenHistory = useSeenRead(history, changeKeys.history(historyOf ?? 0));
  const denied = seenDetail.denied ?? seenHistory.denied;
  const pick = detail
    ? pickChange({ pending: detail.pendingChange, wanted: requestId, history: history.data, reading: history.isFetching })
    : null;
  const picked = pick?.state === 'ready' ? pick.change : null;
  const lender = detail?.myRole === 'LENDER';
  /** 내가 보낸 요청 */
  const sentByMe = picked !== null && picked.requesterRole === detail?.myRole;
  if (bundle === null && detail && picked && !sentByMe && (lender || picked.batchId == null)) setBundle({ detail, change: picked });

  const historyError = pick?.state === 'none' && history.isError ? history.error : null;
  /** 여기서 볼 것이 없음: 빌린 사람이 연 묶음 요청, 못 찾은 요청, 내가 보낸 요청 */
  const misplaced = (picked !== null && !lender && picked.batchId != null) || (pick?.state === 'none' && !historyError) || sentByMe;
  /** 내가 보낸 묶음 아닌 요청이 열려 있거나 새 일정이 됐으면 보낸 쪽 주소로 */
  const openByMe = sentByMe && picked?.batchId == null && picked?.changeId === detail?.pendingChange?.changeId;
  const appliedByMe = sentByMe && picked?.batchId == null && picked?.status === 'APPLIED' ? picked.changeId : null;
  /** 상세로 한 번 보냈는지. 아래 새로 읽기로 이 화면 값도 바뀌어 되풀이되지 않게 */
  const sentAway = useRef(false);
  useEffect(() => {
    if (!focused || bundle !== null || !misplaced || contractId === undefined || sentAway.current) return;
    sentAway.current = true;
    // 새 일정으로 바뀌어 요청이 없는 것일 수 있어 회차도 새로 읽는다
    refreshAfterChange(client, contractId);
    if (openByMe) router.replace({ pathname: '/contract/[id]/change', params: { id: String(contractId) } });
    else if (appliedByMe !== null) router.replace({ pathname: '/contract/[id]/change', params: { id: String(contractId), requestId: String(appliedByMe) } });
    else router.dismissTo({ pathname: '/contract/[id]', params: { id: String(contractId) } });
  }, [appliedByMe, bundle, client, contractId, focused, misplaced, openByMe]);

  if (contractId !== undefined && bundle && !denied) {
    const { change } = bundle;
    const Received = change.batchId != null ? R7mBundleReceived : bundle.detail.myRole === 'BORROWER' ? R7hOfferReceived : change.requestNo > 1 ? R7eResent : R7bRespond;
    return <Received contractId={contractId} detail={bundle.detail} change={change} />;
  }

  const missing = contractId === undefined ? NOT_FOUND : null;
  const error = missing ?? (denied ?? (detail ? historyError : query.error));
  return (
    <DetailFallback
      title={TITLE}
      error={error}
      retrying={query.isFetching || history.isFetching}
      onBack={() => (router.canGoBack() ? router.back() : goHome())}
      onRetry={() => void (seenDetail.denied === null && (historyError || seenHistory.denied) ? history.refetch() : query.refetch())}
    />
  );
}
