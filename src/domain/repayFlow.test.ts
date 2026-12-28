import assert from 'node:assert/strict';
import { test } from 'node:test';

import { apiError } from '../api/client.ts';
import { baseInstallmentList, confirmingRepayment } from '../api/mock/fixtures/contract.ts';
import { beginRepayAttempt, clearRepayAttempts, openRepayAttempt } from '../store/repayAttempts.ts';
import type { InstallmentList, TransferStatus } from '../types/index.ts';
import { repayEntry } from './repay.ts';
import {
  followRepay,
  newRepayAttempt,
  REPAY_FAST_LIMIT_MS,
  REPAY_NOT_RECEIVED_GRACE_MS,
  REPAY_POLL_MS,
  REPAY_SLOW_POLL_MS,
  repayErrorOutcome,
  resendErrorOutcome,
  transferOutcome,
  type RepayAttempt,
  type RepayDeps,
  type RepayStart,
} from './repayFlow.ts';

const KEY = 'b6f1c2d0-1111-4222-8333-444455556666';
/** 시험용 계정 번호(내 정보 userId): 갚는 사람, 다른 계정 */
const HARIN = 2;
const OTHER_USER = 3;
const INSTALLMENT = 4205;

const status = (state: TransferStatus['status'], change: Partial<TransferStatus> = {}): TransferStatus => ({
  ...confirmingRepayment,
  transferId: 7301,
  status: state,
  ...change,
});

type Script = {
  /** 보내기 답을 차례로(값이면 202, 오류면 던짐). 다 쓰면 마지막 답을 되풀이 */
  send?: ({ transferId: number } | Error | object)[];
  /** 송금 상태 답: 지난 시간(ms)을 받아 상태나 오류 */
  transfer?: (elapsed: number, call: number) => TransferStatus | object;
  installments?: (call: number) => InstallmentList | object;
  /** 이 차례 수가 지나면 화면을 떠남 */
  aliveFor?: number;
};

/** 가짜 시계와 API. 쉬면 시계만 나아간다 */
function harness(script: Script) {
  let clock = 0;
  const calls = { send: [] as string[], transfer: [] as number[], installments: 0, sleeps: [] as number[], slow: 0, progress: 0 };
  const answer = <T>(value: T | object): T => {
    if (value instanceof Error || (typeof value === 'object' && value !== null && 'code' in value && 'status' in value)) throw value;
    return value as T;
  };
  const deps: RepayDeps = {
    send: async (key) => {
      calls.send.push(key);
      const list = script.send ?? [{ transferId: 7301 }];
      return answer<{ transferId: number }>(list[Math.min(calls.send.length - 1, list.length - 1)]);
    },
    transfer: async (transferId) => {
      calls.transfer.push(transferId);
      return answer<TransferStatus>(script.transfer ? script.transfer(clock, calls.transfer.length) : status('COMPLETED'));
    },
    installments: async () => {
      calls.installments += 1;
      return answer<InstallmentList>(script.installments ? script.installments(calls.installments) : baseInstallmentList);
    },
    sleep: async (ms) => {
      calls.sleeps.push(ms);
      clock += ms;
    },
    now: () => clock,
    alive: () => script.aliveFor === undefined || calls.sleeps.length < script.aliveFor,
    onSlow: () => {
      calls.slow += 1;
    },
    onProgress: () => {
      calls.progress += 1;
    },
  };
  return { deps, calls, elapsed: () => clock };
}

/** 새 시도(요청번호 KEY)로 보내기부터 */
const sendStart = (attempt: RepayAttempt = newRepayAttempt(INSTALLMENT, KEY)): RepayStart => ({ kind: 'send', attempt });
const lost = () => apiError('NETWORK_ERROR', '인터넷 연결을 확인해 주세요.', 0);
const withPending = (transfer: TransferStatus): InstallmentList => ({ ...baseInstallmentList, pendingRepayment: transfer });
/** 그 회차를 이미 갚은(PAID) 회차 목록 */
const paidList = (): InstallmentList => ({
  ...baseInstallmentList,
  installments: baseInstallmentList.installments.map((item) =>
    item.installmentId === INSTALLMENT ? { ...item, status: 'PAID' as const, paidAt: '2027-03-05T09:41:00Z', receiptDocumentId: null } : item,
  ),
  pendingRepayment: null,
});

test('오류 코드마다 갈 화면이 정해져 있다(피그마 a3, a4, a5, a8, 공통 알림창)', () => {
  const alertOf = (code: string, status: number) => {
    const outcome = repayErrorOutcome(apiError(code, '서버 문장', status));
    return outcome.kind === 'alert' ? outcome.alert : outcome.kind;
  };
  assert.equal(alertOf('INSUFFICIENT_BALANCE', 422), 'a3');
  assert.equal(alertOf('BANK_MAINTENANCE', 503), 'a4');
  assert.equal(alertOf('REPAYMENT_IN_PROGRESS', 409), 'a5');
  assert.equal(alertOf('SAME_ACCOUNT', 422), 'a8');
  // 피그마에 없는 막힘은 공통 알림창 하나(사용자 12-21 결정)
  for (const code of ['DAILY_LIMIT_EXCEEDED', 'ACCOUNT_SUSPENDED', 'ACCOUNT_CLOSED', 'PIN_APPROVAL_INVALID', 'AMOUNT_MISMATCH', 'INSTALLMENT_NOT_DUE', 'SOMETHING_NEW']) {
    assert.equal(alertOf(code, 422), 'common', code);
  }
  // 이미 갚은 회차도 공통 알림창(「확인」 뒤 새로 읽어 약속 상세로).
  // 표시(notPayable)를 붙여 한 번에 갚는 약속(F6b)이면 화면이 약속을 다시 읽어 완납일 때 a10 을 고른다
  assert.equal(alertOf('INSTALLMENT_NOT_PAYABLE', 409), 'common');
  assert.deepEqual(repayErrorOutcome(apiError('INSTALLMENT_NOT_PAYABLE', '이미 갚은 회차예요.', 409)), {
    kind: 'alert',
    alert: 'common',
    message: '이미 갚은 회차예요.',
    notPayable: true,
  });
  assert.equal('notPayable' in repayErrorOutcome(apiError('DAILY_LIMIT_EXCEEDED', '서버 문장', 422)), false);
  // 상태가 바뀜, 갚을 사람이 아님: 알림창 없이 새로 읽고 약속 상세
  assert.equal(alertOf('INVALID_STATE', 409), 'refresh');
  assert.equal(alertOf('ROLE_NOT_ALLOWED', 403), 'refresh');
  assert.equal(alertOf('UNAUTHORIZED', 401), 'login');
  assert.equal(alertOf('NOT_PARTY', 403), 'cannotSee');
  assert.equal(alertOf('CONTRACT_NOT_FOUND', 404), 'cannotSee');
});

test('공통 알림창은 서버 문장을 본문으로 넘긴다', () => {
  assert.deepEqual(repayErrorOutcome(apiError('DAILY_LIMIT_EXCEEDED', '오늘 보낼 수 있는 돈을 넘었어요.', 422)), {
    kind: 'alert',
    alert: 'common',
    message: '오늘 보낼 수 있는 돈을 넘었어요.',
  });
});

test('결과를 모르는 오류(연결 끊김, 시간 초과, 코드 없는 5xx, 처리 중)는 다시 보내지 말고 조회부터', () => {
  assert.equal(repayErrorOutcome(lost()).kind, 'unknown');
  assert.equal(repayErrorOutcome(apiError('TIMEOUT', '시간 초과', 0)).kind, 'unknown');
  assert.equal(repayErrorOutcome(apiError('HTTP_502', '', 502)).kind, 'unknown');
  assert.equal(repayErrorOutcome(apiError('REQUEST_IN_PROGRESS', '', 409)).kind, 'unknown');
  assert.equal(repayErrorOutcome(new Error('모르는 오류')).kind, 'unknown');
});

test('서버에 가기 전에 앱이 멈췄거나 gateway 가 만료로 끊은(TOKEN_REFRESH_FAILED) 오류는 보내지 않은 게 확실해 공통 알림창(개발자용 문장은 본문에 넣지 않음)', () => {
  for (const code of ['NO_BASE_URL', 'DEVICE_ID_FAILED', 'TOKEN_PROVIDER_FAILED', 'INSECURE_API_BASE', 'TOKEN_REFRESH_FAILED']) {
    assert.deepEqual(repayErrorOutcome(apiError(code, 'EXPO_PUBLIC_API_BASE_URL 이 없습니다', 0)), { kind: 'alert', alert: 'common', message: null }, code);
  }
});

test('송금 실패 이유마다 알림창(돈이 돌아옴 a6, 정지 계좌는 공통 알림창)', () => {
  const failed = (failureCode: string) => transferOutcome(status('FAILED', { failureCode, failureMessage: '서버 문장' }));
  assert.deepEqual(failed('DEPOSIT_REJECTED_RETURNED'), { kind: 'alert', alert: 'a6', message: '서버 문장' });
  assert.deepEqual(failed('INSUFFICIENT_BALANCE'), { kind: 'alert', alert: 'a3', message: '서버 문장' });
  assert.deepEqual(failed('ACCOUNT_SUSPENDED'), { kind: 'alert', alert: 'common', message: '서버 문장' });
  assert.equal(transferOutcome(status('REQUESTED')), null);
  assert.equal(transferOutcome(status('CONFIRMING')), null);
  assert.equal(transferOutcome(status('COMPLETED'))?.kind, 'done');
});

test('202 뒤 1초마다 송금 상태를 보고 완료되면 s4', async () => {
  const { deps, calls } = harness({ transfer: (elapsed) => status(elapsed >= 2_000 ? 'COMPLETED' : 'CONFIRMING') });
  const outcome = await followRepay(deps, sendStart());
  assert.equal(outcome.kind, 'done');
  assert.deepEqual(calls.send, [KEY]);
  assert.deepEqual(calls.sleeps, [REPAY_POLL_MS, REPAY_POLL_MS]);
  assert.equal(calls.slow, 0);
  assert.equal(calls.installments, 0);
});

test('5초가 지나도 확인 중이면 a7 로 한 번 알리고 3초마다 조용히 본다, 그 뒤 완료되면 s4', async () => {
  const { deps, calls } = harness({ transfer: (elapsed) => status(elapsed >= 11_000 ? 'COMPLETED' : 'CONFIRMING') });
  const outcome = await followRepay(deps, sendStart());
  assert.equal(outcome.kind, 'done');
  assert.equal(calls.slow, 1);
  const fast = calls.sleeps.filter((ms) => ms === REPAY_POLL_MS).length;
  assert.equal(fast, REPAY_FAST_LIMIT_MS / REPAY_POLL_MS);
  assert.ok(calls.sleeps.slice(fast).every((ms) => ms === REPAY_SLOW_POLL_MS));
  assert.deepEqual(calls.send, [KEY], '다시 보내지 않는다');
});

test('a7 에서 돈이 돌아오면 a6', async () => {
  const { deps } = harness({
    transfer: (elapsed) => (elapsed >= 11_000 ? status('FAILED', { failureCode: 'DEPOSIT_REJECTED_RETURNED', failureMessage: null }) : status('CONFIRMING')),
  });
  assert.deepEqual(await followRepay(deps, sendStart()), { kind: 'alert', alert: 'a6', message: null });
});

test('a7 에서 인터넷이 끊겨도 멈추지 않고 계속 본다', async () => {
  const { deps, calls } = harness({ transfer: (elapsed) => (elapsed >= 20_000 ? status('COMPLETED') : elapsed >= 6_000 ? lost() : status('CONFIRMING')) });
  assert.equal((await followRepay(deps, sendStart())).kind, 'done');
  assert.deepEqual(calls.send, [KEY]);
});

test('화면을 떠나면 멈춘다', async () => {
  const { deps, calls } = harness({ transfer: () => status('CONFIRMING'), aliveFor: 3 });
  assert.deepEqual(await followRepay(deps, sendStart()), { kind: 'stopped' });
  assert.equal(calls.sleeps.length, 3);
});

test('보낸 뒤 응답을 잃으면 다시 보내지 않고 회차 목록의 결과 모르는 갚기를 따라간다', async () => {
  const pending = status('CONFIRMING', { transferId: 7302, installmentId: INSTALLMENT });
  const { deps, calls } = harness({
    send: [lost()],
    installments: () => withPending(pending),
    transfer: (elapsed) => status(elapsed >= 1_000 ? 'COMPLETED' : 'CONFIRMING', { transferId: 7302 }),
  });
  assert.equal((await followRepay(deps, sendStart())).kind, 'done');
  assert.deepEqual(calls.send, [KEY], '한 번만 보냈다');
  assert.equal(calls.installments, 1);
  assert.ok(calls.transfer.every((id) => id === 7302));
});

test('조회로도 알 수 없으면 같은 요청번호로만 다시 보내 첫 결과를 받는다', async () => {
  const { deps, calls } = harness({
    send: [lost(), { transferId: 7303 }],
    transfer: () => status('COMPLETED', { transferId: 7303 }),
  });
  assert.equal((await followRepay(deps, sendStart())).kind, 'done');
  assert.deepEqual(calls.send, [KEY, KEY], '새 번호를 만들지 않는다');
  assert.equal(calls.installments, 1, '다시 보내기 전에 회차 목록을 먼저 봤다');
  assert.deepEqual(calls.transfer, [7303]);
});

test('같은 번호로 다시 보낸 답이 거절이고 60초 동안 흔적이 없으면 그 알림창', async () => {
  const { deps, calls, elapsed } = harness({ send: [lost(), apiError('INSUFFICIENT_BALANCE', '', 422)] });
  assert.deepEqual(await followRepay(deps, sendStart()), { kind: 'alert', alert: 'a3', message: null });
  assert.deepEqual(calls.send, [KEY, KEY]);
  assert.ok(elapsed() >= REPAY_NOT_RECEIVED_GRACE_MS);
});

test('연결이 계속 끊겨도 한 차례에 한 번만 부르고 쉰다(같은 번호)', async () => {
  const { deps, calls } = harness({ send: [lost()], installments: () => lost(), aliveFor: 4 });
  assert.deepEqual(await followRepay(deps, sendStart()), { kind: 'stopped' });
  assert.deepEqual(calls.send, [KEY], '목록을 못 읽으면 다시 보내지도 않는다');
  assert.equal(calls.installments, 4);
  assert.equal(calls.sleeps.length, 4);
});

test('들어올 때 결과 모르는 갚기가 있으면 보내지 않고 처음부터 3초마다 지켜본다', async () => {
  const { deps, calls } = harness({ transfer: (elapsed) => status(elapsed >= 6_000 ? 'COMPLETED' : 'CONFIRMING') });
  const outcome = await followRepay(deps, { kind: 'watch', transferId: 7212, installmentId: INSTALLMENT });
  assert.equal(outcome.kind, 'done');
  assert.deepEqual(calls.send, []);
  assert.deepEqual(calls.sleeps, [REPAY_SLOW_POLL_MS, REPAY_SLOW_POLL_MS]);
  assert.equal(calls.slow, 0);
});

test('지켜보던 송금이 사라지고 목록에도 없으면 새로 읽고 약속 상세로', async () => {
  const { deps, calls } = harness({ transfer: () => apiError('TRANSFER_NOT_FOUND', '', 404) });
  assert.deepEqual(await followRepay(deps, { kind: 'watch', transferId: 7212, installmentId: INSTALLMENT }), { kind: 'refresh' });
  assert.deepEqual(calls.send, []);
});

test('볼 수 없는 약속이 되면 멈추고 약속 상세가 알린다', async () => {
  const { deps } = harness({ transfer: () => apiError('NOT_PARTY', '', 403) });
  assert.deepEqual(await followRepay(deps, sendStart()), { kind: 'cannotSee' });
});

// ─── 첫 요청의 UPSTREAM_UNAVAILABLE(#112): 게이트웨이가 갚기 서비스에 닿지 못한 때와 답을 못 받은 때에 같은 코드를 준다 ───

const upstream = (status = 503) => apiError('UPSTREAM_UNAVAILABLE', '은행과 연결이 잠시 끊겼어요.', status);

test('첫 요청의 UPSTREAM_UNAVAILABLE 은 a9 「빠져나간 돈은 없어요」가 아니라 결과를 모름', () => {
  assert.deepEqual(repayErrorOutcome(upstream()), { kind: 'unknown' });
  assert.deepEqual(repayErrorOutcome(upstream(504)), { kind: 'unknown' });
  // 갚기 서비스가 스스로 준 점검은 그대로 a4
  assert.deepEqual(repayErrorOutcome(apiError('BANK_MAINTENANCE', '', 503)), { kind: 'alert', alert: 'a4', message: null });
});

test('첫 답이 503 인데 서버는 처리하고 있었으면 다시 보내지 않고 그 송금을 따라가 s4', async () => {
  const pending = status('CONFIRMING', { transferId: 7302, installmentId: INSTALLMENT });
  const { deps, calls } = harness({
    send: [upstream()],
    installments: () => withPending(pending),
    transfer: (elapsed) => status(elapsed >= 1_000 ? 'COMPLETED' : 'CONFIRMING', { transferId: 7302 }),
  });
  assert.equal((await followRepay(deps, sendStart())).kind, 'done');
  assert.deepEqual(calls.send, [KEY]);
});

test('첫 답이 503 인데 그 회차가 이미 PAID 면 다시 보내지 않고 약속 상세로(다음 밀린 회차의 s2 로 넘어가지 않는다)', async () => {
  const { deps, calls } = harness({ send: [upstream()], installments: paidList });
  assert.deepEqual(await followRepay(deps, sendStart()), { kind: 'refresh' });
  assert.deepEqual(calls.send, [KEY]);
});

test('첫 답도 다시 보낸 답도 503 이고 흔적이 없으면 같은 번호로 한 번만 더 보내고, 60초 뒤에 서버가 받지 않음', async () => {
  const { deps, calls, elapsed } = harness({ send: [upstream()], aliveFor: 60 });
  assert.deepEqual(await followRepay(deps, sendStart()), { kind: 'notReceived' });
  assert.deepEqual(calls.send, [KEY, KEY]);
  assert.equal(calls.slow, 1, '5초 뒤 a7');
  assert.ok(elapsed() >= REPAY_NOT_RECEIVED_GRACE_MS);
});

test('첫 답이 503 이고 조회도 계속 실패하면 다시 보내지도 끝내지도 않고, 조회가 되면 이어 간다', async () => {
  const pending = status('CONFIRMING', { transferId: 7302, installmentId: INSTALLMENT });
  const run = harness({
    send: [upstream()],
    installments: () => (run.elapsed() >= 90_000 ? withPending(pending) : upstream()),
    transfer: () => status('COMPLETED', { transferId: 7302 }),
  });
  assert.equal((await followRepay(run.deps, sendStart())).kind, 'done');
  assert.ok(run.elapsed() >= 90_000, '60초가 지나도 목록을 못 읽었으면 받지 않음으로 보지 않는다');
  assert.deepEqual(run.calls.send, [KEY]);
});

// ─── 다시 보낸 답이 첫 요청의 결과가 아닐 때(PR #119 탁유진): 첫 요청이 승인 토큰을 쓰고 REQUESTED 를 저장하기 전이면 403 이 온다 ───

const tokenSpent = () => apiError('PIN_APPROVAL_INVALID', 'PIN 확인 시간이 지났어요. PIN을 다시 눌러 주세요.', 403);

test('첫 답이 503, 다시 보낸 답이 PIN_APPROVAL_INVALID 이고 첫 요청이 3초 뒤 완료되면 실패로 끝내지 않고 그 송금을 따라가 s4', async () => {
  clearRepayAttempts();
  const CONTRACT = 1046;
  const attempt = beginRepayAttempt(HARIN, CONTRACT, INSTALLMENT, () => KEY) as RepayAttempt;
  const saved = status('CONFIRMING', { transferId: 7302, installmentId: INSTALLMENT });
  const run = harness({
    send: [upstream(), tokenSpent()],
    installments: () => {
      if (run.elapsed() >= 3_000) return withPending(saved);
      if (run.calls.send.length === 2) {
        assert.equal(beginRepayAttempt(HARIN, CONTRACT, INSTALLMENT, () => 'new'), null, '새 PIN, 새 번호를 열 수 없다');
      }
      return baseInstallmentList;
    },
    transfer: () => status('COMPLETED', { transferId: 7302 }),
  });
  assert.equal((await followRepay(run.deps, sendStart(attempt))).kind, 'done');
  assert.deepEqual(run.calls.send, [KEY, KEY], '같은 번호로 한 번만 더');
  assert.deepEqual(run.calls.transfer, [7302]);
  assert.ok(run.elapsed() >= 3_000 && run.elapsed() < REPAY_NOT_RECEIVED_GRACE_MS);
  clearRepayAttempts();
});

test('다시 보낸 답이 PIN_APPROVAL_INVALID 이고 흔적이 없으면 60초 전에는 시도를 놓지 않고, 60초 뒤에 서버가 받지 않음', async () => {
  const attempt = newRepayAttempt(INSTALLMENT, KEY);
  const early = harness({ send: [upstream(), tokenSpent()], aliveFor: 15 });
  assert.deepEqual(await followRepay(early.deps, sendStart(attempt)), { kind: 'stopped' });
  assert.ok(early.elapsed() < REPAY_NOT_RECEIVED_GRACE_MS);
  assert.equal(attempt.settled, false);
  const late = harness({ send: [upstream(), tokenSpent()], aliveFor: 60 });
  assert.deepEqual(await followRepay(late.deps, sendStart()), { kind: 'notReceived' });
  assert.deepEqual(late.calls.send, [KEY, KEY]);
  assert.ok(late.elapsed() >= REPAY_NOT_RECEIVED_GRACE_MS);
});

test('다시 보낸 답 가운데 거절 목록에 있는 코드만 알림창을 고르고, 첫 요청 때문에 왔을 수 있거나 모르는 코드는 결과를 모름', () => {
  for (const [code, httpStatus] of [
    ['PIN_APPROVAL_INVALID', 403],
    ['REPAYMENT_IN_PROGRESS', 409],
    ['INSTALLMENT_NOT_PAYABLE', 409],
    ['INVALID_STATE', 409],
    ['REQUEST_IN_PROGRESS', 409],
    ['IDEMPOTENCY_KEY_REUSED', 422],
    ['NOT_PARTY', 403],
    ['CONTRACT_NOT_FOUND', 404],
    ['SOMETHING_NEW', 400],
  ] as const) {
    assert.deepEqual(resendErrorOutcome(apiError(code, '서버 문장', httpStatus)), { kind: 'unknown' }, code);
  }
  for (const [code, httpStatus, alert] of [
    ['INSUFFICIENT_BALANCE', 422, 'a3'],
    ['SAME_ACCOUNT', 422, 'a8'],
    ['DAILY_LIMIT_EXCEEDED', 422, 'common'],
    ['ACCOUNT_SUSPENDED', 422, 'common'],
    ['ACCOUNT_CLOSED', 422, 'common'],
    ['AMOUNT_MISMATCH', 422, 'common'],
    ['INSTALLMENT_NOT_DUE', 422, 'common'],
  ] as const) {
    assert.deepEqual(resendErrorOutcome(apiError(code, '서버 문장', httpStatus)), { kind: 'alert', alert, message: '서버 문장' }, code);
  }
  assert.deepEqual(resendErrorOutcome(apiError('ROLE_NOT_ALLOWED', '', 403)), { kind: 'refresh' });
});

test('다시 보낸 답이 REPAYMENT_IN_PROGRESS 면 a5 대신 목록의 그 송금을 따라가 s4', async () => {
  const saved = status('CONFIRMING', { transferId: 7302, installmentId: INSTALLMENT });
  const { deps, calls } = harness({
    send: [upstream(), apiError('REPAYMENT_IN_PROGRESS', '', 409)],
    installments: (call) => (call === 1 ? baseInstallmentList : withPending(saved)),
    transfer: () => status('COMPLETED', { transferId: 7302 }),
  });
  assert.equal((await followRepay(deps, sendStart())).kind, 'done');
  assert.deepEqual(calls.send, [KEY, KEY]);
});

// ─── 다시 보낸 답이 거절이어도 목록부터: 진행 중 검사를 지난 사이 첫 요청이 출금해, 줄어든 잔액이나 한도 때문에 온 거절일 수 있다 ───

const REFUSALS = [
  ['INSUFFICIENT_BALANCE', 'a3'],
  ['DAILY_LIMIT_EXCEEDED', 'common'],
] as const;

for (const [code, alert] of REFUSALS) {
  const refused = () => apiError(code, '서버 문장', 422);

  test(`다시 보낸 답이 ${code} 인데 첫 요청이 출금했으면 거절을 띄우지 않고 그 송금을 따라가 s4`, async () => {
    const attempt = newRepayAttempt(INSTALLMENT, KEY);
    const { deps, calls } = harness({
      send: [upstream(), refused()],
      installments: (call) => (call === 1 ? baseInstallmentList : withPending(status('CONFIRMING', { transferId: 7302, installmentId: INSTALLMENT }))),
      transfer: () => status('COMPLETED', { transferId: 7302 }),
    });
    assert.equal((await followRepay(deps, sendStart(attempt))).kind, 'done');
    assert.deepEqual(calls.send, [KEY, KEY]);
    assert.equal(attempt.outcome?.kind, 'done');
  });

  test(`다시 보낸 답이 ${code} 인데 그 회차가 PAID 면 약속 상세로`, async () => {
    const { deps } = harness({ send: [upstream(), refused()], installments: (call) => (call === 1 ? baseInstallmentList : paidList()) });
    assert.deepEqual(await followRepay(deps, sendStart()), { kind: 'refresh' });
  });

  test(`다시 보낸 답이 ${code} 이고 목록을 읽지 못하면 60초가 지나도 결과를 모름`, async () => {
    const attempt = newRepayAttempt(INSTALLMENT, KEY);
    const run = harness({ send: [upstream(), refused()], installments: (call) => (call === 1 ? baseInstallmentList : lost()), aliveFor: 40 });
    assert.deepEqual(await followRepay(run.deps, sendStart(attempt)), { kind: 'stopped' });
    assert.ok(run.elapsed() >= REPAY_NOT_RECEIVED_GRACE_MS);
    assert.equal(attempt.settled, false);
  });

  test(`다시 보낸 답이 ${code} 이고 흔적이 없으면 60초 동안 새 번호를 막고, 그 뒤 거절을 그대로 보인다`, async () => {
    clearRepayAttempts();
    const attempt = beginRepayAttempt(HARIN, 1046, INSTALLMENT, () => KEY) as RepayAttempt;
    // 화면을 57초쯤에 떠난다
    const early = harness({ send: [upstream(), refused()], aliveFor: 20 });
    assert.deepEqual(await followRepay(early.deps, sendStart(attempt)), { kind: 'stopped' });
    assert.ok(early.elapsed() < REPAY_NOT_RECEIVED_GRACE_MS);
    assert.equal(beginRepayAttempt(HARIN, 1046, INSTALLMENT, () => 'new'), null, '첫 요청이 아직 저장 전일 수 있다');
    // 다시 들어와도 보내지 않고 이어 보다 그 거절
    const back = harness({});
    assert.deepEqual(await followRepay(back.deps, { kind: 'resume', attempt }), { kind: 'alert', alert, message: '서버 문장' });
    assert.deepEqual(back.calls.send, []);
    assert.ok(back.elapsed() >= REPAY_NOT_RECEIVED_GRACE_MS);
    assert.ok(beginRepayAttempt(HARIN, 1046, INSTALLMENT, () => 'new'), '그 뒤에야 새 번호');
    clearRepayAttempts();
  });
}

test('목록을 읽은 뒤에야 첫 요청이 저장돼도(3초 뒤) 거절로 끝내지 않고 그 송금을 따라가 s4', async () => {
  const run = harness({
    send: [upstream(), apiError('INSUFFICIENT_BALANCE', '', 422)],
    installments: () => (run.elapsed() >= 3_000 ? withPending(status('CONFIRMING', { transferId: 7302, installmentId: INSTALLMENT })) : baseInstallmentList),
    transfer: () => status('COMPLETED', { transferId: 7302 }),
  });
  assert.equal((await followRepay(run.deps, sendStart())).kind, 'done');
  assert.ok(run.calls.installments >= 3, '흔적 없는 목록을 먼저 읽었다');
});

test('다시 보낸 답이 거절인 뒤 조회가 401, 403 이면 그 화면으로 가되 시도는 놓지 않는다', async () => {
  for (const [error, outcome] of [
    [apiError('UNAUTHORIZED', '', 401), { kind: 'login', unresolved: true }],
    [apiError('HTTP_403', '', 403), { kind: 'cannotSee' }],
  ] as const) {
    const attempt = newRepayAttempt(INSTALLMENT, KEY);
    const { deps } = harness({ send: [upstream(), apiError('INSUFFICIENT_BALANCE', '', 422)], installments: (call) => (call === 1 ? baseInstallmentList : error) });
    assert.deepEqual(await followRepay(deps, sendStart(attempt)), outcome);
    assert.equal(attempt.settled, false, outcome.kind);
  }
});

/** 같은 번호는 한 번만 출금하는 서버. 요청이 닿으면(reach) 출금하고 목록에 결과 모르는 갚기로 보인다 */
function repayServer() {
  const debits = new Set<string>();
  const keys: string[] = [];
  const found = status('CONFIRMING', { transferId: 7302, installmentId: INSTALLMENT });
  const reach = (key: string) => {
    debits.add(key);
    return { transferId: 7302 };
  };
  return { debits, keys, reach, installments: () => (debits.size > 0 ? withPending(found) : baseInstallmentList), transfer: () => status('COMPLETED', { transferId: 7302 }) };
}

for (const [name, failure] of [['503', upstream], ['연결 끊김', lost]] as const) {
  test(`첫 답이 ${name}: 닿았는데 답만 끊겼으면 한 번, 서버에 닿지 못했으면 같은 번호로 두 번 보내고, 어느 쪽도 출금은 한 번`, async () => {
    for (const reached of [true, false]) {
      const server = repayServer();
      const { deps } = harness({ installments: server.installments, transfer: server.transfer });
      deps.send = async (key) => {
        server.keys.push(key);
        const first = server.keys.length === 1;
        if (reached || !first) server.reach(key);
        if (first) throw failure();
        return { transferId: 7302 };
      };
      assert.equal((await followRepay(deps, sendStart())).kind, 'done');
      assert.deepEqual(server.keys, reached ? [KEY] : [KEY, KEY]);
      assert.equal(server.debits.size, 1);
    }
  });
}

test('첫 답도 다시 보낸 답도 503 인 뒤 40초에 늦게 닿으면 더 보내지 않고 그 송금을 따라가 s4, 출금은 한 번', async () => {
  const server = repayServer();
  const run = harness({
    installments: () => {
      if (run.elapsed() >= 40_000) server.reach(KEY);
      return server.installments();
    },
    transfer: server.transfer,
    send: [upstream()],
  });
  assert.equal((await followRepay(run.deps, sendStart())).kind, 'done');
  assert.deepEqual(run.calls.send, [KEY, KEY]);
  assert.equal(server.debits.size, 1);
});

test('첫 답이 503 인 뒤 떠났다 오면, 밀린 회차가 둘이어도 s2 와 새 번호 없이 그 회차를 이어 본다', async () => {
  clearRepayAttempts();
  const CONTRACT = 1046;
  const attempt = beginRepayAttempt(HARIN, CONTRACT, INSTALLMENT, () => KEY) as RepayAttempt;
  const left = harness({ send: [upstream()], aliveFor: 0 });
  assert.deepEqual(await followRepay(left.deps, sendStart(attempt)), { kind: 'stopped' });
  assert.equal(attempt.settled, false);
  // 그 회차와 다음 회차가 모두 밀려 갚을 수 있음
  const index = baseInstallmentList.installments.findIndex((item) => item.installmentId === INSTALLMENT);
  const late = (list: InstallmentList): InstallmentList => ({
    ...list,
    installments: list.installments.map((item, at) => (at === index + 1 ? { ...item, dueDate: '2027-03-06', payable: true } : item)),
  });
  const next = baseInstallmentList.installments[index + 1];
  // 그 회차가 그사이 처리됐으면, 시도를 기억하지 않을 때는 다음 회차의 s2 가 열린다
  const fresh = repayEntry(late(paidList()), '2027-03-10');
  assert.equal(fresh.kind === 'confirm' && fresh.target.installmentId, next.installmentId);
  // 시도가 남아 있어 그 회차를 이어 본다
  assert.deepEqual(repayEntry(late(paidList()), '2027-03-10', openRepayAttempt(HARIN, CONTRACT)), { kind: 'resume', installmentId: INSTALLMENT });
  assert.equal(beginRepayAttempt(HARIN, CONTRACT, next.installmentId, () => 'new'), null, '다음 회차도 새로 보낼 수 없다');
  const back = harness({ installments: () => late(paidList()) });
  assert.deepEqual(await followRepay(back.deps, { kind: 'resume', attempt }), { kind: 'refresh' });
  assert.deepEqual(back.calls.send, []);
  clearRepayAttempts();
});

// ─── PR #69 리뷰: 응답을 잃은 뒤 다시 보내기, 다시 보내기는 한 번, 화면보다 오래 사는 시도, 조회 중 401 ───

test('다시 보낸 답 가운데 첫 결과가 아닌 답(503, 429, 코드 없음, 앱이 멈춤, 5xx)은 결과를 모름, 401 은 결과를 모르는 채 로그인', () => {
  for (const error of [
    apiError('UPSTREAM_UNAVAILABLE', '', 503),
    apiError('BANK_MAINTENANCE', '', 503),
    apiError('TOO_MANY_REQUESTS', '', 429),
    apiError('HTTP_502', '', 502),
    apiError('HTTP_400', '', 400),
    apiError('NO_BASE_URL', '', 0),
    apiError('TOKEN_REFRESH_FAILED', '', 0),
    lost(),
    new Error('모르는 오류'),
  ]) {
    assert.equal(resendErrorOutcome(error).kind, 'unknown', String((error as { code?: string }).code));
  }
  assert.deepEqual(resendErrorOutcome(apiError('UNAUTHORIZED', '', 401)), { kind: 'login', unresolved: true });
  // 거절은 그 알림창을 고른다(보이는 것은 followRepay 가 목록에 흔적이 없는 것을 본 뒤)
  assert.deepEqual(resendErrorOutcome(apiError('INSUFFICIENT_BALANCE', '', 422)), { kind: 'alert', alert: 'a3', message: null });
  // 첫 요청의 401 은 거절이 확실해 결과를 모르는 갚기가 아니다
  assert.deepEqual(repayErrorOutcome(apiError('UNAUTHORIZED', '', 401)), { kind: 'login', unresolved: false });
});

test('응답을 잃었는데 회차가 이미 PAID 면 다시 보내지 않고 새로 읽은 약속 상세로', async () => {
  const attempt = newRepayAttempt(INSTALLMENT, KEY);
  const { deps, calls } = harness({ send: [lost(), apiError('UPSTREAM_UNAVAILABLE', '', 503)], installments: paidList });
  assert.deepEqual(await followRepay(deps, sendStart(attempt)), { kind: 'refresh' });
  assert.deepEqual(calls.send, [KEY], '다시 보내지 않았다');
  assert.equal(attempt.settled, true);
});

test('서버는 처리했는데 응답을 잃고, 같은 번호로 다시 보낸 답이 503 이어도 a9 「빠져나간 돈은 없어요」를 띄우지 않고 a7 에서 이어 간다', async () => {
  const pending = status('CONFIRMING', { transferId: 7302, installmentId: INSTALLMENT });
  const { deps, calls } = harness({
    send: [lost(), apiError('UPSTREAM_UNAVAILABLE', '은행과 연결이 잠시 끊겼어요.', 503)],
    // 다시 보내기 전 읽기에는 아직 흔적이 없고, 그 뒤 읽기에 결과를 모르는 갚기가 보인다
    installments: (call) => (call === 1 ? baseInstallmentList : withPending(pending)),
    transfer: () => status('COMPLETED', { transferId: 7302 }),
  });
  const outcome = await followRepay(deps, sendStart());
  assert.equal(outcome.kind, 'done');
  assert.deepEqual(calls.send, [KEY, KEY]);
  assert.deepEqual(calls.transfer, [7302]);
});

test('첫 갚기가 재발급을 못 해 끊기면(TOKEN_REFRESH_FAILED) 조회도 다시 보내기도 없이 공통 알림창, 시도도 끝난다', async () => {
  const { deps, calls } = harness({ send: [apiError('TOKEN_REFRESH_FAILED', '요청을 처리하지 못했어요.', 0)] });
  const attempt = newRepayAttempt(INSTALLMENT, KEY);
  assert.deepEqual(await followRepay(deps, sendStart(attempt)), { kind: 'alert', alert: 'common', message: null });
  assert.equal(calls.send.length, 1);
  assert.equal(calls.installments, 0);
  assert.equal(attempt.settled, true);
});

test('서버는 처리했는데 응답을 잃고, 다시 보내기가 재발급을 못 해 끊기면 「안 보냄」으로 보지 않고 조회로 그 송금을 찾는다', async () => {
  const { deps, calls } = harness({
    send: [lost(), apiError('TOKEN_REFRESH_FAILED', '요청을 처리하지 못했어요.', 0)],
    installments: (call) => (call === 1 ? baseInstallmentList : { ...baseInstallmentList, pendingRepayment: { ...confirmingRepayment, transferId: 7301, installmentId: INSTALLMENT } }),
  });
  const outcome = await followRepay(deps, sendStart());
  assert.equal(outcome.kind, 'done');
  assert.deepEqual(calls.send, [KEY, KEY]);
  assert.ok(calls.transfer.includes(7301));
});

test('같은 번호로 다시 보낸 답이 401 이면 결과를 모르는 채 로그인(시도는 끝나지 않는다)', async () => {
  const attempt = newRepayAttempt(INSTALLMENT, KEY);
  const { deps } = harness({ send: [lost(), apiError('UNAUTHORIZED', '', 401)] });
  assert.deepEqual(await followRepay(deps, sendStart(attempt)), { kind: 'login', unresolved: true });
  assert.equal(attempt.settled, false, '다시 들어오면 a7 에서 이어 간다');
});

test('조회(TR-05, TR-03)가 401 이면 a7 에 머물지 않고 결과를 모르는 채 로그인', async () => {
  const fromTransfer = harness({ transfer: () => apiError('UNAUTHORIZED', '', 401) });
  assert.deepEqual(await followRepay(fromTransfer.deps, sendStart()), { kind: 'login', unresolved: true });
  const fromList = harness({ send: [lost()], installments: () => apiError('UNAUTHORIZED', '', 401) });
  assert.deepEqual(await followRepay(fromList.deps, sendStart()), { kind: 'login', unresolved: true });
  assert.deepEqual(fromList.calls.send, [KEY]);
});

test('다시 보내기는 시도에 한 번: 보내기가 계속 실패하고 목록도 계속 비어 있으면 보내기는 모두 2번 이하, 60초 뒤 서버가 받지 않음', async () => {
  const attempt = newRepayAttempt(INSTALLMENT, KEY);
  const { deps, calls, elapsed } = harness({ send: [lost()], aliveFor: 60 });
  const outcome = await followRepay(deps, sendStart(attempt));
  assert.ok(calls.send.length <= 2, `보내기 ${calls.send.length}번`);
  assert.ok(calls.send.every((key) => key === KEY));
  assert.deepEqual(outcome, { kind: 'notReceived' }, '모든 보내기가 끝나고 60초 뒤 읽은 목록에도 흔적이 없다');
  assert.ok(elapsed() >= REPAY_NOT_RECEIVED_GRACE_MS);
  assert.equal(attempt.settled, true);
  // 끝난 시도로 다시 따라가도 보내지 않는다
  const again = harness({ send: [lost()] });
  await followRepay(again.deps, { kind: 'resume', attempt });
  assert.deepEqual(again.calls.send, []);
});

test('첫 보내기가 늦는 동안 떠났다 다시 들어와 PIN 을 맞춰도 새 번호로 보내지 않고, 첫 보내기의 결과로 이어 간다', async () => {
  clearRepayAttempts();
  const CONTRACT = 1046;
  const attempt = beginRepayAttempt(HARIN, CONTRACT, INSTALLMENT, () => KEY) as RepayAttempt;
  assert.ok(attempt);
  const keys: string[] = [];
  let answerFirst: (value: { transferId: number }) => void = () => undefined;
  const firstPost = new Promise<{ transferId: number }>((resolve) => {
    answerFirst = resolve;
  });
  let firstAlive = true;
  const first: RepayDeps = {
    send: (key) => {
      keys.push(key);
      return firstPost;
    },
    transfer: async () => status('COMPLETED'),
    installments: async () => baseInstallmentList,
    sleep: async () => undefined,
    now: () => 0,
    alive: () => firstAlive,
  };
  const leftRun = followRepay(first, sendStart(attempt));
  // 답이 오기 전에 약속 상세로 떠남
  firstAlive = false;

  // 다시 들어옴: 회차 목록에는 아직 흔적이 없지만 끝나지 않은 시도가 있어 s2 대신 a7 에서 조회로만
  assert.equal(openRepayAttempt(HARIN, CONTRACT), attempt);
  assert.deepEqual(repayEntry(baseInstallmentList, '2027-03-05', attempt), { kind: 'resume', installmentId: INSTALLMENT });
  // PIN 을 다시 맞춰도 새 시도(새 번호)는 열리지 않는다
  let made = 0;
  assert.equal(
    beginRepayAttempt(HARIN, CONTRACT, INSTALLMENT, () => {
      made += 1;
      return 'c7a2d3e1-2222-4333-9444-555566667777';
    }),
    null,
  );
  assert.equal(made, 0, '새 요청번호를 만들지 않는다');

  let reads = 0;
  const transfers: number[] = [];
  const back: RepayDeps = {
    transfer: async (transferId) => {
      transfers.push(transferId);
      return status('COMPLETED', { transferId });
    },
    installments: async () => {
      reads += 1;
      // 셋째 읽기 때 첫 보내기가 202 를 받는다. 그 전에는 보내기가 끝나지 않아 시도를 놓지 않는다
      if (reads === 3) answerFirst({ transferId: 7301 });
      return baseInstallmentList;
    },
    sleep: async () => undefined,
    now: () => 0,
    alive: () => true,
  };
  const outcome = await followRepay(back, { kind: 'resume', attempt });
  assert.equal(outcome.kind, 'done');
  assert.deepEqual(keys, [KEY], '보낸 것은 첫 번호 하나');
  assert.ok(reads >= 3);
  assert.deepEqual(transfers, [7301]);
  assert.deepEqual(await leftRun, { kind: 'stopped' });
  assert.equal(attempt.settled, true);
  // 결과가 나온 뒤에야 새 시도를 열 수 있다
  assert.equal(openRepayAttempt(HARIN, CONTRACT), null);
  assert.ok(beginRepayAttempt(HARIN, CONTRACT, INSTALLMENT, () => 'c7a2d3e1-2222-4333-9444-555566667777'));
  clearRepayAttempts();
});

test('떠난 화면의 보내기가 늦게 거절(422)로 끝나면 다시 들어온 화면이 그 알림창을 보인다', async () => {
  const attempt = newRepayAttempt(INSTALLMENT, KEY);
  let answerFirst: (error: unknown) => void = () => undefined;
  const firstPost = new Promise<{ transferId: number }>((_, reject) => {
    answerFirst = reject;
  });
  let firstAlive = true;
  const leftRun = followRepay(
    { send: () => firstPost, transfer: async () => status('COMPLETED'), installments: async () => baseInstallmentList, sleep: async () => undefined, now: () => 0, alive: () => firstAlive },
    sendStart(attempt),
  );
  firstAlive = false;
  let reads = 0;
  const outcome = await followRepay(
    {
      transfer: async () => status('COMPLETED'),
      installments: async () => {
        reads += 1;
        if (reads === 2) answerFirst(apiError('INSUFFICIENT_BALANCE', '', 422));
        return baseInstallmentList;
      },
      sleep: async () => undefined,
      now: () => 0,
      alive: () => true,
    },
    { kind: 'resume', attempt },
  );
  assert.deepEqual(outcome, { kind: 'alert', alert: 'a3', message: null });
  assert.deepEqual(await leftRun, { kind: 'alert', alert: 'a3', message: null });
});

// ─── 「서버가 받지 않음」은 마지막 보내기가 끝나고 60초(가안) 뒤에만(PR #69 검사) ───

/** 첫 보내기가 시간 초과(결과 모름)로 끝난 시도. 그 화면은 곧바로 떠났다(시계 0 에서 끝남) */
async function timedOutAttempt(): Promise<RepayAttempt> {
  const attempt = newRepayAttempt(INSTALLMENT, KEY);
  const left = harness({ send: [apiError('TIMEOUT', '시간 초과', 0)], aliveFor: 0 });
  assert.deepEqual(await followRepay(left.deps, sendStart(attempt)), { kind: 'stopped' });
  assert.equal(attempt.inFlight, 0);
  assert.equal(attempt.lastSendSettledAt, 0);
  return attempt;
}

test('가: 시간 초과 뒤 떠났다 다시 들어오면(resume) 60초 전에는 목록이 비어도 받지 않음으로 보지 않고 보내지도 않는다', async () => {
  const attempt = await timedOutAttempt();
  // 3초마다 읽는 a7: 19번 쉬면 57초
  const early = harness({ aliveFor: 19 });
  assert.deepEqual(await followRepay(early.deps, { kind: 'resume', attempt }), { kind: 'stopped' });
  assert.ok(early.elapsed() < REPAY_NOT_RECEIVED_GRACE_MS);
  assert.ok(early.calls.installments >= 19, '조회로만 따라갔다');
  assert.deepEqual(early.calls.send, []);
  assert.equal(attempt.settled, false, '새 PIN, 새 번호를 열 수 없다');
  // 60초가 지난 뒤 시작한 읽기도 비어 있으면 그때 받지 않음
  const late = harness({ aliveFor: 40 });
  assert.deepEqual(await followRepay(late.deps, { kind: 'resume', attempt }), { kind: 'notReceived' });
  assert.ok(late.elapsed() >= REPAY_NOT_RECEIVED_GRACE_MS);
  assert.deepEqual(late.calls.send, []);
  assert.equal(attempt.settled, true);
});

test('나: 같은 번호로 다시 보낸 답이 503(결과 모름)이면 60초 전에는 받지 않음으로 보지 않고 더 보내지도 않는다, 60초 뒤 빈 읽기에서 받지 않음', async () => {
  const attempt = newRepayAttempt(INSTALLMENT, KEY);
  const early = harness({ send: [lost(), apiError('UPSTREAM_UNAVAILABLE', '', 503)], aliveFor: 15 });
  assert.deepEqual(await followRepay(early.deps, sendStart(attempt)), { kind: 'stopped' });
  assert.deepEqual(early.calls.send, [KEY, KEY]);
  assert.ok(early.elapsed() < REPAY_NOT_RECEIVED_GRACE_MS);
  assert.equal(attempt.settled, false);
  const { deps, calls, elapsed } = harness({ send: [lost(), apiError('UPSTREAM_UNAVAILABLE', '', 503)], aliveFor: 60 });
  const again = newRepayAttempt(INSTALLMENT, KEY);
  assert.deepEqual(await followRepay(deps, sendStart(again)), { kind: 'notReceived' });
  assert.deepEqual(calls.send, [KEY, KEY], '다시 보내기는 한 번');
  assert.ok(elapsed() >= REPAY_NOT_RECEIVED_GRACE_MS);
});

test('60초 안에 늦게 닿은 요청이 보이면(pendingRepayment) 그 송금을 따라가 s4, 보내기는 더 없다', async () => {
  const attempt = await timedOutAttempt();
  const pending = status('CONFIRMING', { transferId: 7302, installmentId: INSTALLMENT });
  const back = harness({
    installments: () => (back.elapsed() >= 30_000 ? withPending(pending) : baseInstallmentList),
    transfer: () => status('COMPLETED', { transferId: 7302 }),
  });
  assert.equal((await followRepay(back.deps, { kind: 'resume', attempt })).kind, 'done');
  assert.deepEqual(back.calls.send, []);
  assert.deepEqual(back.calls.transfer, [7302]);
  assert.ok(back.elapsed() < REPAY_NOT_RECEIVED_GRACE_MS);
});

test('60초 안에 같은 번호로 다시 보낸 답이 늦게 202 로 오면 그 송금을 따라가 s4', async () => {
  const { deps, calls } = harness({
    send: [lost(), { transferId: 7303 }],
    transfer: () => status('COMPLETED', { transferId: 7303 }),
  });
  assert.equal((await followRepay(deps, sendStart())).kind, 'done');
  assert.deepEqual(calls.send, [KEY, KEY]);
  assert.deepEqual(calls.transfer, [7303]);
});

// ─── 시도 기억은 계정별, 로그아웃해도 남김(PR #69 코드래빗) ───

test('첫 보내기가 늦는 동안 로그아웃했다 같은 계정으로 다시 로그인해도 새 요청은 없고 조회로 결과를 이어 본다, 다른 계정에는 보이지 않는다', async () => {
  clearRepayAttempts();
  const CONTRACT = 42;
  const attempt = beginRepayAttempt(HARIN, CONTRACT, INSTALLMENT, () => KEY) as RepayAttempt;
  const keys: string[] = [];
  let answerFirst: (value: { transferId: number }) => void = () => undefined;
  const firstPost = new Promise<{ transferId: number }>((resolve) => {
    answerFirst = resolve;
  });
  let firstAlive = true;
  const leftRun = followRepay(
    {
      send: (key) => {
        keys.push(key);
        return firstPost;
      },
      transfer: async () => status('COMPLETED'),
      installments: async () => baseInstallmentList,
      sleep: async () => undefined,
      now: () => 0,
      alive: () => firstAlive,
    },
    sendStart(attempt),
  );
  // a7 → 약속 상세 → 로그아웃(시도 기억은 지우지 않는다)
  firstAlive = false;

  // 다른 계정으로 로그인하면 그 시도가 보이지 않고, 그 계정의 시도와 섞이지 않는다
  assert.equal(openRepayAttempt(OTHER_USER, CONTRACT), null);
  const other = beginRepayAttempt(OTHER_USER, CONTRACT, INSTALLMENT, () => 'c7a2d3e1-2222-4333-9444-555566667777');
  assert.ok(other && other !== attempt);
  assert.equal(openRepayAttempt(HARIN, CONTRACT), attempt, '다른 계정의 시도가 같은 계정의 시도를 덮지 않는다');

  // 같은 계정으로 다시 로그인해 들어옴: s2 대신 a7 에서 조회로만, 새 요청번호를 만들지 않는다
  assert.equal(openRepayAttempt(HARIN, CONTRACT), attempt);
  assert.deepEqual(repayEntry(baseInstallmentList, '2027-03-05', attempt), { kind: 'resume', installmentId: INSTALLMENT });
  let made = 0;
  assert.equal(
    beginRepayAttempt(HARIN, CONTRACT, INSTALLMENT, () => {
      made += 1;
      return 'd8b3e4f2-3333-4444-a555-666677778888';
    }),
    null,
  );
  assert.equal(made, 0);
  let reads = 0;
  const outcome = await followRepay(
    {
      transfer: async (transferId) => status('COMPLETED', { transferId }),
      installments: async () => {
        reads += 1;
        if (reads === 2) answerFirst({ transferId: 7301 });
        return baseInstallmentList;
      },
      sleep: async () => undefined,
      now: () => 0,
      alive: () => true,
    },
    { kind: 'resume', attempt },
  );
  assert.equal(outcome.kind, 'done');
  assert.deepEqual(keys, [KEY], '보낸 요청은 첫 하나뿐');
  assert.deepEqual(await leftRun, { kind: 'stopped' });
  clearRepayAttempts();
});

// ─── 떠난 화면과 다시 들어온 화면이 같은 시도를 함께 볼 때, 늦게 온 빈 목록으로 시도를 끝내지 않는다(PR #119 코드래빗) ───

/** 두 번 보내고(첫 답 503) 60초가 지난 뒤 시작한 목록 읽기를 붙잡아 둔 화면. 답은 answerList 로 준다 */
async function heldListRun(attempt: RepayAttempt, resendAnswer: object) {
  const screen = { alive: true };
  let answerList: (list: InstallmentList) => void = () => undefined;
  let reached: () => void = () => undefined;
  const reading = new Promise<void>((resolve) => {
    reached = resolve;
  });
  const { deps, calls, elapsed } = harness({ send: [upstream(), resendAnswer] });
  deps.alive = () => screen.alive;
  deps.installments = () => {
    if (elapsed() < REPAY_NOT_RECEIVED_GRACE_MS) return Promise.resolve(baseInstallmentList);
    return new Promise((resolve) => {
      answerList = resolve;
      reached();
    });
  };
  const run = followRepay(deps, sendStart(attempt));
  await reading;
  assert.deepEqual(calls.send, [KEY, KEY]);
  return { run, screen, elapsed, answerList: (list: InstallmentList) => answerList(list) };
}

for (const [name, resendAnswer, ending] of [
  ['다시 보낸 답의 거절', () => apiError('INSUFFICIENT_BALANCE', '', 422), { kind: 'alert', alert: 'a3', message: null }],
  ['받지 않음', upstream, { kind: 'notReceived' }],
] as const) {
  const confirming = status('CONFIRMING', { transferId: 7302, installmentId: INSTALLMENT });

  test(`${name}: 떠난 화면의 빈 목록이 늦게 와도 stopped, 다시 들어온 화면은 찾은 송금을 s4 까지 따라간다`, async () => {
    const attempt = newRepayAttempt(INSTALLMENT, KEY);
    const left = await heldListRun(attempt, resendAnswer());
    left.screen.alive = false;

    const back = harness({ installments: () => withPending(confirming) });
    back.deps.now = () => left.elapsed() + back.elapsed();
    back.deps.transfer = async (transferId) => {
      back.calls.transfer.push(transferId);
      if (back.calls.transfer.length > 1) return status('COMPLETED', { transferId });
      // 송금을 찾은 뒤에야 앞 화면의 빈 목록이 온다
      left.answerList(baseInstallmentList);
      assert.deepEqual(await left.run, { kind: 'stopped' });
      assert.equal(attempt.settled, false, '송금이 확인 중인데 시도를 끝내지 않는다');
      return confirming;
    };
    assert.equal((await followRepay(back.deps, { kind: 'resume', attempt })).kind, 'done');
    assert.deepEqual(back.calls.transfer, [7302, 7302]);
    assert.deepEqual(back.calls.send, []);
    assert.equal(attempt.outcome?.kind, 'done');
  });

  test(`${name}: 찾은 송금이 없어도 떠난 화면은 stopped, 시도는 그대로 둔다`, async () => {
    const attempt = newRepayAttempt(INSTALLMENT, KEY);
    const left = await heldListRun(attempt, resendAnswer());
    left.screen.alive = false;
    left.answerList(baseInstallmentList);
    assert.deepEqual(await left.run, { kind: 'stopped' });
    assert.equal(attempt.settled, false);
  });

  test(`${name}: 보고 있는 화면의 목록은 비었어도 그 사이 떠난 화면의 목록이 송금을 찾았으면 그 송금을 따라간다`, async () => {
    const attempt = newRepayAttempt(INSTALLMENT, KEY);
    const left = await heldListRun(attempt, resendAnswer());
    left.screen.alive = false;

    const back = harness({ transfer: () => status('COMPLETED', { transferId: 7302 }) });
    back.deps.now = () => left.elapsed() + back.elapsed();
    back.deps.installments = async () => {
      left.answerList(withPending(confirming));
      assert.deepEqual(await left.run, { kind: 'stopped' });
      return baseInstallmentList;
    };
    assert.equal((await followRepay(back.deps, { kind: 'resume', attempt })).kind, 'done');
    assert.deepEqual(back.calls.transfer, [7302]);
  });

  test(`${name}: 화면을 그대로 두면 60초 뒤 빈 목록에서 그대로 끝난다`, async () => {
    const attempt = newRepayAttempt(INSTALLMENT, KEY);
    const stay = await heldListRun(attempt, resendAnswer());
    assert.equal(attempt.settled, false);
    stay.answerList(baseInstallmentList);
    assert.deepEqual(await stay.run, ending);
    assert.equal(attempt.settled, true);
  });
}
