// 대여 송금(F4f) 보내기와 결과 확인 순서, 주인 진성민(4.4.5)
// 근거: API 명세 v0.6.57 API-CTR-23(대여 송금, 202 requestNo), API-TR-13(요청 번호로 송금 결과, 1초마다 최대 5초), API-CTR-02(약속 상태),
// 기능명세 v0.34 F-TR-02, F-TR-23(결과를 모르면 다시 보내지 않고 먼저 확인), F-CTR-23(24시간 자동 취소), 팀 AGENTS.md 4.
// 돈 안전 규칙
//   1. PIN 승인 한 번 = 시도(FundAttempt) 하나 = 요청번호(Idempotency-Key) 하나 = 보내기 한 번. 앱이 저절로 다시 보내는 길은 없다.
//   2. 202 를 받으면 requestNo 로 결과를 본다. TRANSFER_NOT_FOUND 는 아직 만들어지기 전이라 처리 중으로 본다.
//   3. 답을 못 받았으면(연결 끊김, 시간 초과, 코드 모르는 5xx) 약속 상태로만 확인한다: DISBURSING 이면 접수된 것, REPAYING 이면 도착,
//      보내기가 끝나고 60초(가안)가 지난 뒤 시작한 읽기에도 CONCLUDED 면 접수되지 않은 것(notReceived)으로 보고 시도를 놓는다.
//      그 전에는 새 PIN 도 받지 않는다. 늦게 닿은 요청이 있어도 서버가 CONCLUDED 일 때만 받아(INVALID_STATE) 두 번 나가지 않는다.
//   4. 보낸 것이 있었는데 CONCLUDED 로 돌아왔으면 실패(돈은 돌아옴), CANCELLED 면 기한이 지나 취소된 것이다.
//   5. 시도는 화면보다 오래 산다(store/fundAttempts). 떠난 화면의 보내기도 끝까지 가서 시도에 결과를 적고, 다시 들어온 화면이 그 결과를 보인다.
//   6. 금액과 상태는 서버 값이다. 승인 토큰은 이 파일과 시도에 들어오지 않는다(보내는 함수 안에만).
// 간격은 갚기와 같은 값(domain/repayFlow, 탁유진)을 쓴다. 갚기는 회차 목록으로, 여기는 약속 상태로 확인해서 순서는 따로 둔다.
// 이 파일은 React 를 쓰지 않고 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import type { ApiError, ContractStatus, TransferStatus } from '../types/index.ts';
import { cannotSeeCode } from './cannotSee.ts';
import { REPAY_FAST_LIMIT_MS, REPAY_NOT_RECEIVED_GRACE_MS, REPAY_POLL_MS, REPAY_SLOW_POLL_MS } from './repayFlow.ts';

/** 피그마 F4f 알림창 번호. common 은 피그마에 없는 실패(계좌 정지나 해지, PIN 확인 시간 지남, 접수 안 됨, 까닭 모름) */
export type FundAlert = 'a2' | 'a3' | 'a5' | 'a6' | 'a12' | 'a13' | 'common';

export type FundOutcome =
  /** s4 도착. transfer 는 도착을 약속 상태로 알았으면 null */
  | { kind: 'done'; transfer: TransferStatus | null }
  /** 확실히 끝난 실패. message 는 서버 문장 */
  | { kind: 'alert'; alert: FundAlert; message: string | null }
  /** 접수되지 않음(위 3) */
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
  /** 보내기의 답을 기다리는 중 */
  inFlight: boolean;
  /** 202 로 받은 송금 번호 */
  requestNo: string | null;
  /** 보내기가 끝난 때(답을 못 받은 것 포함) */
  sentAt: number | null;
  /** 정해진 결과. 화면이 보이면 시도를 지운다(store/fundAttempts) */
  outcome: FundOutcome | null;
};

export function newFundAttempt(key: string): FundAttempt {
  return { key, inFlight: false, requestNo: null, sentAt: null, outcome: null };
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

/** 서버에 보내기 전에 앱이 멈춘 오류. 문장이 개발자용이라 화면에 쓰지 않는다 */
const NOT_SENT_CODES: ReadonlySet<string> = new Set(['NO_BASE_URL', 'DEVICE_ID_FAILED', 'TOKEN_PROVIDER_FAILED', 'INSECURE_API_BASE']);

function asApiError(error: unknown): ApiError | null {
  if (typeof error !== 'object' || error === null) return null;
  const { code, status } = error as { code?: unknown; status?: unknown };
  return typeof code === 'string' && typeof status === 'number' ? (error as ApiError) : null;
}

/** 보내기(API-CTR-23)가 오류로 끝났을 때. unknown = 서버가 받았는지 모름 */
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
  /** API-CTR-23. send 로 시작할 때만 부르고, 한 번만 부른다 */
  send?: (key: string) => Promise<{ requestNo: string }>;
  /** API-TR-13 */
  transfer: (requestNo: string) => Promise<TransferStatus>;
  /** API-CTR-02 의 지금 상태. 캐시가 아니라 새로 읽는다 */
  contractStatus: () => Promise<ContractStatus>;
  sleep: (ms: number) => Promise<void>;
  now: () => number;
  /** 화면이 있고 계정이 그대로인지. false 면 어떤 요청도 더 보내지 않는다 */
  alive: () => boolean;
  /** 5초가 지나도 결과가 없을 때 한 번(send 로 시작했을 때만) */
  onSlow?: () => void;
};

/** 결과를 모르는 채 끝난 것은 시도에 적지 않는다. 다음에 들어오면 이어서 확인한다 */
function isFinal(outcome: FundOutcome): boolean {
  if (outcome.kind === 'stopped' || outcome.kind === 'cannotSee') return false;
  return outcome.kind !== 'login' || !outcome.unresolved;
}

/** 한 번 보낸다. 화면을 떠나도 끝까지 가서 시도에 적는다 */
async function sendOnce(deps: FundDeps, attempt: FundAttempt): Promise<void> {
  attempt.inFlight = true;
  try {
    attempt.requestNo = (await deps.send!(attempt.key)).requestNo;
  } catch (error) {
    const outcome = sendErrorOutcome(error);
    if (outcome.kind !== 'unknown') attempt.outcome = outcome;
  } finally {
    attempt.inFlight = false;
    attempt.sentAt = deps.now();
  }
}

type Read<T> = { value: T } | { missing: true } | { outcome: FundOutcome } | null;

/** 읽기 한 번. null 은 연결 오류처럼 다시 읽을 것 */
async function readOnce<T>(read: () => Promise<T>): Promise<Read<T>> {
  try {
    return { value: await read() };
  } catch (error) {
    const api = asApiError(error);
    if (api?.code === 'TRANSFER_NOT_FOUND') return { missing: true };
    if (api?.status === 401) return { outcome: { kind: 'login', unresolved: true } };
    if (api && cannotSeeCode(api.code)) return { outcome: { kind: 'cannotSee' } };
    return null;
  }
}

/** 보내고(또는 보내지 않고) 결과가 날 때까지 지켜본다 */
export async function followFund(deps: FundDeps, start: FundStart): Promise<FundOutcome> {
  const { attempt } = start;
  const outcome = await follow(deps, start);
  if (attempt && !attempt.outcome && isFinal(outcome)) attempt.outcome = outcome;
  return outcome;
}

async function follow(deps: FundDeps, start: FundStart): Promise<FundOutcome> {
  const { attempt } = start;
  const startedAt = deps.now();
  let slow = start.kind === 'watch';
  /** DISBURSING 을 본 적이 있음 */
  let seenSending = false;
  // 답이 5초 안에 안 오면 기다리지 않고 확인 중으로 넘어간다. 보내기는 계속 가서 시도에 적는다
  if (start.kind === 'send') await Promise.race([sendOnce(deps, start.attempt), deps.sleep(REPAY_FAST_LIMIT_MS)]);

  for (;;) {
    if (!deps.alive()) return { kind: 'stopped' };
    if (attempt?.outcome) return attempt.outcome;

    let askContract = !attempt?.inFlight;
    if (attempt?.requestNo) {
      const read = await readOnce(() => deps.transfer(attempt.requestNo as string));
      if (!deps.alive()) return { kind: 'stopped' };
      if (read && 'outcome' in read) return read.outcome;
      const found = read && 'value' in read ? transferOutcome(read.value) : null;
      if (found) return found;
      // 결과 조회가 그 송금을 모르면 약속 상태도 같이 본다(5초 안에는 아직 만들어지기 전일 수 있다)
      askContract = Boolean(read && 'missing' in read) && slow;
    }
    if (askContract) {
      const readAt = deps.now();
      const read = await readOnce(deps.contractStatus);
      if (!deps.alive()) return { kind: 'stopped' };
      if (read && 'outcome' in read) return read.outcome;
      const status = read && 'value' in read ? read.value : null;
      if (status === 'DISBURSING') seenSending = true;
      else if (status === 'REPAYING' || status === 'COMPLETED') return { kind: 'done', transfer: null };
      else if (status === 'CANCELLED') return { kind: 'cancelled' };
      else if (status === 'CONCLUDED') {
        if (seenSending || !attempt || attempt.requestNo) return { kind: 'returned' };
        if (attempt.sentAt !== null && readAt - attempt.sentAt >= REPAY_NOT_RECEIVED_GRACE_MS) return { kind: 'notReceived' };
      } else if (status !== null) return { kind: 'refresh' };
    }
    if (!slow && deps.now() - startedAt >= REPAY_FAST_LIMIT_MS) {
      slow = true;
      deps.onSlow?.();
    }
    await deps.sleep(slow ? REPAY_SLOW_POLL_MS : REPAY_POLL_MS);
  }
}
