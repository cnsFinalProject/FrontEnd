// 앱으로 갚기(F6a, F6g, F6b)의 단계와 보내기, 주인 탁유진(10번, 11번)
// 단계: reading(들어올 때 회차를 새로 읽음) → confirm(s2 보낼 돈 확인) → pin(s3 PIN) → sending(s3 보내는 중) → waiting(a7 확인 중) → done(s4 다 갚았어요).
// 처음 단계는 들어올 때 새로 읽은 회차(API-TR-03)와 끝나지 않은 시도(store/repayAttempts)로 한 번만 정한다(repayEntry).
//   결과를 모르는 갚기(pendingRepayment)가 있거나, 앞서 떠난 화면의 시도가 아직 끝나지 않았으면 보내지 않고 a7 부터 조회로 지켜본다.
// 그 뒤 다시 읽기(다른 화면의 무효화 등)로 단계를 뒤집지 않는다. 알림창을 닫고 s2 로 갈 때만 다시 읽어 정한다(새 번호, 새 PIN 으로 다시).
// 보내기와 결과 확인 순서는 domain/repayFlow(followRepay). 이 훅은 화면 단계와 이동만 맡는다.
// 돈 안전
//   - 승인 토큰은 이 시도의 보내는 함수 안에만 둔다(상태, 주소, 저장소, 쿼리 캐시, 로그, 시도 기억에 넣지 않음). 토큰은 PIN 화면이 받은 바로 그때 쓴다.
//   - 요청번호는 시도 기억(store/repayAttempts)에 계정별로 둔다(내 정보 API-USR-19 userId). 끝나지 않은 시도가 있으면 새 시도(새 번호)를 열지 않는다.
//     로그아웃해도 남아, 같은 계정으로 다시 들어오면 a7 에서 조회로만 따라간다. 내 정보를 못 읽으면 시도를 확인할 수 없어 들어올 때 읽기 실패로 둔다.
//   - PIN 이 맞은 뒤 보내기는 한 번만(sendingRef). 결과를 모르면 다시 보내지 않고 조회부터(followRepay). 확실히 실패한 뒤에만 새 번호와 새 PIN.
//   - 보내는 동안 5초가 지나면 a7 화면으로 넘어간다(응답이 오래 걸려도). a7 은 3초마다 조용히 보고, 화면을 떠나면 멈춘다. 다시 보내기 버튼은 없다.
//   - 결과를 모르는 채 401 이면 토스트 「갚기 결과를 아직 확인하지 못했어요」를 띄우고 로그인으로.
//   - 금액은 회차 금액(서버 값) 그대로 보낸다. 끝난 뒤 남은 돈, 회차, 영수증은 서버에서 새로 읽는다(약속, 홈 요약, 문서 목록 무효화).
// s4 뒤 다시 읽기(화면이 보이는 동안만)
//   - 영수증: 갚은 회차의 receiptDocumentId 가 아직 없으면 3초마다 10번까지 회차를 다시 읽는다(들어옴 useMoneyInData, 약속 상세 detailPoll 과 같은 한도).
//     읽기가 실패하면 멈춘다. 영수증이 생기기 전에는 「영수증이 나왔어요」 줄과 「영수증 보기」를 그리지 않는다.
//   - 완납: 새로 읽은 회차가 모두 PAID 인데 약속이 아직 상환 중(REPAYING)이면 완납이 될 때까지 3초마다 10번까지 약속을 다시 읽는다(들어옴과 같은 completePollOn).
// 한 번에 갚는 약속(F6b, 살아 있는 회차가 하나, domain/contractDetail isOneShot)도 같은 단계와 같은 돈 안전 규칙을 쓴다. 다른 곳은
//   - 서버가 INSTALLMENT_NOT_PAYABLE 로 막으면(이미 갚음) 약속을 다시 읽는다. 완납(COMPLETED)이면 s2 위에 a10 「이미 다 갚은 약속이에요」,
//     아니면 F6a 와 같은 공통 알림창(F6a 는 다시 읽지 않고 공통 알림창 그대로). 다시 읽는 동안은 보내는 중 모습(숫자판 잠금) 그대로다.
//   - a10 「끝난 약속 보기」 → F9e(/contract/[id]/done), 「홈으로」와 덮개, 뒤로 키 → 홈.

import { useQueryClient } from '@tanstack/react-query';
import { router, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { contractKeys, getInstallments, useContract, useInstallments } from '@/api/contract';
import { documentKeys } from '@/api/document';
import { appToday, getTransfer, repayInstallment } from '@/api/repay';
import { getMe, userKeys } from '@/api/user';
import { COMPLETE_POLL_MS, completePollOn } from '@/domain/moneyIn';
import { isOneShot } from '@/domain/contractDetail';
import { alertNext, repayEntry, type RepayTarget } from '@/domain/repay';
import { followRepay, REPAY_FAST_LIMIT_MS, type RepayAlert, type RepayDeps, type RepayOutcome, type RepayStart } from '@/domain/repayFlow';
import { RECEIPT_WAIT_LIMIT, RECEIPT_WAIT_POLL_MS } from '@/features/contract/shared/hooks/detailPoll';
import { goDone, goHome } from '@/features/contract/shared/hooks/useDetailLinks';
import { newRequestKey } from '@/lib/requestKey';
import { sessionGeneration } from '@/lib/session';
import { isSessionEndHandled } from '@/lib/sessionEnd';
import { useAliveRef } from '@/lib/useAliveRef';
import { useNavigateOnce } from '@/lib/useNavigateOnce';
import { beginRepayAttempt, openRepayAttempt } from '@/store/repayAttempts';
import type { Contract, InstallmentList, PinApprovalResponse, RepayRequest, TransferStatus } from '@/types';
import { toast } from '@/ui/toast';

export type RepayStep = 'reading' | 'confirm' | 'pin' | 'sending' | 'waiting' | 'done';

/** 떠 있는 알림창. message 는 서버가 준 문장(공통 알림창 본문) */
export type RepayAlertShown = { alert: RepayAlert; message: string | null };

/** a7 화면에 쓰는 값: 보낸 돈과 보낸 시각(송금 상태를 아직 못 읽었으면 null) */
export type RepayChecking = { amount: number; sentAt: string | null };

/**
 * s4 에 쓰는 값: 완료된 송금(서버 값)과, 완료를 안 때까지 회차와 약속을 읽은 횟수.
 * 그 뒤에 새로 읽은 회차로만 남은 돈을 그리고, 영수증과 완납 다시 읽기 한도도 그 뒤로 센다
 */
export type RepayDone = { transfer: TransferStatus; readsBefore: number; contractReadsBefore: number };

const detailHref = (contractId: number) => ({ pathname: '/contract/[id]', params: { id: String(contractId) } }) as const;

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** 결과를 모르는 채 로그인으로 갈 때(PR #69 진성민) */
const UNRESOLVED_LOGIN_TOAST = { title: '갚기 결과를 아직 확인하지 못했어요', sub: '다시 로그인한 뒤 약속에서 확인해 주세요' } as const;

/** 그 회차(서버 값)를 이번에 갚을 회차로 */
function targetOf(list: InstallmentList, installmentId: number | null | undefined): RepayTarget | null {
  const item = list.installments.find((one) => one.installmentId === installmentId);
  return item ? { installmentId: item.installmentId, label: item.label, amount: item.amount, dueDate: item.dueDate } : null;
}

export function useRepayFlow(contract: Contract) {
  const { contractId } = contract;
  const queryClient = useQueryClient();
  const focused = useIsFocused();
  const alive = useAliveRef();
  const go = useNavigateOnce();

  const [step, setStep] = useState<RepayStep>('reading');
  /** 알림창을 닫고 s2 로 돌아와 회차를 다시 읽는 중: 「보내기」를 잠근다 */
  const [rereading, setRereading] = useState(false);
  const [target, setTarget] = useState<RepayTarget | null>(null);
  const [alert, setAlert] = useState<RepayAlertShown | null>(null);
  const [checking, setChecking] = useState<RepayChecking | null>(null);
  const [done, setDone] = useState<RepayDone | null>(null);
  /** 들어올 때 내 정보(계정 번호)를 읽지 못함: 끝나지 않은 시도를 확인할 수 없어 화면은 실패 안내(a1)를 그린다 */
  const [entryError, setEntryError] = useState<unknown>(null);
  /** 들어올 때 읽은 내 계정 번호. 시도 기억을 계정별로 찾고 연다 */
  const owner = useRef<number | null>(null);

  /** s4 에서 갚은 회차 */
  const doneId = done ? (done.transfer.installmentId ?? target?.installmentId ?? null) : null;
  // s4 영수증 기다리기: 완료 뒤 새로 읽은 회차에 영수증 번호가 아직 없으면 3초마다, 10번까지. 실패하면 멈춘다
  const receiptPoll = (state: { status: string; dataUpdateCount: number; data?: InstallmentList }) => {
    if (!focused || !done || state.status === 'error') return false;
    const tries = state.dataUpdateCount - done.readsBefore;
    if (tries <= 0 || tries >= RECEIPT_WAIT_LIMIT) return false;
    // 완료 뒤 목록에 아직 PAID 가 늦게 보여도 영수증 번호가 올 때까지 같은 한도로 읽는다
    const item = state.data?.installments.find((one) => one.installmentId === doneId);
    return item && item.receiptDocumentId == null ? RECEIPT_WAIT_POLL_MS : false;
  };
  const installments = useInstallments(contractId, { networkMode: 'always', refetchInterval: (query) => receiptPoll(query.state) });
  const { refetch } = installments;
  const listReads = queryClient.getQueryState(contractKeys.installments(contractId))?.dataUpdateCount ?? 0;
  /** 완료 뒤 새로 읽은 회차(그 전 값은 이번 회차가 아직 안 갚은 모습이라 쓰지 않는다) */
  const doneList = done && listReads > done.readsBefore ? (installments.data ?? null) : null;
  const doneItem = doneList?.installments.find((item) => item.installmentId === doneId) ?? null;

  // s4 완납 기다리기: 새로 읽은 회차가 모두 PAID 인데 약속이 아직 상환 중이면 3초마다, 10번까지. 실패하면 멈춘다
  const completeOn = (status: Contract['status'] | undefined, failed: boolean, reads: number) =>
    focused &&
    done !== null &&
    completePollOn({ status, installments: doneList?.installments, contractFailed: failed, tries: reads - done.contractReadsBefore });
  const contractQuery = useContract(contractId, {
    networkMode: 'always',
    refetchInterval: (query) => (completeOn(query.state.data?.status, query.state.status === 'error', query.state.dataUpdateCount) ? COMPLETE_POLL_MS : false),
  });
  // 다시 읽은 약속이 앞과 같으면(서버가 아직 상환 중) 쿼리는 화면을 다시 그리지 않는다(같은 값은 알리지 않음).
  // 읽은 시각(dataUpdatedAt)을 읽어 두면 읽을 때마다 다시 그려, 한도(10번)에 닿은 순간 완납 기다리기(completeWaiting)를 풀고 지금 버튼으로 돌아간다
  void contractQuery.dataUpdatedAt;
  const contractReads = queryClient.getQueryState(contractKeys.detail(contractId))?.dataUpdateCount ?? 0;
  // 조건이 처음 맞는 순간에는 3초를 기다리지 않고 바로 한 번 읽는다(들어옴 useMoneyInData 와 같다)
  const completeNow = completeOn(contractQuery.data?.status ?? contract.status, contractQuery.isError, contractReads);
  const { refetch: refetchContract } = contractQuery;
  useEffect(() => {
    if (completeNow) void refetchContract();
  }, [completeNow, refetchContract]);

  /** 들어올 때 읽기, 다시 읽기의 차례. 늦게 온 앞의 읽기는 버린다 */
  const entryRun = useRef(0);
  /** 보내기와 확인의 차례. 새 차례가 시작되거나 화면을 떠나면 앞의 차례는 멈춘다(보내기 자체는 끝까지 가서 시도에 적는다) */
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
  /** 홈으로(F6b s4 「홈으로」와 뒤로, a10 「홈으로」) */
  const toHome = useCallback(() => go(goHome), [go]);
  /** 끝난 약속 F9e 로(F6b s4 링크, a10 「끝난 약속 보기」) */
  const toDone = useCallback(() => go(() => goDone(contractId)), [contractId, go]);

  /** 갚기 결과로 바뀌는 값(약속, 회차, 홈 목록과 요약, 문서 목록)을 다시 읽게 한다 */
  const refreshAll = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: contractKeys.all });
    void queryClient.invalidateQueries({ queryKey: documentKeys.list(contractId) });
  }, [contractId, queryClient]);

  /**
   * a7 에서 약속 상세로(「약속 상세로」, 앱바 뒤로, 안드로이드 뒤로). 결과를 모르는 갚기가 상세에서 「확인 중」으로 보이게
   * 새로 읽게 하고 간다(상세가 보내기 전에 읽은 회차를 그대로 보이지 않게). iOS 밀어서 뒤로는 아래 떠날 때 효과가 같은 일을 한다
   */
  const leaveChecking = useCallback(() => {
    refreshAll();
    toDetail();
  }, [refreshAll, toDetail]);

  /**
   * 한 번에 갚는 약속에서 INSTALLMENT_NOT_PAYABLE: 약속을 다시 읽어 완납이면 s2 위에 a10, 아니면(읽기 실패 포함) 공통 알림창.
   * 읽는 동안은 보내는 중(또는 a7) 모습 그대로라 PIN 을 다시 누를 수 없다. 화면을 떠났거나 새 차례가 시작됐으면 버린다
   */
  const showNotPayable = useCallback(
    (message: string | null) => {
      const run = flowRun.current;
      void refetchContract().then((result) => {
        if (!alive.current || flowRun.current !== run) return;
        if (result.status === 'success' && result.data?.status === 'COMPLETED') {
          refreshAll();
          setStep('confirm');
          setAlert({ alert: 'a10', message: null });
          return;
        }
        setStep((now) => (now === 'sending' ? 'pin' : now));
        setAlert({ alert: 'common', message });
      });
    },
    [alive, refetchContract, refreshAll],
  );

  const settle = useCallback(
    (outcome: RepayOutcome, startedIn: number) => {
      stopSlowTimer();
      sendingRef.current = false;
      switch (outcome.kind) {
        case 'done':
          setDone({
            transfer: outcome.transfer,
            readsBefore: queryClient.getQueryState(contractKeys.installments(contractId))?.dataUpdateCount ?? 0,
            contractReadsBefore: queryClient.getQueryState(contractKeys.detail(contractId))?.dataUpdateCount ?? 0,
          });
          setStep('done');
          refreshAll();
          return;
        case 'alert':
        case 'notReceived':
          // 보내는 중이었으면 PIN 화면(숫자판 풀림) 위에, a7 이면 a7 위에 띄운다. 닫으면 s2 나 s1(alertNext).
          // 서버가 받지 않음(notReceived)은 공통 알림창 기본 글 「잠시 뒤에 다시 갚아 주세요.」
          // 한 번에 갚는 약속이 이미 갚음으로 막히면 약속을 다시 읽고 고른다(a10 또는 공통 알림창)
          if (outcome.kind === 'alert' && outcome.notPayable && isOneShot(queryClient.getQueryData<InstallmentList>(contractKeys.installments(contractId))?.installments ?? [])) {
            showNotPayable(outcome.message);
            return;
          }
          setStep((now) => (now === 'sending' ? 'pin' : now));
          setAlert(outcome.kind === 'alert' ? { alert: outcome.alert, message: outcome.message } : { alert: 'common', message: null });
          return;
        case 'refresh':
        case 'cannotSee':
          // 상태가 바뀜, 갚을 사람이 아님, 지켜보던 갚기가 사라짐, 이미 갚음, 볼 수 없음: 새로 읽은 약속 상세가 알맞은 모습(a2 포함)을 보인다
          refreshAll();
          toDetail();
          return;
        case 'login':
          if (outcome.unresolved) toast(UNRESOLVED_LOGIN_TOAST.title, { sub: UNRESOLVED_LOGIN_TOAST.sub });
          // 이동은 보통 공통 처리(src/lib/sessionEnd.ts)가 한다. 코드 없는 401 처럼 거기서 맡지 않은 것만 여기서 보낸다
          if (!isSessionEndHandled(startedIn)) go(() => router.replace('/(auth)/login'));
          return;
        case 'stopped':
          return;
      }
    },
    [contractId, go, queryClient, refreshAll, showNotPayable, stopSlowTimer, toDetail],
  );

  /** 보내기(send), 이어 따라가기(resume), 지켜보기(watch)를 시작한다. send 는 이 시도의 번호를 받아 TR-04 를 보낸다(send 로 시작할 때만) */
  const follow = useCallback(
    (start: RepayStart, send?: RepayDeps['send']) => {
      flowRun.current += 1;
      const run = flowRun.current;
      const startedIn = sessionGeneration();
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
          if (live()) settle(outcome, startedIn);
        },
        () => {
          // 순서 안에서 생각하지 못한 오류: 다시 보내지 않고 약속 상세(결과를 모르는 갚기가 있으면 상세가 확인 중으로 보인다)
          if (live()) settle({ kind: 'refresh' }, startedIn);
        },
      );
    },
    [alive, contractId, settle],
  );

  /** 새로 읽은 회차와 이 계정의 끝나지 않은 시도로 처음 단계를 정한다 */
  const decide = useCallback(
    (list: InstallmentList, userId: number) => {
      setRereading(false);
      owner.current = userId;
      const attempt = openRepayAttempt(userId, contractId);
      const entry = repayEntry(list, appToday(undefined, contractId), attempt);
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
        // 그 회차의 끝나지 않은 시도가 있으면 같이 넘겨 결과를 적는다
        follow({ kind: 'watch', transferId: entry.transferId, installmentId: entry.installmentId, attempt: attempt?.installmentId === entry.installmentId ? attempt : null });
        return;
      }
      if (entry.kind === 'resume' && attempt) {
        // 앞서 떠난 화면의 시도가 아직 끝나지 않음: s2, 새 PIN, 새 번호 없이 a7 에서 조회로만 따라간다
        const goal = targetOf(list, attempt.installmentId);
        setTarget(goal);
        setChecking({ amount: goal?.amount ?? 0, sentAt: null });
        setStep('waiting');
        follow({ kind: 'resume', attempt });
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
    setEntryError(null);
    // 내 계정 번호는 이미 읽은 내 정보(캐시)를 쓰고, 없으면 읽는다. 로그인하면 캐시를 모두 지우므로 지금 계정의 값이다
    const me = queryClient.ensureQueryData({ queryKey: userKeys.me, queryFn: getMe }).then(
      (value) => ({ userId: value.userId, error: null as unknown }),
      (error: unknown) => ({ userId: null, error }),
    );
    void Promise.all([refetch(), me]).then(([result, mine]) => {
      if (!alive.current || run !== entryRun.current) return;
      if (result.status === 'success' && result.data && mine.userId !== null) {
        decide(result.data, mine.userId);
        return;
      }
      if (mine.userId === null) setEntryError(mine.error);
      setRereading(false);
      setStep('reading');
    });
  }, [alive, decide, queryClient, refetch]);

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

  // a7 이 켜지면 한 번 새로 읽게 한다. 스택 아래의 약속 상세가 「확인 중」을 미리 받아 두게
  useEffect(() => {
    if (step === 'waiting') refreshAll();
  }, [step, refreshAll]);

  // a7 에서 「약속 상세로」 말고 다른 길(iOS 밀어서 뒤로, 웹 뒤로)로 떠나도 leaveChecking 처럼 약속과 회차를 새로 읽게 한다
  // (상세가 보내기 전에 읽은 「갚을 수 있음」을 그대로 보이지 않게, PR #69 코드래빗 5002231684)
  const leaving = useRef({ step, refreshAll });
  useEffect(() => {
    leaving.current = { step, refreshAll };
  });
  useEffect(
    () => () => {
      if (leaving.current.step === 'waiting') leaving.current.refreshAll();
    },
    [],
  );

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

  /** PIN 이 맞음: 이 시도(새 요청번호)를 열고 승인 토큰과 회차 금액으로 한 번 보낸다 */
  const onApproved = useCallback(
    (approval: PinApprovalResponse) => {
      const goal = target;
      if (sendingRef.current || !goal || step !== 'pin') return;
      const userId = owner.current;
      const attempt = userId === null ? null : beginRepayAttempt(userId, contractId, goal.installmentId, newRequestKey);
      if (!attempt) {
        // 끝나지 않은 앞 시도가 있다(또는 계정을 모름): 새 번호로 보내지 않고 다시 읽어 a7 에서 그 시도를 따라간다
        setStep('reading');
        readEntry();
        return;
      }
      sendingRef.current = true;
      const body: RepayRequest = { approvalToken: approval.approvalToken, amount: goal.amount };
      setChecking({ amount: goal.amount, sentAt: null });
      setStep('sending');
      stopSlowTimer();
      slowTimer.current = setTimeout(() => {
        slowTimer.current = null;
        if (alive.current) setStep((now) => (now === 'sending' ? 'waiting' : now));
      }, REPAY_FAST_LIMIT_MS);
      follow({ kind: 'send', attempt }, (key) => repayInstallment(goal.installmentId, body, key));
    },
    [alive, contractId, follow, readEntry, step, stopSlowTimer, target],
  );

  /**
   * 알림창 닫기. primary 주 버튼, secondary a6 「나중에 갚기」와 a10 「홈으로」, close 덮개와 뒤로 키(주 버튼과 같다. a10 만 홈)
   */
  const closeAlert = useCallback(
    (choice: 'primary' | 'secondary' | 'close') => {
      const shown = alert;
      setAlert(null);
      if (!shown) return;
      const next = alertNext(shown.alert, choice);
      if (next === 'done') return toDone();
      if (next === 'home') return toHome();
      if (next === 'detail') {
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
    [alert, readEntry, refreshAll, target, toDetail, toDone, toHome],
  );

  return {
    step,
    rereading,
    target,
    alert,
    checking,
    done,
    installments,
    /** 들어올 때 내 정보를 읽지 못한 오류(없으면 null). 화면은 회차 읽기 오류와 같이 실패 안내를 그린다 */
    entryError,
    /** s4: 완료 뒤 새로 읽은 회차. 오기 전에는 null(「남은 돈」 판을 그리지 않는다) */
    doneList,
    /** s4: 갚은 회차의 영수증이 생겼는지(새로 읽은 회차의 receiptDocumentId) */
    receiptReady: doneItem?.receiptDocumentId != null,
    /** 약속 상태(서버 값). s4 「남은 돈」 알약이 완납인지, F6b s4 「약속 끝」 판을 그릴지 */
    contractStatus: contractQuery.data?.status ?? contract.status,
    /** s4: 새로 읽은 회차가 모두 PAID 인데 완납(COMPLETED)을 기다리며 약속을 다시 읽는 중(한도에 닿거나 실패하면 false) */
    completeWaiting: completeNow,
    /** 한 번에 갚는 약속(F6b, 새로 읽은 회차 목록의 살아 있는 회차가 하나) */
    oneShot: isOneShot(installments.data?.installments ?? []),
    /** 들어올 때 읽기가 실패했을 때 「다시 불러오기」 */
    retry: readEntry,
    toPin,
    backToConfirm,
    onApproved,
    closeAlert,
    toDetail,
    toHome,
    toDone,
    leaveChecking,
  };
}
