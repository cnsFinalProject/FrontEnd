// 7a 보낸 뒤: 답 기다림(s3) → 새 차용증 서명(s4, s4b, s4c). 피그마 1208 프론트 1886:1863, 도착 띠 1886:1869, s4 1889:1878. 빌린 사람 화면, 주인 진성민(4.6.1)
// 상태는 서버 값으로만 고른다. 읽기, 서명, 끝난 까닭 찾기는 받은 쪽(7m)의 훅을 그대로 쓴다(useReceivedData, useChangeSign): 보는 동안 5초마다 약속을 읽는다.
// 수락한 상대가 먼저 서명해야 내 차례다. 상대가 수락만 했으면 아직 기다림이고, 이때는 거둘 수 없다(API-CTR-30 은 답 기다림에서만).
// 보는 사이 내 차례가 되면 화면을 바꾸지 않고 띠로 알리고, 누르면 서명으로 간다. 처음부터 내 차례면 바로 서명을 연다.
// 끝난 요청: 거절 a3 → 7c, 답 기한 a4, 내가 거둠 → 토스트 뒤 약속 상세, 두 사람 서명이 끝남 → 변경 완료(7d).

import { useQueryClient } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { changeKeys, useChangeHistory, useChangeSend } from '@/api/change';
import { contractKeys, useInstallments } from '@/api/contract';
import { useMyName } from '@/api/sign';
import { balanceChangedCopy, messageOf, repayingCopy, type ReceivedDialog } from '@/domain/bundleReceived';
import { endedSingleCopy, noAnswerCopy, rejectedCopy, rejectedResult, sentAtText, withdrawCopy, withdrawFailure, withdrawUnsureCopy, type RejectedResult } from '@/domain/changeRequest';
import { peerCall } from '@/domain/contractDetail';
import { toastConnectError } from '@/features/connect/shared/connectErrors';
import { goHome } from '@/features/contract/shared/hooks/useDetailLinks';
import { BundleButtons } from '@/features/helper/borrower/parts/BundleParts';
import { useChangeSign } from '@/features/helper/lender/R7mBundleReceived/hooks/useChangeSign';
import { useReceivedData } from '@/features/helper/lender/R7mBundleReceived/hooks/useReceivedData';
import { ReceivedPage, ReceivedPlate } from '@/features/helper/lender/R7mBundleReceived/parts/ReceivedParts';
import { SignNewPaper } from '@/features/helper/lender/R7mBundleReceived/SignNewPaper';
import { useAliveRef } from '@/lib/useAliveRef';
import { useNavigateOnce } from '@/lib/useNavigateOnce';
import { useSingleFlight } from '@/lib/useSingleFlight';
import type { ChangeRequest, Contract } from '@/types';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { CountdownRow } from '@/ui/CountdownRow';
import { NoticeBar } from '@/ui/NoticeBar';
import { toast } from '@/ui/toast';

import { BeforeAfter } from '../../shared/parts/BeforeAfter';
import { R7dChanged } from '../../shared/R7dChanged';
import { CenterHead, ChangeSheet, MessageCard, SEND_STEPS, SEND_TITLE, unreadSpec, type DialogSpec } from '../../shared/parts/ChangeParts';
import { styles } from '../../shared/parts/ChangeParts.styles';
import { signSpec } from '../../shared/parts/signDialogs';

/** 가운데 수달 폭(피그마 1886:1863) */
const OTTER_WIDTH = 104;

type Props = {
  contractId: number;
  /** 이 화면을 고를 때 읽은 약속과 요청. 뒤에는 이 화면이 스스로 다시 읽는다 */
  detail: Contract;
  change: ChangeRequest;
  onRejected: (result: RejectedResult) => void;
  onLeave: () => void;
  onBack: () => void;
};

export function R7aWaiting({ contractId, detail: first, change: opened, onRejected, onLeave, onBack }: Props) {
  const client = useQueryClient();
  const alive = useAliveRef();
  const focused = useIsFocused();
  const go = useNavigateOnce();
  const single = useSingleFlight();
  const data = useReceivedData(contractId, first, opened);
  const { change, detail, view, call, paperVersion } = data;
  const list = useInstallments(contractId, { networkMode: 'always' });
  const history = useChangeHistory(view === 'rejected' ? contractId : undefined);
  const myCall = peerCall(useMyName(detail.myRole));
  const [asking, setAsking] = useState<'withdraw' | 'unsure' | null>(null);
  const [opening, setOpening] = useState<ReceivedDialog | null>(null);
  const sign = useChangeSign(data, setOpening);

  // 상대가 새 판에 서명했거나 서버가 내 차례라고 하면 서명
  const peerSigned = detail.document?.version === paperVersion && (detail.document?.signatures ?? []).some(({ role }) => role !== detail.myRole);
  /** 두 사람이 다 서명했는데 서버가 아직 수락됨으로 줌. 새 일정으로 바뀌기를 기다린다 */
  const bothSigned = view === 'signed' && peerSigned;
  const myTurn = view === 'sign' && (peerSigned || detail.myAction === 'SIGN_CHANGE');
  /** 이 화면에서 기다리는 모습을 본 적이 있는지. 있으면 띠를 눌러야 서명으로 간다 */
  const [waited, setWaited] = useState(false);
  if (!waited && (view === 'respond' || (view === 'sign' && !myTurn))) setWaited(true);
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
  const result = view === 'rejected' ? (rejectedResult(history.data, detail.myRole, change.changeId) ?? { change, reproposeUntil: null, state: 'open' as const }) : null;
  const toDetail = { primary: { label: '약속 보기', onPress: onLeave }, onClose: onLeave };

  const spec = ((): DialogSpec | null => {
    if (data.unread) return unreadSpec({ reread: data.reread, reading: data.reading, home });
    if (opening === 'balanceSign') return { ...balanceChangedCopy('sign'), tag: '예외', ...toDetail };
    if (result) {
      return {
        ...rejectedCopy(call, result.reproposeUntil),
        tag: '예외',
        primary: { label: '거절 이유 보기', onPress: () => onRejected(result), busy: history.isFetching },
        secondary: { label: '닫기', onPress: onLeave },
        onClose: onLeave,
      };
    }
    if (view === 'expired') return { ...noAnswerCopy, tag: '예외', ...toDetail };
    if (view === 'ended' && !withdrawn) return { ...endedSingleCopy(change), tag: '예외', ...toDetail };
    if (opening === 'repayingSign' && view === 'sign') {
      const ok = () => setOpening(null);
      return { title: repayingCopy(call, 'sign').title, lines: [{ text: '갚기 결과가 나오면 서명할 수 있어요.' }], tag: '예외', primary: { label: '확인', onPress: ok }, onClose: ok };
    }
    if (sign.dialog) return signSpec(sign.dialog, sign);
    if (view !== 'respond') return null;
    if (asking === 'withdraw') {
      return {
        ...withdrawCopy,
        tag: '확인',
        primary: { label: '요청 거두기', danger: true, busy: data.sending, onPress: () => single((done) => withdraw.mutate({ kind: 'withdraw', changeId: change.changeId }, { onSettled: done })) },
        secondary: { label: '계속 기다리기', onPress: close },
        onClose: close,
      };
    }
    return asking === 'unsure' ? { ...withdrawUnsureCopy, tag: '예외', primary: { label: '확인', onPress: close }, onClose: close } : null;
  })();
  const sheet = <ChangeSheet spec={spec} />;

  if (view === 'applied') return <R7dChanged contractId={contractId} detail={detail} change={change} onBack={onBack} />;
  if (signing)
    return (
      <>
        <SignNewPaper
          data={data}
          sign={sign}
          onHome={home}
          onBack={onBack}
          look={{
            page: { title: SEND_TITLE, steps: SEND_STEPS, step: 3 },
            peerWait: '서명 전',
            summary: {
              installments: list.data?.installments,
              title: `${call}이 먼저 서명했어요\n이제 ${myCall} 차례예요`,
              paidWord: '냈어요',
              note: `${myCall}이 서명하면 바로 새 일정이에요\n지금 차용증은 「대체됨」으로 남아요`,
            },
          }}
        />
        {sheet}
      </>
    );

  const accepted = view !== null && data.section !== 'respond';
  const message = messageOf(change);
  return (
    <>
      <ReceivedPage title={SEND_TITLE} steps={SEND_STEPS} step={2} onBack={onBack}>
        {myTurn ? (
          <View style={styles.notice}>
            <NoticeBar text={`${call}이 수락하고 서명했어요`} onPress={() => setToSign(true)} />
          </View>
        ) : null}
        <CenterHead pose="phone" width={OTTER_WIDTH} title={bothSigned ? '두 사람 서명이 끝났어요' : myTurn ? `${call}이 서명했어요` : accepted ? `${call}이 수락했어요` : `${call} 답을 기다려요`} sub={bothSigned ? '새 일정으로 바꾸고 있어요' : myTurn ? `이제 ${myCall} 차례예요` : accepted ? `${call} 서명이 끝나면 ${myCall} 차례예요` : sentAtText(change.createdAt)} />
        <ReceivedPlate>
          {bothSigned ? null : (
            <Card>
              {accepted ? (
                <CountdownRow deadline={change.signDueAt} now={data.now} note="서명이 끝나지 않으면 지금 일정대로예요" />
              ) : (
                <CountdownRow deadline={change.expiresAt} now={data.now} note="답이 없으면 지금 일정대로예요" />
              )}
            </Card>
          )}
          <BeforeAfter change={change} installments={list.data?.installments} paidWord="냈어요" />
          {message ? <MessageCard label="보낸 말" text={message} /> : null}
        </ReceivedPlate>
        <BundleButtons>
          <Button label="홈으로" onPress={home} />
          {accepted ? null : (
            <View style={styles.under}>
              <Button label="요청 거두기" kind="text" danger onPress={() => setAsking('withdraw')} disabled={view !== 'respond' || data.sending || data.unread} />
            </View>
          )}
        </BundleButtons>
      </ReceivedPage>
      {sheet}
    </>
  );
}
