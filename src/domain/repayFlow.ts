// 앱으로 갚기(F6a, F6g) 보내기와 결과 확인 순서, 주인 탁유진(10번)
// 근거: API 명세 API-TR-04(갚기 요청, 202), API-TR-05(송금 상태, 1초마다 최대 5초), API-TR-03 pendingRepayment(결과를 모르는 갚기),
// 공통 규칙 「멱등 키」(같은 키 같은 내용이면 첫 결과, 갚기는 처리 중이어도 409 대신 첫 요청 결과를 202 로 다시 줌), 팀 AGENTS.md 4.
// 돈 안전 규칙
//   1. 요청번호(Idempotency-Key)는 시도 하나에 하나. 응답을 못 받으면 다시 보내지 않고 TR-05 나 TR-03 pendingRepayment 를 먼저 본다.
//      조회로 알 수 없을 때만 같은 번호, 같은 내용으로 다시 보내 첫 결과를 받는다(새 번호로 다시 보내는 길은 없다).
//   2. 202 를 받으면 TR-05 를 1초마다 본다. COMPLETED 면 s4, FAILED 면 실패 이유별 알림창, 5초가 지나도 REQUESTED 나 CONFIRMING 이면 a7 화면.
//   3. a7 에서는 3초마다 조용히 본다. 인터넷이 끊겨도 멈추지 않고, 화면을 떠나면(alive false) 멈춘다. 다시 보내기 버튼은 없다.
//   4. 금액, 회차, 결과는 서버 값이다. 이 파일은 서버 답을 보고 다음 할 일을 고르기만 한다.
// 이 파일은 React 를 쓰지 않는다(화면 훅 features/repay/borrower/F6aRepay/hooks/useRepayFlow.ts 가 부른다). node --test 로 바로 돌린다.

import type { ApiError, InstallmentList, TransferStatus } from '../types/index.ts';
import { cannotSeeCode } from './cannotSee.ts';

/** 202 뒤 상태를 볼 간격(명세 「1초마다」) */
export const REPAY_POLL_MS = 1_000;
/** 이만큼 지나도 결과가 없으면 a7 「은행이 확인하고 있어요」 화면(명세 가안 5초) */
export const REPAY_FAST_LIMIT_MS = 5_000;
/** a7 화면에서 조용히 다시 볼 간격(가안, src/api/MISSING.md) */
export const REPAY_SLOW_POLL_MS = 3_000;

/**
 * 갚기가 막혔을 때 띄우는 알림창(피그마 12.20 F6a a3~a9). common 은 피그마에 없는 막힘을 모은 공통 알림창(사용자 12-21 결정):
 * 하루 이체 한도, 계좌 정지나 해지, PIN 확인 시간 지남, 이미 갚은 회차, 금액이 다름, 상환일 전, 앱이 보내지 못함, 모르는 오류
 */
export type RepayAlert = 'a3' | 'a4' | 'a5' | 'a6' | 'a8' | 'a9' | 'common';

/** 보내기와 확인이 끝났을 때 화면이 할 일 */
export type RepayOutcome =
  /** s4 다 갚았어요 */
  | { kind: 'done'; transfer: TransferStatus }
  /** 알림창. message 는 서버가 준 문장(공통 알림창 본문에 씀) */
  | { kind: 'alert'; alert: RepayAlert; message: string | null }
  /**
   * 약속 상태가 바뀌었거나(INVALID_STATE) 갚을 사람이 아님(ROLE_NOT_ALLOWED), 지켜보던 갚기가 목록에서 사라짐: 알림창 없이 새로 읽고 약속 상세(s1)로.
   * 이미 갚은 회차(INSTALLMENT_NOT_PAYABLE)는 공통 알림창을 띄우고, 「확인」을 누르면 새로 읽어 갚을 회차가 없으니 약속 상세로 간다
   */
  | { kind: 'refresh' }
  /** 볼 수 없는 약속(403, 404): 약속 상세가 a2 를 띄운다 */
  | { kind: 'cannotSee' }
  /** 로그인이 끝남(401) */
  | { kind: 'login' }
  /** 화면을 떠나 멈춤 */
  | { kind: 'stopped' };

/** 서버 오류 코드 → 알림창(TR-04 오류 표). 여기 없는 코드는 아래 규칙으로 고른다 */
const ERROR_ALERT: Readonly<Record<string, RepayAlert>> = {
  INSUFFICIENT_BALANCE: 'a3',
  BANK_MAINTENANCE: 'a4',
  REPAYMENT_IN_PROGRESS: 'a5',
  SAME_ACCOUNT: 'a8',
  UPSTREAM_UNAVAILABLE: 'a9',
};

/** 알림창 없이 새로 읽고 약속 상세로 가는 코드. INSTALLMENT_NOT_PAYABLE(이미 갚은 회차)은 공통 알림창(사용자 12-21 결정) */
const REFRESH_CODES: ReadonlySet<string> = new Set(['INVALID_STATE', 'ROLE_NOT_ALLOWED']);

/** TransferStatus.failureCode → 알림창. 여기 없는 실패(DAILY_LIMIT_EXCEEDED, ACCOUNT_SUSPENDED, ACCOUNT_CLOSED, 모르는 코드)는 공통 알림창 */
const FAILURE_ALERT: Readonly<Record<string, RepayAlert>> = {
  INSUFFICIENT_BALANCE: 'a3',
  BANK_MAINTENANCE: 'a4',
  SAME_ACCOUNT: 'a8',
  DEPOSIT_REJECTED_RETURNED: 'a6',
};

/**
 * 요청을 보내기 전에 앱이 멈춘 오류(api/client, lib/secureTransport). 서버에 가지 않았으니 보내지 않은 것이 확실하다.
 * 이 오류의 message 는 개발자용 문장이라 알림창에 넣지 않는다(공통 알림창은 기본 본문 「잠시 뒤에 다시 갚아 주세요.」)
 */
const NOT_SENT_CODES: ReadonlySet<string> = new Set(['NO_BASE_URL', 'DEVICE_ID_FAILED', 'TOKEN_PROVIDER_FAILED', 'INSECURE_API_BASE']);

function asApiError(error: unknown): ApiError | null {
  if (typeof error !== 'object' || error === null) return null;
  const { code, status } = error as { code?: unknown; status?: unknown };
  return typeof code === 'string' && typeof status === 'number' ? (error as ApiError) : null;
}

/**
 * 갚기 요청(TR-04)이 오류로 끝났을 때 할 일. unknown 은 결과를 모름(서버가 받았는지 모름): 다시 보내지 말고 조회부터.
 * - 연결 끊김, 시간 초과(status 0), 본문 코드를 모르는 5xx, REQUEST_IN_PROGRESS, 모양을 모르는 오류 → unknown
 * - 보내기 전에 앱이 멈춘 오류 → 공통 알림창(서버에 가지 않음). 본문은 기본 글(message null)
 */
export function repayErrorOutcome(error: unknown): RepayOutcome | { kind: 'unknown' } {
  const api = asApiError(error);
  if (!api) return { kind: 'unknown' };
  const { code, status } = api;
  if (NOT_SENT_CODES.has(code)) return { kind: 'alert', alert: 'common', message: null };
  if (status === 0) return { kind: 'unknown' };
  const alert = ERROR_ALERT[code];
  if (alert) return { kind: 'alert', alert, message: api.message || null };
  if (REFRESH_CODES.has(code)) return { kind: 'refresh' };
  if (status === 401) return { kind: 'login' };
  if (cannotSeeCode(code)) return { kind: 'cannotSee' };
  if (status >= 500 || code === 'REQUEST_IN_PROGRESS') return { kind: 'unknown' };
  return { kind: 'alert', alert: 'common', message: api.message || null };
}

/** 송금 상태 하나를 보고: 끝났으면 그 결과, 아직이면 null */
export function transferOutcome(transfer: TransferStatus): RepayOutcome | null {
  if (transfer.status === 'COMPLETED') return { kind: 'done', transfer };
  if (transfer.status === 'FAILED') {
    const alert = (transfer.failureCode && FAILURE_ALERT[transfer.failureCode]) || 'common';
    return { kind: 'alert', alert, message: transfer.failureMessage ?? null };
  }
  return null;
}

/** 확인을 시작하는 곳 */
export type RepayStart =
  /** 새 시도: PIN 승인 뒤 보내기부터. key 는 이 시도의 요청번호 */
  | { kind: 'send'; key: string; installmentId: number }
  /** 들어올 때 이미 결과를 모르는 갚기가 있음(TR-03 pendingRepayment). 보내지 않고 a7 에서 지켜본다 */
  | { kind: 'watch'; transferId: number; installmentId: number };

/** 순서가 쓰는 것. 화면 훅이 실제 API 와 시계를 넘기고, 시험은 가짜를 넘긴다 */
export type RepayDeps = {
  /** 이 시도의 본문으로 TR-04 를 보낸다(같은 시도는 늘 같은 본문). 번호는 순서가 넘긴다 */
  send: (key: string) => Promise<{ transferId: number }>;
  /** TR-05 */
  transfer: (transferId: number) => Promise<TransferStatus>;
  /** TR-03 */
  installments: () => Promise<InstallmentList>;
  sleep: (ms: number) => Promise<void>;
  now: () => number;
  /** 화면이 아직 있는지. false 면 다음 차례에 멈춘다 */
  alive: () => boolean;
  /** 5초가 지나도 결과가 없어 a7 로 넘어갈 때 한 번. 지켜보기(watch)로 시작하면 부르지 않는다(처음부터 a7) */
  onSlow?: () => void;
  /** 진행 중인 송금 상태를 읽을 때마다(a7 화면의 「보냈어요」 시각에 씀) */
  onProgress?: (transfer: TransferStatus) => void;
};

type SendResult = { kind: 'accepted'; transferId: number } | { kind: 'outcome'; outcome: RepayOutcome } | { kind: 'unknown' };

async function trySend(deps: RepayDeps, key: string): Promise<SendResult> {
  try {
    const accepted = await deps.send(key);
    return { kind: 'accepted', transferId: accepted.transferId };
  } catch (error) {
    const outcome = repayErrorOutcome(error);
    return outcome.kind === 'unknown' ? { kind: 'unknown' } : { kind: 'outcome', outcome };
  }
}

type TransferRead = { kind: 'status'; transfer: TransferStatus } | { kind: 'gone' } | { kind: 'cannotSee' } | { kind: 'retry' };

async function readTransfer(deps: RepayDeps, transferId: number): Promise<TransferRead> {
  try {
    return { kind: 'status', transfer: await deps.transfer(transferId) };
  } catch (error) {
    const api = asApiError(error);
    // 없는 송금이면 회차 목록으로 다시 찾는다. 남의 송금(403)은 볼 수 없음
    if (api?.code === 'TRANSFER_NOT_FOUND' || api?.code === 'HTTP_404') return { kind: 'gone' };
    if (api && cannotSeeCode(api.code)) return { kind: 'cannotSee' };
    return { kind: 'retry' };
  }
}

type ListRead = { kind: 'list'; list: InstallmentList } | { kind: 'cannotSee' } | { kind: 'retry' };

async function readList(deps: RepayDeps): Promise<ListRead> {
  try {
    return { kind: 'list', list: await deps.installments() };
  } catch (error) {
    const api = asApiError(error);
    return api && cannotSeeCode(api.code) ? { kind: 'cannotSee' } : { kind: 'retry' };
  }
}

/**
 * 갚기를 보내고(또는 들어올 때 본 갚기를) 결과가 날 때까지 지켜본다.
 * - send: 보내기 → 202 면 TR-05 를 1초마다. 결과를 모르면 TR-03 을 먼저 보고, 그 회차의 결과를 모르는 갚기가 있으면 그 송금을 본다.
 *   그래도 모르면 같은 번호, 같은 내용으로 다시 보내 첫 결과(202 의 transferId 나 처음 오류)를 받는다.
 * - watch: 그 송금을 3초마다 본다. 송금이 없어졌는데 회차 목록에도 결과를 모르는 갚기가 없으면 새로 읽고 약속 상세로(refresh).
 * 5초가 지나도 결과가 없으면 onSlow 를 한 번 부르고 3초 간격으로 바꾼다. 연결 오류는 결과가 아니라서 멈추지 않는다
 */
export async function followRepay(deps: RepayDeps, start: RepayStart): Promise<RepayOutcome> {
  const startedAt = deps.now();
  let slow = start.kind === 'watch';
  let transferId: number | null = start.kind === 'watch' ? start.transferId : null;
  const key = start.kind === 'send' ? start.key : null;

  if (key !== null) {
    const first = await trySend(deps, key);
    if (first.kind === 'outcome') return first.outcome;
    if (first.kind === 'accepted') transferId = first.transferId;
  }

  // 한 차례에 많아야 회차 목록 1번, 다시 보내기 1번, 송금 상태 1번만 부르고 쉰다(같은 답이 되풀이돼도 쉬지 않고 도는 일이 없게)
  for (;;) {
    if (!deps.alive()) return { kind: 'stopped' };
    if (transferId === null) {
      const found = await readList(deps);
      if (found.kind === 'cannotSee') return { kind: 'cannotSee' };
      if (found.kind === 'list') {
        const pending = found.list.pendingRepayment;
        if (pending && pending.installmentId === start.installmentId) {
          transferId = pending.transferId;
        } else if (key === null) {
          // 들어올 때 본 갚기가 끝나 목록에서 사라짐: 새로 읽은 약속 상세가 결과를 보인다
          return { kind: 'refresh' };
        } else if (deps.alive()) {
          // 조회로 알 수 없음: 같은 번호, 같은 내용으로만 다시 보내 첫 결과를 받는다
          const again = await trySend(deps, key);
          if (again.kind === 'outcome') return again.outcome;
          if (again.kind === 'accepted') transferId = again.transferId;
        }
      }
    }
    if (transferId !== null && deps.alive()) {
      const read = await readTransfer(deps, transferId);
      if (read.kind === 'cannotSee') return { kind: 'cannotSee' };
      if (read.kind === 'gone') transferId = null;
      if (read.kind === 'status') {
        const outcome = transferOutcome(read.transfer);
        if (outcome) return outcome;
        deps.onProgress?.(read.transfer);
      }
    }
    if (!deps.alive()) return { kind: 'stopped' };
    if (!slow && deps.now() - startedAt >= REPAY_FAST_LIMIT_MS) {
      slow = true;
      deps.onSlow?.();
    }
    await deps.sleep(slow ? REPAY_SLOW_POLL_MS : REPAY_POLL_MS);
  }
}
