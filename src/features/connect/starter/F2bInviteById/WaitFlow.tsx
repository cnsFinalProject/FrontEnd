// F2b s2, s3 흐름: 계약 상세(API-CTR-02)를 다시 읽어(기다림 3초, 조건 기다림 5초) 구역을 고른다(hooks/inviteStage.ts). 주인 진성민
// 상대가 받으면 s2 를 둔 채 아래 띠를 3초 띄우고 s3 으로. 끝났는지는 서버 답으로만 정한다(남은 시간이 0 이 되면 한 번 바로 다시 읽음).
// 끝난 초대: 보는 도중이면 a4, a5, 열었을 때 이미 끝났으면 F2e, 내가 거뒀으면 홈.
// 뒤로(앱 뒤로 버튼, 앱의 안드로이드 뒤로와 iOS 밀기) = 홈, 초대는 거두지 않는다. 웹 브라우저 뒤로는 가로채지 않는다(F2a 와 같은 까닭).
// 화면이 보이지 않으면 다시 읽기, 시계, 주소 옮기기를 멈춘다.

import { useQueryClient } from '@tanstack/react-query';
import { useIsFocused, useRouter } from 'expo-router';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Text, View } from 'react-native';

import { useCancelConnect } from '@/api/connect';
import { contractKeys, useContract } from '@/api/contract';
import { callName } from '@/domain/people';
import { formatClock, formatTimeOfDay, parseDeadline } from '@/domain/remaining';
import { usePreventRemove } from '@/lib/usePreventRemove';
import { useSingleFlight } from '@/lib/useSingleFlight';
import type { Contract } from '@/types';
import { Button } from '@/ui/Button';
import { NoticeBar } from '@/ui/NoticeBar';
import { Page } from '@/ui/Page';
import { StepProgress } from '@/ui/StepProgress';
import { colors, size } from '@/ui/theme';
import { toast } from '@/ui/toast';
import { useNow } from '@/ui/useNow';

import { advanceSection, ARRIVAL_MS, arrivalDue } from '../../shared/arrival';
import { errorCode, toastConnectError } from '../../shared/connectErrors';
import { connectedTimeOf } from '../../shared/connectedTime';
import { CONNECT_STEPS } from '../../shared/connectSteps';
import { entryNeedsRead } from '../../shared/entryRead';
import { notConnectedParams } from '../../shared/F2eNotConnected/hooks/notConnectedView';
import { ConnectedCard } from '../../shared/parts/ConnectedCard';
import { BellIcon } from '../../shared/parts/ConnectIcons';
import { useEntryGate } from '../../shared/useEntryGate';
import { connectRefetchInterval } from '../F2aShowQr/hooks/connectStage';
import { WaitDialog, type WaitDialogKind } from './F2bInviteById.dialogs';
import { styles } from './F2bInviteById.styles';
import { afterWithdrawFailure, EMPTY_INVITE_VIEW, followInvite, inviteRemaining, inviteStage, type InviteView } from './hooks/inviteStage';
import { S2WaitInvite } from './S2WaitInvite';

const TITLE = '비대면 계약, 아이디로 초대';
const NOT_FOUND = new Set(['CONTRACT_NOT_FOUND', 'NOT_PARTY']);
/** 보이지 않는 동안 시계 간격(사실상 멈춤) */
const HIDDEN_TICK_MS = 60_000;

export function WaitFlow({ contractId }: { contractId: number }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const focused = useIsFocused();
  const contract = useContract(contractId, {
    refetchInterval: (query) => {
      if (!focused) return false;
      const code = errorCode(query.state.error);
      if (code && NOT_FOUND.has(code)) return false;
      return connectRefetchInterval(query.state.data);
    },
    // 인터넷이 끊겨도 읽기를 시작해 실패로 끝낸다(멈춘 채 「다시 불러오기」가 끝나지 않게)
    networkMode: 'always',
  });
  // 못 읽은 채 나갔다 돌아왔으면 첫 다시 읽기가 끝날 때까지 잠그고, 실패하면 「불러오지 못했어요」(shared/entryRead.ts)
  const gate = useEntryGate(contractId, contract);
  const held = gate === 'held';
  const cancel = useCancelConnect();
  const once = useSingleFlight();

  const detail = contract.data;
  const stage = detail ? inviteStage(detail) : null;
  const serverSection = stage?.kind === 'section' ? stage.section : null;

  // 보이는 구역과 도착 띠. 서버 구역이 바뀌면 그리는 중에 바로 맞춘다(효과 대신, React 「이전 값으로 상태 고치기」)
  const now = useNow(focused ? 250 : HIDDEN_TICK_MS);
  const [view, setView] = useState<InviteView>(EMPTY_INVITE_VIEW);
  if (serverSection && serverSection !== view.seen) setView(followInvite(view, serverSection, now));
  else if (arrivalDue(view, now)) setView(advanceSection(view));
  const { shown, arrival } = view;
  const advance = () => setView(advanceSection(view));

  // 이번에 들어와 새로 읽은 상세로 s2, s3 을 본 적이 있는지. 캐시에 남은 기다림은 세지 않는다(나가 있는 사이 끝났으면 F2e)
  const [entryUpdatedAt] = useState(() => queryClient.getQueryState(contractKeys.detail(contractId))?.dataUpdatedAt ?? 0);
  const [watching, setWatching] = useState(false);
  if (!watching && serverSection && contract.dataUpdatedAt !== entryUpdatedAt) setWatching(true);

  // 남은 시간이 0 이 되면 한 번 바로 다시 읽어 서버가 만료를 판단한다
  const waiting = serverSection === 's2';
  const remaining = waiting ? inviteRemaining(parseDeadline(detail?.expiresAt), now) : null;
  const expiryChecked = useRef(false);
  const refetchContract = contract.refetch;
  useEffect(() => {
    if (!focused || remaining !== 0 || expiryChecked.current) return;
    expiryChecked.current = true;
    void refetchContract();
  }, [focused, remaining, refetchContract]);

  // 스스로 떠나는 이동은 한 번만. 앱 뒤로 가로채기를 끄고 옮긴다
  const leftRef = useRef(false);
  const [leaving, setLeaving] = useState(false);
  const disablePrevention = usePreventRemove(Platform.OS !== 'web' && !leaving, () => onBack());
  const leave = useCallback(
    (go: () => void) => {
      if (leftRef.current) return;
      leftRef.current = true;
      setLeaving(true);
      disablePrevention();
      go();
    },
    [disablePrevention],
  );
  const goHome = () => leave(() => router.dismissTo('/(tabs)/home'));
  function onBack() {
    // 띠 중 뒤로는 다음 구역으로 넘긴다(F2a, F2d 와 같게)
    if (arrival !== null) advance();
    else goHome();
  }
  const goNegotiate = () => leave(() => router.replace({ pathname: '/contract/[id]/negotiate', params: { id: String(contractId) } }));

  // 이 화면에서 거두기를 보냈는지. 응답을 잃어도 다시 읽은 상세가 「거둠」이면 같은 토스트로 홈에 간다
  const askedWithdraw = useRef(false);
  const leaveWithdrawn = useCallback(
    () =>
      leave(() => {
        if (askedWithdraw.current) toast('보낸 초대를 거뒀어요');
        router.dismissTo('/(tabs)/home');
      }),
    [leave, router],
  );

  // 끝났거나 이 화면 것이 아닌 계약은 다른 주소로. 이 화면이 보일 때만
  const endedReason = stage?.kind === 'ended' ? stage.reason : null;
  const failedReason = watching ? null : endedReason;
  const withdrawn = stage?.kind === 'withdrawn';
  const to = stage?.kind === 'elsewhere' ? stage.to : null;
  useEffect(() => {
    if (!focused) return;
    const id = String(contractId);
    if (withdrawn) leaveWithdrawn();
    else if (failedReason) {
      const by = failedReason === 'INVITE_DECLINED' ? 'PEER' : null;
      leave(() => router.replace({ pathname: '/connect/failed', params: notConnectedParams(contractId, failedReason, by) }));
    } else if (to === 'open') leave(() => router.replace({ pathname: '/connect/open/[contractId]', params: { contractId: id } }));
    else if (to === 'qr') leave(() => router.replace({ pathname: '/connect/qr', params: { contractId: id } }));
    else if (to === 'scan') leave(() => router.replace({ pathname: '/connect/scan', params: { contractId: id } }));
    else if (to === 'negotiate') leave(() => router.replace({ pathname: '/contract/[id]/negotiate', params: { id } }));
    else if (to === 'contract') leave(() => router.replace({ pathname: '/contract/[id]', params: { id } }));
  }, [focused, withdrawn, failedReason, to, contractId, router, leave, leaveWithdrawn]);

  // 거두기가 실패하고 다시 읽기도 실패했을 때, 화면에 남은 상세를 받은 시각. 새로 읽을 때까지 다시 거두지 못하게 한다
  const [unreadAt, setUnreadAt] = useState<number | null>(null);
  const unread = unreadAt !== null && contract.dataUpdatedAt === unreadAt;

  const [a3Open, setA3Open] = useState(false);
  // 기다림이 끝났으면(상대가 받음, 만료, 거절) 거두기 확인은 닫는다. 만료, 거절이면 같은 창이 a4, a5 로 바뀐다
  // 「불러오지 못했어요」로 바뀌어 창이 사라질 때도 닫는다(다시 읽혔을 때 누르지 않은 창이 저절로 뜨지 않게)
  if (a3Open && (!waiting || gate === 'failed' || unread)) setA3Open(false);
  // a4, a5 는 보는 도중 끝났을 때만. a3 은 캐시로 그린 s2 에서도 버튼이 열려 있으므로 새로 읽기 전에도 뜬다
  const endedDialog: WaitDialogKind | null = endedReason === 'INVITE_EXPIRED' ? 'expired' : endedReason === 'INVITE_DECLINED' ? 'declined' : null;
  const dialog: WaitDialogKind | null = leaving ? null : endedReason ? (watching ? endedDialog : null) : a3Open && waiting ? 'withdraw' : null;
  /** 거두기. 지금 보고 있는 상세의 version 을 싣는다. 그사이 상대가 받았으면 서버가 409 로 막고, 훅이 다시 읽은 상태로 넘어간다 */
  const onWithdraw = () => {
    if (!detail) return;
    once((done) => {
      askedWithdraw.current = true;
      cancel.mutate(
        { contractId, version: detail.version },
        {
          onSuccess: leaveWithdrawn,
          onError: (error) => {
            setA3Open(false);
            const fresh = queryClient.getQueryState<Contract>(contractKeys.detail(contractId));
            if (fresh && entryNeedsRead(fresh)) setUnreadAt(fresh.dataUpdatedAt);
            if (afterWithdrawFailure(fresh?.data) === 'notice') toastConnectError(error);
          },
          onSettled: done,
        },
      );
    });
  };
  const reinvite = () => {
    if (detail) leave(() => router.replace({ pathname: '/connect/invite', params: { role: detail.myRole, again: String(contractId) } }));
  };

  const progress = <StepProgress steps={CONNECT_STEPS} current={0} />;
  const loadCode = errorCode(contract.error);
  if (loadCode && NOT_FOUND.has(loadCode)) return <InviteMissing onHome={goHome} />;
  if (!detail || gate === 'failed' || unread) {
    return (
      <Page title={TITLE} progress={progress} onBack={goHome}>
        <View style={styles.message}>
          {contract.isError ? (
            <>
              <Text style={styles.messageTitle}>불러오지 못했어요</Text>
              <Button label="다시 불러오기" onPress={() => void contract.refetch()} busy={contract.isFetching} />
            </>
          ) : (
            <Text style={styles.messageText}>불러오는 중이에요</Text>
          )}
        </View>
      </Page>
    );
  }

  // 받기 전에는 가린 이름(「이하*」), 받은 뒤에는 실명 전체. 띠와 s3 은 받은 뒤의 값
  const peerName = detail.peer?.name ?? '상대';
  const peerCall = callName(peerName);

  let footer: ReactNode = undefined;
  if (arrival) {
    footer = (
      <NoticeBar
        tone="blue"
        text={`${peerCall}님이 「맞아요, 시작할게요」를 눌렀어요`}
        onPress={advance}
        progress={1 - (now - arrival.at) / ARRIVAL_MS}
      />
    );
  } else if (shown === 's3' && stage?.kind === 'section' && stage.offerArrived) {
    footer = (
      <NoticeBar
        tone="blue"
        text={`${peerCall}님이 조건을 보냈어요`}
        icon={
          <View style={styles.bell}>
            <BellIcon size={size.icon - 6} color={colors.inkStrong} />
          </View>
        }
        onPress={goNegotiate}
      />
    );
  }

  return (
    <Page title={TITLE} progress={progress} onBack={onBack} footer={footer}>
      <View style={styles.body}>
        {shown === 's2' ? (
          <S2WaitInvite
            peerName={peerName}
            loginId={detail.peer?.loginId}
            clock={remaining === null ? null : formatClock(remaining)}
            onHome={goHome}
            onWithdraw={() => setA3Open(true)}
            withdrawDisabled={!waiting || held}
          />
        ) : null}
        {shown === 's3' ? (
          <ConnectedCard
            peerName={peerName}
            write={stage?.kind === 'section' && stage.write}
            clock={formatTimeOfDay(connectedTimeOf(detail))}
            onHome={goHome}
            onWrite={goNegotiate}
          />
        ) : null}
      </View>

      <WaitDialog
        kind={dialog}
        peerCall={peerCall}
        withdrawing={cancel.isPending}
        onKeep={() => setA3Open(false)}
        onWithdraw={onWithdraw}
        onReinvite={reinvite}
        onHome={goHome}
      />
    </Page>
  );
}

/** 주소의 번호가 잘못됐거나 남의 약속, 없는 약속 */
export function InviteMissing({ onHome }: { onHome: () => void }) {
  return (
    <Page title={TITLE} progress={<StepProgress steps={CONNECT_STEPS} current={0} />} onBack={onHome}>
      <View style={styles.message}>
        <Text style={styles.messageTitle}>약속을 찾을 수 없어요</Text>
        <Button label="홈으로" onPress={onHome} />
      </View>
    </Page>
  );
}
