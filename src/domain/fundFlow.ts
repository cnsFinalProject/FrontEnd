// 대여 송금(F4f) 보내기와 결과 확인 순서, 주인 진성민(4.4.5)
// 근거: API 명세 v0.6.64 API-CTR-23(대여 송금, 202 requestNo, 처리 순서는 멱등 키 확인 → 상태 검사 → 잔액, 점검, 한도 → 승인 토큰), API-TR-13(요청 번호로 송금 결과, 1초마다 최대 5초), API-CTR-02(약속 상태),
// 개요 「멱등 키」(접수 응답을 잃으면 같은 키로 다시), 기능명세 v0.37 F-TR-02, F-TR-22(반환 보류), F-TR-23(결과를 모르는 송금), F-CTR-23, 팀 AGENTS.md 4.
// 돈 안전 규칙
//   1. PIN 승인 한 번 = 시도(FundAttempt) 하나 = 요청번호(Idempotency-Key) 하나 = 승인 토큰 하나. 송금은 많아야 한 번이다.
//   2. 202 를 받으면 requestNo 로 결과를 본다. TRANSFER_NOT_FOUND 는 아직 만들어지기 전이라 처리 중으로 본다.
//      서버는 DISBURSING 으로 바꾼 뒤 202 를 주고, trade 가 송금을 실패로 끝낸 뒤에만 CONCLUDED 로 되돌린다(API-CTR-23 처리 순서, EVT-03).
//      그래서 CONCLUDED 면 번호로 까닭을 볼 수 있다. 결과 조회가 잠깐 안 되면 CONCLUDED 만으로 끝내지 않고 확인 중으로 두고, 도착과 취소만 약속 상태로 안다.
//      결과 조회가 그 번호를 끝내 모르면(명세에 없는 어긋남) 승인 토큰이 끝난 뒤 404 와 CONCLUDED 를 이어서 두 번 볼 때 돌아온 것으로 본다.
//   3. 답을 못 받았거나(연결 끊김, 시간 초과, 코드 모르는 5xx) 503 UPSTREAM_UNAVAILABLE(Gateway 가 끊긴 답도 이 코드로 줌), INVALID_STATE 면
//      약속 상태를 먼저 읽는다. DISBURSING 이면 접수된 것, REPAYING 이면 도착.
//   4. 답을 못 받았거나 503 인데 아직 CONCLUDED 면 같은 번호, 같은 승인 토큰으로 한 번만 다시 보낸다(갚기와 같음). 토큰이 곧 끝나면 보내지 않는다.
//      이미 접수됐으면 서버가 첫 결과를 주고, 아니면 이때 접수된다. 둘 다 닿아도 번호가 같아 한 번만 나간다.
//      서버는 번호를 상태보다 먼저 보므로 다시 보낸 답이 INVALID_STATE 면 앞 요청은 그때까지 접수되지 않은 것이다. 늦게 닿을 수는 있어 6 의 잠금은 그대로 둔다.
//   5. 그래도 CONCLUDED 면: 두 번 다 503 이었으면 a12. 답을 잃은 적이 있으면 승인 토큰이 끝난 뒤(lapsesAt) 시작한 읽기까지 기다려 notReceived.
//      토큰이 끝나면 늦게 닿은 요청도 서버가 받지 않는다(PIN_APPROVAL_INVALID).
//   6. 답을 못 받았거나 503 을 받은 보내기가 있는 시도는 다른 이유로 끝나도 토큰이 끝날 때까지 새 PIN 을 받지 않는다(mayLandLate, store/fundAttempts).
//      새 PIN 은 늘 새 번호다. 옛 번호를 새 토큰과 함께 쓰지 않는다(명세에 없음).
//   7. 번호 없이 처리 중을 보았는데 CONCLUDED 로 돌아왔으면 실패(돈은 돌아옴), CANCELLED 면 기한이 지나 취소된 것이다.
//   8. 시도는 화면보다 오래 산다(store/fundAttempts). 떠난 화면의 보내기도 끝까지 가서 시도에 결과를 적고, 다시 들어온 화면이 그 결과를 보인다.
//      다시 들어온 화면은 토큰이 없어 다시 보내지 않는다. 처리 중인 것을 본 기억(sawSending)도 시도에 남겨 7 을 이어서 본다.
//   9. 답을 잃었거나 503 을 받은 시도의 실패는 정해진 뒤에도 앞 요청이 늦게 닿아 옛말이 될 수 있다(failureMayBeOld). 알리기 전에 약속을 새로 읽어
//      아직 CONCLUDED 일 때만 알리고, 못 읽으면 못 보냈다고 하지 않고 확인 중으로 둔다.
//  10. 금액과 상태는 서버 값이다. 승인 토큰은 이 파일과 시도에 들어오지 않는다(보내는 함수 안에만).
// 간격은 갚기와 같은 값(domain/repayFlow, 탁유진)을 쓴다. 갚기는 회차 목록으로, 여기는 약속 상태로 확인해서 순서는 따로 둔다.
// 이 파일은 React 를 쓰지 않고 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import type { ApiError, ContractStatus, TransferStatus } from '../types/index.ts';
import { cannotSeeCode } from './cannotSee.ts';
import { APPROVAL_LIFE_MAX_MS, APPROVAL_MARGIN_MS, APPROVAL_TTL_GUESS_MS } from './pinCheck.ts';
import { REPAY_FAST_LIMIT_MS, REPAY_POLL_MS, REPAY_SLOW_POLL_MS } from './repayFlow.ts';

/** 피그마 F4f 알림창 번호. common 은 피그마에 없는 실패(계좌 정지나 해지, PIN 확인 시간 지남, 접수 안 됨, 까닭 모름) */
export type FundAlert = 'a2' | 'a3' | 'a5' | 'a6' | 'a12' | 'a13' | 'common';

export type FundOutcome =
  /** s4 도착. transfer 는 도착을 약속 상태로 알았으면 null */
  | { kind: 'done'; transfer: TransferStatus | null }
  /** 확실히 끝난 실패. message 는 서버 문장 */
  | { kind: 'alert'; alert: FundAlert; message: string | null }
  /** 접수되지 않음(위 5) */
  | { kind: 'notReceived' }
  /** 보낸 뒤 다시 보내기 전으로 돌아옴. 까닭은 모름(상세에 없음, src/api/MISSING.md) */
  | { kind: 'returned' }
  /** 약속이 취소됨. 화면은 새로 읽은 상세로 그린다 */
  | { kind: 'cancelled' }
  /** 보낼 수 없는 상태(취소 요청이 열림, 상태가 바뀜, 보낼 사람이 아님): 상세로 다시 고른다 */
  | { kind: 'refresh' }
  | { kind: 'cannotSee' }
  /** 로그인이 끝남. unresolved 면 결과를 모르는 송금이 남아 있다 */
  | { kind: 'login'; unresolved: boolean }
  /** 화면을 떠났거나 계정이 바뀜 */
  | { kind: 'stopped' };

/** 송금 시도 하나. 승인 토큰은 넣지 않는다 */
export type FundAttempt = {
  readonly key: string;
  /** 이때부터 승인 토큰이 확실히 끝나 있다(followFund 의 now 와 같은 시계) */
  readonly lapsesAt: number;
  /** 보내기의 답을 기다리는 중 */
  inFlight: boolean;
  /** 같은 번호로 다시 보내기를 썼다(시도에 한 번만) */
  resent: boolean;
  /** 답을 못 받은 보내기가 있다. 503 은 여기 넣지 않는다 */
  lost: boolean;
  /** 503 을 받은 보내기가 있다. Gateway 가 답만 놓친 것일 수 있어, 그 뒤 다른 답을 받아도 지우지 않는다 */
  bounced: boolean;
  /** 503(a12)이나 INVALID_STATE(refresh)로 거절됨. 약속 상태가 보내기 전일 때만 이 결과다 */
  refused: FundOutcome | null;
  /** 202 로 받은 송금 번호 */
  requestNo: string | null;
  /** 답을 모르는 채 약속이 처리 중인 것을 보았다. 다른 기기의 송금일 수도 있어 접수됐다는 뜻은 아니고, 늦게 닿을 수 있음(mayLandLate)도 그대로다 */
  sawSending: boolean;
  /** 정해진 결과. 화면이 보이면 시도를 지운다(store/fundAttempts) */
  outcome: FundOutcome | null;
};

export function newFundAttempt(key: string, lapsesAt: number): FundAttempt {
  return { key, lapsesAt, inFlight: false, resent: false, lost: false, bounced: false, refused: null, requestNo: null, sawSending: false, outcome: null };
}

/** 이 시도의 보내기가 아직 서버에 늦게 닿아 접수될 수 있는지. 송금 번호를 받았으면 같은 번호가 더 닿아도 첫 결과뿐이다 */
export function mayLandLate(attempt: FundAttempt, now: number): boolean {
  const loose = attempt.lost || attempt.bounced || attempt.inFlight;
  return loose && attempt.requestNo === null && now < attempt.lapsesAt;
}

/** 돈이 나가지 않았거나 돌아왔다고 알리는 결과 */
export function isFailure(outcome: FundOutcome): boolean {
  return outcome.kind === 'alert' || outcome.kind === 'notReceived' || outcome.kind === 'returned';
}

/** 정해 둔 실패가 옛말이 됐을 수 있는지(위 9). 토큰이 끝난 뒤에도, 그 전에 닿았을 수 있어 시각은 보지 않는다 */
export function failureMayBeOld(attempt: FundAttempt): boolean {
  return attempt.outcome !== null && isFailure(attempt.outcome) && attempt.requestNo === null && (attempt.lost || attempt.bounced);
}

/**
 * 승인 토큰을 받은 뒤 이만큼 지나면 서버에서도 확실히 끝났다고 본다. 서버가 준 expiresAt 까지에 요청이 가고 처리되는 20초를 더한다.
 * 휴대폰 시계가 빠르면 남은 시간이 짧게 나오므로 가안 3분보다 짧게 잡지 않고, 10분을 넘으면 시계가 틀린 것이라 가안을 쓴다(pinCheck approvalAlive 와 같은 기준).
 * 시계가 조금 느리면 그만큼 더 기다린다(안전한 쪽)
 */
export function approvalLapseMs(expiresAt: string, receivedAt: number): number {
  const life = Date.parse(expiresAt) - receivedAt;
  return Math.max(life <= APPROVAL_LIFE_MAX_MS ? life : 0, APPROVAL_TTL_GUESS_MS) + APPROVAL_MARGIN_MS;
}

const FAILURE_ALERT: Readonly<Record<string, FundAlert>> = {
  INSUFFICIENT_BALANCE: 'a2',
  BANK_MAINTENANCE: 'a3',
  DAILY_LIMIT_EXCEEDED: 'a5',
  DEPOSIT_REJECTED_RETURNED: 'a6',
  SAME_ACCOUNT: 'a13',
};

/** 상세를 다시 읽어 화면을 고를 코드. 알림창은 띄우지 않는다 */
const REFRESH_CODES: ReadonlySet<string> = new Set(['INVALID_STATE', 'CANCEL_PENDING', 'ROLE_NOT_ALLOWED']);

/** 다시 보낸 답으로도 믿는 거절(FAILURE_ALERT 말고) */
const RESEND_REFUSALS: ReadonlySet<string> = new Set(['UPSTREAM_UNAVAILABLE', 'INVALID_STATE', 'CANCEL_PENDING', 'ACCOUNT_SUSPENDED', 'ACCOUNT_CLOSED']);

/**
 * 서버가 이 요청을 받지 않은 것이 확실한 오류: 보내기 전에 앱이 멈췄거나, gateway 가 토큰 만료로 끊은 뒤 재발급을 못 했거나(TOKEN_REFRESH_FAILED)
 * 그사이 로그인이 바뀌어(SESSION_CHANGED) 다시 보내지 않은 것(lib/tokenRefresh). 문장이 송금 이야기가 아니라 화면에 쓰지 않는다
 */
export const NOT_SENT_CODES: ReadonlySet<string> = new Set(['NO_BASE_URL', 'DEVICE_ID_FAILED', 'TOKEN_PROVIDER_FAILED', 'INSECURE_API_BASE', 'TOKEN_REFRESH_FAILED', 'SESSION_CHANGED']);

function asApiError(error: unknown): ApiError | null {
  if (typeof error !== 'object' || error === null) return null;
  const { code, status } = error as { code?: unknown; status?: unknown };
  return typeof code === 'string' && typeof status === 'number' ? (error as ApiError) : null;
}

/** 첫 보내기(API-CTR-23)가 오류로 끝났을 때. unknown = 서버가 받았는지 모름. a12 와 INVALID_STATE 는 약속 상태를 읽은 뒤에 정한다(sendOnce) */
export function sendErrorOutcome(error: unknown): FundOutcome | { kind: 'unknown' } {
  const api = asApiError(error);
  if (!api) return { kind: 'unknown' };
  const { code, status } = api;
  if (NOT_SENT_CODES.has(code)) return { kind: 'alert', alert: 'common', message: null };
  if (status === 0 || code === 'REQUEST_IN_PROGRESS') return { kind: 'unknown' };
  if (code === 'UPSTREAM_UNAVAILABLE') return { kind: 'alert', alert: 'a12', message: api.message || null };
  const alert = FAILURE_ALERT[code];
  if (alert) return { kind: 'alert', alert, message: api.message || null };
  if (REFRESH_CODES.has(code)) return { kind: 'refresh' };
  if (status === 401) return { kind: 'login', unresolved: false };
  if (cannotSeeCode(code)) return { kind: 'cannotSee' };
  if (status >= 500) return { kind: 'unknown' };
  return { kind: 'alert', alert: 'common', message: api.message || null };
}

/**
 * 같은 번호로 다시 보낸 것이 오류로 끝났을 때. 잔액, 한도, 점검, 계좌 정지나 해지, 503, 취소 요청, INVALID_STATE 처럼 서버가 번호를 먼저 보고도 첫 결과를 주지 않은 답만 쓰고
 * 나머지(429, 코드 없는 답, 토큰이 이미 쓰임, 이번 것만 못 보냄)는 첫 요청의 결과를 모름으로 둔다. 401 은 로그인이 끝난 것이고 첫 요청의 결과는 모른다
 */
export function resendErrorOutcome(error: unknown): FundOutcome | { kind: 'unknown' } {
  const api = asApiError(error);
  if (api?.status === 401) return { kind: 'login', unresolved: true };
  const code = api?.code ?? '';
  return FAILURE_ALERT[code] || RESEND_REFUSALS.has(code) ? sendErrorOutcome(error) : { kind: 'unknown' };
}

/** 송금 상태(API-TR-13)가 끝났으면 결과, 아직이면 null. 반환 보류도 CONFIRMING 이라 아직이다 */
export function transferOutcome(transfer: TransferStatus): FundOutcome | null {
  if (transfer.status === 'COMPLETED') return { kind: 'done', transfer };
  if (transfer.status !== 'FAILED') return null;
  return { kind: 'alert', alert: (transfer.failureCode && FAILURE_ALERT[transfer.failureCode]) || 'common', message: transfer.failureMessage ?? null };
}

export type FundStart =
  /** PIN 승인 뒤 보내기부터 */
  | { kind: 'send'; attempt: FundAttempt }
  /** 보내지 않고 확인만: 떠난 화면의 시도, 또는 이 기기의 시도가 없는데 약속이 DISBURSING(null) */
  | { kind: 'watch'; attempt: FundAttempt | null };

export type FundDeps = {
  /** API-CTR-23. send 로 시작할 때만 부른다. 다시 부를 때도 같은 번호, 같은 본문이다 */
  send?: (key: string) => Promise<{ requestNo: string }>;
  /** 승인 토큰을 아직 보내도 되는지(pinCheck approvalAlive) */
  approvalAlive?: () => boolean;
  /** API-TR-13 */
  transfer: (requestNo: string) => Promise<TransferStatus>;
  /** API-CTR-02 의 지금 상태. 캐시가 아니라 새로 읽는다 */
  contractStatus: () => Promise<ContractStatus>;
  sleep: (ms: number) => Promise<void>;
  /** 거꾸로 가지 않는 시계(시도의 lapsesAt 과 같은 시계) */
  now: () => number;
  /** 다른 화면에 가려져 있으면 다시 보일 때까지 기다린다 */
  shown?: () => Promise<void>;
  /** 화면이 있고 계정이 그대로인지. false 면 어떤 요청도 더 보내지 않는다 */
  alive: () => boolean;
  /** 5초가 지나도 결과가 없을 때 한 번(send 로 시작했을 때만) */
  onSlow?: () => void;
  /** 서버가 송금을 받은 것을 알았을 때(202, DISBURSING) */
  onAccepted?: () => void;
};

/** 결과를 모르는 채 끝난 것은 시도에 적지 않는다. 다음에 들어오면 이어서 확인한다 */
export function isFinal(outcome: FundOutcome): boolean {
  if (outcome.kind === 'stopped' || outcome.kind === 'cannotSee') return false;
  return outcome.kind !== 'login' || !outcome.unresolved;
}

/** 한 번 보낸다. 화면을 떠나도 끝까지 가서 시도에 적는다. 돌려주는 값은 첫 결과를 모르는 채 로그인이 끝난 것뿐이다 */
async function sendOnce(deps: FundDeps, attempt: FundAttempt): Promise<FundOutcome | void> {
  const again = attempt.resent;
  attempt.inFlight = true;
  try {
    const { requestNo } = await deps.send!(attempt.key);
    // 202 인데 번호가 없으면(명세에 없는 답) 접수됐는지 모르므로 답을 잃은 것과 같게 둔다
    if (typeof requestNo !== 'string' || requestNo === '') throw new Error('송금 번호가 없음');
    attempt.requestNo = requestNo;
  } catch (error) {
    const outcome = again ? resendErrorOutcome(error) : sendErrorOutcome(error);
    const code = asApiError(error)?.code;
    if (code === 'UPSTREAM_UNAVAILABLE') attempt.bounced = true;
    if (outcome.kind === 'unknown') attempt.lost = true;
    else if (outcome.kind === 'login' && outcome.unresolved) {
      attempt.lost = true;
      return outcome;
    } else if (code === 'UPSTREAM_UNAVAILABLE' || code === 'INVALID_STATE') attempt.refused = outcome;
    else attempt.outcome = outcome;
  } finally {
    attempt.inFlight = false;
  }
}

type Read<T> = { value: T } | { missing: true } | { outcome: FundOutcome } | null;

/** 읽기 한 번. null 은 연결 오류처럼 다시 읽을 것 */
async function readOnce<T>(read: () => Promise<T>, missing?: ReadonlySet<string>): Promise<Read<T>> {
  try {
    return { value: await read() };
  } catch (error) {
    const api = asApiError(error);
    if (api && missing?.has(api.code)) return { missing: true };
    if (api?.status === 401) return { outcome: { kind: 'login', unresolved: true } };
    if (api && cannotSeeCode(api.code)) return { outcome: { kind: 'cannotSee' } };
    return null;
  }
}

/** 아직 만들어지지 않은 송금. 본문 코드가 없는 404 도 같게 본다(갚기와 같음) */
const TRANSFER_MISSING: ReadonlySet<string> = new Set(['TRANSFER_NOT_FOUND', 'HTTP_404']);

/** 송금 결과 한 번. 200 인데 본문이 비었거나 상태가 없으면 읽지 못한 것으로 본다(명세에 없는 답이라 처리 중이나 실패로 정하지 않고 약속 상태도 본다) */
async function readTransfer(deps: FundDeps, requestNo: string): Promise<TransferStatus> {
  const transfer = (await deps.transfer(requestNo)) as TransferStatus | null | undefined;
  if (typeof transfer?.status !== 'string') throw new Error('송금 결과 본문이 비었음');
  return transfer;
}

/** 보내고(또는 보내지 않고) 결과가 날 때까지 지켜본다 */
export async function followFund(deps: FundDeps, start: FundStart): Promise<FundOutcome> {
  const { attempt } = start;
  const outcome = await follow(deps, start);
  // 정해 둔 실패를 새로 읽어 바뀌었으면(도착, 돌아옴, 취소됨) 새 결과를 남긴다
  if (attempt && isFinal(outcome)) attempt.outcome = outcome;
  return outcome;
}

async function follow(deps: FundDeps, start: FundStart): Promise<FundOutcome> {
  const { attempt } = start;
  const startedAt = deps.now();
  let slow = start.kind === 'watch';
  /** DISBURSING 을 본 적이 있음. 앞 화면이 본 것도 잇는다 */
  let seenSending = attempt?.sawSending ?? false;
  /** 토큰이 끝난 뒤 404 와 CONCLUDED 를 이어서 본 횟수. 다른 답이 끼면 다시 센다 */
  let goneTimes = 0;
  // 답이 5초 안에 안 오면 기다리지 않고 확인 중으로 넘어간다. 보내기는 계속 가서 시도에 적는다
  if (start.kind === 'send') await Promise.race([sendOnce(deps, start.attempt), deps.sleep(REPAY_FAST_LIMIT_MS)]);

  for (;;) {
    if (!deps.alive()) return { kind: 'stopped' };
    await deps.shown?.();
    if (!deps.alive()) return { kind: 'stopped' };
    // 떠난 사이 첫 보내기가 401 로 끊겼다: 다시 로그인하고 들어왔으니 또 로그인으로 보내지 않고 못 보냈다고 알린다
    if (start.kind === 'watch' && attempt?.outcome?.kind === 'login') return { kind: 'notReceived' };
    const failure = attempt && failureMayBeOld(attempt) ? attempt.outcome : null;
    if (attempt?.outcome && !failure) return attempt.outcome;
    if (attempt?.requestNo) deps.onAccepted?.();

    let askContract = !attempt?.inFlight;
    /** 결과 조회가 받은 번호를 모른다고 답함(404) */
    let unknownNo = false;
    const goneBefore = goneTimes;
    goneTimes = 0;
    if (attempt?.requestNo) {
      const read = await readOnce(() => readTransfer(deps, attempt.requestNo as string), TRANSFER_MISSING);
      if (!deps.alive()) return { kind: 'stopped' };
      if (read && 'outcome' in read) return read.outcome;
      const found = read && 'value' in read ? transferOutcome(read.value) : null;
      if (found) return found;
      // 결과 조회가 그 송금을 모르거나 계속 실패하면 약속 상태도 같이 본다(5초 안에는 아직 만들어지기 전일 수 있다)
      unknownNo = read !== null && 'missing' in read;
      askContract = (read === null || unknownNo) && slow;
    }
    if (askContract) {
      const readAt = deps.now();
      const read = await readOnce(deps.contractStatus);
      if (!deps.alive()) return { kind: 'stopped' };
      if (read && 'outcome' in read) return read.outcome;
      const status = read && 'value' in read ? read.value : null;
      if (status === 'DISBURSING') {
        seenSending = true;
        // INVALID_STATE 로 거절된 시도면 다른 기기의 송금이라 적지 않는다
        if (attempt && attempt.refused?.kind !== 'refresh') attempt.sawSending = true;
        deps.onAccepted?.();
      } else if (status === 'REPAYING' || status === 'COMPLETED') return { kind: 'done', transfer: null };
      else if (status === 'CANCELLED') return { kind: 'cancelled' };
      else if (status === 'CONCLUDED') {
        if (attempt?.requestNo) {
          // 결과는 번호로 안다. 조회가 잠깐 안 되는 동안은 돌아왔다고 하지 않는다. 토큰이 끝난 뒤에도 그 번호를 이어서 두 번 모르면(404) 놓아 새 송금이 영영 막히지 않게 한다
          if (unknownNo && readAt >= attempt.lapsesAt) goneTimes = goneBefore + 1;
          if (goneTimes >= 2) return { kind: 'returned' };
        } else if (seenSending || !attempt) return { kind: 'returned' };
        else if (failure) return failure;
        else if (attempt.refused?.kind === 'refresh') return attempt.refused;
        else if (start.kind === 'send' && !attempt.resent && deps.approvalAlive?.()) {
          attempt.resent = true;
          const ended = await Promise.race([sendOnce(deps, attempt), deps.sleep(REPAY_FAST_LIMIT_MS)]);
          if (ended) return deps.alive() ? ended : { kind: 'stopped' };
        } else if (attempt.refused && !attempt.lost) return attempt.refused;
        else if (readAt >= attempt.lapsesAt) return { kind: 'notReceived' };
      } else if (status !== null) return { kind: 'refresh' };
    }
    if (!slow && deps.now() - startedAt >= REPAY_FAST_LIMIT_MS) {
      slow = true;
      deps.onSlow?.();
    }
    await deps.sleep(slow ? REPAY_SLOW_POLL_MS : REPAY_POLL_MS);
  }
}
