// F4f 대여 송금, 피그마 「1208 프론트」 F4f 1258:4657(긴 화면 1258:31810, 12.15 A3), 빌려주는 사람(박도윤), 주인 진성민(4.4.5)
// 기능: F-TR-02, F-CTR-22, F-CTR-23, F-TR-19. API: API-USR-09(F1iConfirmPin), API-CTR-23, API-TR-13, API-CTR-24~27, API-CTR-02.
// s1 보내기 전 → s2 PIN(F1iConfirmPin, 탁유진) → s4 도착. s1b 내 취소 요청의 답 기다림. 결과가 5초를 넘으면 확인 중 화면과 a11.
// 주계좌가 없으면 PIN 을 받지 않고 a0(F2a 와 같은 창)으로 계좌 등록을 안내한다.
// 피그마에 없는 상태: 주계좌 없음, 확인 중 화면(a11 을 닫거나 다시 들어왔을 때), 상대 취소 요청을 닫은 뒤(F4i s1 의 같은 상태와 같은 버튼), 보는 도중 취소됨.
// 이동: 「나중에 보낼게요」, 「홈으로」, 앱바 뒤로 → 홈. s4 「보낸 기록 보기」 → /contract/[id]/fund/transfers(F4o). 취소됨 「끝난 약속 보기」 → /contract/[id]/done(F9e).

import { useQueryClient } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { Text, View } from 'react-native';

import { contractKeys, useInstallments } from '@/api/contract';
import { type CancelAction, useCancelAction, useCancelSending, useFundUnread } from '@/api/fund';
import { moneyText } from '@/domain/money';
import { callName } from '@/domain/people';
import { F1iConfirmPin } from '@/features/auth/F1iConfirmPin/F1iConfirmPin';
import { useAliveRef } from '@/lib/useAliveRef';
import { useNavigateOnce } from '@/lib/useNavigateOnce';
import { useSingleFlight } from '@/lib/useSingleFlight';
import type { Contract, Me } from '@/types';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { Otter } from '@/ui/Otter';
import { Page } from '@/ui/Page';
import { toast } from '@/ui/toast';

import { A0NoMainAccount } from '../../../connect/shared/A0NoMainAccount';
import { UnreadNotice } from '../../../negotiate/shared/parts/UnreadNotice';
import { AgreeCancel, CancelReceived } from '../../shared/CancelAnswer.dialogs';
import { cancelFailTitle, cancelLanded } from '../../shared/hooks/cancelResult';
import { fundStage } from '../../shared/hooks/fundStage';
import { FundProgress } from '../../shared/parts/FundTiles';
import { AskCancel, ContractCancelled, failCopy, SendFailed, StillChecking } from './F4fSendMoney.dialogs';
import { styles } from './F4fSendMoney.styles';
import { useFundFlow } from './hooks/useFundFlow';
import { ArrivedPlate, CheckingPlate, SendPlate } from './parts/FundPlates';

export const FUND_TITLE = '대여 송금';

type Props = {
  contractId: number;
  detail: Contract;
  me: Me;
  /** 상세를 받은 시각 */
  updatedAt: number;
  reloading: boolean;
  onReload: () => void;
  onHome: () => void;
};

export function F4fSendMoney({ contractId, detail, me, updatedAt, reloading, onReload, onHome }: Props) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const go = useNavigateOnce();
  const once = useSingleFlight();
  const alive = useAliveRef();
  const stage = fundStage(detail);
  const peerName = detail.peer?.name ?? '상대';
  const peerCall = `${callName(peerName)}님`;
  const amount = detail.latestOffer?.terms.amount;
  const money = amount === undefined ? '돈' : moneyText(amount);

  const cancelSending = useCancelSending(contractId);
  const unread = useFundUnread(contractId, updatedAt);
  const hasAccount = me.primaryAccount !== null;
  const flow = useFundFlow({ contractId, userId: me.userId, stage, updatedAt, hasAccount, canSend: amount !== undefined && !cancelSending && !unread });

  const [dialog, setDialog] = useState<'ask' | 'agree' | null>(null);
  /** a7 을 닫아 둔 요청 번호. 새 요청이 오면 다시 뜬다 */
  const [closedRequest, setClosedRequest] = useState<number | null>(null);
  const requestId = detail.pendingCancel?.requestId;
  // 단계나 요청이 바뀌면 열어 둔 a10, a8 을 닫는다. 새 요청이 a7 없이 a8 로 뜨지 않게
  const asked = `${stage}:${requestId ?? ''}`;
  const [askedAt, setAskedAt] = useState(asked);
  if (askedAt !== asked) {
    setAskedAt(asked);
    setDialog(null);
  }
  const cancel = useCancelAction(contractId, (error, action) => {
    if (!alive.current) return;
    const state = queryClient.getQueryState<Contract>(contractKeys.detail(contractId));
    const { code, message } = (error ?? {}) as { code?: unknown; message?: unknown };
    // 다시 읽은 상세가 바란 대로 됐거나(응답만 못 받음) 취소됐으면 화면이 스스로 말한다. 못 읽었으면 「불러오지 못했어요」가 뜬다
    if (!state?.data || state.status === 'error' || state.data.status === 'CANCELLED' || cancelLanded(action, state.data, code)) return;
    toast(cancelFailTitle(action), { sub: typeof message === 'string' && message ? message : '잠시 뒤에 다시 해 주세요' });
  });
  const act = (action: CancelAction) =>
    once((done) =>
      cancel.mutate(action, {
        onSettled: () => {
          done();
          setDialog(null);
        },
      }),
    );

  const goHome = () => go(onHome);
  // 가입을 마친 회원은 F10b(계좌 등록 CHANGE), 가입을 덜 마쳤으면 연결 화면과 같은 F1c. F1c 는 가입 대기만 쓸 수 있다(API-USR-08)
  const toRegister = () => {
    flow.closeAskAccount();
    go(() => (me.status === 'PENDING' ? router.push('/(auth)/account') : router.push('/(tabs)/me/account', { withAnchor: true })));
  };
  const toDone = () => go(() => router.replace({ pathname: '/contract/[id]/done', params: { id: String(contractId) } }));

  if (flow.step === 'pin' || flow.step === 'sending') {
    return (
      <F1iConfirmPin
        target={{ purpose: 'DISBURSE', contractId }}
        amount={amount ?? 0}
        peerName={peerName}
        sending={flow.step === 'sending'}
        swipeBack={false}
        onBack={flow.backToReady}
        onApproved={flow.onApproved}
      />
    );
  }
  if (flow.step === 'arrived') {
    return (
      <Arrived
        contractId={contractId}
        title={`${money}이\n${peerCall} 주계좌에 들어갔어요`}
        depositedAt={flow.arrival?.depositedAt ?? null}
        onHome={goHome}
        onRecord={() => go(() => router.push({ pathname: '/contract/[id]/fund/transfers', params: { id: String(contractId) } }))}
      />
    );
  }

  const cancelled = stage === 'cancelled';
  // 서버가 송금을 받은 것을 모르는 동안 온 취소 요청은 바로 답할 수 있다. 요청이 열려 있으면 늦게 닿은 송금도 서버가 막는다(CANCEL_PENDING). 결과 확인은 뒤에서 이어 간다
  const waiting = flow.step === 'waiting' && (flow.accepted || (stage !== 'cancelReceived' && !cancelled));
  const off = flow.locked || cancelSending || unread || cancelled;
  /** 알림창을 닫고 바로 다시 보낼 수 있는지 */
  const again = !flow.held && !cancelled && stage !== 'cancelAsked' && stage !== 'cancelReceived';
  const quiet = !flow.alert && !cancelled && !unread && !waiting;
  let title = '주계좌에서 바로 보내요';
  let plate: ReactNode;
  let actions: ReactNode;
  if (waiting) {
    title = flow.accepted ? '은행 답을\n기다리고 있어요' : '보낸 결과를\n확인하고 있어요';
    plate = <CheckingPlate money={money} peerCall={peerCall} accepted={flow.accepted} />;
    actions = <Button kind="white" label="홈에서 기다리기" onPress={goHome} />;
  } else if (stage === 'cancelReceived') {
    title = `${peerCall}이\n취소하자고 해요`;
    plate = <SendPlate money={money} peerCall={peerCall} deadline={detail.disburseDueAt} cancel="received" />;
    actions = (
      <>
        <Button label="취소 요청에 답하기" onPress={() => setClosedRequest(null)} disabled={off} />
        <Text style={styles.why}>답하기 전에는 보낼 수 없어요</Text>
        <Button kind="white" label="나중에 답할게요" onPress={goHome} />
      </>
    );
  } else if (stage === 'cancelAsked') {
    title = '취소 요청에 답을\n기다리고 있어요';
    plate = <SendPlate money={money} peerCall={peerCall} deadline={detail.disburseDueAt} cancel="asked" />;
    actions = (
      <>
        <Button label={`${money} 보내기`} onPress={() => undefined} disabled />
        <Text style={styles.why}>{`${peerCall}이 답하기 전에는 보낼 수 없어요`}</Text>
        <Button kind="text" label="취소 요청 거두기" onPress={() => requestId !== undefined && act({ kind: 'withdraw', requestId })} busy={cancelSending} disabled={off} />
      </>
    );
  } else {
    if (!hasAccount) title = '주계좌를 먼저\n등록해 주세요';
    plate = <SendPlate money={money} peerCall={peerCall} deadline={detail.disburseDueAt} cancel="none" />;
    actions = (
      <>
        <Button label={`${money} 보내기`} onPress={flow.toPin} busy={flow.locked && !cancelled} disabled={off || flow.held || amount === undefined} />
        {flow.held && !cancelled ? <Text style={styles.why}>{'앞에 보낸 요청을 정리하고 있어요.\n몇 분 뒤에 다시 보낼 수 있어요'}</Text> : null}
        <Button kind="white" label="나중에 보낼게요" onPress={goHome} />
        <Button kind="text" danger label="취소 요청하기" onPress={() => setDialog('ask')} disabled={off} />
      </>
    );
  }

  return (
    <>
      {/* PIN 에서 끈 밀어서 뒤로를 되돌린다 */}
      <Stack.Screen options={{ gestureEnabled: true }} />
      <Page title={FUND_TITLE} progress={<FundProgress />} onBack={goHome}>
        <View style={styles.bubble}>
          <BubbleHeader otter="peek" title={title} />
        </View>
        <View style={styles.plate}>{plate}</View>
        <View style={styles.actions}>{actions}</View>
      </Page>
      <SendFailed copy={flow.alert && failCopy(flow.alert, money, peerCall, `${callName(me.name)}님`, again, flow.held && !cancelled)} again={again} onClose={flow.closeAlert} />
      <A0NoMainAccount visible={quiet && stage === 'ready' && flow.askAccount} why="주계좌가 있어야 보낼 수 있어요." onClose={flow.closeAskAccount} onRegister={toRegister} />
      <StillChecking visible={flow.slowNotice && waiting} accepted={flow.accepted} onHome={goHome} onClose={flow.closeSlowNotice} />
      <AskCancel visible={quiet && stage === 'ready' && dialog === 'ask'} peerCall={peerCall} busy={cancelSending} onSend={() => act({ kind: 'request' })} onClose={() => setDialog(null)} />
      <CancelReceived
        visible={quiet && stage === 'cancelReceived' && dialog !== 'agree' && closedRequest !== requestId}
        peerCall={peerCall}
        busy={cancelSending}
        onReject={() => requestId !== undefined && act({ kind: 'reject', requestId })}
        onAgree={() => setDialog('agree')}
        onClose={() => setClosedRequest(requestId ?? null)}
      />
      <AgreeCancel
        visible={quiet && stage === 'cancelReceived' && dialog === 'agree'}
        busy={cancelSending}
        onAgree={() => requestId !== undefined && act({ kind: 'accept', requestId })}
        onClose={() => setDialog(null)}
      />
      <UnreadNotice visible={unread && !waiting} busy={reloading} onReload={onReload} onHome={goHome} />
      <ContractCancelled visible={cancelled && !flow.alert && !waiting && !unread} reason={detail.endReason ?? null} onHome={goHome} onDone={toDone} />
    </>
  );
}

/** s4 도착. 송금 결과에 도착 시각이 없으면(다른 기기에서 보냄, 약속 상태로 앎) 회차 목록(API-TR-03)의 disbursedAt 을 읽는다 */
function Arrived({ contractId, title, depositedAt, onHome, onRecord }: { contractId: number; title: string; depositedAt: string | null; onHome: () => void; onRecord: () => void }) {
  const installments = useInstallments(depositedAt ? undefined : contractId, { networkMode: 'always' });
  return (
    <>
      <Stack.Screen options={{ gestureEnabled: true }} />
      <Page title={FUND_TITLE} progress={<FundProgress />} onBack={onHome}>
        <View style={styles.arrived}>
          <Otter pose="peek" place="center" width={116} />
          <Text style={styles.arrivedTitle} accessibilityRole="header">
            {title}
          </Text>
        </View>
        <View style={styles.plate}>
          <ArrivedPlate at={depositedAt ?? installments.data?.disbursedAt ?? null} />
        </View>
        <View style={styles.actions}>
          <Button label="홈으로" onPress={onHome} />
          <Button kind="text" label="보낸 기록 보기" onPress={onRecord} />
        </View>
      </Page>
    </>
  );
}
