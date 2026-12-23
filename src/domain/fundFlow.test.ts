// 대여 송금 보내기와 결과 확인 순서. 가짜 시계로 60초 기다림까지 바로 돌린다. 주인 진성민
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { ContractStatus, TransferStatus } from '../types/index.ts';
import { type FundAttempt, type FundStart, followFund, newFundAttempt, sendErrorOutcome, transferOutcome } from './fundFlow.ts';

const api = (code: string, status: number, message = '') => ({ code, status, message });
const transfer = (over: Partial<TransferStatus>): TransferStatus => ({
  transferId: 1, transferNo: 'T-1', kind: 'DISBURSE', contractId: 7, amount: 300_000, status: 'CONFIRMING', nextAction: 'WAIT', requestedAt: '', ...over,
});

/** 가짜 서버와 시계. 답은 함수로 주고, 그 안에서 clock.now 를 볼 수 있다 */
function world(answers: { send?: () => Promise<{ requestNo: string }>; transfer?: () => TransferStatus; status?: () => ContractStatus }) {
  const clock = { now: 0 };
  const waits: { at: number; go: () => void }[] = [];
  const calls = { send: [] as string[], transfer: 0, status: 0, slow: 0 };
  const state = { alive: true, over: false };
  const sleep = (ms: number) => new Promise<void>((go) => waits.push({ at: clock.now + ms, go }));
  const run = async (start: FundStart, until = 200_000) => {
    const result = followFund(
      {
        send: async (key) => {
          calls.send.push(key);
          return answers.send!();
        },
        transfer: async () => {
          calls.transfer += 1;
          return answers.transfer!();
        },
        contractStatus: async () => {
          calls.status += 1;
          return answers.status!();
        },
        sleep,
        now: () => clock.now,
        alive: () => state.alive,
        onSlow: () => {
          calls.slow += 1;
        },
      },
      start,
    ).finally(() => {
      state.over = true;
    });
    while (!state.over) {
      await new Promise((resolve) => setImmediate(resolve));
      if (state.over) break;
      const next = waits.sort((a, b) => a.at - b.at).shift();
      if (!next || next.at > until) {
        state.alive = false;
        for (const wait of waits.splice(0)) wait.go();
        next?.go();
        continue;
      }
      clock.now = Math.max(clock.now, next.at);
      next.go();
    }
    return result;
  };
  return { clock, calls, state, sleep, run };
}

const send = (attempt = newFundAttempt('key-1')): FundStart & { attempt: FundAttempt } => ({ kind: 'send', attempt });
const accepted = async () => ({ requestNo: 'T-1' });
const lost = async (): Promise<never> => Promise.reject(api('TIMEOUT', 0));

test('202 뒤 1초마다 결과를 보고, 아직 없는 송금(404)은 처리 중으로 본다', async () => {
  let reads = 0;
  const w = world({
    send: accepted,
    transfer: () => {
      reads += 1;
      if (reads === 1) throw api('TRANSFER_NOT_FOUND', 404);
      return transfer({ status: reads === 2 ? 'CONFIRMING' : 'COMPLETED', depositedAt: 'at' });
    },
  });
  const start = send();
  const outcome = await w.run(start);
  assert.equal(outcome.kind, 'done');
  assert.deepEqual([w.calls.send, w.calls.transfer, w.calls.status, w.clock.now, w.calls.slow], [['key-1'], 3, 0, 2_000, 0]);
  assert.equal(start.attempt.outcome, outcome);
});

test('5초가 지나면 한 번 알리고 3초마다 계속 본다. 연결이 끊겨도 멈추지 않는다', async () => {
  const w = world({
    send: accepted,
    transfer: () => {
      if (w.clock.now < 8_000) throw api('NETWORK_ERROR', 0);
      if (w.clock.now < 20_000) return transfer({ status: 'CONFIRMING' });
      return transfer({ status: 'COMPLETED' });
    },
  });
  assert.equal((await w.run(send())).kind, 'done');
  assert.deepEqual([w.calls.send.length, w.calls.slow, w.clock.now], [1, 1, 20_000]);
});

test('보내기의 답이 5초 넘게 안 와도 확인 중으로 넘어가고, 늦게 온 202 로 이어 간다. 보내기는 한 번', async () => {
  const w = world({ send: () => w.sleep(9_000).then(() => ({ requestNo: 'T-1' })), transfer: () => transfer({ status: 'COMPLETED' }) });
  assert.equal((await w.run(send())).kind, 'done');
  assert.equal(w.calls.slow, 1);
  assert.equal(w.calls.send.length, 1);
  assert.equal(w.calls.status, 0);
});

test('답을 잃으면 다시 보내지 않고 약속 상태로 확인한다: 처리 중이면 기다리고 도착이면 끝', async () => {
  const w = world({ send: lost, status: () => (w.clock.now < 12_000 ? 'DISBURSING' : 'REPAYING') });
  assert.deepEqual(await w.run(send()), { kind: 'done', transfer: null });
  assert.equal(w.calls.send.length, 1);
});

test('답을 잃고 약속이 보내기 전 그대로면 60초가 지난 뒤에야 못 보낸 것으로 본다. 그 사이에도 다시 보내지 않는다', async () => {
  const w = world({ send: lost, status: () => 'CONCLUDED' });
  const start = send();
  assert.equal((await w.run(start)).kind, 'notReceived');
  assert.ok(w.clock.now >= 60_000 && w.clock.now < 64_000, String(w.clock.now));
  assert.equal(w.calls.send.length, 1);
  assert.equal(start.attempt.outcome?.kind, 'notReceived');
});

test('답을 잃은 뒤 처리 중을 보았는데 보내기 전으로 돌아오면 기다리지 않고 돌아옴, 취소면 취소', async () => {
  for (const [last, kind] of [['CONCLUDED', 'returned'], ['CANCELLED', 'cancelled']] as const) {
    const w = world({ send: lost, status: () => (w.clock.now < 3_000 ? 'DISBURSING' : last) });
    assert.equal((await w.run(send())).kind, kind);
    assert.ok(w.clock.now < 10_000);
  }
});

test('반환 보류(CONFIRMING, WAIT)는 끝이 아니다: 화면을 떠날 때까지 확인만 한다', async () => {
  const w = world({ send: accepted, transfer: () => transfer({ status: 'CONFIRMING', nextAction: 'WAIT' }) });
  const start = send();
  assert.equal((await w.run(start, 120_000)).kind, 'stopped');
  assert.equal(w.calls.send.length, 1);
  assert.equal(start.attempt.outcome, null);
});

test('화면을 떠난 뒤에는 어떤 요청도 나가지 않고, 보내기의 답은 시도에 남는다', async () => {
  let answer: (value: { requestNo: string }) => void = () => undefined;
  const w = world({ send: () => new Promise((resolve) => (answer = resolve)), transfer: () => transfer({ status: 'COMPLETED' }), status: () => 'CONCLUDED' });
  const start = send();
  const running = w.run(start);
  await new Promise((resolve) => setImmediate(resolve));
  w.state.alive = false;
  answer({ requestNo: 'T-9' });
  assert.equal((await running).kind, 'stopped');
  assert.deepEqual([w.calls.transfer, w.calls.status], [0, 0]);
  assert.deepEqual([start.attempt.requestNo, start.attempt.inFlight, start.attempt.outcome], ['T-9', false, null]);
});

test('이어 보기는 보내지 않는다: 송금 번호가 있으면 결과를, 떠난 사이 정해진 결과는 그대로, 시도가 없으면 약속 상태를', async () => {
  const known = Object.assign(newFundAttempt('k'), { requestNo: 'T-1', sentAt: 0 });
  const w = world({ transfer: () => transfer({ status: 'FAILED', failureCode: 'DEPOSIT_REJECTED_RETURNED', failureMessage: '돌려드렸어요' }) });
  assert.deepEqual(await w.run({ kind: 'watch', attempt: known }), { kind: 'alert', alert: 'a6', message: '돌려드렸어요' });
  const settled = Object.assign(newFundAttempt('k'), { outcome: { kind: 'alert', alert: 'a2', message: null } });
  const w2 = world({});
  assert.deepEqual(await w2.run({ kind: 'watch', attempt: settled }), { kind: 'alert', alert: 'a2', message: null });
  const w3 = world({ status: () => (w3.clock.now < 5_000 ? 'DISBURSING' : 'CONCLUDED') });
  assert.equal((await w3.run({ kind: 'watch', attempt: null })).kind, 'returned');
  assert.deepEqual([w.calls.send.length, w2.calls.send.length, w3.calls.send.length], [0, 0, 0]);
});

test('결과를 모르는 채 로그인이 끝나면 시도를 남겨 다음에 이어 본다', async () => {
  const w = world({ send: accepted, transfer: () => { throw api('UNAUTHENTICATED', 401); } });
  const start = send();
  assert.deepEqual(await w.run(start), { kind: 'login', unresolved: true });
  assert.equal(start.attempt.outcome, null);
});

test('보내기 오류 가르기', () => {
  const kinds: [string, number, unknown][] = [
    ['INSUFFICIENT_BALANCE', 422, 'a2'], ['BANK_MAINTENANCE', 503, 'a3'], ['DAILY_LIMIT_EXCEEDED', 422, 'a5'], ['UPSTREAM_UNAVAILABLE', 503, 'a12'],
    ['PIN_APPROVAL_INVALID', 403, 'common'], ['INSECURE_API_BASE', 0, 'common'],
    ['CANCEL_PENDING', 409, 'refresh'], ['INVALID_STATE', 409, 'refresh'], ['ROLE_NOT_ALLOWED', 403, 'refresh'],
    ['UNAUTHENTICATED', 401, 'login'], ['NOT_PARTY', 403, 'cannotSee'],
    ['TIMEOUT', 0, 'unknown'], ['NETWORK_ERROR', 0, 'unknown'], ['HTTP_502', 502, 'unknown'], ['INTERNAL_ERROR', 500, 'unknown'], ['REQUEST_IN_PROGRESS', 409, 'unknown'],
  ];
  for (const [code, status, expected] of kinds) {
    const outcome = sendErrorOutcome(api(code, status, '문장'));
    assert.equal(outcome.kind === 'alert' ? outcome.alert : outcome.kind, expected, code);
  }
  assert.equal(sendErrorOutcome(new Error('x')).kind, 'unknown');
  // 개발자용 문장은 화면에 넘기지 않는다
  assert.deepEqual(sendErrorOutcome(api('INSECURE_API_BASE', 0, 'EXPO_PUBLIC')), { kind: 'alert', alert: 'common', message: null });
});

test('송금 실패 이유 가르기', () => {
  for (const [failureCode, alert] of [['SAME_ACCOUNT', 'a13'], ['ACCOUNT_SUSPENDED', 'common'], ['ACCOUNT_CLOSED', 'common'], ['NEW_CODE', 'common']]) {
    assert.deepEqual(transferOutcome(transfer({ status: 'FAILED', failureCode, failureMessage: '문장' })), { kind: 'alert', alert, message: '문장' });
  }
});
