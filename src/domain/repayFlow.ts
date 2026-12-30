// 앱으로 갚기(F6a, F6g) 보내기와 결과 확인 순서, 주인 탁유진(10번)
// 근거: API 명세 API-TR-04(갚기 요청, 202), API-TR-05(송금 상태, 1초마다 최대 5초), API-TR-03 pendingRepayment(결과를 모르는 갚기),
// 공통 규칙 「멱등 키」(같은 키 같은 내용이면 첫 결과, 갚기는 처리 중이어도 409 대신 첫 요청 결과를 202 로 다시 줌), 팀 AGENTS.md 4.
// 돈 안전 규칙
//   1. 요청번호(Idempotency-Key)는 시도(RepayAttempt) 하나에 하나. 응답을 못 받으면 다시 보내지 않고 TR-05 나 TR-03 pendingRepayment 를 먼저 본다.
//      회차 목록에서 그 회차가 이미 PAID 면 다시 보내지 않고 새로 읽은 약속 상세로 간다.
//      조회로 알 수 없을 때만 같은 번호, 같은 내용으로 한 시도에 한 번만 다시 보낸다(attempt.resent). 새 번호로 다시 보내는 길은 없다.
//   2. 다시 보낸 답이 오류면 무엇이든 첫 요청의 결과를 모르는 채로 두고 조회로 계속 따라간다(첫 요청이 그사이 출금했을 수 있다).
//      거절(RESEND_REFUSALS, 예: 422 잔액 부족)은 시도에 적어 두었다가(attempt.refusal) 3번의 60초가 지나도 흔적이 없을 때 보인다.
//      401 은 결과를 모르는 채 로그인.
//   3. 모든 보내기가 끝나고(attempt.inFlight 0) 마지막 보내기가 끝난 때부터 60초(REPAY_NOT_RECEIVED_GRACE_MS)가 지난 뒤
//      시작한 회차 목록 읽기에 결과 모르는 갚기가 없고 그 회차도 안 갚았으면, 서버가 받지 않은 것으로 보고 시도를 놓는다
//      (적어 둔 거절, 없으면 notReceived. 알림창 뒤 새 번호와 새 PIN 으로 다시). 그 전에는 a7 에서 조회로만 따라간다(늦게 닿은 요청으로 두 번 나가지 않게).
//   4. 202 를 받으면 TR-05 를 1초마다 본다. COMPLETED 면 s4, FAILED 면 실패 이유별 알림창, 5초가 지나도 REQUESTED 나 CONFIRMING 이면 a7 화면.
//   5. a7 에서는 3초마다 조용히 본다. 인터넷이 끊겨도 멈추지 않고, 화면을 떠나면(alive false) 멈춘다. 다시 보내기 버튼은 없다.
//      조회가 401 이면 결과를 모르는 채 로그인으로(login unresolved, 화면이 토스트를 띄움).
//   6. 시도는 화면보다 오래 산다(store/repayAttempts). 화면을 떠나도 보내기 약속(Promise)은 끝까지 가서 시도에 결과를 적는다.
//      다시 들어오면 끝나지 않은 시도를 a7 에서 조회로만 따라간다(resume, 토큰이 없으니 보내지 않음).
//   7. 금액, 회차, 결과는 서버 값이다. 이 파일은 서버 답을 보고 다음 할 일을 고르기만 한다.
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
 * 마지막 보내기가 끝난 뒤 이만큼 지나야 「서버가 받지 않음」으로 볼 수 있다(60초, src/api/MISSING.md 「갚기 요청이 늦게 닿을 때」).
 * 시간 초과로 끝난 요청이 서버에 늦게 닿을 수 있어서다. 그 전에는 목록이 비어 있어도 a7 에서 조회로만 따라간다.
 * 서버는 받은 요청을 늦어도 약 11초 안에 끝낸다(최다인님 12-29)
 */
export const REPAY_NOT_RECEIVED_GRACE_MS = 60_000;

/**
 * 갚기가 막혔을 때 띄우는 알림창(피그마 12.20 F6a a3~a9). common 은 피그마에 없는 막힘을 모은 공통 알림창(사용자 12-21 결정):
 * 하루 이체 한도, 계좌 정지나 해지, PIN 확인 시간 지남, 이미 갚은 회차, 금액이 다름, 상환일 전, 앱이 보내지 못함, 서버가 받지 않음, 모르는 오류.
 * a10 「이미 다 갚은 약속이에요」는 F6b 에만 있다(2316:1317): 한 번에 갚는 약속에서 INSTALLMENT_NOT_PAYABLE 을 받고
 * 다시 읽은 약속이 완납(COMPLETED)일 때 화면 훅이 고른다(이 파일은 notPayable 표시만 붙인다)
 * a9 「은행 연결이 잠시 안 돼요」는 지금 고르는 곳이 없다(아래 ERROR_ALERT, #112)
 */
export type RepayAlert = 'a3' | 'a4' | 'a5' | 'a6' | 'a8' | 'a9' | 'a10' | 'common';

/** 보내기와 확인이 끝났을 때 화면이 할 일 */
export type RepayOutcome =
  /** s4 다 갚았어요 */
  | { kind: 'done'; transfer: TransferStatus }
  /**
   * 알림창. message 는 서버가 준 문장(공통 알림창 본문에 씀).
   * notPayable: 서버가 INSTALLMENT_NOT_PAYABLE(이미 갚은 회차)로 막음. 한 번에 갚는 약속이면 화면이 약속을 다시 읽어 a10 을 고른다(F6a 는 공통 알림창 그대로)
   */
  | { kind: 'alert'; alert: RepayAlert; message: string | null; notPayable?: true }
  /**
   * 약속 상태가 바뀌었거나 금액이 회차와 다름(INVALID_STATE) 갚을 사람이 아님(ROLE_NOT_ALLOWED), 지켜보던 갚기가 목록에서 사라짐, 그 회차가 이미 PAID:
   * 알림창 없이 새로 읽고 약속 상세(s1)로.
   * 이미 갚은 회차(INSTALLMENT_NOT_PAYABLE)는 공통 알림창을 띄우고, 「확인」을 누르면 새로 읽어 갚을 회차가 없으니 약속 상세로 간다
   */
  | { kind: 'refresh' }
  /** 볼 수 없는 약속(403, 404): 약속 상세가 a2 를 띄운다 */
  | { kind: 'cannotSee' }
  /** 로그인이 끝남(401). unresolved 면 결과를 아직 모르는 갚기가 남아 있다(화면이 토스트를 띄우고 로그인으로) */
  | { kind: 'login'; unresolved: boolean }
  /** 모든 보내기가 끝난 뒤 읽은 회차에도 흔적이 없음: 서버가 받지 않았다. 공통 알림창(기본 글) 뒤 새 번호, 새 PIN 으로 다시 */
  | { kind: 'notReceived' }
  /** 화면을 떠나 멈춤 */
  | { kind: 'stopped' };

/**
 * 갚기 시도 하나(PIN 승인 한 번). 화면보다 오래 사는 메모리에 둔다(store/repayAttempts). 승인 토큰은 넣지 않는다.
 * followRepay 가 보내기 시작과 끝, 알게 된 송금, 다 끝남을 여기에 적는다(떠난 화면의 보내기도 끝나면 적는다)
 */
export type RepayAttempt = {
  readonly installmentId: number;
  /** 이 시도의 요청번호(Idempotency-Key) */
  readonly key: string;
  /** 아직 답이 오지 않은 보내기 수 */
  inFlight: number;
  /** 같은 번호로 다시 보내기를 썼다(시도에 한 번만) */
  resent: boolean;
  /** 202 나 pendingRepayment 로 알게 된 송금 */
  transferId: number | null;
  /** 결과가 정해졌다(그 뒤로 이 시도는 보내지도 따라가지도 않는다) */
  settled: boolean;
  /** 정해진 결과. 떠난 화면의 보내기가 정한 결과를 다시 들어온 화면이 그대로 보인다 */
  outcome: RepayOutcome | null;
  /** 보내기를 시작하거나 끝낼 때마다 1씩 는다(그 사이에 시작한 목록 읽기인지 가린다) */
  sends: number;
  /** 마지막 보내기가 끝난 때(성공, 실패, 결과 모름 모두, 순서의 now 값). 보낸 적이 없으면 null */
  lastSendSettledAt: number | null;
  /** 다시 보낸 답이 거절이었으면 그 결과. 60초가 지나도 흔적이 없을 때만 보인다 */
  refusal: RepayOutcome | null;
};

export function newRepayAttempt(installmentId: number, key: string): RepayAttempt {
  return { installmentId, key, inFlight: 0, resent: false, transferId: null, settled: false, outcome: null, sends: 0, lastSendSettledAt: null, refusal: null };
}

/** 시도의 결과를 정한다. 이미 정해졌으면 처음 결과를 그대로 둔다 */
export function settleAttempt(attempt: RepayAttempt, outcome: RepayOutcome): void {
  if (attempt.settled) return;
  attempt.settled = true;
  attempt.outcome = outcome;
}

/** 시도를 끝내는 결과인지. 화면을 떠남(stopped)과 결과를 모르는 채 로그인(login unresolved)은 끝이 아니다 */
function isFinal(outcome: RepayOutcome): boolean {
  if (outcome.kind === 'stopped') return false;
  return outcome.kind !== 'login' || !outcome.unresolved;
}

/**
 * 서버 오류 코드 → 알림창(TR-04 오류 표). 여기 없는 코드는 아래 규칙으로 고른다.
 * UPSTREAM_UNAVAILABLE 은 넣지 않는다: 게이트웨이가 갚기 서비스에 닿지 못한 때와 닿았는데 답을 못 받은 때에 같은 코드를 줘서
 * 돈이 나갔는지 알 수 없다. 다른 5xx 처럼 결과를 모름(unknown)으로 두고 조회부터 한다(#112)
 */
const ERROR_ALERT: Readonly<Record<string, RepayAlert>> = {
  INSUFFICIENT_BALANCE: 'a3',
  BANK_MAINTENANCE: 'a4',
  REPAYMENT_IN_PROGRESS: 'a5',
  SAME_ACCOUNT: 'a8',
};

/** 이미 갚은 회차. 공통 알림창(사용자 12-21 결정), 한 번에 갚는 약속이 완납이면 a10(11번 결정) */
const NOT_PAYABLE_CODE = 'INSTALLMENT_NOT_PAYABLE';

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
 * 요청을 보내기 전에 앱이 멈춘 오류(api/client, lib/secureTransport)와, gateway 가 토큰 만료로 끊었는데 재발급을 못 한 오류(TOKEN_REFRESH_FAILED).
 * 갚기 서비스에 가지 않았으니 그 요청은 처리되지 않은 것이 확실하다. 다시 보내기에서는 앞 요청의 결과를 몰라 이것을 쓰지 않는다(resendErrorOutcome).
 * 이 오류의 message 는 개발자용 문장이라 알림창에 넣지 않는다(공통 알림창은 기본 본문 「잠시 뒤에 다시 갚아 주세요.」)
 */
const NOT_SENT_CODES: ReadonlySet<string> = new Set(['NO_BASE_URL', 'DEVICE_ID_FAILED', 'TOKEN_PROVIDER_FAILED', 'INSECURE_API_BASE', 'TOKEN_REFRESH_FAILED']);

function asApiError(error: unknown): ApiError | null {
  if (typeof error !== 'object' || error === null) return null;
  const { code, status } = error as { code?: unknown; status?: unknown };
  return typeof code === 'string' && typeof status === 'number' ? (error as ApiError) : null;
}

/**
 * 첫 갚기 요청(TR-04)이 오류로 끝났을 때 할 일. unknown 은 결과를 모름(서버가 받았는지 모름): 다시 보내지 말고 조회부터.
 * - 연결 끊김, 시간 초과(status 0), UPSTREAM_UNAVAILABLE, 본문 코드를 모르는 5xx, REQUEST_IN_PROGRESS, 모양을 모르는 오류 → unknown
 * - 보내기 전에 앱이 멈춘 오류 → 공통 알림창(서버에 가지 않음). 본문은 기본 글(message null)
 * - 401 → 로그인(첫 요청이 거절됐으니 결과를 모르는 갚기는 없다)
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
  if (code === NOT_PAYABLE_CODE) return { kind: 'alert', alert: 'common', message: api.message || null, notPayable: true };
  if (status === 401) return { kind: 'login', unresolved: false };
  if (cannotSeeCode(code)) return { kind: 'cannotSee' };
  if (status >= 500 || code === 'REQUEST_IN_PROGRESS') return { kind: 'unknown' };
  return { kind: 'alert', alert: 'common', message: api.message || null };
}

/**
 * 다시 보낸 답 가운데 이유를 말해 주는 거절. 받자마자 보이지 않고, 60초가 지나도 목록에 흔적이 없을 때만 보인다(attempt.refusal).
 * 서버가 번호와 진행 중인 갚기를 먼저 보더라도(명세 API-TR-04 처리 순서), 다시 보낸 요청이 그 검사를 지난 사이 첫 요청이 출금하면
 * 줄어든 잔액이나 한도 때문에 INSUFFICIENT_BALANCE, DAILY_LIMIT_EXCEEDED 가 올 수 있다. 바로 보이면 「빠져나간 돈은 없어요」가 거짓이 된다.
 * 목록을 한 번 읽어 비어 있어도 첫 요청이 아직 저장 전일 수 있어, 받지 않음과 같은 60초 규칙을 쓴다
 * 넣지 않은 것(이유로 보일 수 없음. 60초 뒤에도 흔적이 없으면 공통 알림창)
 * - PIN_APPROVAL_INVALID: 승인만의 문제라 첫 요청이 접수됐는지는 말해 주지 않는다(PR #119 탁유진).
 *   서버가 이 승인을 이미 썼으면 같은 번호와 같은 토큰은 10분 안에 통과한다. 쓰기 전에 끝났으면 토큰은 3분 뒤 만료되고, 그 뒤에는 이 코드가 온다(PR #175 최다인)
 * - REPAYMENT_IN_PROGRESS, INSTALLMENT_NOT_PAYABLE, INVALID_STATE: 처리 중이거나 이미 갚은 것이 첫 요청일 수 있다
 * - REQUEST_IN_PROGRESS, IDEMPOTENCY_KEY_REUSED: 서버가 이 번호를 이미 받았다
 *   (금액이 다른 것도 명세 v0.6.86 부터 INVALID_STATE 다. 목록의 AMOUNT_MISMATCH 는 옛 이름)
 * - 볼 수 없음(NOT_PARTY 등): 바로 뒤의 회차 목록 읽기가 같은 답을 주면 그때 정한다. 모르는 코드도 정하지 않는다
 */
const RESEND_REFUSALS: ReadonlySet<string> = new Set([
  'INSUFFICIENT_BALANCE',
  'DAILY_LIMIT_EXCEEDED',
  'ACCOUNT_SUSPENDED',
  'ACCOUNT_CLOSED',
  'SAME_ACCOUNT',
  'AMOUNT_MISMATCH',
  'INSTALLMENT_NOT_DUE',
  'ROLE_NOT_ALLOWED',
]);

/**
 * 같은 번호로 다시 보낸 요청이 오류로 끝났을 때 할 일(PR #69 진성민). 첫 요청을 서버가 받았는데 답을 잃었을 수 있어
 * 거절(RESEND_REFUSALS)만 첫 요청과 같이 고르고 나머지는 결과를 모름(unknown)으로 둔다. 연결 끊김, 429, 5xx 는 코드와 상관없이 모름이다.
 * 거절도 첫 요청의 결과는 아니라서 trySend 가 시도에 적어만 두고, follow 가 흔적이 없는 것을 확인한 뒤 보인다
 * 401 은 결과를 모르는 채 로그인(login unresolved)
 */
export function resendErrorOutcome(error: unknown): RepayOutcome | { kind: 'unknown' } {
  const api = asApiError(error);
  if (!api) return { kind: 'unknown' };
  const { code, status } = api;
  if (status === 401) return { kind: 'login', unresolved: true };
  if (status === 0 || status === 429 || status >= 500) return { kind: 'unknown' };
  return RESEND_REFUSALS.has(code) ? repayErrorOutcome(error) : { kind: 'unknown' };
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
  /** 새 시도: PIN 승인 뒤 보내기부터. 요청번호는 시도(attempt.key)의 것 */
  | { kind: 'send'; attempt: RepayAttempt }
  /** 떠난 화면에서 끝나지 않은 시도: 토큰이 없으니 보내지 않고 a7 에서 조회로만 따라간다 */
  | { kind: 'resume'; attempt: RepayAttempt }
  /**
   * 들어올 때 이미 결과를 모르는 갚기가 있음(TR-03 pendingRepayment). 보내지 않고 a7 에서 지켜본다.
   * 그 회차의 끝나지 않은 시도가 있으면 attempt 로 같이 넘겨 결과를 적는다
   */
  | { kind: 'watch'; transferId: number; installmentId: number; attempt?: RepayAttempt | null };

/** 순서가 쓰는 것. 화면 훅이 실제 API 와 시계를 넘기고, 시험은 가짜를 넘긴다 */
export type RepayDeps = {
  /** 이 시도의 본문으로 TR-04 를 보낸다(같은 시도는 늘 같은 본문). 번호는 순서가 넘긴다. send 로 시작할 때만 쓴다 */
  send?: (key: string) => Promise<{ transferId: number }>;
  /** TR-05 */
  transfer: (transferId: number) => Promise<TransferStatus>;
  /** TR-03 */
  installments: () => Promise<InstallmentList>;
  sleep: (ms: number) => Promise<void>;
  now: () => number;
  /** 화면이 아직 있는지. false 면 다음 차례에 멈춘다 */
  alive: () => boolean;
  /** 5초가 지나도 결과가 없어 a7 로 넘어갈 때 한 번. 지켜보기(watch, resume)로 시작하면 부르지 않는다(처음부터 a7) */
  onSlow?: () => void;
  /** 진행 중인 송금 상태를 읽을 때마다(a7 화면의 「보냈어요」 시각에 씀) */
  onProgress?: (transfer: TransferStatus) => void;
};

type SendResult = { kind: 'accepted'; transferId: number } | { kind: 'outcome'; outcome: RepayOutcome } | { kind: 'unknown' };

/**
 * 시도의 번호로 한 번 보낸다. 보내는 동안 attempt.inFlight 를 세고, 202 면 송금 번호를 적는다.
 * 화면을 떠나도 이 약속(Promise)은 끝까지 가서 시도에 적는다(다시 들어온 화면이 그 값으로 이어 간다)
 */
async function trySend(deps: RepayDeps, attempt: RepayAttempt, turn: 'first' | 'resend'): Promise<SendResult> {
  if (!deps.send) return { kind: 'unknown' };
  if (turn === 'resend') attempt.resent = true;
  attempt.inFlight += 1;
  attempt.sends += 1;
  try {
    const accepted = await deps.send(attempt.key);
    if (attempt.transferId === null) attempt.transferId = accepted.transferId;
    return { kind: 'accepted', transferId: accepted.transferId };
  } catch (error) {
    const outcome = turn === 'first' ? repayErrorOutcome(error) : resendErrorOutcome(error);
    if (outcome.kind === 'unknown') return { kind: 'unknown' };
    if (turn === 'resend' && isFinal(outcome)) {
      attempt.refusal = outcome;
      return { kind: 'unknown' };
    }
    // 끝나는 답이면 보내기 수를 줄이기 전에 시도에 적는다(그 사이 다른 화면의 조회가 「받지 않음」으로 보지 않게)
    if (isFinal(outcome)) settleAttempt(attempt, outcome);
    return { kind: 'outcome', outcome };
  } finally {
    attempt.inFlight -= 1;
    attempt.sends += 1;
    attempt.lastSendSettledAt = deps.now();
  }
}

type TransferRead = { kind: 'status'; transfer: TransferStatus } | { kind: 'gone' } | { kind: 'cannotSee' } | { kind: 'login' } | { kind: 'retry' };

async function readTransfer(deps: RepayDeps, transferId: number): Promise<TransferRead> {
  try {
    return { kind: 'status', transfer: await deps.transfer(transferId) };
  } catch (error) {
    const api = asApiError(error);
    // 없는 송금이면 회차 목록으로 다시 찾는다. 남의 송금(403)은 볼 수 없음. 401 은 로그인(연결 오류는 다시 읽기)
    if (api?.code === 'TRANSFER_NOT_FOUND' || api?.code === 'HTTP_404') return { kind: 'gone' };
    if (api && cannotSeeCode(api.code)) return { kind: 'cannotSee' };
    if (api?.status === 401) return { kind: 'login' };
    return { kind: 'retry' };
  }
}

type ListRead = { kind: 'list'; list: InstallmentList } | { kind: 'cannotSee' } | { kind: 'login' } | { kind: 'retry' };

async function readList(deps: RepayDeps): Promise<ListRead> {
  try {
    return { kind: 'list', list: await deps.installments() };
  } catch (error) {
    const api = asApiError(error);
    if (api && cannotSeeCode(api.code)) return { kind: 'cannotSee' };
    if (api?.status === 401) return { kind: 'login' };
    return { kind: 'retry' };
  }
}

/** 같은 번호로 다시 보내도 되는지: 시도에 한 번, 다른 보내기가 끝났고, 송금을 아직 모를 때만 */
function canResend(attempt: RepayAttempt): boolean {
  return !attempt.resent && attempt.inFlight === 0 && attempt.transferId === null;
}

/**
 * 이 목록 읽기로 「서버가 받지 않음」을 정해도 되는지. before 는 읽기를 시작할 때의 보내기 모습과 시각.
 * 읽기를 시작할 때와 끝날 때 모두 보내기가 없고(그 사이 시작하거나 끝난 보내기도 없고), 마지막 보내기가 끝난 때부터
 * REPAY_NOT_RECEIVED_GRACE_MS 가 지난 뒤 시작한 읽기여야 한다. 읽는 동안 다른 화면이 송금을 찾았으면(transferId) 빈 목록이어도 아니다
 */
function notReceivedRead(attempt: RepayAttempt, before: { inFlight: number; sends: number; at: number }): boolean {
  if (attempt.transferId !== null) return false;
  if (before.inFlight !== 0 || attempt.inFlight !== 0 || attempt.sends !== before.sends) return false;
  return attempt.lastSendSettledAt !== null && before.at - attempt.lastSendSettledAt >= REPAY_NOT_RECEIVED_GRACE_MS;
}

/**
 * 갚기를 보내고(또는 들어올 때 본 갚기, 떠난 화면의 시도를) 결과가 날 때까지 지켜본다.
 * - send: 보내기 → 202 면 TR-05 를 1초마다. 결과를 모르면 TR-03 을 먼저 보고, 그 회차의 결과를 모르는 갚기가 있으면 그 송금을 본다.
 *   그 회차가 이미 PAID 면 새로 읽고 약속 상세로(refresh). 그래도 모르면 같은 번호, 같은 내용으로 한 번만 다시 보낸다.
 *   다시 보낸 답이 오류면(거절 포함) 결과를 모르는 채 조회로 계속 따라간다.
 * - resume: 보내지 않고 조회로만 따라간다. 떠난 화면의 보내기가 늦게 202 를 받으면 그 송금 번호로 이어 간다.
 * - watch: 그 송금을 3초마다 본다. 송금이 없어졌는데 회차 목록에도 결과를 모르는 갚기가 없으면 새로 읽고 약속 상세로(refresh).
 * 시도가 있으면: 모든 보내기가 끝나고 마지막 보내기가 끝난 때부터 60초(REPAY_NOT_RECEIVED_GRACE_MS)가 지난 뒤 시작한 목록 읽기에
 * 흔적이 없고 회차도 안 갚았으면 다시 보낸 답의 거절, 없으면 notReceived(시도를 놓음). 그 전에는 조회로만 따라간다.
 * 5초가 지나도 결과가 없으면 onSlow 를 한 번 부르고 3초 간격으로 바꾼다. 연결 오류는 결과가 아니라서 멈추지 않는다.
 * 끝나는 결과(stopped 와 결과를 모르는 로그인 말고)는 시도에 적는다. 조회가 볼 수 없음(403, 404)으로 끝난 것은 갚기의 결과가 아니라서
 * 시도를 놓지 않는다(첫 요청의 볼 수 없음은 trySend 가 이미 적었다)
 */
export async function followRepay(deps: RepayDeps, start: RepayStart): Promise<RepayOutcome> {
  const attempt = start.attempt ?? null;
  const outcome = await follow(deps, start, attempt);
  if (attempt && isFinal(outcome) && outcome.kind !== 'cannotSee') settleAttempt(attempt, outcome);
  return outcome;
}

async function follow(deps: RepayDeps, start: RepayStart, attempt: RepayAttempt | null): Promise<RepayOutcome> {
  const startedAt = deps.now();
  const installmentId = start.kind === 'watch' ? start.installmentId : start.attempt.installmentId;
  let slow = start.kind !== 'send';
  let transferId: number | null = start.kind === 'watch' ? start.transferId : start.attempt.transferId;
  if (attempt && attempt.transferId === null && transferId !== null) attempt.transferId = transferId;
  /** 이 시도의 송금을 한 번이라도 알았음: 그 뒤 송금도 목록의 갚기도 없어지면 끝난 것(새로 읽고 약속 상세로) */
  let known = transferId !== null;

  if (start.kind === 'send') {
    const first = await trySend(deps, start.attempt, 'first');
    if (first.kind === 'outcome') return first.outcome;
    if (first.kind === 'accepted') {
      transferId = first.transferId;
      known = true;
    }
  }

  // 한 차례에 많아야 회차 목록 1번, 다시 보내기 1번, 송금 상태 1번만 부르고 쉰다(같은 답이 되풀이돼도 쉬지 않고 도는 일이 없게)
  for (;;) {
    if (!deps.alive()) return { kind: 'stopped' };
    // 떠난 화면의 보내기가 결과를 정했으면 그 결과
    if (attempt?.settled && attempt.outcome) return attempt.outcome;
    // 떠난 화면의 보내기가 늦게 202 를 받았으면 그 송금으로 이어 간다
    if (!known && attempt?.transferId != null) {
      transferId = attempt.transferId;
      known = true;
    }
    if (transferId === null) {
      // 이 읽기를 시작할 때의 보내기 모습. 읽는 동안 보내기가 시작되거나 끝나면 이 읽기로 시도를 놓지 않는다
      const before = attempt ? { inFlight: attempt.inFlight, sends: attempt.sends, at: deps.now() } : null;
      const found = await readList(deps);
      if (attempt?.settled && attempt.outcome) return attempt.outcome;
      const pending = found.kind === 'list' ? found.list.pendingRepayment : null;
      const mine = pending?.installmentId === installmentId ? pending : null;
      // 찾은 송금은 떠난 화면이 읽었어도 시도에 적는다(지금 보고 있는 화면이 그 송금으로 이어 간다)
      if (mine && attempt && attempt.transferId === null) attempt.transferId = mine.transferId;
      // 읽는 동안 화면을 떠났으면 이 목록으로 시도를 끝내지 않는다. 결과는 다시 들어온 화면이 본다
      if (!deps.alive()) return { kind: 'stopped' };
      if (found.kind === 'cannotSee') return { kind: 'cannotSee' };
      if (found.kind === 'login') return { kind: 'login', unresolved: true };
      if (found.kind === 'list') {
        const item = found.list.installments.find((one) => one.installmentId === installmentId);
        if (mine) {
          transferId = mine.transferId;
          known = true;
        } else if (item?.status === 'PAID' || !attempt || known) {
          // 그 회차를 이미 갚음, 또는 지켜보던 갚기가 끝나 목록에서 사라짐: 새로 읽은 약속 상세가 결과를 보인다
          return { kind: 'refresh' };
        } else if (start.kind === 'send' && canResend(attempt)) {
          // 조회로 알 수 없음: 같은 번호, 같은 내용으로 한 번만 다시 보내 첫 결과를 받는다
          const again = await trySend(deps, attempt, 'resend');
          if (again.kind === 'outcome') return again.outcome;
          if (again.kind === 'accepted') {
            transferId = again.transferId;
            known = true;
          }
        } else if (!pending && before && notReceivedRead(attempt, before)) {
          // 모든 보내기가 끝나고 60초가 지난 뒤 읽은 목록에도 흔적이 없고 회차도 안 갚음: 서버가 받지 않았다. 다시 보낸 답이 거절이었으면 그 이유를 보인다
          return attempt.refusal ?? { kind: 'notReceived' };
        }
      }
    }
    if (transferId !== null && deps.alive()) {
      const read = await readTransfer(deps, transferId);
      if (read.kind === 'cannotSee') return { kind: 'cannotSee' };
      if (read.kind === 'login') return { kind: 'login', unresolved: true };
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
