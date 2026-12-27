// F2d s1~s4 QR 찍기부터 연결됨까지, 피그마 1208 프론트 F2d 1258:26431 (12.10 틀, 머리는 12.16 말풍선), 빌리는 사람 화면, 주인 진성민
// 주소 /connect/scan 은 s1(카메라). 찍기(API-CTR-06)가 성공하면 응답을 캐시에 넣고(connectKeys.scan) 주소에 계약 번호만 붙인다(토큰은 넣지 않음).
// 그 뒤 계약 상세(API-CTR-02)를 다시 읽어(확인 중 3초) 서버 상태로 구역을 고른다(hooks/scanStage.ts).
// 내가 찍은 직후와 도윤님이 「맞아요」를 눌렀을 때 하단 고정 영역에 도착 띠를 띄우고, 띠를 누르거나 3초 뒤 넘긴다(shared/arrival.ts).
// 화면이 보이지 않거나 앱이 뒤에 있으면 카메라를 내리고 다시 읽기, 시계, 주소 옮기기를 멈춘다.
// 끝난 연결: 내가 끝냄(a2, a4 뒤, 다른 기기)과 3분 지남은 F2e, 보는 도중 상대가 끝냄은 a3, 열었을 때 이미 끝나 있었으면 F2e(끝난 이유와 끝낸 사람을 주소 값으로).
// 상대가 이미 붙은 뒤(s2, s3)에는 확인 없이 끊지 않는다(사용자 12.17 결정 2): 앱 뒤로 버튼, 앱의 안드로이드 뒤로와 iOS 밀기는
// a4 「연결을 끊을까요?」를 열고, 「끊기」만 API-CTR-10 을 부른다. 웹은 가로채지 않고(「사이트에서 나갈까요?」 창), 웹 브라우저 뒤로로
// 화면이 사라져도 끊지 않는다(연결은 남고 다시 열면 같은 구역). 띠 중 뒤로는 끊지 않고 다음 구역으로 넘긴다.

import { useIsFocused, useRouter } from 'expo-router';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { AppState, Platform, Text, View } from 'react-native';

import { useCancelConnect, useConfirmPeer, useRejectConnect, useScanQr, useScanResult } from '@/api/connect';
import { useContract } from '@/api/contract';
import { useMe } from '@/api/user';
import { MockQrInput } from '@/dev/MockQrInput';
import { callName } from '@/domain/people';
import { formatTimeOfDay } from '@/domain/remaining';
import { useNavigateOnce } from '@/lib/useNavigateOnce';
import { usePreventRemove } from '@/lib/usePreventRemove';
import { useSingleFlight } from '@/lib/useSingleFlight';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { NoticeBar } from '@/ui/NoticeBar';
import { Page } from '@/ui/Page';
import { StepProgress } from '@/ui/StepProgress';
import { toast } from '@/ui/toast';
import { useNow } from '@/ui/useNow';

import { advanceSection, ARRIVAL_MS, arrivalDue, emptyView, followArrival, type SectionView } from '../../shared/arrival';
import { errorCode, onboardingStep, toastConnectError } from '../../shared/connectErrors';
import { useEntryGate } from '../../shared/useEntryGate';
import { CONNECT_STEPS } from '../../shared/connectSteps';
import { connectedTimeOf } from '../../shared/connectedTime';
import { goesToNotConnected, notConnectedParams } from '../../shared/F2eNotConnected/hooks/notConnectedView';
import { A1QrUnusable, A2NotPeer, A3PeerEnded, A4Disconnect } from './F2dScanQr.dialogs';
import { styles } from './F2dScanQr.styles';
import { holdsBeforeFirstRead, type LastScan, scanAccount, scanArrivalBetween, type ScanArrival, scanDecision, scanRefetchInterval, type ScanSection, scanStage } from './hooks/scanStage';
import { S1ScanQr } from './S1ScanQr';
import { S2ConfirmPeer } from './S2ConfirmPeer';
import { S3WaitPeer } from './S3WaitPeer';
import { S4Connected } from './S4Connected';

const NOT_FOUND = new Set(['CONTRACT_NOT_FOUND', 'NOT_PARTY']);
/** 찍기 실패 중 「이 QR은 쓸 수 없어요」(a1) */
const UNUSABLE_QR = new Set(['JOIN_EXPIRED', 'JOIN_ALREADY_USED', 'SELF_SCAN']);

/** 보이지 않는 동안 시계 간격(사실상 멈춤) */
const HIDDEN_TICK_MS = 60_000;

type ScanView = SectionView<ScanSection, ScanArrival>;

/** 앱이 앞에 있는지(백그라운드면 카메라를 내린다). 처음 값과 바뀔 때 같은 기준(background 만 뒤로 봄, iOS inactive 는 앞) */
function useAppActive(): boolean {
  const [active, setActive] = useState(AppState.currentState !== 'background');
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => setActive(state !== 'background'));
    return () => subscription.remove();
  }, []);
  return active;
}

type Props = { contractId: number | undefined };

export function F2dScanQr({ contractId }: Props) {
  const router = useRouter();
  const focused = useIsFocused();
  const appActive = useAppActive();
  const contract = useContract(contractId, {
    // 보이지 않거나 없는 약속(404, 403)이면 다시 읽지 않는다
    refetchInterval: (query) => {
      if (!focused) return false;
      const code = errorCode(query.state.error);
      if (code && NOT_FOUND.has(code)) return false;
      return scanRefetchInterval(query.state.data);
    },
    // 인터넷이 끊겨도 읽기를 시작해 실패로 끝낸다. 기본값이면 멈춘 채 「다시 불러오기」가 끝나지 않는다
    networkMode: 'always',
  });
  // 못 읽은 채 나갔다 돌아왔으면 첫 다시 읽기가 끝날 때까지 바꾸는 버튼을 잠그고, 실패하면 「불러오지 못했어요」(shared/entryRead.ts)
  const gate = useEntryGate(contractId, contract);
  // 내 주계좌: 내 정보(API-USR-19)의 지금 주계좌, 아직 못 읽었으면 찍기 응답(API-CTR-06 myPrimaryAccount)(hooks/scanStage.ts scanAccount)
  const scanned = useScanResult(contractId);
  const me = useMe();
  const scan = useScanQr();
  const confirm = useConfirmPeer();
  const reject = useRejectConnect();
  const cancel = useCancelConnect();
  // 요청은 한 번에 하나(같은 순간 두 번 누르기, 카메라가 같은 값을 여러 번 읽기 막기)
  const once = useSingleFlight();
  // 요청 없이 옮기기만 하는 버튼(「조건 쓰기」)
  const navigateOnce = useNavigateOnce();

  const detail = contractId === undefined ? undefined : contract.data;
  const stage = detail ? scanStage(detail) : null;
  // 주소에 계약 번호가 없으면 s1(카메라), 있으면 서버 구역
  const serverSection: ScanSection | null = contractId === undefined ? 's1' : stage?.kind === 'section' ? stage.section : null;

  // 보이는 구역과 도착 띠. 서버 구역이 바뀌면 그리는 중에 바로 맞춘다(효과 대신, React 「이전 값으로 상태 고치기」)
  const now = useNow(focused ? 250 : HIDDEN_TICK_MS);
  const [view, setView] = useState<ScanView>(emptyView());
  if (serverSection && serverSection !== view.seen) setView(followArrival(view, serverSection, now, scanArrivalBetween));
  else if (arrivalDue(view, now)) setView(advanceSection(view));
  const { shown, arrival } = view;
  const advance = () => setView(advanceSection(view));

  // 주소가 잘못됐거나 남의 약속(404, 403): 앞서 읽은 상세가 있어도 「약속을 찾을 수 없어요」 판(아래). 이 판에는 a4 가 없어 뒤로를 가로채지 않는다
  const loadCode = errorCode(contract.error);
  const notFound = contractId !== undefined && loadCode !== undefined && NOT_FOUND.has(loadCode);
  // 찍기 성공 뒤 첫 상세를 아직 못 읽음(읽는 중, 첫 읽기 실패): 앱 뒤로로 떠나 계약 번호를 잃지 않게 붙잡는다(hooks/scanStage.ts)
  const holding = holdsBeforeFirstRead({
    contractId,
    hasDetail: detail !== undefined,
    notFound,
    scannedAt: scanned.data?.receivedAt,
    now,
  });
  /** 붙잡는 동안의 뒤로: 떠나지 않고, 첫 읽기가 실패해 있으면 다시 불러온다 */
  const holdBack = () => {
    if (contract.isError && !contract.isFetching) void contract.refetch();
  };

  const [a1Open, setA1Open] = useState(false);
  const [a2Open, setA2Open] = useState(false);
  const [a4Open, setA4Open] = useState(false);

  // 화면이 스스로 떠나는 중(leftRef: 효과, 가로채기에서 바로 읽음 / leaving: 다시 그려 가로채기 조건에 반영)
  const leftRef = useRef(false);
  const [leaving, setLeaving] = useState(false);

  // 상대가 붙은 뒤(s2, s3, 또는 찍은 직후 띠 중)에는 앱의 하드웨어 뒤로와 밀기를 가로챈다. 웹은 가로채지 않는다(결정 2).
  // a4 는 서버 구역(stage section)일 때만 열린다. 끝난 연결, 「약속을 찾을 수 없어요」 판 등 a4 를 못 여는 상태에서는 가로채지 않는다(뒤로가 막혀 갇히지 않게).
  // 찍기(API-CTR-06)를 보내는 중과 찍기 성공 뒤 첫 상세를 못 읽은 동안(holding)도 가로채고 떠나지 않는다
  // (서버에는 붙었는데 화면이 떠나 계약 번호를 잃지 않게. 첫 읽기가 실패해 있으면 다시 불러온다)
  const confirming = shown === 's2' || shown === 's3';
  // 「불러오지 못했어요」 판(gate failed)에도 a4 가 없어 가로채지 않는다
  const canAskDisconnect = confirming && stage?.kind === 'section' && !notFound && gate !== 'failed';
  const disablePrevention = usePreventRemove(
    Platform.OS !== 'web' && !leaving && !notFound && (canAskDisconnect || arrival !== null || scan.isPending || holding),
    () => {
      if (leftRef.current || scan.isPending) return;
      if (holding) holdBack();
      else if (arrival !== null) advance();
      else askDisconnect();
    },
  );
  /**
   * a4 열기. 「맞아요」 요청이 도는 동안은 열지 않는다(요청은 한 번에 하나라 그사이 「끊기」가 조용히 무시되지 않게).
   * 돌아와 첫 다시 읽기를 기다리는 동안(held)의 뒤로는 아직 옛 상세라 a4 대신 알린다(느린 망이면 20초 넘게 걸려 멈춘 것처럼 보이지 않게)
   */
  function askDisconnect() {
    if (gate === 'held') toast('불러오는 중이에요');
    else if (!confirm.isPending && gate === 'open') setA4Open(true);
  }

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

  // 찍기: 쓸 수 없다고 답을 받은 값은 다시 보내지 않고, 방금 보낸 값은 2초 동안 무시(hooks/scanStage.ts)
  const lastScan = useRef<LastScan>(null);
  const deadValues = useRef(new Set<string>());
  // 찍기가 성공해 주소에 계약 번호를 붙이는 중(요청이 끝난 뒤 주소가 바뀌기 전 한 번의 그리기에서 카메라가 다시 켜지지 않게)
  const [scanJoined, setScanJoined] = useState(false);
  const onScanned = (raw: string) => {
    const decision = scanDecision(raw, lastScan.current, Date.now(), deadValues.current);
    if (!decision.send) return;
    once((done) => {
      lastScan.current = { value: decision.value, at: Date.now() };
      scan.mutate(decision.value, {
        // 응답은 훅이 캐시에 넣었다. 주소에는 계약 번호만(같은 화면 안에서 s1 → 띠 → s2)
        onSuccess: (result) => {
          setScanJoined(true);
          router.setParams({ contractId: String(result.contractId) });
        },
        onError: (error) => {
          const code = errorCode(error);
          if (code && UNUSABLE_QR.has(code)) {
            deadValues.current.add(decision.value);
            setA1Open(true);
          } else if (code === 'ONBOARDING_INCOMPLETE' && onboardingStep(error) === 'ACCOUNT') {
            // 주계좌가 없으면 방식 고르기로 돌아가 들어오자마자 a0 을 연다(F2a 와 같은 길, noAccount=1)
            leave(() => router.dismissTo({ pathname: '/connect', params: { noAccount: '1' } }));
          } else {
            toastConnectError(error);
          }
        },
        onSettled: () => {
          // 2초 무시는 응답을 받은 때부터 센다(응답이 늦어도 카메라가 다시 켜지자마자 같은 값을 보내지 않게)
          lastScan.current = { value: decision.value, at: Date.now() };
          done();
        },
      });
    });
  };

  // 카메라는 s1 을 보는 중이고, 화면이 보이고, 앱이 앞에 있고, 찍기를 보내는 중이나 막 성공한 뒤가 아니고, a1 이 닫혀 있을 때만
  const cameraActive = shown === 's1' && contractId === undefined && !scanJoined && focused && appActive && !scan.isPending && !a1Open;

  // 끝난 연결: 내가 끝냄은 늘 F2e, 상대가 끝냄은 화면을 열었을 때 이미 끝나 있었으면(구역을 하나도 안 그림) F2e, 보는 도중이면 a3.
  // 3분 지남(찍은 뒤 만료 포함, API v0.6.30 expiresAt)은 F2d 에 만료 알림창이 없어 보는 도중이어도 F2e s3.
  // F2d 의 계약은 늘 내가 찍은 뒤라 scanned=1(F2e 라벨 줄 「연결을 마치기 전에 3분이 지났어요」)
  const watching = shown !== null;
  const ended =
    stage?.kind === 'ended'
      ? { reason: stage.reason, by: stage.by }
      : stage?.kind === 'peerEnded'
        ? { reason: stage.reason, by: 'PEER' as const }
        : null;
  const failedReason = ended && goesToNotConnected(ended.by, watching, false) ? ended.reason : null;
  const failedBy = ended?.by ?? null;

  // 끝났거나 지나간 계약, 다른 흐름의 계약은 다른 주소로. 이 화면이 보일 때만.
  // leaving 도 의존성: 끊기, 거절 요청 중(leftRef)에 만료를 읽은 뒤 요청이 실패해 undoLeave 로 되돌리면 다시 돌아 F2e 로 간다
  const stageKind = stage?.kind;
  const otherTo = stage?.kind === 'otherFlow' ? stage.to : null;
  useEffect(() => {
    if (!focused || leftRef.current || contractId === undefined) return;
    const id = String(contractId);
    const go =
      failedReason
        ? () => router.replace({ pathname: '/connect/failed', params: notConnectedParams(contractId, failedReason, failedBy, true) })
        : stageKind === 'elsewhere' || otherTo === 'contract'
          ? () => router.replace({ pathname: '/contract/[id]', params: { id } })
          : otherTo === 'qr'
            ? () => router.replace({ pathname: '/connect/qr', params: { contractId: id } })
            : otherTo === 'invite'
              ? () => router.replace({ pathname: '/connect/invite', params: { contractId: id } })
              : null;
    if (!go) return;
    // 스스로 떠나는 이동이라 가로채기를 끄고 보낸다
    leftRef.current = true;
    disablePrevention();
    go();
  }, [focused, leaving, failedReason, failedBy, stageKind, otherTo, contractId, router, disablePrevention]);

  const onConfirm = () => {
    if (contractId === undefined) return;
    // 성공하면 훅이 상세를 다시 읽어 s3 으로(내가 누른 일이라 띠 없이). INVALID_STATE 도 다시 읽은 상태로 구역을 고른다
    once((done) => confirm.mutate(contractId, { onError: toastConnectError, onSettled: done }));
  };

  /** 내가 끝내는 요청(a2 아니에요, a4 끊기). 성공하면 F2e, 실패하면 알림창을 닫고 안내(훅이 다시 읽어 구역을 고름) */
  type EndOptions = { onSuccess: () => void; onError: (error: unknown) => void; onSettled: () => void };
  const endByMe = (
    reason: 'CONNECT_REJECTED' | 'CONNECT_CANCELLED',
    run: (id: number, options: EndOptions) => void,
    closeDialog: () => void,
  ) => {
    if (contractId === undefined) return;
    once((done) => {
      // 가로채기에 막히지 않게 먼저 끈다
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
  const onReject = () => endByMe('CONNECT_REJECTED', (id, options) => reject.mutate(id, options), () => setA2Open(false));
  // 끊기는 지금 보고 있는 상세의 version 을 싣는다(API v0.6.30). 그사이 바뀌었으면 VERSION_CONFLICT → 훅이 다시 읽어 구역이 바뀐다
  const onDisconnect = () =>
    endByMe('CONNECT_CANCELLED', (id, options) => cancel.mutate({ contractId: id, version: detail?.version ?? 0 }, options), () => setA4Open(false));

  // s4 「조건 쓰기」: replace(이 화면을 남겨 두면 보이지 않는 채 상세를 읽다가 사용자 화면을 바꿀 수 있다)
  const onWrite = () => {
    if (contractId === undefined) return;
    navigateOnce(() => leave(() => router.replace({ pathname: '/contract/[id]/negotiate', params: { id: String(contractId) } })));
  };

  const onBack = () => {
    // 찍기를 보내는 중, 찍은 뒤 첫 상세를 못 읽은 동안은 떠나지 않는다(위 가로채기와 같은 이유)
    if (scan.isPending) return;
    if (holding) holdBack();
    else if (arrival !== null) advance();
    else if (canAskDisconnect) askDisconnect();
    else if (shown === 's4') goHome();
    else goChoose();
  };

  const progress = <StepProgress steps={CONNECT_STEPS} current={0} />;
  const title = '대면 계약, QR 찍고 확인';

  // 주소가 잘못됐거나 남의 약속(404, 403)이면 앞서 읽은 상세가 있어도 더 보이지 않는다
  if (notFound) {
    return (
      <Page title={title} progress={progress} onBack={goChoose}>
        <View style={styles.message}>
          <Text style={styles.messageTitle}>약속을 찾을 수 없어요</Text>
          <Button label="처음으로" onPress={goChoose} />
        </View>
      </Page>
    );
  }
  // 계약 번호가 있는데 아직 상세가 없음(찍은 직후에는 s1 을 둔 채 기다림. 첫 읽기가 실패하면 s1 이어도 안내).
  // 뒤로는 onBack: 찍은 뒤 3분 안이면 떠나지 않고 다시 불러오기, 그 밖은 방식 고르기
  // 못 읽은 채 나갔다 돌아와 또 실패했을 때도 같은 판(옛 상세의 「맞아요」를 열어 두지 않음)
  if (contractId !== undefined && (gate === 'failed' || (!detail && (shown !== 's1' || contract.isError)))) {
    return (
      <Page title={title} progress={progress} onBack={onBack}>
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

  const peerName = detail?.peer?.name ?? scanned.data?.peer.name ?? '상대';
  const peerCall = callName(peerName);
  const phoneMasked = detail?.peer?.phoneMasked ?? scanned.data?.peer.phoneMasked;
  const account = scanAccount(me.data, scanned.data);
  const myAccount = account ? `${account.bankName} ${account.maskedNumber}` : null;
  // 「연결 18:40」: connectedAt 만(shared/connectedTime.ts, 사용자 12.17 결정). 협상 전 s3 에서는 null 이라 줄을 숨기고 s4 에서 보인다
  const clock = formatTimeOfDay(connectedTimeOf(detail));
  const held = gate === 'held';
  const busyEnding = reject.isPending || cancel.isPending;

  let footer: ReactNode = undefined;
  if (arrival) {
    const text = arrival.kind === 'scanned' ? `${peerCall}님 QR을 찍었어요` : `${peerCall}님이 「맞아요」를 눌렀어요`;
    footer = <NoticeBar text={text} onPress={advance} progress={1 - (now - arrival.at) / ARRIVAL_MS} />;
  } else if (shown === 's2') {
    footer = (
      <View style={styles.footer}>
        <Button label="맞아요" onPress={onConfirm} busy={confirm.isPending || held} disabled={busyEnding} />
        <Button kind="text" label="아니에요" onPress={() => setA2Open(true)} disabled={confirm.isPending || busyEnding || held} />
      </View>
    );
  }

  return (
    <Page title={title} progress={progress} onBack={onBack} footer={footer}>
      <View style={styles.body}>
        {shown === 's1' ? (
          <>
            {/* 피그마 F2d 머리 1961:551(12.16): 라벨 줄 「빌리는 사람 화면」 그대로(사용자 12.17 결정 5).
                큰 문장의 「도윤님」은 찍기 전이라 이름을 몰라 「상대」로 쓴다(a1 본문과 같은 처리) */}
            <BubbleHeader otter="peek" lead={{ kind: 'note', text: '빌리는 사람 화면' }} title={'상대 화면의 QR을\n찍어 주세요'} />
            <S1ScanQr
              cameraActive={cameraActive}
              onScanned={onScanned}
              devInput={__DEV__ ? <MockQrInput onScan={onScanned} disabled={scan.isPending || scanJoined || contractId !== undefined} /> : undefined}
            />
          </>
        ) : null}
        {shown === 's2' ? <S2ConfirmPeer peerName={peerName} phoneMasked={phoneMasked} myAccount={myAccount} /> : null}
        {shown === 's3' ? <S3WaitPeer peerName={peerName} peerCall={peerCall} clock={clock} onDisconnect={askDisconnect} disabled={held} /> : null}
        {shown === 's4' ? <S4Connected peerName={peerName} clock={clock} onWrite={onWrite} /> : null}
      </View>

      <A1QrUnusable visible={a1Open} onClose={() => setA1Open(false)} />
      <A2NotPeer
        visible={a2Open && shown === 's2' && stage?.kind === 'section'}
        peerCall={peerCall}
        busy={reject.isPending}
        onReject={onReject}
        onClose={() => setA2Open(false)}
      />
      <A3PeerEnded
        visible={stage?.kind === 'peerEnded' && watching}
        peerCall={peerCall}
        reason={stage?.kind === 'peerEnded' ? stage.reason : 'CONNECT_REJECTED'}
        onClose={goHome}
      />
      <A4Disconnect
        visible={a4Open && confirming && arrival === null && stage?.kind === 'section'}
        busy={cancel.isPending}
        onDisconnect={onDisconnect}
        onClose={() => setA4Open(false)}
      />
    </Page>
  );
}
