// F2a s2~s5 QR 띄우기부터 연결됨까지, 피그마 1208 프론트 F2a 1258:23923 (12.10 틀), 빌려주는 사람 화면, 주인 진성민
// 계약 상세(API-CTR-02)를 다시 읽어(연결 중 3초, 조건 기다림 5초) 서버 상태로 구역을 고른다(hooks/connectStage.ts).
// 상대가 한 일로 다음 구역에 가면 하단 고정 영역에 도착 띠(「하린님이 QR을 찍었어요」 등)를 띄우고, 띠를 누르거나 3초 뒤 넘긴다.
// 끝난 연결: QR 을 기다리던 중(s2) 3분 지남 → a1, 상대가 찍은 뒤(s3, s4) 3분 지남 → F2e s3, 보는 도중 상대가 끝냄 → a2, 내가 끝냄 또는 열었을 때 이미 끝나 있음 → /connect/failed (F2e, 끝난 이유와 끝낸 사람을 주소 값으로),
// 연결 단계를 지났거나 다른 이유로 끝남 → /contract/[id].
// 주소에는 계약 번호만 있다. 새로고침하면 상세로 구역을 되찾고 QR 은 refreshQr 로 새로 받는다(토큰은 주소에 넣지 않음).
// 화면이 보이지 않으면(다른 화면이 위에 쌓임) 다시 읽기, 시계, 주소 옮기기, 실패 안내를 모두 멈춘다(숨은 화면이 사용자 화면을 바꾸지 않게).
// 서버가 아직 QR 을 기다리는 동안(WAITING_PEER)만 「QR 이 열림」으로 보고, 그때 나가는 이동(앱 뒤로 버튼, 「비대면 계약으로 바꾸기」,
// 앱의 안드로이드 뒤로와 iOS 밀기)은 열린 QR 계약을 먼저 닫고(API-CTR-10) 이어 한다. 상대가 이미 찍은 뒤(도착 띠 3초 포함)에는
// 확인 없이 끊지 않는다: 띠 중 뒤로는 서버 구역으로 먼저 넘기고, 끊기는 s3 「연결 끊기」(a4 확인창)로만.
// 웹은 가로채기(usePreventRemove)를 쓰지 않는다(웹에서는 「사이트에서 나갈까요?」 창이 떠서). 웹 브라우저 뒤로로 QR 이 열린 채
// 화면이 사라지면 사라질 때 상세를 다시 읽고 아직 기다리는 중이면 닫는다.
// 웹 새로고침은 화면이 사라지는 것이 아니라서 닫지 않는다(3분 뒤 서버가 끝냄).

import { useQueryClient } from '@tanstack/react-query';
import { useIsFocused, useRouter } from 'expo-router';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Platform, Text, View } from 'react-native';

import { cancelConnect, useApproveConnect, useCancelConnect, useCreateJoin, useQrToken, useRejectConnect } from '@/api/connect';
import { refreshAfterConnectChange } from '@/api/connectRefresh';
import { contractKeys, getContract, useContract } from '@/api/contract';
import { useMe } from '@/api/user';
import { callName } from '@/domain/people';
import { formatClock, formatTimeOfDay, parseDeadline } from '@/domain/remaining';
import { usePreventRemove } from '@/lib/usePreventRemove';
import { useSingleFlight } from '@/lib/useSingleFlight';
import { Button } from '@/ui/Button';
import { NoticeBar } from '@/ui/NoticeBar';
import { Page } from '@/ui/Page';
import { StepProgress } from '@/ui/StepProgress';
import { colors, size } from '@/ui/theme';
import { useNow } from '@/ui/useNow';

import { goesToNotConnected, notConnectedParams } from '../../shared/F2eNotConnected/hooks/notConnectedView';
import { BellIcon } from '../../shared/parts/ConnectIcons';
import { errorCode, toastConnectError } from '../../shared/connectErrors';
import { CONNECT_STEPS } from '../../shared/connectSteps';
import { connectedTimeOf } from '../../shared/connectedTime';
import { goNegotiate } from '../../shared/goNegotiate';
import { useEntryGate } from '../../shared/useEntryGate';
import { A1QrExpired, A2PeerRejected, A3NotPeer, A4Disconnect } from './F2aShowQr.dialogs';
import { styles } from './F2aShowQr.styles';
import { advanceSection, ARRIVAL_MS, arrivalDue } from '../../shared/arrival';
import {
  closeQrDecision,
  connectRefetchInterval,
  connectStage,
  EMPTY_VIEW,
  expiredAfterScan,
  expiredBeforeScan,
  followSection,
  type SectionView,
} from './hooks/connectStage';
import type { QrState } from './parts/QrPlate';
import { S2ShowQr } from './S2ShowQr';
import { S3WaitPeer } from './S3WaitPeer';
import { S4ConfirmPeer } from './S4ConfirmPeer';
import { S5Connected } from './S5Connected';

/** 연결 유효 시간 3분(API-CTR-04). 막대 길이 계산용 */
const CONNECT_TTL_MS = 3 * 60_000;

const NOT_FOUND = new Set(['CONTRACT_NOT_FOUND', 'NOT_PARTY']);
/** 요청 사이에 서버 상태가 바뀜. 상세를 다시 읽고 구역을 다시 고른다 */
const STATE_CHANGED = new Set(['INVALID_STATE', 'VERSION_CONFLICT']);

/** 보이지 않는 동안 시계 간격(사실상 멈춤) */
const HIDDEN_TICK_MS = 60_000;

type Props = { contractId: number | undefined };


export function F2aShowQr({ contractId }: Props) {
  const router = useRouter();
  const focused = useIsFocused();
  const queryClient = useQueryClient();
  const contract = useContract(contractId, {
    // 보이지 않거나 없는 약속(404, 403)이면 다시 읽지 않는다. 앞서 읽은 상세가 있어도 같다(아래에서 「찾을 수 없어요」로 바꿈)
    refetchInterval: (query) => {
      if (!focused) return false;
      const code = errorCode(query.state.error);
      if (code && NOT_FOUND.has(code)) return false;
      return connectRefetchInterval(query.state.data);
    },
    // 인터넷이 끊겨도 읽기를 시작해 실패로 끝낸다. 기본값이면 멈춘 채 QR 닫기(뒤로)의 다시 읽기가 끝나지 않아 뒤로가 잠긴다
    networkMode: 'always',
  });
  // 못 읽은 채 나갔다 돌아왔으면 첫 다시 읽기가 끝날 때까지 바꾸는 버튼을 잠그고, 실패하면 「불러오지 못했어요」(shared/entryRead.ts)
  const gate = useEntryGate(contractId, contract);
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
  const now = useNow(focused ? 250 : HIDDEN_TICK_MS);
  const [view, setView] = useState<SectionView>(EMPTY_VIEW);
  if (serverSection && serverSection !== view.seen) setView(followSection(view, serverSection, now));
  else if (arrivalDue(view, now)) setView(advanceSection(view));
  const { shown, arrival } = view;
  const advance = () => setView(advanceSection(view));

  // QR: 서버가 기다리는 중(s2)이고 화면이 보일 때만 받는다. 시각은 서버 시계(skew 로 보정)
  const waiting = serverSection === 's2';
  const qr = useQrToken(contractId, { enabled: waiting && focused });
  const serverNow = now + (qr.data?.skew ?? 0);
  const expiresAt = parseDeadline(qr.data?.expiresAt);
  const remaining = expiresAt === null ? null : Math.max(0, expiresAt - serverNow);
  const tokenEnd = parseDeadline(qr.data?.tokenExpiresAt);
  const qrState: QrState =
    shown === 's2' && serverSection !== null && serverSection !== 's2'
      ? 'used'
      : stage?.kind === 'expired'
        ? 'expired'
        : qr.data && tokenEnd !== null && tokenEnd > serverNow
          ? 'live'
          : qr.isError && !qr.isFetching
            ? 'failed'
            : 'loading';

  // 3분 막대가 0 이 되면 상세를 한 번 바로 다시 읽어 서버가 만료를 판단한다(F-CTR-05 서버 시계)
  const expiryChecked = useRef(false);
  const refetchContract = contract.refetch;
  useEffect(() => {
    if (focused && waiting && remaining === 0 && !expiryChecked.current) {
      expiryChecked.current = true;
      void refetchContract();
    }
  }, [focused, waiting, remaining, refetchContract]);

  // QR 받기 실패(다시 시도까지 끝난 뒤 한 번): 3분 지남(JOIN_EXPIRED), 상태 바뀜(INVALID_STATE)은 상세를 다시 읽고, 그 밖은 안내 한 번
  const qrError = qr.error;
  useEffect(() => {
    if (!qrError) return;
    const code = errorCode(qrError);
    if (code === 'JOIN_EXPIRED' || code === 'INVALID_STATE') void refetchContract();
    else if (focused) toastConnectError(qrError);
  }, [qrError, refetchContract, focused]);

  const [a1Closed, setA1Closed] = useState(false);
  const [a3Open, setA3Open] = useState(false);
  const [a4Open, setA4Open] = useState(false);

  // 화면이 스스로 떠나는 중(leftRef: 효과, 가로채기에서 바로 읽음 / leaving: 다시 그려 가로채기 조건에 반영)
  const leftRef = useRef(false);
  const [leaving, setLeaving] = useState(false);
  // QR 닫기(closeQrThen)의 끊기가 실패해 leftRef 만 되돌렸을 때 다시 그려, 그사이 읽은 끝난 상세로 종료 이동 효과가 다시 돌게 한다
  const [closeFailures, setCloseFailures] = useState(0);
  // QR 을 닫은 뒤 이어 할 이동. 가로채기를 끈 다음(다시 그린 뒤) 한다(usePreventRemove 규칙)
  const pendingNavRef = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (!leaving) return;
    const go = pendingNavRef.current;
    pendingNavRef.current = null;
    go?.();
  }, [leaving]);

  /** 방금 다시 읽은 상세의 구역으로 바로 넘긴다(띠 없이) */
  const jumpTo = (fresh: Parameters<typeof connectStage>[0] | undefined) => {
    const next = fresh ? connectStage(fresh) : null;
    if (next?.kind !== 'section') return;
    setView({ shown: next.section, arrival: null, seen: next.section });
  };

  /**
   * 열어 둔 QR 계약을 닫고 이동(s2 뒤로, 「비대면 계약으로 바꾸기」, 앱의 하드웨어 뒤로).
   * 끊기 전에 상세를 한 번 다시 읽어, 아직 기다리는 중(WAITING_PEER)일 때만 끊는다(closeQrDecision).
   * 상대가 그새 찍었으면 확인 없이 끊지 않고 서버 구역으로 넘긴다. 끊기가 INVALID_STATE 여도 다시 읽고 넘긴다.
   * 다시 읽기나 끊기가 실패하면(인터넷 끊김 등) 안내하고, 뒤로(leaveOnFail)면 닫지 못한 채 나간다: 갇히지 않게.
   * 남은 QR 은 3분 뒤 서버가 끝내고 그 전에는 홈 카드로 돌아올 수 있다(웹 브라우저 뒤로로 사라질 때와 같은 규칙)
   */
  // 닫기 중(다시 읽기 + 끊기). 다시 읽는 동안에도 「비대면 계약으로 바꾸기」에 바쁨 표시
  const [closingQr, setClosingQr] = useState(false);
  const closeQrThen = (next: () => void, leaveOnFail = false) => {
    if (contractId === undefined) return;
    const failed = (error: unknown) => {
      toastConnectError(error);
      if (!leaveOnFail) return;
      leftRef.current = true;
      pendingNavRef.current = next;
      setLeaving(true);
    };
    once((finish) => {
      setClosingQr(true);
      const done = () => {
        setClosingQr(false);
        finish();
      };
      void refetchContract().then((result) => {
        const fresh = result.isError ? undefined : result.data;
        const decision = closeQrDecision(fresh);
        if (decision !== 'cancel' || !fresh) {
          done();
          if (decision === 'advance') jumpTo(result.data);
          else failed(result.error);
          return;
        }
        // 훅이 끊은 뒤 상세를 먼저 다시 읽으므로(「내가 끝냄」→ F2e 로 보내는 효과) 미리 떠난다고 표시한다
        leftRef.current = true;
        cancel.mutate({ contractId, version: fresh.version }, {
          onSuccess: () => {
            pendingNavRef.current = next;
            setLeaving(true);
          },
          onError: (error) => {
            leftRef.current = false;
            setCloseFailures((count) => count + 1);
            // 상태가 바뀜(INVALID_STATE), 그사이 상대가 찍음(VERSION_CONFLICT, API v0.6.30): 다시 읽고 서버 구역으로
            if (STATE_CHANGED.has(errorCode(error) ?? '')) void refetchContract().then((again) => jumpTo(again.data));
            else failed(error);
          },
          onSettled: done,
        });
      });
    });
  };

  // QR 이 열림 = 서버가 아직 기다리는 중(WAITING_PEER)이고 s2 를 보는 중. 도착 띠 중(서버는 이미 PEER_JOINED 등)은 열림이 아니다
  const qrOpen = shown === 's2' && serverSection === 's2' && !leaving;
  // 앱(iOS, 안드로이드)에서만 하드웨어 뒤로와 밀기를 가로챈다. 화면이 스스로 떠나는 이동(leftRef)은 그대로 보내고,
  // 띠 중이면 끊지 않고 서버 구역으로 넘기기만, QR 이 열려 있으면 닫은 뒤 이어 한다
  const disablePrevention = usePreventRemove(Platform.OS !== 'web' && (qrOpen || (arrival !== null && !leaving)), ({ repeat }) => {
    if (leftRef.current) repeat();
    else if (arrival !== null) advance();
    else closeQrThen(repeat, true);
  });

  /** 화면이 스스로 떠나기 시작: 가로채기를 끄고 표시. 요청이 실패하면 undoLeave 로 되돌린다 */
  const startLeave = () => {
    leftRef.current = true;
    setLeaving(true);
    disablePrevention();
  };
  const undoLeave = () => {
    leftRef.current = false;
    setLeaving(false);
  };
  const leave = (go: () => void) => {
    startLeave();
    go();
  };
  const goHome = () => leave(() => router.dismissTo('/(tabs)/home'));
  const goChoose = () => leave(() => router.dismissTo('/connect'));
  /** 조건이 왔다는 띠. 두 번 눌러도 한 번만 연다 */
  const openTerms = () => {
    if (contractId !== undefined && !leftRef.current) leave(() => goNegotiate(contractId));
  };
  const goInvite = () => leave(() => router.replace({ pathname: '/connect/invite', params: { role: 'LENDER' } }));

  // 끝난 연결: 내가 끝냄은 늘 F2e, 상대가 끝냄과 3분 지남은 화면을 열었을 때 이미 끝나 있었으면(구역을 하나도 안 그림) F2e,
  // 보는 도중에 끝났으면 그 자리 알림창(a1, a2). 단 a1 「QR은 3분 안에 찍어야 해요」는 찍기 전(s2) 만료에만, 찍힌 뒤 만료는 F2e s3
  const watching = shown !== null;
  const expiredDialog = expiredBeforeScan(view.seen, detail?.joinedAt);
  const ended =
    stage?.kind === 'iEnded'
      ? { reason: stage.reason, by: 'ME' as const }
      : stage?.kind === 'peerEnded'
        ? { reason: stage.reason, by: 'PEER' as const }
        : stage?.kind === 'expired'
          ? { reason: 'CONNECT_EXPIRED' as const, by: null }
          : null;
  // 찍기 전 3분 지남은 a1 이 받는다(expiredDialog)
  const failedReason = ended && goesToNotConnected(ended.by, watching, expiredDialog) ? ended.reason : null;
  const failedBy = ended?.by ?? null;
  // 찍힌 뒤 3분 지남이면 F2e 라벨 줄이 「연결을 마치기 전에 3분이 지났어요」(주소 값 scanned=1)
  const failedScanned = failedReason === 'CONNECT_EXPIRED' && expiredAfterScan(view.seen, detail?.joinedAt);

  // 끝났거나 지나간 계약, 다른 흐름의 계약은 다른 주소로. 이 화면이 보일 때만.
  // leaving, closeFailures 도 의존성: 끊기, 거절 요청 중(leftRef)에 끝난 상세를 읽은 뒤 요청이 실패해 되돌리면 다시 돌아 F2e 로 간다
  const stageKind = stage?.kind;
  const otherTo = stage?.kind === 'otherFlow' ? stage.to : null;
  useEffect(() => {
    if (!focused || leftRef.current || contractId === undefined) return;
    const go =
      failedReason
        ? () => router.replace({ pathname: '/connect/failed', params: notConnectedParams(contractId, failedReason, failedBy, failedScanned) })
        : stageKind === 'elsewhere' || otherTo === 'contract'
          ? () => router.replace({ pathname: '/contract/[id]', params: { id: String(contractId) } })
          : otherTo === 'scan'
            ? // 찍는 쪽(빌리는 사람) 번호면 F2d 가 그 계약의 구역을 그리게 번호를 넘긴다(없으면 새 카메라 s1 이 열림)
              () => router.replace({ pathname: '/connect/scan', params: { contractId: String(contractId) } })
            : otherTo === 'invite'
              ? () => router.replace({ pathname: '/connect/invite', params: { contractId: String(contractId) } })
              : null;
    if (!go) return;
    // 스스로 떠나는 이동이라 가로채기(띠 중)를 끄고 보낸다
    leftRef.current = true;
    disablePrevention();
    go();
  }, [focused, leaving, closeFailures, failedReason, failedBy, failedScanned, stageKind, otherTo, contractId, router, disablePrevention]);

  // 웹 브라우저 뒤로처럼 막을 수 없는 이동으로 QR 이 열린 채 화면이 사라지면, 사라질 때 그 계약을 닫아 둔다(결과는 기다리지 않음).
  // 띠 중(서버는 이미 상대가 찍음)이면 닫지 않는다(확인 없이 끊지 않음, 연결은 남고 홈에서 다시 들어온다).
  // 마지막으로 그린 상태는 최대 3초 늦으므로 닫기 전에 상세를 다시 읽어 아직 WAITING_PEER 일 때만 닫는다(closeQrThen 과 같은 규칙).
  // 다시 읽기가 실패하면 닫지 않는다(모르는 상태에서 끊지 않음, 3분 뒤 서버가 끝냄)
  const qrOpenRef = useRef(false);
  useEffect(() => {
    qrOpenRef.current = qrOpen;
  }, [qrOpen]);
  useEffect(
    () => () => {
      if (!qrOpenRef.current || leftRef.current || contractId === undefined) return;
      void getContract(contractId)
        .then((fresh) => (closeQrDecision(fresh) === 'cancel' ? cancelConnect({ contractId, version: fresh.version }) : undefined))
        .catch(() => undefined)
        .then(() => refreshAfterConnectChange(queryClient, [contractKeys.all]));
    },
    [contractId, queryClient],
  );

  const onBack = () => {
    if (arrival !== null) advance();
    else if (qrOpen) closeQrThen(() => router.dismissTo('/connect'), true);
    else if (shown === 's2' || stage?.kind === 'expired') goChoose();
    else goHome();
  };

  const onSwitch = () => {
    if (qrOpen) closeQrThen(() => router.replace({ pathname: '/connect/invite', params: { role: 'LENDER' } }));
  };

  const newQr = () =>
    once((done) =>
      createJoin.mutate(
        { method: 'QR', myRole: 'LENDER' },
        {
          onSuccess: (join) => leave(() => router.replace({ pathname: '/connect/qr', params: { contractId: String(join.contractId) } })),
          onError: (error) => {
            // 그사이 주계좌가 없어졌으면 방식 고르기로 가서 들어오자마자 a0 을 연다(noAccount=1)
            if (errorCode(error) === 'ONBOARDING_INCOMPLETE') {
              leave(() => router.dismissTo({ pathname: '/connect', params: { noAccount: '1' } }));
            } else {
              toastConnectError(error);
            }
          },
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
  const endByMe = (
    reason: 'CONNECT_REJECTED' | 'CONNECT_CANCELLED',
    run: (id: number, options: EndOptions) => void,
    closeDialog: () => void,
  ) => {
    if (contractId === undefined) return;
    once((done) => {
      // 띠 중 가로채기에 막히지 않게 먼저 끈다
      startLeave();
      run(contractId, {
        onSuccess: () => router.replace({ pathname: '/connect/failed', params: notConnectedParams(contractId, reason, 'ME') }),
        onError: (error) => {
          undoLeave();
          closeDialog();
          toastConnectError(error);
        },
        onSettled: done,
      });
    });
  };
  const onReject = () => endByMe('CONNECT_REJECTED', (id, options) => reject.mutate(id, options), () => setA3Open(false));
  // 끊기는 지금 보고 있는 상세의 version 을 싣는다. 그사이 바뀌었으면 VERSION_CONFLICT → 훅이 다시 읽어 구역이 바뀐다
  const onDisconnect = () =>
    endByMe('CONNECT_CANCELLED', (id, options) => cancel.mutate({ contractId: id, version: detail?.version ?? 0 }, options), () => setA4Open(false));

  const progress = <StepProgress steps={CONNECT_STEPS} current={0} />;

  // 주소가 잘못됐거나 남의 약속, 지운 목업. 다시 읽기에서 없음, 당사자 아님(404, 403)이 오면
  // 앞서 읽은 상세(상대 이름, 휴대폰 일부, QR)가 있어도 더 보이지 않는다
  const loadCode = errorCode(contract.error);
  if (contractId === undefined || (loadCode && NOT_FOUND.has(loadCode))) {
    return (
      <Page title="약속 상대 연결" progress={progress} onBack={goChoose}>
        <View style={styles.message}>
          <Text style={styles.messageTitle}>약속을 찾을 수 없어요</Text>
          <Button label="처음으로" onPress={goChoose} />
        </View>
      </Page>
    );
  }
  if (!detail || gate === 'failed') {
    return (
      <Page title="약속 상대 연결" progress={progress} onBack={detail ? onBack : goChoose}>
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
  // 「연결 18:40」: connectedAt 만(shared/connectedTime.ts, 사용자 12.17 결정). 협상 전 s3 에서는 null 이라 줄을 숨기고 s5 에서 보인다
  const clock = formatTimeOfDay(connectedTimeOf(detail));
  const account = me.data?.primaryAccount;
  const myAccount = account ? `${account.bankName} ${account.maskedNumber}` : null;
  const offerArrived = stage?.kind === 'section' && stage.offerArrived;
  const held = gate === 'held';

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
        <Button label="맞아요" onPress={onApprove} busy={approve.isPending || held} />
        <Button kind="text" label="아니에요" onPress={() => setA3Open(true)} disabled={approve.isPending || held} />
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
        // 이 화면을 남겨 두면 보이지 않는 채 상세를 계속 읽다가 사용자 화면을 바꿀 수 있어 닫고 연다
        onPress={openTerms}
      />
    );
  }

  return (
    <Page title="약속 상대 연결" progress={progress} onBack={onBack} footer={footer}>
      {/* 처음 읽은 상태가 끝난 연결이면 구역(shown) 없이 F2e 로 보낸다 */}
      <View style={styles.body}>
        {shown === 's2' ? (
          <S2ShowQr
            qrState={qrState}
            token={qr.data?.token}
            ratio={remaining === null ? null : remaining / CONNECT_TTL_MS}
            clock={remaining === null ? null : formatClock(remaining)}
            onRetry={() => void qr.refetch()}
            retrying={qr.isFetching}
            onSwitch={onSwitch}
            switching={closingQr || cancel.isPending}
          />
        ) : null}
        {shown === 's3' ? (
          <S3WaitPeer peerName={peerName} peerCall={peerCall} clock={clock} onDisconnect={() => setA4Open(true)} disabled={held} />
        ) : null}
        {shown === 's4' ? <S4ConfirmPeer peerName={peerName} phoneMasked={detail.peer?.phoneMasked} myAccount={myAccount} /> : null}
        {shown === 's5' ? <S5Connected peerName={peerName} peerCall={peerCall} clock={clock} onHome={goHome} /> : null}
      </View>

      <A1QrExpired
        visible={stage?.kind === 'expired' && watching && expiredDialog && !a1Closed}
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
        visible={stage?.kind === 'peerEnded' && watching}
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
