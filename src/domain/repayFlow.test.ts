import assert from 'node:assert/strict';
import { test } from 'node:test';

import { apiError } from '../api/client.ts';
import { baseInstallmentList, confirmingRepayment } from '../api/mock/fixtures/contract.ts';
import type { InstallmentList, TransferStatus } from '../types/index.ts';
import {
  followRepay,
  REPAY_FAST_LIMIT_MS,
  REPAY_POLL_MS,
  REPAY_SLOW_POLL_MS,
  repayErrorOutcome,
  transferOutcome,
  type RepayDeps,
  type RepayStart,
} from './repayFlow.ts';

const KEY = 'b6f1c2d0-1111-4222-8333-444455556666';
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

const send: RepayStart = { kind: 'send', key: KEY, installmentId: INSTALLMENT };
const lost = () => apiError('NETWORK_ERROR', '인터넷 연결을 확인해 주세요.', 0);
const withPending = (transfer: TransferStatus): InstallmentList => ({ ...baseInstallmentList, pendingRepayment: transfer });

test('오류 코드마다 갈 화면이 정해져 있다(피그마 a3, a4, a5, a8, a9, 공통 알림창)', () => {
  const alertOf = (code: string, status: number) => {
    const outcome = repayErrorOutcome(apiError(code, '서버 문장', status));
    return outcome.kind === 'alert' ? outcome.alert : outcome.kind;
  };
  assert.equal(alertOf('INSUFFICIENT_BALANCE', 422), 'a3');
  assert.equal(alertOf('BANK_MAINTENANCE', 503), 'a4');
  assert.equal(alertOf('REPAYMENT_IN_PROGRESS', 409), 'a5');
  assert.equal(alertOf('SAME_ACCOUNT', 422), 'a8');
  assert.equal(alertOf('UPSTREAM_UNAVAILABLE', 503), 'a9');
  // 피그마에 없는 막힘은 공통 알림창 하나(사용자 12-21 결정)
  for (const code of ['DAILY_LIMIT_EXCEEDED', 'ACCOUNT_SUSPENDED', 'ACCOUNT_CLOSED', 'PIN_APPROVAL_INVALID', 'AMOUNT_MISMATCH', 'INSTALLMENT_NOT_DUE', 'SOMETHING_NEW']) {
    assert.equal(alertOf(code, 422), 'common', code);
  }
  // 이미 갚은 회차도 공통 알림창(「확인」 뒤 새로 읽어 약속 상세로)
  assert.equal(alertOf('INSTALLMENT_NOT_PAYABLE', 409), 'common');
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

test('서버에 가기 전에 앱이 멈춘 오류는 보내지 않은 게 확실해 공통 알림창(개발자용 문장은 본문에 넣지 않음)', () => {
  for (const code of ['NO_BASE_URL', 'DEVICE_ID_FAILED', 'TOKEN_PROVIDER_FAILED', 'INSECURE_API_BASE']) {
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
  const outcome = await followRepay(deps, send);
  assert.equal(outcome.kind, 'done');
  assert.deepEqual(calls.send, [KEY]);
  assert.deepEqual(calls.sleeps, [REPAY_POLL_MS, REPAY_POLL_MS]);
  assert.equal(calls.slow, 0);
  assert.equal(calls.installments, 0);
});

test('5초가 지나도 확인 중이면 a7 로 한 번 알리고 3초마다 조용히 본다, 그 뒤 완료되면 s4', async () => {
  const { deps, calls } = harness({ transfer: (elapsed) => status(elapsed >= 11_000 ? 'COMPLETED' : 'CONFIRMING') });
  const outcome = await followRepay(deps, send);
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
  assert.deepEqual(await followRepay(deps, send), { kind: 'alert', alert: 'a6', message: null });
});

test('a7 에서 인터넷이 끊겨도 멈추지 않고 계속 본다', async () => {
  const { deps, calls } = harness({ transfer: (elapsed) => (elapsed >= 20_000 ? status('COMPLETED') : elapsed >= 6_000 ? lost() : status('CONFIRMING')) });
  assert.equal((await followRepay(deps, send)).kind, 'done');
  assert.deepEqual(calls.send, [KEY]);
});

test('화면을 떠나면 멈춘다', async () => {
  const { deps, calls } = harness({ transfer: () => status('CONFIRMING'), aliveFor: 3 });
  assert.deepEqual(await followRepay(deps, send), { kind: 'stopped' });
  assert.equal(calls.sleeps.length, 3);
});

test('보낸 뒤 응답을 잃으면 다시 보내지 않고 회차 목록의 결과 모르는 갚기를 따라간다', async () => {
  const pending = status('CONFIRMING', { transferId: 7302, installmentId: INSTALLMENT });
  const { deps, calls } = harness({
    send: [lost()],
    installments: () => withPending(pending),
    transfer: (elapsed) => status(elapsed >= 1_000 ? 'COMPLETED' : 'CONFIRMING', { transferId: 7302 }),
  });
  assert.equal((await followRepay(deps, send)).kind, 'done');
  assert.deepEqual(calls.send, [KEY], '한 번만 보냈다');
  assert.equal(calls.installments, 1);
  assert.ok(calls.transfer.every((id) => id === 7302));
});

test('조회로도 알 수 없으면 같은 요청번호로만 다시 보내 첫 결과를 받는다', async () => {
  const { deps, calls } = harness({
    send: [lost(), { transferId: 7303 }],
    transfer: () => status('COMPLETED', { transferId: 7303 }),
  });
  assert.equal((await followRepay(deps, send)).kind, 'done');
  assert.deepEqual(calls.send, [KEY, KEY], '새 번호를 만들지 않는다');
  assert.equal(calls.installments, 1, '다시 보내기 전에 회차 목록을 먼저 봤다');
  assert.deepEqual(calls.transfer, [7303]);
});

test('같은 번호로 다시 보냈더니 처음 거절이 다시 오면 그 알림창', async () => {
  const { deps, calls } = harness({ send: [lost(), apiError('INSUFFICIENT_BALANCE', '', 422)] });
  assert.deepEqual(await followRepay(deps, send), { kind: 'alert', alert: 'a3', message: null });
  assert.deepEqual(calls.send, [KEY, KEY]);
});

test('연결이 계속 끊겨도 한 차례에 한 번만 부르고 쉰다(같은 번호)', async () => {
  const { deps, calls } = harness({ send: [lost()], installments: () => lost(), aliveFor: 4 });
  assert.deepEqual(await followRepay(deps, send), { kind: 'stopped' });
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
  assert.deepEqual(await followRepay(deps, send), { kind: 'cannotSee' });
});
