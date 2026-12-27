// F4f 보내기 단계와 결과 확인, 주인 진성민(4.4.5). 순서와 돈 안전 규칙은 domain/fundFlow, 여기는 화면 단계만 맡는다.
// idle(상세로 고른 s1, s1b) → pin(s2) → sending(s2 보내는 중) → waiting(확인 중) → arrived(s4)
//   - PIN 이 맞으면 시도(새 요청번호)를 하나 열고 보낸다. 답을 잃으면 같은 번호, 같은 토큰으로 한 번만 다시 보낸다. 끝나지 않은 앞 시도가 있으면 보내지 않고 그 결과를 확인한다.
//   - 승인 토큰은 보내는 함수 안에만 둔다(상태, 주소, 저장소, 쿼리 저장소, 시도 기억에 넣지 않음).
//   - 화면을 떠나거나 계정이 바뀌면(세션 차례 번호) 확인을 멈추고 어떤 요청도 더 보내지 않는다.
//   - 실패한 뒤에는 새로 읽은 상세가 올 때까지 보내기를 잠근다(locked). 송금 결과로 안 실패면 약속이 처리 중에서 돌아올 때까지 잠근다.
//     그 밖에는 새로 읽은 상세가 처리 중이면 다른 송금이라 확인 중으로 간다.
//   - 보낸 요청이 늦게 닿을 수 있으면 승인 토큰이 끝날 때까지 새 PIN 을 받지 않는다(held).

import { useQueryClient } from '@tanstack/react-query';
import { useIsFocused, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { contractKeys, getContract } from '@/api/contract';
import { disburseLoan, getTransferByRequestNo } from '@/api/fund';
import { approvalLapseMs, type FundAlert, type FundDeps, type FundOutcome, type FundStart, followFund } from '@/domain/fundFlow';
import { approvalAlive } from '@/domain/pinCheck';
import { clockNow, elapsedMs } from '@/lib/elapsedClock';
import { newRequestKey } from '@/lib/requestKey';
import { onSessionChange, sessionGeneration } from '@/lib/session';
import { isSessionEndHandled } from '@/lib/sessionEnd';
import { useAliveRef } from '@/lib/useAliveRef';
import { beginFundAttempt, closeFundAttempt, fundHoldLeft, onFundAttemptsCleared, openFundAttempt } from '@/store/fundAttempts';
import type { PinApprovalResponse, TransferStatus } from '@/types';
import { toast } from '@/ui/toast';

import type { FundStage } from '../../../shared/hooks/fundStage';

export type FundStep = 'idle' | 'pin' | 'sending' | 'waiting' | 'arrived';
/** 떠 있는 실패 알림창. notReceived 와 returned 는 공통 알림창에 앱이 정한 문장 */
export type FundAlertShown = { alert: FundAlert | 'notReceived' | 'returned'; message: string | null };

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** 앱이 켜진 뒤 흐른 시간. 기기 시계를 앞으로 돌려도 승인 토큰이 일찍 끝난 것으로 보지 않는다(기기가 잠들면 더 기다릴 뿐) */
const steadyNow = () => {
  const stamp = clockNow();
  return stamp.mono ?? stamp.wall;
};

const toastUnresolved = () => toast('송금 결과를 아직 확인하지 못했어요', { sub: '다시 로그인한 뒤 약속에서 확인해 주세요' });

type Input = { contractId: number; userId: number; stage: FundStage; updatedAt: number; canSend: boolean };

export function useFundFlow({ contractId, userId, stage, updatedAt, canSend }: Input) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const alive = useAliveRef();
  /** 이 화면을 연 세션. 바뀌면 보내지도 확인하지도 않는다 */
  const [generation] = useState(sessionGeneration);
  const [step, setStep] = useState<FundStep>(() => (openFundAttempt(userId, contractId) ? 'waiting' : 'idle'));
  const [slow, setSlow] = useState(false);
  const [alert, setAlert] = useState<FundAlertShown | null>(null);
  const [arrival, setArrival] = useState<TransferStatus | null>(null);
  /** 보내기가 끝난 때. 그 뒤에 읽은 상세가 오면 비운다. lag 면 처리 중인 상세는 아직 옛것이라 건너뛴다 */
  const [lockedAt, setLockedAt] = useState<{ at: number; lag: boolean } | null>(null);
  /** 서버가 송금을 받은 것을 아는지. 모르면 확인 중 화면이 은행 답이라고 말하지 않는다 */
  const [accepted, setAccepted] = useState(false);
  const [held, setHeld] = useState(() => fundHoldLeft(userId, contractId, steadyNow()) > 0);
  /** 보내거나 확인하는 중. 하나가 끝나기 전에는 새로 시작하지 않는다 */
  const following = useRef(false);
  /** 확인하는 중인 시도 */
  const watched = useRef<FundStart['attempt']>(null);

  if (lockedAt !== null && !(lockedAt.lag && stage === 'sending') && updatedAt > lockedAt.at) setLockedAt(null);
  // 알림창을 띄운 사이 앞 요청이 늦게 닿았거나(처리 중, 도착) 약속이 취소되면 「보내기 전」이라는 옛 알림창을 거둔다
  const landed = lockedAt === null && (stage === 'sending' || stage === 'sent');
  if (alert !== null && (landed || (stage === 'cancelled' && (alert.alert === 'a12' || alert.alert === 'notReceived')))) setAlert(null);
  // PIN 을 누르는 사이 취소 요청이 왔거나 약속이 취소되면 PIN 을 거두고 그 화면을 보인다
  if (step === 'pin' && stage !== 'ready') setStep('idle');

  useEffect(() => {
    if (!held) return;
    const timer = setTimeout(() => setHeld(false), fundHoldLeft(userId, contractId, steadyNow()));
    return () => clearTimeout(timer);
  }, [contractId, held, userId]);

  // DEV 패널 「협상 목업 처음으로」가 시도 기억을 지우면 잠금도 기억대로 다시 센다
  useEffect(() => onFundAttemptsCleared(() => setHeld(fundHoldLeft(userId, contractId, steadyNow()) > 0)), [contractId, userId]);

  // 다른 화면에 가려지면 조회를 멈췄다가 다시 보이면 잇는다
  const focused = useIsFocused();
  const focus = useRef<{ on: boolean; waiting: (() => void)[] }>({ on: focused, waiting: [] });
  useEffect(() => {
    const now = focus.current;
    now.on = focused;
    if (focused) for (const go of now.waiting.splice(0)) go();
  }, [focused]);

  // 상세 다시 읽기 같은 다른 요청이 먼저 401 을 받아 로그인이 끝나면 확인도 멈춘다. 이동하기 전에 결과를 모른다고 알린다(직접 로그아웃은 빼고)
  useEffect(
    () =>
      onSessionChange(() => {
        if (following.current && !watched.current?.outcome && isSessionEndHandled(generation) && alive.current) toastUnresolved();
      }),
    [alive, generation],
  );

  const settle = useCallback(
    (outcome: FundOutcome, lag: boolean) => {
      if (outcome.kind === 'stopped') return;
      setSlow(false);
      if (outcome.kind === 'login') {
        if (outcome.unresolved) toastUnresolved();
        // 이동은 보통 공통 처리(lib/sessionEnd)가 한다. 코드 없는 401 처럼 거기서 맡지 않은 것만 여기서 보낸다
        if (!isSessionEndHandled(generation)) router.replace('/(auth)/login');
        return;
      }
      if (outcome.kind === 'done') {
        setArrival(outcome.transfer);
        setStep('arrived');
      } else {
        setStep('idle');
        setLockedAt({ at: Date.now(), lag });
        setHeld(fundHoldLeft(userId, contractId, steadyNow()) > 0);
        if (outcome.kind === 'alert') setAlert({ alert: outcome.alert, message: outcome.message });
        else if (outcome.kind === 'notReceived' || outcome.kind === 'returned') setAlert({ alert: outcome.kind, message: null });
      }
      void queryClient.invalidateQueries({ queryKey: contractKeys.all });
    },
    [contractId, generation, queryClient, router, userId],
  );

  const follow = useCallback(
    (start: FundStart, sender?: Pick<FundDeps, 'send' | 'approvalAlive'>) => {
      following.current = true;
      watched.current = start.attempt;
      setAccepted(false);
      const live = () => alive.current && generation === sessionGeneration();
      const shown = () => (focus.current.on ? Promise.resolve() : new Promise<void>((go) => focus.current.waiting.push(go)));
      void followFund(
        {
          ...sender,
          transfer: getTransferByRequestNo,
          contractStatus: async () => (await getContract(contractId)).status,
          sleep,
          now: steadyNow,
          shown,
          onAccepted: () => setAccepted(true),
          alive: live,
          onSlow: () => {
            setStep('waiting');
            setSlow(true);
          },
        },
        start,
      ).then(async (outcome) => {
        const { attempt } = start;
        const failed = outcome.kind === 'alert' || outcome.kind === 'notReceived' || outcome.kind === 'returned';
        // 가려진 동안 난 실패는 다시 보일 때 알린다. 그 전에 화면이 사라지면 시도에 남은 결과를 다시 들어온 화면이 알린다
        if (failed && !focus.current.on) {
          if (live()) void queryClient.invalidateQueries({ queryKey: contractKeys.all });
          await shown();
        }
        following.current = false;
        if (!live()) return;
        // 가려진 사이 같은 약속을 연 다른 화면이 이미 알렸으면 또 알리지 않는다
        const told = failed && attempt !== null && openFundAttempt(userId, contractId) !== attempt;
        // 결과를 보였으니 시도를 놓는다. 결과를 모르는 채 끝났으면(로그인, 볼 수 없음) 남겨 둔다
        if (attempt?.outcome) closeFundAttempt(userId, contractId, attempt, steadyNow());
        settle(told ? { kind: 'refresh' } : outcome, outcome.kind === 'alert' && Boolean(attempt?.requestNo));
      });
    },
    [alive, contractId, generation, queryClient, settle, userId],
  );

  // 들어올 때 앞 시도가 있거나, 보는 도중 약속이 처리 중이 되면(다른 기기에서 보냄) 보내지 않고 확인만 한다
  const mustWatch = step === 'waiting' || (step === 'idle' && stage === 'sending' && lockedAt === null);
  useEffect(() => {
    if (!mustWatch || following.current) return;
    follow({ kind: 'watch', attempt: openFundAttempt(userId, contractId) });
  }, [contractId, follow, mustWatch, userId]);

  const toPin = useCallback(() => {
    if (canSend && !held && lockedAt === null && stage === 'ready') setStep((now) => (now === 'idle' ? 'pin' : now));
  }, [canSend, held, lockedAt, stage]);

  const backToReady = useCallback(() => setStep((now) => (now === 'pin' ? 'idle' : now)), []);

  /** PIN 이 맞음. 같은 순간 두 번 불려도 시도가 하나라 한 번만 보낸다 */
  const onApproved = useCallback(
    (approval: PinApprovalResponse) => {
      if (step !== 'pin' || following.current || generation !== sessionGeneration()) return;
      const received = clockNow();
      const lapsesAt = (received.mono ?? received.wall) + approvalLapseMs(approval.expiresAt, received.wall);
      const attempt = beginFundAttempt(userId, contractId, newRequestKey, lapsesAt, steadyNow());
      if (!attempt) {
        setStep('waiting');
        return;
      }
      setStep('sending');
      follow(
        { kind: 'send', attempt },
        {
          send: (key) => disburseLoan(contractId, { approvalToken: approval.approvalToken }, key),
          approvalAlive: () => {
            const now = clockNow();
            return approvalAlive(approval.expiresAt, received.wall, now.wall, elapsedMs(received, now));
          },
        },
      );
    },
    [contractId, follow, generation, step, userId],
  );

  /** 화면에 그릴 단계. 보는 도중 상세로 먼저 안 것(처리 중, 도착)도 반영한다 */
  const shown: FundStep = step !== 'idle' ? step : stage === 'sending' && lockedAt === null ? 'waiting' : stage === 'sent' ? 'arrived' : 'idle';
  return {
    step: shown,
    /** a11 「확인하고 있어요」 */
    slowNotice: slow && shown === 'waiting',
    closeSlowNotice: useCallback(() => setSlow(false), []),
    alert,
    closeAlert: useCallback(() => setAlert(null), []),
    arrival,
    /** 서버가 송금을 받은 것을 앎 */
    accepted: accepted || stage === 'sending',
    locked: lockedAt !== null,
    held,
    toPin,
    backToReady,
    onApproved,
  };
}
