// F4f 보내기 단계와 결과 확인, 주인 진성민(4.4.5). 순서와 돈 안전 규칙은 domain/fundFlow, 여기는 화면 단계만 맡는다.
// idle(상세로 고른 s1, s1b) → pin(s2) → sending(s2 보내는 중) → waiting(확인 중) → arrived(s4)
//   - PIN 이 맞으면 시도(새 요청번호)를 하나 열고 한 번 보낸다. 끝나지 않은 앞 시도가 있으면 보내지 않고 그 결과를 확인한다.
//   - 승인 토큰은 보내는 함수 안에만 둔다(상태, 주소, 저장소, 쿼리 저장소, 시도 기억에 넣지 않음).
//   - 화면을 떠나거나 계정이 바뀌면(세션 차례 번호) 확인을 멈추고 어떤 요청도 더 보내지 않는다.
//   - 실패한 뒤에는 그 뒤에 새로 읽은 상세가 처리 중이 아닐 때까지 보내기를 잠근다(locked). 옛 상세로 다시 보내지 않게.

import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { contractKeys, getContract } from '@/api/contract';
import { disburseLoan, getTransferByRequestNo } from '@/api/fund';
import { type FundAlert, type FundOutcome, type FundStart, followFund } from '@/domain/fundFlow';
import { newRequestKey } from '@/lib/requestKey';
import { sessionGeneration } from '@/lib/session';
import { useAliveRef } from '@/lib/useAliveRef';
import { beginFundAttempt, closeFundAttempt, openFundAttempt } from '@/store/fundAttempts';
import type { PinApprovalResponse, TransferStatus } from '@/types';
import { toast } from '@/ui/toast';

import type { FundStage } from '../../../shared/hooks/fundStage';

export type FundStep = 'idle' | 'pin' | 'sending' | 'waiting' | 'arrived';
/** 떠 있는 실패 알림창. notReceived 와 returned 는 공통 알림창에 앱이 정한 문장 */
export type FundAlertShown = { alert: FundAlert | 'notReceived' | 'returned'; message: string | null };

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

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
  /** 보내기가 끝난 때. 그 뒤에 읽은 상세가 처리 중이 아니면 비운다 */
  const [lockedAt, setLockedAt] = useState<number | null>(null);
  /** 보내거나 확인하는 중. 하나가 끝나기 전에는 새로 시작하지 않는다 */
  const following = useRef(false);

  if (lockedAt !== null && stage !== 'sending' && updatedAt > lockedAt) setLockedAt(null);
  // PIN 을 누르는 사이 취소 요청이 왔거나 약속이 취소되면 PIN 을 거두고 그 화면을 보인다
  if (step === 'pin' && stage !== 'ready') setStep('idle');

  const settle = useCallback(
    (outcome: FundOutcome) => {
      if (outcome.kind === 'stopped') return;
      setSlow(false);
      if (outcome.kind === 'login') {
        if (outcome.unresolved) toast('송금 결과를 아직 확인하지 못했어요', { sub: '다시 로그인한 뒤 약속에서 확인해 주세요' });
        router.replace('/(auth)/login');
        return;
      }
      if (outcome.kind === 'done') {
        setArrival(outcome.transfer);
        setStep('arrived');
      } else {
        setStep('idle');
        setLockedAt(Date.now());
        if (outcome.kind === 'alert') setAlert({ alert: outcome.alert, message: outcome.message });
        else if (outcome.kind === 'notReceived' || outcome.kind === 'returned') setAlert({ alert: outcome.kind, message: null });
      }
      void queryClient.invalidateQueries({ queryKey: contractKeys.all });
    },
    [queryClient, router],
  );

  const follow = useCallback(
    (start: FundStart, send?: (key: string) => Promise<{ requestNo: string }>) => {
      following.current = true;
      const live = () => alive.current && generation === sessionGeneration();
      void followFund(
        {
          send,
          transfer: getTransferByRequestNo,
          contractStatus: async () => (await getContract(contractId)).status,
          sleep,
          now: Date.now,
          alive: live,
          onSlow: () => {
            setStep('waiting');
            setSlow(true);
          },
        },
        start,
      ).then((outcome) => {
        following.current = false;
        if (!live()) return;
        // 결과를 보였으니 시도를 놓는다. 결과를 모르는 채 끝났으면(로그인, 볼 수 없음) 남겨 둔다
        if (start.attempt?.outcome) closeFundAttempt(userId, contractId, start.attempt);
        settle(outcome);
      });
    },
    [alive, contractId, generation, settle, userId],
  );

  // 들어올 때 앞 시도가 있거나, 보는 도중 약속이 처리 중이 되면(다른 기기에서 보냄) 보내지 않고 확인만 한다
  const mustWatch = step === 'waiting' || (step === 'idle' && stage === 'sending' && lockedAt === null);
  useEffect(() => {
    if (!mustWatch || following.current) return;
    follow({ kind: 'watch', attempt: openFundAttempt(userId, contractId) });
  }, [contractId, follow, mustWatch, userId]);

  const toPin = useCallback(() => {
    if (canSend && lockedAt === null && stage === 'ready') setStep((now) => (now === 'idle' ? 'pin' : now));
  }, [canSend, lockedAt, stage]);

  const backToReady = useCallback(() => setStep((now) => (now === 'pin' ? 'idle' : now)), []);

  /** PIN 이 맞음. 같은 순간 두 번 불려도 시도가 하나라 한 번만 보낸다 */
  const onApproved = useCallback(
    (approval: PinApprovalResponse) => {
      if (step !== 'pin' || following.current || generation !== sessionGeneration()) return;
      const attempt = beginFundAttempt(userId, contractId, newRequestKey);
      if (!attempt) {
        setStep('waiting');
        return;
      }
      setStep('sending');
      follow({ kind: 'send', attempt }, (key) => disburseLoan(contractId, { approvalToken: approval.approvalToken }, key));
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
    locked: lockedAt !== null,
    toPin,
    backToReady,
    onApproved,
  };
}
