// F2d s1~s4 QR 찍기부터 연결됨까지, 피그마 1208 프론트 F2d 1258:26431 (12.10 틀, 머리는 12.16 말풍선), 빌리는 사람 화면, 주인 진성민
// 주소 /connect/scan 은 s1(카메라). 찍기(API-CTR-06)가 성공하면 응답을 캐시에 넣고(connectKeys.scan) 주소에 계약 번호만 붙인다(토큰은 넣지 않음).
// 그 뒤 계약 상세(API-CTR-02)를 다시 읽어(확인 중 3초) 서버 상태로 구역을 고른다(hooks/scanStage.ts).
// 내가 찍은 직후와 도윤님이 「맞아요」를 눌렀을 때 하단 고정 영역에 도착 띠를 띄우고, 띠를 누르거나 3초 뒤 넘긴다(shared/arrival.ts).
// 화면이 보이지 않거나 앱이 뒤에 있으면 카메라를 내리고 다시 읽기, 시계, 주소 옮기기를 멈춘다.

import { useIsFocused, useRouter } from 'expo-router';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { AppState, Text, View } from 'react-native';

import { useScanQr } from '@/api/connect';
import { useContract } from '@/api/contract';
import { MockQrInput } from '@/dev/MockQrInput';
import { callName } from '@/domain/people';
import { useSingleFlight } from '@/lib/useSingleFlight';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { NoticeBar } from '@/ui/NoticeBar';
import { Page } from '@/ui/Page';
import { StepProgress } from '@/ui/StepProgress';
import { useNow } from '@/ui/useNow';

import { advanceSection, ARRIVAL_MS, arrivalDue, emptyView, followArrival, type SectionView } from '../../shared/arrival';
import { errorCode, onboardingStep, toastConnectError } from '../../shared/connectErrors';
import { CONNECT_STEPS } from '../../shared/connectSteps';
import { A1QrUnusable } from './F2dScanQr.dialogs';
import { styles } from './F2dScanQr.styles';
import { type LastScan, scanArrivalBetween, type ScanArrival, scanDecision, scanRefetchInterval, type ScanSection, scanStage } from './hooks/scanStage';
import { S1ScanQr } from './S1ScanQr';

const NOT_FOUND = new Set(['CONTRACT_NOT_FOUND', 'NOT_PARTY']);
/** 찍기 실패 중 「이 QR은 쓸 수 없어요」(a1) */
const UNUSABLE_QR = new Set(['JOIN_EXPIRED', 'JOIN_ALREADY_USED', 'SELF_SCAN']);

/** 보이지 않는 동안 시계 간격(사실상 멈춤) */
const HIDDEN_TICK_MS = 60_000;

type ScanView = SectionView<ScanSection, ScanArrival>;

/** 앱이 앞에 있는지(백그라운드면 카메라를 내린다) */
function useAppActive(): boolean {
  const [active, setActive] = useState(AppState.currentState !== 'background');
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => setActive(state === 'active'));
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
  });
  const scan = useScanQr();
  // 요청은 한 번에 하나(같은 순간 두 번 누르기, 카메라가 같은 값을 여러 번 읽기 막기)
  const once = useSingleFlight();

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

  // 찍기: 쓸 수 없다고 답을 받은 값은 다시 보내지 않고, 방금 보낸 값은 2초 동안 무시(hooks/scanStage.ts)
  const lastScan = useRef<LastScan>(null);
  const deadValues = useRef(new Set<string>());
  const [a1Open, setA1Open] = useState(false);
  const leftRef = useRef(false);
  const leave = (go: () => void) => {
    leftRef.current = true;
    go();
  };

  const onScanned = (raw: string) => {
    const decision = scanDecision(raw, lastScan.current, Date.now(), deadValues.current);
    if (!decision.send) return;
    once((done) => {
      lastScan.current = { value: decision.value, at: Date.now() };
      scan.mutate(decision.value, {
        // 응답은 훅이 캐시에 넣었다. 주소에는 계약 번호만(같은 화면 안에서 s1 → 띠 → s2)
        onSuccess: (result) => router.setParams({ contractId: String(result.contractId) }),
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
        onSettled: done,
      });
    });
  };

  // 카메라는 s1 을 보는 중이고, 화면이 보이고, 앱이 앞에 있고, 찍기를 보내는 중이 아니고, a1 이 닫혀 있을 때만
  const cameraActive = shown === 's1' && contractId === undefined && focused && appActive && !scan.isPending && !a1Open;

  // 끝났거나 지나간 계약, 다른 흐름의 계약은 다른 주소로. 이 화면이 보일 때만
  const stageKind = stage?.kind;
  const otherTo = stage?.kind === 'otherFlow' ? stage.to : null;
  useEffect(() => {
    if (!focused || leftRef.current || contractId === undefined) return;
    const id = String(contractId);
    const go =
      stageKind === 'ended'
        ? () => router.replace('/connect/failed')
        : stageKind === 'elsewhere' || otherTo === 'contract'
          ? () => router.replace({ pathname: '/contract/[id]', params: { id } })
          : otherTo === 'qr'
            ? () => router.replace({ pathname: '/connect/qr', params: { contractId: id } })
            : null;
    if (!go) return;
    leftRef.current = true;
    go();
  }, [focused, stageKind, otherTo, contractId, router]);

  const goChoose = () => leave(() => router.dismissTo('/connect'));
  const onBack = () => {
    if (arrival !== null) advance();
    else goChoose();
  };

  const progress = <StepProgress steps={CONNECT_STEPS} current={0} />;
  const title = '대면 계약, QR 찍고 확인';

  // 주소가 잘못됐거나 남의 약속(404, 403)이면 앞서 읽은 상세가 있어도 더 보이지 않는다
  const loadCode = errorCode(contract.error);
  if (contractId !== undefined && loadCode && NOT_FOUND.has(loadCode)) {
    return (
      <Page title={title} progress={progress} onBack={goChoose}>
        <View style={styles.message}>
          <Text style={styles.messageTitle}>약속을 찾을 수 없어요</Text>
          <Button label="처음으로" onPress={goChoose} />
        </View>
      </Page>
    );
  }
  // 계약 번호가 있는데 아직 상세가 없음(찍은 직후에는 s1 을 둔 채 기다림)
  if (contractId !== undefined && !detail && shown !== 's1') {
    return (
      <Page title={title} progress={progress} onBack={goChoose}>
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

  const peerCall = callName(detail?.peer?.name ?? '상대');

  let footer: ReactNode = undefined;
  if (arrival) {
    const text = arrival.kind === 'scanned' ? `${peerCall}님 QR을 찍었어요` : `${peerCall}님이 「맞아요」를 눌렀어요`;
    footer = <NoticeBar text={text} onPress={advance} progress={1 - (now - arrival.at) / ARRIVAL_MS} />;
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
              devInput={__DEV__ ? <MockQrInput onScan={onScanned} disabled={scan.isPending || contractId !== undefined} /> : undefined}
            />
          </>
        ) : null}
      </View>

      <A1QrUnusable visible={a1Open} onClose={() => setA1Open(false)} />
    </Page>
  );
}
