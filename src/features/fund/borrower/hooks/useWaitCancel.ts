// F4i 송금 전 취소: 요청, 거두기, 상대 요청에 답하기(API-CTR-24~27)와 그 결말 알림, 주인 진성민(4.4.7)
// 약속 상태는 다시 읽은 상세(API-CTR-02)로만 안다. 상세에는 끝난 취소 요청의 결과가 없어, 두 알림은 이 화면이 본 것으로 고른다.
//   - 거절됨(a5): 이 화면이 본 내 요청이 닫혔고, 약속은 그대로이고, 내가 거두지 않았다. 거두기의 답을 잃었으면 거절됐다고 하지 않는다.
//   - 먼저 도착함(a6): 돈이 도착했는데, 취소 요청이나 동의가 그 송금에 막혔거나 거절된 것을 아직 못 봤다. 거두거나 거절한 사람은 취소를 바라지 않으므로 띄우지 않는다.
// 열린 취소 요청이 있으면 서버가 송금을 막으므로(API-CTR-23), 송금이 시작됐으면 그 요청은 이미 닫혔다. 그래서 거두기와 거절의 답을 잃었으면 못 했다고 하지 않는다.

import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { contractKeys } from '@/api/contract';
import { type CancelAction, cancelRefused, useCancelAction, useCancelSending, useFundUnread, withdrawTried } from '@/api/fund';
import { useAliveRef } from '@/lib/useAliveRef';
import { useSingleFlight } from '@/lib/useSingleFlight';
import type { Contract } from '@/types';
import { toast } from '@/ui/toast';

import { cancelFailTitle, cancelLanded } from '../../shared/hooks/cancelResult';
import { type FundStage, fundStage } from '../../shared/hooks/fundStage';

type Input = { contractId: number; detail: Contract; stage: FundStage; updatedAt: number };

export function useWaitCancel({ contractId, detail, stage, updatedAt }: Input) {
  const queryClient = useQueryClient();
  const once = useSingleFlight();
  const alive = useAliveRef();
  const sending = useCancelSending(contractId);
  const unread = useFundUnread(contractId, updatedAt);

  /** 이 화면이 열린 것을 본 내 취소 요청 번호 */
  const [asked, setAsked] = useState<number | null>(null);
  const [rejected, setRejected] = useState(false);
  /** 거절된 그 요청을 거두려 했음. 취소를 바라지 않으니 a6 은 띄우지 않는다 */
  const [regretted, setRegretted] = useState(false);
  /** 취소 요청이나 동의가 그사이 시작된 송금에 막힘 */
  const [blocked, setBlocked] = useState(false);
  /** 취소 요청이나 동의가 실패했는데 약속을 못 읽음. 그때 남은 상세를 받은 시각. 다음에 읽은 상태로 막혔는지 정한다 */
  const [unsure, setUnsure] = useState<number | null>(null);
  const [lastStage, setLastStage] = useState(stage);

  const open = stage === 'cancelAsked' ? (detail.pendingCancel?.requestId ?? null) : null;
  if (open !== null && open !== asked) {
    setAsked(open);
    setRejected(false);
  } else if (asked !== null && open === null && !sending && !unread) {
    setAsked(null);
    const tried = withdrawTried(queryClient, contractId, asked);
    if (stage !== 'cancelled' && tried !== 'maybe') setRejected(true);
    setRegretted(tried !== 'none');
  }
  if (lastStage !== stage) {
    setLastStage(stage);
    // 막았던 송금이 실패해 되돌아왔다(그사이 새 취소 요청이 와 있을 수도 있다). 다음 송금이 도착했을 때 옛 일을 알리지 않는다
    if (stage !== 'sending' && stage !== 'sent') setBlocked(false);
  }
  if (unsure !== null && updatedAt !== unsure) {
    setUnsure(null);
    if (stage === 'sending' || stage === 'sent') setBlocked(true);
  }

  const cancel = useCancelAction(contractId, (error, action) => {
    if (!alive.current) return;
    const state = queryClient.getQueryState<Contract>(contractKeys.detail(contractId));
    const { code, message } = (error ?? {}) as { code?: unknown; message?: unknown };
    const wantsCancel = action.kind === 'request' || action.kind === 'accept';
    // 못 읽었으면 「불러오지 못했어요」가 뜬다
    if (!state?.data || state.status === 'error') {
      if (wantsCancel) setUnsure(state?.dataUpdatedAt ?? 0);
      return;
    }
    // 바란 대로 됐거나 취소됐으면 화면이 스스로 말한다
    if (state.data.status === 'CANCELLED' || cancelLanded(action, state.data, code)) return;
    const now = fundStage(state.data);
    if (now === 'sending' || now === 'sent') {
      if (wantsCancel) setBlocked(true);
      else if (!cancelRefused(error)) return;
    }
    if (now === 'sent') return;
    toast(cancelFailTitle(action), { sub: typeof message === 'string' && message ? message : '잠시 뒤에 다시 해 주세요' });
  });

  const act = (action: CancelAction, onEnd: () => void) =>
    once((done) =>
      cancel.mutate(action, {
        onSettled: () => {
          done();
          onEnd();
        },
      }),
    );

  return {
    act,
    sending,
    unread,
    /** a5 */
    rejected: rejected && (stage === 'ready' || stage === 'cancelReceived'),
    /** a6. blocked = 돈이 먼저 옴, rejected = 상대가 거절하고 보냄 */
    tooLate: stage !== 'sent' ? null : blocked ? ('blocked' as const) : rejected && !regretted ? ('rejected' as const) : null,
    clearNotice: () => {
      setRejected(false);
      setBlocked(false);
    },
  };
}
