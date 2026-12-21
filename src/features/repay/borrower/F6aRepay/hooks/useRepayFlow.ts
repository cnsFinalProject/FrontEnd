// 앱으로 갚기(F6a, F6g)의 단계와 보내기, 주인 탁유진(10번)
// 단계: reading(들어올 때 회차를 새로 읽음) → confirm(s2 보낼 돈 확인) → pin(s3 PIN) → sending(s3 보내는 중) → waiting(a7 확인 중) → done(s4 다 갚았어요).
// 처음 단계는 들어올 때 새로 읽은 회차(API-TR-03)로 한 번만 정한다(repayEntry). 결과를 모르는 갚기가 있으면 보내지 않고 a7 부터 지켜본다.
// 그 뒤 다시 읽기(다른 화면의 무효화 등)로 단계를 뒤집지 않는다. 알림창을 닫고 s2 로 갈 때만 다시 읽어 정한다(새 번호, 새 PIN 으로 다시).
// 보내기와 결과 확인 순서는 domain/repayFlow(followRepay). 이 훅은 화면 단계와 이동만 맡는다.
// 돈 안전
//   - 승인 토큰과 요청번호는 이 시도의 함수 안에만 둔다(상태, 주소, 저장소, 쿼리 캐시, 로그에 넣지 않음). 토큰은 PIN 화면이 받은 바로 그때 한 번 쓴다.
//   - PIN 이 맞은 뒤 보내기는 한 번만(sendingRef). 결과를 모르면 다시 보내지 않고 조회부터(followRepay). 확실히 실패한 뒤에만 새 번호와 새 PIN.
//   - 보내는 동안 5초가 지나면 a7 화면으로 넘어간다(응답이 오래 걸려도). a7 은 3초마다 조용히 보고, 화면을 떠나면 멈춘다. 다시 보내기 버튼은 없다.
//   - 금액은 회차 금액(서버 값) 그대로 보낸다. 끝난 뒤 남은 돈, 회차, 영수증은 서버에서 새로 읽는다(약속, 홈 요약, 문서 목록 무효화).

import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { contractKeys, getInstallments, useInstallments } from '@/api/contract';
import { documentKeys } from '@/api/document';
import { appToday, getTransfer, repayInstallment } from '@/api/repay';
import { alertNext, repayEntry, type RepayTarget } from '@/domain/repay';
import { followRepay, REPAY_FAST_LIMIT_MS, type RepayAlert, type RepayDeps, type RepayOutcome, type RepayStart } from '@/domain/repayFlow';
import { newRequestKey } from '@/lib/requestKey';
import { useAliveRef } from '@/lib/useAliveRef';
import { useNavigateOnce } from '@/lib/useNavigateOnce';
import type { Contract, InstallmentList, PinApprovalResponse, RepayRequest, TransferStatus } from '@/types';

export type RepayStep = 'reading' | 'confirm' | 'pin' | 'sending' | 'waiting' | 'done';

/** 떠 있는 알림창. message 는 서버가 준 문장(공통 알림창 본문) */
export type RepayAlertShown = { alert: RepayAlert; message: string | null };

/** a7 화면에 쓰는 값: 보낸 돈과 보낸 시각(송금 상태를 아직 못 읽었으면 null) */
export type RepayChecking = { amount: number; sentAt: string | null };

/** s4 에 쓰는 값: 완료된 송금(서버 값)과 완료를 안 때(그 뒤에 새로 읽은 회차로 남은 돈을 그린다) */
export type RepayDone = { transfer: TransferStatus; at: number };

const detailHref = (contractId: number) => ({ pathname: '/contract/[id]', params: { id: String(contractId) } }) as const;

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** 그 회차(서버 값)를 이번에 갚을 회차로 */
function targetOf(list: InstallmentList, installmentId: number | null | undefined): RepayTarget | null {
  const item = list.installments.find((one) => one.installmentId === installmentId);
  return item ? { installmentId: item.installmentId, label: item.label, amount: item.amount, dueDate: item.dueDate } : null;
}

export function useRepayFlow(contract: Contract) {
  const { contractId } = contract;
  const queryClient = useQueryClient();
  const alive = useAliveRef();
  const go = useNavigateOnce();
  const installments = useInstallments(contractId, { networkMode: 'always' });
  const { refetch } = installments;

  const [step, setStep] = useState<RepayStep>('reading');
  /** 알림창을 닫고 s2 로 돌아와 회차를 다시 읽는 중: 「보내기」를 잠근다 */
  const [rereading, setRereading] = useState(false);
  const [target, setTarget] = useState<RepayTarget | null>(null);
  const [alert, setAlert] = useState<RepayAlertShown | null>(null);
  const [checking, setChecking] = useState<RepayChecking | null>(null);
  const [done, setDone] = useState<RepayDone | null>(null);

  /** 들어올 때 읽기, 다시 읽기의 차례. 늦게 온 앞의 읽기는 버린다 */
  const entryRun = useRef(0);
  /** 보내기와 확인의 차례. 새 차례가 시작되거나 화면을 떠나면 앞의 차례는 멈춘다 */
  const flowRun = useRef(0);
  /** PIN 이 맞은 뒤 보내기를 한 번만 */
  const sendingRef = useRef(false);
  /** 보내는 동안 5초가 지나면 a7 로 넘기는 시계 */
  const slowTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stopSlowTimer = useCallback(() => {
    if (slowTimer.current) clearTimeout(slowTimer.current);
    slowTimer.current = null;
  }, []);

  /** 약속 상세(s1)로. 스택에 있으면 그리로 돌아가고 없으면 상세를 연다 */
  const toDetail = useCallback(() => go(() => router.dismissTo(detailHref(contractId))), [contractId, go]);

  /** 갚기 결과로 바뀌는 값(약속, 회차, 홈 목록과 요약, 문서 목록)을 다시 읽게 한다 */
  const refreshAll = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: contractKeys.all });
    void queryClient.invalidateQueries({ queryKey: documentKeys.list(contractId) });
  }, [contractId, queryClient]);

  /**
   * a7 에서 약속 상세로(「약속 상세로」, 앱바 뒤로, 안드로이드 뒤로). 결과를 모르는 갚기가 상세에서 「확인 중」으로 보이게
   * 새로 읽게 하고 간다(상세가 보내기 전에 읽은 회차를 그대로 보이지 않게)
   */
  const leaveChecking = useCallback(() => {
    refreshAll();
    toDetail();
  }, [refreshAll, toDetail]);

  const settle = useCallback(
    (outcome: RepayOutcome) => {
      stopSlowTimer();
      sendingRef.current = false;
      switch (outcome.kind) {
        case 'done':
          setDone({ transfer: outcome.transfer, at: Date.now() });
          setStep('done');
          refreshAll();
          return;
        case 'alert':
          // 보내는 중이었으면 PIN 화면(숫자판 풀림) 위에, a7 이면 a7 위에 띄운다. 닫으면 s2 나 s1(alertNext)
          setStep((now) => (now === 'sending' ? 'pin' : now));
          setAlert({ alert: outcome.alert, message: outcome.message });
          return;
        case 'refresh':
        case 'cannotSee':
          // 상태가 바뀜, 갚을 사람이 아님, 지켜보던 갚기가 사라짐, 볼 수 없음: 새로 읽은 약속 상세가 알맞은 모습(a2 포함)을 보인다
          refreshAll();
          toDetail();
          return;
        case 'login':
          go(() => router.replace('/(auth)/login'));
          return;
        case 'stopped':
          return;
      }
    },
    [go, refreshAll, stopSlowTimer, toDetail],
  );

  /** 보내기(send) 또는 지켜보기(watch)를 시작한다. send 는 이 시도의 번호를 받아 TR-04 를 보낸다 */
  const follow = useCallback(
    (start: RepayStart, send: RepayDeps['send']) => {
      flowRun.current += 1;
      const run = flowRun.current;
      const live = () => alive.current && flowRun.current === run;
      const deps: RepayDeps = {
        send,
        transfer: getTransfer,
        installments: () => getInstallments(contractId),
        sleep,
        now: Date.now,
        alive: live,
        onSlow: () => {
          if (live()) setStep((now) => (now === 'sending' ? 'waiting' : now));
        },
        onProgress: (transfer) => {
          if (live()) setChecking({ amount: transfer.amount, sentAt: transfer.requestedAt });
        },
      };
      followRepay(deps, start).then(
        (outcome) => {
          if (live()) settle(outcome);
        },
        () => {
          // 순서 안에서 생각하지 못한 오류: 다시 보내지 않고 약속 상세(결과를 모르는 갚기가 있으면 상세가 확인 중으로 보인다)
          if (live()) settle({ kind: 'refresh' });
        },
      );
    },
    [alive, contractId, settle],
  );

  /** 새로 읽은 회차로 처음 단계를 정한다 */
  const decide = useCallback(
    (list: InstallmentList) => {
      setRereading(false);
      const entry = repayEntry(list, appToday(undefined, contractId));
      if (entry.kind === 'confirm') {
        setTarget(entry.target);
        setStep('confirm');
        return;
      }
      if (entry.kind === 'watch') {
        const pending = list.pendingRepayment;
        setTarget(targetOf(list, entry.installmentId));
        setChecking({ amount: pending?.amount ?? 0, sentAt: pending?.requestedAt ?? null });
        setStep('waiting');
        follow({ kind: 'watch', transferId: entry.transferId, installmentId: entry.installmentId }, () =>
          Promise.reject(new Error('지켜보기는 보내지 않는다')),
        );
        return;
      }
      toDetail();
    },
    [contractId, follow, toDetail],
  );

  /**
   * 회차를 새로 읽고 단계를 정한다. 읽기가 실패하면 읽는 단계로 두어 화면이 실패 안내(a1, a2)와 「다시 불러오기」를 그린다
   * (알림창을 닫고 s2 로 돌아오던 중이어도 옛 회차로 보내지 않게 s2 를 내린다)
   */
  const readEntry = useCallback(() => {
    entryRun.current += 1;
    const run = entryRun.current;
    void refetch().then((result) => {
      if (!alive.current || run !== entryRun.current) return;
      if (result.status === 'success' && result.data) {
        decide(result.data);
        return;
      }
      setRereading(false);
      setStep('reading');
    });
  }, [alive, decide, refetch]);

  // 들어올 때 한 번
  const readEntryRef = useRef(readEntry);
  useEffect(() => {
    readEntryRef.current = readEntry;
  });
  useEffect(() => {
    readEntryRef.current();
  }, []);

  // 화면을 떠나면 보내기 확인과 시계를 멈춘다(alive 가 false 라 다음 차례에 멈춘다)
  useEffect(() => () => stopSlowTimer(), [stopSlowTimer]);

  // a7 이 켜지면 한 번 새로 읽게 한다. 스택 아래의 약속 상세가 「확인 중」을 미리 받아 두어, iOS 밀어서 뒤로로 나가도 옛 모습이 아니다
  useEffect(() => {
    if (step === 'waiting') refreshAll();
  }, [step, refreshAll]);

  /** s2 「3만원 보내기」 → s3 PIN */
  const toPin = useCallback(() => {
    if (step !== 'confirm' || rereading || !target) return;
    setStep('pin');
  }, [rereading, step, target]);

  /** s3 뒤로 → s2(보내는 중에는 PIN 화면이 막는다) */
  const backToConfirm = useCallback(() => {
    if (sendingRef.current) return;
    setStep('confirm');
  }, []);

  /** PIN 이 맞음: 이 시도의 요청번호를 만들고 승인 토큰과 회차 금액으로 한 번 보낸다 */
  const onApproved = useCallback(
    (approval: PinApprovalResponse) => {
      const goal = target;
      if (sendingRef.current || !goal || step !== 'pin') return;
      sendingRef.current = true;
      const body: RepayRequest = { approvalToken: approval.approvalToken, amount: goal.amount };
      setChecking({ amount: goal.amount, sentAt: null });
      setStep('sending');
      stopSlowTimer();
      slowTimer.current = setTimeout(() => {
        slowTimer.current = null;
        if (alive.current) setStep((now) => (now === 'sending' ? 'waiting' : now));
      }, REPAY_FAST_LIMIT_MS);
      follow({ kind: 'send', key: newRequestKey(), installmentId: goal.installmentId }, (key) => repayInstallment(goal.installmentId, body, key));
    },
    [alive, follow, step, stopSlowTimer, target],
  );

  /** 알림창 닫기. primary 주 버튼, secondary a6 「나중에 갚기」, close 덮개와 뒤로 키(주 버튼과 같다) */
  const closeAlert = useCallback(
    (choice: 'primary' | 'secondary' | 'close') => {
      const shown = alert;
      setAlert(null);
      if (!shown) return;
      if (choice === 'secondary' || alertNext(shown.alert) === 'detail') {
        refreshAll();
        toDetail();
        return;
      }
      // 확실히 끝난 실패: 회차를 새로 읽어 s2 부터 새 번호, 새 PIN 으로 다시
      flowRun.current += 1;
      if (target) {
        setStep('confirm');
        setRereading(true);
      } else {
        setStep('reading');
      }
      readEntry();
    },
    [alert, readEntry, refreshAll, target, toDetail],
  );

  return {
    step,
    rereading,
    target,
    alert,
    checking,
    done,
    installments,
    /** 들어올 때 읽기가 실패했을 때 「다시 불러오기」 */
    retry: readEntry,
    toPin,
    backToConfirm,
    onApproved,
    closeAlert,
    toDetail,
    leaveChecking,
  };
}
