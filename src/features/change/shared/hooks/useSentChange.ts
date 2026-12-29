// 내가 보낸 변경 요청을 보낸 뒤의 읽기, 거두기, 서명 차례, 알림창(7a s3 와 s4, 7p). 두 역할의 규칙이 같아 같이 쓰고 글만 역할로 고른다. 주인 진성민(4.6.1, 4.6.14)
// 상태는 서버 값으로만 고른다. 읽기, 서명, 끝난 까닭 찾기는 받은 쪽(7m)의 훅을 그대로 쓴다(useReceivedData, useChangeSign): 보는 동안 5초마다 약속을 읽는다.
// 수락한 상대가 먼저 서명해야 내 차례다. 상대가 수락만 했으면 아직 기다림이고, 이때는 거둘 수 없다(API-CTR-30 은 답 기다림에서만).
// 거절은 두 화면이 다르게 보이므로 결과(result)만 돌려준다.

import { useQueryClient } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { changeKeys, useChangeHistory, useChangeSend } from '@/api/change';
import { contractKeys, useInstallments } from '@/api/contract';
import { useMyName } from '@/api/sign';
import { balanceChangedCopy, type ReceivedDialog } from '@/domain/bundleReceived';
import { endedSingleCopy, noAnswerCopy, rejectedResult, sentRepayingCopy, signExpiredCopy, withdrawCopy, withdrawFailure, withdrawUnsureCopy } from '@/domain/changeRequest';
import { peerCall } from '@/domain/contractDetail';
import { toastConnectError } from '@/features/connect/shared/connectErrors';
import { goHome } from '@/features/contract/shared/hooks/useDetailLinks';
import { useChangeSign } from '@/features/helper/lender/R7mBundleReceived/hooks/useChangeSign';
import { useReceivedData } from '@/features/helper/lender/R7mBundleReceived/hooks/useReceivedData';
import { useAliveRef } from '@/lib/useAliveRef';
import { useNavigateOnce } from '@/lib/useNavigateOnce';
import { useSingleFlight } from '@/lib/useSingleFlight';
import type { ChangeRequest, Contract } from '@/types';
import { toast } from '@/ui/toast';

import { unreadSpec, type DialogSpec } from '../parts/ChangeParts';
import { signSpec } from '../parts/signDialogs';

type Args = {
  contractId: number;
  /** 이 화면을 고를 때 읽은 약속과 요청. 뒤에는 스스로 다시 읽는다 */
  first: Contract;
  opened: ChangeRequest;
  /** 약속 상세로 */
  onLeave: () => void;
};

export function useSentChange({ contractId, first, opened, onLeave }: Args) {
  const client = useQueryClient();
  const alive = useAliveRef();
  const focused = useIsFocused();
  const go = useNavigateOnce();
  const single = useSingleFlight();
  const data = useReceivedData(contractId, first, opened);
  const { change, detail, view, call, paperVersion } = data;
  const lender = detail.myRole === 'LENDER';
  const list = useInstallments(contractId, { networkMode: 'always' });
  const history = useChangeHistory(view === 'rejected' ? contractId : undefined);
  const myName = useMyName(detail.myRole);
  const [asking, setAsking] = useState<'withdraw' | 'unsure' | null>(null);
  const [opening, setOpening] = useState<ReceivedDialog | null>(null);
  const sign = useChangeSign(data, setOpening);

  // 상대가 새 판에 서명했거나 서버가 내 차례라고 하면 서명
  const peerSignedAt = detail.document?.version === paperVersion ? (detail.document?.signatures.find(({ role }) => role !== detail.myRole)?.signedAt ?? null) : null;
  /** 두 사람이 다 서명했는데 서버가 아직 수락됨으로 줌. 새 일정으로 바뀌기를 기다린다. 내 서명은 상대가 먼저 서명해야 저장되므로(명세 INVALID_STATE, 옛 이름 SIGN_ORDER), 저장된 것을 알면 상세가 옛 판이어도 두 사람 모두 서명한 것이다 */
  const bothSigned = view === 'signed' && (peerSignedAt !== null || data.savedHere);
  const myTurn = view === 'sign' && (peerSignedAt !== null || detail.myAction === 'SIGN_CHANGE');
  /** 이 화면에서 기다리는 모습을 본 적이 있는지. 있으면 띠를 눌러야 서명으로 간다 */
  const [waited, setWaited] = useState(false);
  // 상세의 문서가 아직 옛 판이면 상대 서명을 기다리는 동안도 view 가 signed 다(domain/changeSigned)
  if (!waited && (view === 'respond' || ((view === 'sign' || view === 'signed') && !myTurn && !bothSigned))) setWaited(true);
  const [toSign, setToSign] = useState(false);
  const signing = data.section === 'sign' && (toSign || !waited);

  const withdraw = useChangeSend(contractId, {
    onDone: () => undefined,
    onFailed: (_kind, error) => {
      if (!alive.current) return;
      const fresh = client.getQueryData<Contract>(contractKeys.detail(contractId))?.pendingChange;
      const notRead = client.getQueryData<number | null>(changeKeys.answerUnread(contractId)) != null;
      const next = withdrawFailure(error, fresh?.changeId === change.changeId && fresh.status === 'PENDING', notRead);
      setAsking(next === 'unsure' ? 'unsure' : null);
      if (next === 'other') toastConnectError(error);
      if (next === 'moved' && fresh?.changeId === change.changeId) toast(`${call}이 먼저 답했어요`, { sub: '요청을 거둘 수 없어요' });
    },
  });

  // 더 볼 것이 없는 요청: 거둠, 어디서도 못 찾음. 새 일정으로 바뀌었으면 7d 를 그린다
  const withdrawn = view === 'ended' && change.status === 'WITHDRAWN';
  const over = (withdrawn || data.missing) && !data.sending;
  const left = useRef(false);
  useEffect(() => {
    if (!focused || !over || left.current) return;
    left.current = true;
    if (withdrawn) toast('요청을 거뒀어요', { sub: '지금 일정 그대로예요' });
    onLeave();
  }, [focused, onLeave, over, withdrawn]);

  const home = () => go(goHome);
  const close = () => setAsking(null);
  const toDetail = { primary: { label: '약속 보기', onPress: onLeave }, onClose: onLeave };

  const spec = ((): DialogSpec | null => {
    if (data.unread) return unreadSpec({ reread: data.reread, reading: data.reading, home });
    if (opening === 'balanceSign') return { ...balanceChangedCopy('sign'), tag: '예외', ...toDetail };
    if (view === 'expired') return { ...noAnswerCopy(lender), tag: '예외', ...toDetail };
    if (view === 'ended' && !withdrawn) {
      return { ...(lender && change.endReason === 'SIGN_EXPIRED' ? signExpiredCopy(change.signDueAt) : endedSingleCopy(change)), tag: '예외', ...toDetail };
    }
    if (opening === 'repayingSign' && view === 'sign') {
      const ok = () => setOpening(null);
      return { ...sentRepayingCopy(call, lender), tag: '예외', primary: { label: '확인', onPress: ok }, onClose: ok };
    }
    if (sign.dialog) return signSpec(sign.dialog, sign);
    if (view !== 'respond') return null;
    // 확인창을 연 채 답 기한이 지나면 창을 닫는다. 끝난 까닭은 다시 읽은 뒤에 알린다
    if (asking === 'withdraw' && (data.sending || !data.late)) {
      return {
        ...withdrawCopy,
        tag: '확인',
        primary: { label: '요청 거두기', danger: true, busy: data.sending, onPress: () => (data.stopIfLate() ? close() : single((done) => withdraw.mutate({ kind: 'withdraw', changeId: change.changeId }, { onSettled: done }))) },
        secondary: { label: '계속 기다리기', onPress: close },
        onClose: close,
      };
    }
    return asking === 'unsure' ? { ...withdrawUnsureCopy, tag: '예외', primary: { label: '확인', onPress: close }, onClose: close } : null;
  })();

  return {
    data,
    list,
    sign,
    /** 내 이름과 「도윤님」 */
    myName,
    myCall: peerCall(myName),
    peerSignedAt,
    bothSigned,
    myTurn,
    /** 서명 구역을 그림 */
    signing,
    openSign: () => setToSign(true),
    /** 거절됨. 이력을 아직 못 읽었으면 다시 제안 기한이 null 이고 resultReading 이 참 */
    result: view === 'rejected' ? (rejectedResult(history.data, detail.myRole, change.changeId) ?? { change, reproposeUntil: null, state: 'open' as const }) : null,
    resultReading: history.isFetching,
    askWithdraw: () => setAsking('withdraw'),
    home,
    spec,
  };
}
