// F2a s2~s5 QR 띄우기부터 연결됨까지, 피그마 1208 프론트 F2a 1258:23923 (12.10 틀), 빌려주는 사람 화면, 주인 진성민
// 계약 상세(API-CTR-02)를 다시 읽어(연결 중 3초, 조건 기다림 5초) 서버 상태로 구역을 고른다(hooks/connectStage.ts).
// 상대가 한 일로 다음 구역에 가면 하단 고정 영역에 도착 띠(「하린님이 QR을 찍었어요」 등)를 띄우고, 띠를 누르거나 3초 뒤 넘긴다.
// 끝난 연결: 3분 지남 → a1, 상대가 끝냄 → a2, 내가 끝냄 → /connect/failed (F2e 자리), 연결 단계를 지남 → /contract/[id].
// 주소에는 계약 번호만 있다. 새로고침하면 상세로 구역을 되찾고 QR 은 refreshQr 로 새로 받는다(토큰은 주소에 넣지 않음).

import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';

import { seedQrToken, useApproveConnect, useCancelConnect, useCreateJoin, useQrToken, useRejectConnect } from '@/api/connect';
import { useContract } from '@/api/contract';
import { useMe } from '@/api/user';
import { callName } from '@/domain/people';
import { formatClock, formatTimeOfDay, parseDeadline } from '@/domain/remaining';
import { Button } from '@/ui/Button';
import { NoticeBar } from '@/ui/NoticeBar';
import { Page } from '@/ui/Page';
import { StepProgress } from '@/ui/StepProgress';
import { colors, size } from '@/ui/theme';
import { useNow } from '@/ui/useNow';

import { BellIcon } from '../../shared/parts/ConnectIcons';
import { errorCode, toastConnectError } from '../../shared/connectErrors';
import { CONNECT_STEPS } from '../../shared/connectSteps';
import { useSingleFlight } from '../../shared/useSingleFlight';
import { A1QrExpired, A2PeerRejected, A3NotPeer, A4Disconnect } from './F2aShowQr.dialogs';
import { styles } from './F2aShowQr.styles';
import {
  advanceSection,
  ARRIVAL_MS,
  connectRefetchInterval,
  connectStage,
  EMPTY_VIEW,
  followSection,
  type SectionView,
} from './hooks/connectStage';
import { S2ShowQr } from './S2ShowQr';
import { S3WaitPeer } from './S3WaitPeer';
import { S4ConfirmPeer } from './S4ConfirmPeer';
import { S5Connected } from './S5Connected';

/** 연결 유효 시간 3분(API-CTR-04). 막대 길이 계산용 */
const CONNECT_TTL_MS = 3 * 60_000;

const NOT_FOUND = new Set(['CONTRACT_NOT_FOUND', 'NOT_PARTY']);

type Props = { contractId: number | undefined };

export function F2aShowQr({ contractId }: Props) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const contract = useContract(contractId, { refetchInterval: (query) => connectRefetchInterval(query.state.data) });
  const me = useMe();
  const approve = useApproveConnect();
  const reject = useRejectConnect();
  const cancel = useCancelConnect();
  const createJoin = useCreateJoin();
  // 요청은 한 번에 하나(같은 순간 두 번 누르기 막기)
  const once = useSingleFlight();

  const detail = contract.data;
  const stage = detail ? connectStage(detail) : null;
  const serverSection = stage?.kind === 'section' ? stage.section : null;

  // 보이는 구역과 도착 띠. 서버 구역이 바뀌면 그리는 중에 바로 맞춘다(효과 대신, React 「이전 값으로 상태 고치기」)
  const now = useNow(250);
  const [view, setView] = useState<SectionView>(EMPTY_VIEW);
  if (serverSection && serverSection !== view.seen) setView(followSection(view, serverSection, now));
  else if (view.arrival && now - view.arrival.at >= ARRIVAL_MS) setView(advanceSection(view));
  const { shown, arrival } = view;
  const advance = () => setView(advanceSection(view));

  // QR: 서버가 기다리는 중(s2)일 때만 받는다. 찍히면 끄고 그림을 흐리게
  const waiting = serverSection === 's2';
  const qr = useQrToken(contractId, { enabled: waiting });
  const qrUsed = shown === 's2' && serverSection !== null && serverSection !== 's2';

  const expiresAt = parseDeadline(qr.data?.expiresAt);
  const remaining = expiresAt === null ? null : Math.max(0, expiresAt - now);

  // 3분 막대가 0 이 되면 상세를 한 번 바로 다시 읽어 서버가 만료를 판단한다(F-CTR-05 서버 시계)
  const expiryChecked = useRef(false);
  const refetchContract = contract.refetch;
  useEffect(() => {
    if (waiting && remaining === 0 && !expiryChecked.current) {
      expiryChecked.current = true;
      void refetchContract();
    }
  }, [waiting, remaining, refetchContract]);

  // QR 받기 실패: 3분 지남(JOIN_EXPIRED)이면 상세를 다시 읽어 a1, 상태가 바뀐 것(INVALID_STATE)은 상세가 알려 줌, 그 밖은 안내만
  const qrError = qr.error;
  useEffect(() => {
    if (!qrError) return;
    const code = errorCode(qrError);
    if (code === 'JOIN_EXPIRED' || code === 'INVALID_STATE') void refetchContract();
    else toastConnectError(qrError);
  }, [qrError, refetchContract]);

  // 끝났거나 지나간 계약은 다른 주소로
  const leftRef = useRef(false);
  const stageKind = stage?.kind;
  useEffect(() => {
    if (leftRef.current || contractId === undefined) return;
    if (stageKind === 'iEnded') {
      leftRef.current = true;
      router.replace('/connect/failed');
    } else if (stageKind === 'elsewhere') {
      leftRef.current = true;
      router.replace({ pathname: '/contract/[id]', params: { id: String(contractId) } });
    }
  }, [stageKind, contractId, router]);

  const [a1Closed, setA1Closed] = useState(false);
  const [a3Open, setA3Open] = useState(false);
  const [a4Open, setA4Open] = useState(false);

  const goHome = () => router.replace('/(tabs)/home');
  const goChoose = () => router.replace('/connect');
  const goInvite = () => router.replace({ pathname: '/connect/invite', params: { role: 'LENDER' } });

  /** 열어 둔 QR 계약을 닫고 이동(s2 뒤로, 「비대면 계약으로 바꾸기」). 이미 상대가 찍었으면(INVALID_STATE) 상세가 구역을 다시 고른다 */
  const closeQrThen = (next: () => void) => {
    if (contractId === undefined) return;
    once((done) => {
      // 훅이 끊은 뒤 상세를 먼저 다시 읽으므로(「내가 끝냄」→ F2e 로 보내는 효과) 미리 떠난다고 표시한다
      leftRef.current = true;
      cancel.mutate(contractId, {
        onSuccess: next,
        onError: (error) => {
          leftRef.current = false;
          if (errorCode(error) !== 'INVALID_STATE') toastConnectError(error);
        },
        onSettled: done,
      });
    });
  };

  const onBack = () => {
    if (shown === 's2' && waiting) closeQrThen(goChoose);
    else if (shown === 's2' || stage?.kind === 'expired') goChoose();
    else goHome();
  };

  const newQr = () =>
    once((done) =>
      createJoin.mutate(
        { method: 'QR', myRole: 'LENDER' },
        {
          onSuccess: (join) => {
            seedQrToken(queryClient, join);
            router.replace({ pathname: '/connect/qr', params: { contractId: String(join.contractId) } });
          },
          onError: toastConnectError,
          onSettled: done,
        },
      ),
    );

  const onApprove = () => {
    if (contractId === undefined) return;
    once((done) => approve.mutate(contractId, { onError: toastConnectError, onSettled: done }));
  };

  /** 내가 끝내는 요청(a3 아니에요, a4 연결 끊기). 성공하면 F2e, 실패하면 알림창을 닫고 안내 */
  type EndOptions = { onSuccess: () => void; onError: (error: unknown) => void; onSettled: () => void };
  const endByMe = (run: (id: number, options: EndOptions) => void, closeDialog: () => void) => {
    if (contractId === undefined) return;
    once((done) => {
      leftRef.current = true;
      run(contractId, {
        onSuccess: () => router.replace('/connect/failed'),
        onError: (error) => {
          leftRef.current = false;
          closeDialog();
          toastConnectError(error);
        },
        onSettled: done,
      });
    });
  };
  const onReject = () => endByMe((id, options) => reject.mutate(id, options), () => setA3Open(false));
  const onDisconnect = () => endByMe((id, options) => cancel.mutate(id, options), () => setA4Open(false));

  const progress = <StepProgress steps={CONNECT_STEPS} current={0} />;

  // 주소가 잘못됐거나 남의 약속, 지운 목업
  const loadCode = errorCode(contract.error);
  if (contractId === undefined || (!detail && loadCode && NOT_FOUND.has(loadCode))) {
    return (
      <Page title="약속 상대 연결" progress={progress} onBack={goChoose}>
        <View style={styles.message}>
          <Text style={styles.messageTitle}>약속을 찾을 수 없어요</Text>
          <Button label="처음으로" onPress={goChoose} />
        </View>
      </Page>
    );
  }
  // 처음 읽은 상태가 끝난 연결(a1, a2)이면 구역 없이 알림창만 그린다
  if (!detail) {
    return (
      <Page title="약속 상대 연결" progress={progress} onBack={goChoose}>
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

  const peerName = detail.peer?.name ?? '상대';
  const peerCall = callName(peerName);
  const joinedClock = formatTimeOfDay(detail.joinedAt);
  const account = me.data?.primaryAccount;
  const myAccount = account ? `${account.bankName} ${account.maskedNumber}` : null;
  const offerArrived = stage?.kind === 'section' && stage.offerArrived;

  const arrivalText = arrival
    ? arrival.kind === 'peerJoined'
      ? `${peerCall}님이 QR을 찍었어요`
      : `${peerCall}님이 「맞아요」를 눌렀어요`
    : null;

  let footer: ReactNode = undefined;
  if (arrival && arrivalText) {
    footer = <NoticeBar text={arrivalText} onPress={advance} progress={1 - (now - arrival.at) / ARRIVAL_MS} />;
  } else if (shown === 's4') {
    footer = (
      <View style={styles.footer}>
        <Button label="맞아요" onPress={onApprove} busy={approve.isPending} />
        <Button kind="text" label="아니에요" onPress={() => setA3Open(true)} disabled={approve.isPending} />
      </View>
    );
  } else if (shown === 's5' && offerArrived && contractId !== undefined) {
    footer = (
      <NoticeBar
        text={`${peerCall}님이 조건을 보냈어요`}
        icon={
          <View style={styles.bell}>
            <BellIcon size={size.icon - 6} color={colors.inkStrong} />
          </View>
        }
        onPress={() => router.push({ pathname: '/contract/[id]/negotiate', params: { id: String(contractId) } })}
      />
    );
  }

  return (
    <Page title="약속 상대 연결" progress={progress} onBack={onBack} footer={footer}>
      <View style={styles.body}>
        {shown === 's2' ? (
          <S2ShowQr
            token={qr.data?.token}
            used={qrUsed}
            ratio={remaining === null ? null : remaining / CONNECT_TTL_MS}
            clock={remaining === null ? null : formatClock(remaining)}
            onSwitch={() => closeQrThen(goInvite)}
            switching={cancel.isPending}
          />
        ) : null}
        {shown === 's3' ? (
          <S3WaitPeer peerName={peerName} peerCall={peerCall} joinedClock={joinedClock} onDisconnect={() => setA4Open(true)} />
        ) : null}
        {shown === 's4' ? <S4ConfirmPeer peerName={peerName} phoneMasked={detail.peer?.phoneMasked} myAccount={myAccount} /> : null}
        {shown === 's5' ? <S5Connected peerName={peerName} peerCall={peerCall} joinedClock={joinedClock} onHome={goHome} /> : null}
      </View>

      <A1QrExpired
        visible={stage?.kind === 'expired' && !a1Closed}
        busy={createJoin.isPending}
        onNewQr={newQr}
        onSwitch={() => {
          setA1Closed(true);
          goInvite();
        }}
        onClose={() => {
          setA1Closed(true);
          goChoose();
        }}
      />
      <A2PeerRejected
        visible={stage?.kind === 'peerEnded'}
        peerCall={peerCall}
        reason={stage?.kind === 'peerEnded' ? stage.reason : 'CONNECT_REJECTED'}
        onClose={goHome}
      />
      <A3NotPeer
        visible={a3Open && shown === 's4' && stage?.kind === 'section'}
        peerCall={peerCall}
        busy={reject.isPending}
        onReject={onReject}
        onClose={() => setA3Open(false)}
      />
      <A4Disconnect
        visible={a4Open && shown === 's3' && stage?.kind === 'section'}
        busy={cancel.isPending}
        onDisconnect={onDisconnect}
        onClose={() => setA4Open(false)}
      />
    </Page>
  );
}
