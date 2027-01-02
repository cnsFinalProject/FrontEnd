// F2c s2 초대 확인 → s3 연결됨(로그인한 뒤), 주인 진성민
// 받기 전에는 초대 조회(API-CTR-12)를 3초마다 다시 읽고, 받거나 거절한 뒤에는 계약 상세(API-CTR-02)를 읽어 구역을 고른다(hooks/openStage.ts).
// 끝난 초대: 시간 지남 a1, 내게 온 초대가 아님 a2, 보낸 사람이 거둠 a4(모두 홈으로). 내가 거절한 초대는 홈 + 토스트.
// 받기(API-CTR-13)와 거절(API-CTR-14)의 결과를 모르면 다시 보내지 않고 초대를 다시 읽는다. 그것도 실패하면 읽을 때까지 「불러오지 못했어요」.
// 뒤로 = 홈, 초대는 그대로 남는다. 화면이 보이지 않으면 다시 읽기, 시계, 주소 옮기기를 멈춘다.

import { useQueryClient } from '@tanstack/react-query';
import { useIsFocused, usePreventRemove, useRouter } from 'expo-router';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Text, View } from 'react-native';

import { isApiError } from '@/api/client';
import { connectKeys, useAcceptInvite, useDeclineInvite, useInvite, useInviteHandled, useInviteReplying } from '@/api/connect';
import { useContract } from '@/api/contract';
import { useMe } from '@/api/user';
import { accountLine } from '@/domain/me';
import { callName } from '@/domain/people';
import { formatClock, formatTimeOfDay, parseDeadline } from '@/domain/remaining';
import { useNavigateOnce } from '@/lib/useNavigateOnce';
import { useSingleFlight } from '@/lib/useSingleFlight';
import { Button } from '@/ui/Button';
import { NoticeBar } from '@/ui/NoticeBar';
import { Page } from '@/ui/Page';
import { StepProgress } from '@/ui/StepProgress';
import { colors, size } from '@/ui/theme';
import { toast } from '@/ui/toast';
import { useNow } from '@/ui/useNow';

import { onboardingStep, toastConnectError } from '../../shared/connectErrors';
import { connectedTimeOf } from '../../shared/connectedTime';
import { CONNECT_STEPS } from '../../shared/connectSteps';
import { goContract, goNegotiate } from '../../shared/goNegotiate';
import { ConnectedCard } from '../../shared/parts/ConnectedCard';
import { BellIcon } from '../../shared/parts/ConnectIcons';
import { goRegisterAccount } from '../../shared/registerAccount';
import { useEntryGate } from '../../shared/useEntryGate';
import { CONNECTING_REFETCH_MS, connectRefetchInterval } from '../../starter/F2aShowQr/hooks/connectStage';
import { inviteRemaining } from '../../starter/F2bInviteById/hooks/inviteStage';
import { OpenDialog, type OpenDialogKind } from './F2cOpenInvite.dialogs';
import { styles } from './F2cOpenInvite.styles';
import { type Failure, needsDetail, openStage, roleText, settledFailure } from './hooks/openStage';
import { InviteMessage, InviteMissing, TITLE } from './InviteMessage';
import { S2ConfirmInvite } from './S2ConfirmInvite';

/** 보이지 않거나 남은 시간이 없는 동안 시계 간격(사실상 멈춤) */
const HIDDEN_TICK_MS = 60_000;

function failureOf(error: unknown): Failure {
  if (!error) return null;
  return isApiError(error) ? { code: error.code, status: error.status } : { code: undefined, status: undefined };
}

type Props = {
  contractId: number;
  /** 이 화면에서 로그인했음. 아래에 로그인 전 화면이 남아 있을 수 있다 */
  loggedInHere: boolean;
  onHome: () => void;
  /** 로그인이 풀림(401). replaced = 다른 기기 로그인으로 끊김 */
  onSignedOut: (replaced: boolean) => void;
};

export function OpenFlow({ contractId, loggedInHere, onHome, onSignedOut }: Props) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const focused = useIsFocused();
  const accept = useAcceptInvite();
  const decline = useDeclineInvite();
  // 받기, 거절이 도는 중인지. 이 화면을 나갔다 다시 열었을 때 앞 화면에서 보낸 것도 센다(끝나고 초대를 다시 읽을 때까지)
  const sending = useInviteReplying(contractId);
  const once = useSingleFlight();
  const navigateOnce = useNavigateOnce();
  /** 받기, 거절을 보낸 순간부터 끝날 때까지. isPending 은 다음 그리기에서야 바뀌어, 누르자마자의 뒤로도 막게 ref 로 둔다 */
  const inFlight = useRef(false);

  const handled = useInviteHandled(contractId);
  const invite = useInvite(contractId, {
    refetchInterval: (query) => (focused && !sending && !settledFailure(failureOf(query.state.error)) ? CONNECTING_REFETCH_MS : false),
  });
  const inviteFailure = failureOf(invite.error);
  // 못 읽은 채 나갔다 돌아왔으면 첫 다시 읽기가 끝날 때까지 잠그고, 실패하면 「불러오지 못했어요」(shared/entryRead.ts)
  const gate = useEntryGate(contractId, invite, connectKeys.invite);

  const readsDetail = needsDetail(handled, inviteFailure);
  const contract = useContract(readsDetail ? contractId : undefined, {
    refetchInterval: (query) => (focused && !settledFailure(failureOf(query.state.error)) ? connectRefetchInterval(query.state.data) : false),
    networkMode: 'always',
  });
  const detail = readsDetail ? contract.data : undefined;
  const me = useMe();

  const [actionFailure, setActionFailure] = useState<Failure>(null);
  const stage = openStage({
    handled,
    hasInvite: invite.data !== undefined,
    inviteFailure,
    actionFailure,
    detail,
    detailFailure: readsDetail ? failureOf(contract.error) : null,
    acceptedAs: accept.isSuccess && invite.data ? invite.data.myRole : null,
  });
  // s2 를 보던 중 상태가 바뀌어 상세를 읽는 동안에는 s2 를 잠근 채 둔다(불러오는 중으로 깜빡이지 않게)
  const [confirmed, setConfirmed] = useState(false);
  if (stage.kind === 'confirm' && !confirmed) setConfirmed(true);
  const showsConfirm = stage.kind === 'confirm' || (stage.kind === 'loading' && confirmed);

  /**
   * 받기나 거절이 끝났는데 다시 읽기에 실패했을 때, 화면에 남은 초대를 받은 시각. 새로 읽을 때까지 다시 보내지 못하게 한다.
   * 앞 화면에서 보낸 요청은 이 화면이 실패를 듣지 못하므로(onActionError), 도는 중이던 것이 끝나는 순간의 읽기 결과로 정한다
   */
  const [unreadAt, setUnreadAt] = useState<number | null>(null);
  const [wasSending, setWasSending] = useState(sending);
  if (wasSending !== sending) {
    setWasSending(sending);
    if (!sending && invite.isError) setUnreadAt(invite.dataUpdatedAt);
  }
  const unread = unreadAt !== null && invite.dataUpdatedAt === unreadAt;

  // 남은 시간은 s2 에만 보여, 그때만 시계를 자주 본다. 멈춘 동안 낡은 시계는 초대를 받은 때로 맞춘다.
  // 남은 시간이 0 이 되면 한 번 바로 다시 읽어 서버가 만료를 판단한다
  const ticked = useNow(focused && stage.kind === 'confirm' ? 250 : HIDDEN_TICK_MS);
  const now = Math.max(ticked, invite.dataUpdatedAt);
  const remaining = stage.kind === 'confirm' ? inviteRemaining(parseDeadline(invite.data?.expiresAt), now) : null;
  const expiryChecked = useRef(false);
  const refetchInvite = invite.refetch;
  useEffect(() => {
    if (!focused || sending || remaining !== 0 || expiryChecked.current) return;
    expiryChecked.current = true;
    void refetchInvite();
  }, [focused, sending, remaining, refetchInvite]);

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
  const goHome = () => leave(onHome);
  function onBack() {
    // 받기를 보내는 중에는 결과를 모른 채 떠나지 않는다(거절은 확인창이 막는다)
    if (!inFlight.current && !sending) goHome();
  }
  const openTerms = () => leave(() => goNegotiate(contractId, onHome));
  const leaveDeclined = () =>
    leave(() => {
      toast('초대를 거절했어요');
      onHome();
    });

  // 끝났거나 이 화면 것이 아닌 계약은 다른 주소로. 이 화면이 보일 때만
  const to = stage.kind === 'elsewhere' ? stage.to : null;
  const declined = stage.kind === 'declined';
  const onDeclined = useRef(leaveDeclined);
  const onHomeNow = useRef(onHome);
  useEffect(() => {
    onDeclined.current = leaveDeclined;
    onHomeNow.current = onHome;
  });
  useEffect(() => {
    if (!focused) return;
    const id = String(contractId);
    if (declined) onDeclined.current();
    else if (to === 'invite') leave(() => router.replace({ pathname: '/connect/invite', params: { contractId: id } }));
    else if (to === 'qr') leave(() => router.replace({ pathname: '/connect/qr', params: { contractId: id } }));
    else if (to === 'scan') leave(() => router.replace({ pathname: '/connect/scan', params: { contractId: id } }));
    // 이 화면에서 로그인했으면 아래가 로그인 화면이라 홈까지 비우고 연다
    else if (loggedInHere && to === 'negotiate') leave(() => goNegotiate(contractId, onHomeNow.current));
    else if (loggedInHere && to === 'contract') leave(() => goContract(contractId, onHomeNow.current));
    // 이미 협상이 더 나아간 약속을 알림함이나 홈에서 연 것. 이 화면을 거쳐 온 것이 아니라 뒤로는 연 곳(아래에 방식 고르기가 없음)
    else if (to === 'negotiate') leave(() => router.replace({ pathname: '/contract/[id]/negotiate', params: { id } }));
    else if (to === 'contract') leave(() => router.replace({ pathname: '/contract/[id]', params: { id } }));
  }, [focused, declined, to, contractId, loggedInHere, router, leave]);

  const signedOut = stage.kind === 'signedOut';
  const replaced = stage.kind === 'signedOut' && stage.replaced;
  useEffect(() => {
    if (focused && signedOut) onSignedOut(replaced);
  }, [focused, signedOut, replaced, onSignedOut]);

  /** 「불러오지 못했어요」로 바뀌는 때 */
  const unreadable = stage.kind === 'failed' || (stage.kind === 'confirm' && (gate === 'failed' || (unread && !sending)));
  const [asking, setAsking] = useState<'decline' | 'a0' | null>(null);
  // 안내로 바뀌거나 s2 가 아니게 되면(다른 기기에서 처리해 상세를 읽는 중 포함) 닫는다. 다시 읽혔을 때 누르지 않은 창이 저절로 뜨지 않고(F2b 와 같게),
  // 이미 처리된 초대에 거절을 보내지 않게. 내가 보낸 거절이 도는 동안은 그대로 둔다
  if (asking && (unreadable || (stage.kind !== 'confirm' && !sending))) setAsking(null);
  const dialog: OpenDialogKind | null = leaving
    ? null
    : stage.kind === 'closed'
      ? stage.reason
      : asking;

  /** 받기, 거절이 실패한 뒤. 훅이 초대를 다시 읽고 나서 불린다. 새 상태가 말해 주면 오류를 따로 알리지 않는다 */
  const onActionError = (error: unknown) => {
    setAsking(null);
    // 요청이 화면을 다시 그리기 전에 끝나면 위의 sending 이 바뀌는 순간을 못 보므로, 여기서도 읽기 결과를 본다
    const fresh = queryClient.getQueryState(connectKeys.invite(contractId));
    if (fresh?.status === 'error') setUnreadAt(fresh.dataUpdatedAt);
    const failure = failureOf(error);
    if (failure?.code !== 'INVALID_STATE' && settledFailure(failure)) {
      setActionFailure(failure);
      return;
    }
    if (settledFailure(failureOf(fresh?.error))) return;
    if (failure?.code === 'ONBOARDING_INCOMPLETE' && onboardingStep(error) === 'ACCOUNT') setAsking('a0');
    else toastConnectError(error);
  };
  const sent = (done: () => void) => {
    inFlight.current = true;
    return () => {
      inFlight.current = false;
      done();
    };
  };
  const locked = stage.kind !== 'confirm' || gate === 'held' || sending;
  const onAccept = () => {
    if (locked) return;
    // 내 정보를 못 불러왔으면 그대로 진행하고 서버가 판단한다(403 → a0)
    if (me.data?.primaryAccount === null) {
      setAsking('a0');
      return;
    }
    once((done) => accept.mutate(contractId, { onError: onActionError, onSettled: sent(done) }));
  };
  const onDecline = () => {
    if (locked) return;
    once((done) => decline.mutate(contractId, { onSuccess: leaveDeclined, onError: onActionError, onSettled: sent(done) }));
  };

  if (stage.kind === 'missing') return <InviteMissing onHome={goHome} />;
  if (unreadable) {
    const source = readsDetail ? contract : invite;
    return (
      <Page title={TITLE} progress={<StepProgress steps={CONNECT_STEPS} current={0} />} onBack={goHome}>
        <View style={styles.message}>
          <Text style={styles.messageTitle}>불러오지 못했어요</Text>
          <Button label="다시 불러오기" onPress={() => void source.refetch()} busy={source.isFetching} />
        </View>
      </Page>
    );
  }
  if (!showsConfirm && stage.kind !== 'connected' && stage.kind !== 'closed') return <InviteMessage onBack={onBack} text="불러오는 중이에요" />;

  // 다른 계정이면(a2) 앞서 읽은 값이 있어도 보낸 사람을 보이지 않는다
  const notMine = stage.kind === 'closed' && stage.reason === 'notMine';
  const sender = notMine ? null : (detail?.peer ?? invite.data?.creator ?? null);
  const senderName = sender?.name ?? null;
  const role = detail?.myRole ?? invite.data?.myRole;

  let footer: ReactNode = undefined;
  if (showsConfirm || (stage.kind === 'closed' && invite.data && !notMine)) {
    footer = (
      <View style={styles.footer}>
        <Button label="맞아요, 시작할게요" onPress={onAccept} busy={showsConfirm && locked && !decline.isPending} disabled={locked} />
        <Button kind="text" label="제 상대가 아니에요" onPress={() => setAsking('decline')} disabled={locked} />
      </View>
    );
  } else if (stage.kind === 'connected' && stage.offerArrived) {
    footer = (
      <NoticeBar
        tone="blue"
        text={`${callName(senderName ?? '상대')}님이 조건을 보냈어요`}
        icon={
          <View style={styles.bell}>
            <BellIcon size={size.icon - 6} color={colors.inkStrong} />
          </View>
        }
        onPress={openTerms}
      />
    );
  }

  return (
    <Page title={TITLE} progress={<StepProgress steps={CONNECT_STEPS} current={0} />} onBack={onBack} footer={footer}>
      <View style={styles.body}>
        {stage.kind === 'connected' ? (
          <ConnectedCard
            peerName={senderName ?? '상대'}
            write={stage.write}
            clock={formatTimeOfDay(connectedTimeOf(detail))}
            onHome={goHome}
            onWrite={openTerms}
          />
        ) : senderName && role ? (
          <S2ConfirmInvite
            senderName={senderName}
            phoneMasked={sender?.phoneMasked}
            myRole={roleText(role)}
            clock={remaining === null ? null : formatClock(remaining)}
            myAccount={me.data?.primaryAccount ? accountLine(me.data.primaryAccount) : null}
          />
        ) : null /* 초대를 읽기 전에 끝났거나 내게 온 초대가 아니면 알림창 뒤를 비워 둔다 */}
      </View>

      <OpenDialog
        kind={dialog}
        senderName={senderName}
        declining={decline.isPending}
        onClose={() => setAsking(null)}
        onDecline={onDecline}
        onRegister={() => {
          setAsking(null);
          navigateOnce(() => goRegisterAccount(me.data));
        }}
        onHome={goHome}
      />
    </Page>
  );
}
