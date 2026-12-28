// 대여 송금 보내기와 결과 확인 순서. 가짜 시계로 승인 토큰이 끝나는 3분 20초까지 바로 돌린다. 주인 진성민
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { ContractStatus, TransferStatus } from '../types/index.ts';
import { beginFundAttempt, clearFundAttempts, closeFundAttempt, fundHoldLeft } from '../store/fundAttempts.ts';
import { approvalLapseMs, type FundAttempt, type FundStart, followFund, mayLandLate, newFundAttempt, resendErrorOutcome, sendErrorOutcome, transferOutcome } from './fundFlow.ts';

/** 승인 토큰 3분 + 요청이 가고 처리되는 20초 */
const LAPSE = 200_000;

const api = (code: string, status: number, message = '') => ({ code, status, message });
const transfer = (over: Partial<TransferStatus>): TransferStatus => ({
  transferId: 1, transferNo: 'T-1', kind: 'DISBURSE', contractId: 7, amount: 300_000, status: 'CONFIRMING', nextAction: 'WAIT', requestedAt: '', ...over,
});

/** 가짜 서버와 시계. 답은 함수로 주고, 그 안에서 clock.now 를 볼 수 있다 */
function world(answers: { send?: (key: string) => Promise<{ requestNo: string }>; transfer?: () => TransferStatus; status?: () => ContractStatus }) {
  const clock = { now: 0 };
  const waits: { at: number; go: () => void }[] = [];
  const calls = { send: [] as string[], transfer: 0, status: 0, slow: 0, accepted: 0 };
  const state = { alive: true, over: false };
  const sleep = (ms: number) => new Promise<void>((go) => waits.push({ at: clock.now + ms, go }));
  const run = async (start: FundStart, until = 400_000) => {
    const result = followFund(
      {
        send: async (key) => {
          calls.send.push(key);
          return answers.send!(key);
        },
        transfer: async () => {
          calls.transfer += 1;
          return answers.transfer!();
        },
        contractStatus: async () => {
          calls.status += 1;
          return answers.status!();
        },
        approvalAlive: () => clock.now < 160_000,
        onAccepted: () => {
          calls.accepted += 1;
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

const send = (attempt = newFundAttempt('key-1', LAPSE)): FundStart & { attempt: FundAttempt } => ({ kind: 'send', attempt });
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

test('답을 잃으면 약속 상태부터 본다: 처리 중이면 다시 보내지 않고 기다리고 도착이면 끝', async () => {
  const w = world({ send: lost, status: () => (w.clock.now < 12_000 ? 'DISBURSING' : 'REPAYING') });
  assert.deepEqual(await w.run(send()), { kind: 'done', transfer: null });
  assert.equal(w.calls.send.length, 1);
  assert.ok(w.calls.accepted > 0);
});

/** 명세대로 만든 서버: 같은 번호면 첫 결과 → 약속 상태 → 승인 토큰(3분, 한 번) → DISBURSING. 토큰은 번호마다 하나 */
function bank(clock: { now: number }) {
  const state = { status: 'CONCLUDED' as ContractStatus, tokenEnd: 180_000, spent: false, out: [] as string[], keys: new Map<string, string>() };
  return Object.assign(state, {
    reach(key: string) {
      const first = state.keys.get(key);
      if (first) return { requestNo: first };
      if (state.status !== 'CONCLUDED') throw api('INVALID_STATE', 409);
      if (state.spent || clock.now >= state.tokenEnd) throw api('PIN_APPROVAL_INVALID', 403);
      state.spent = true;
      state.status = 'DISBURSING';
      state.keys.set(key, 'T-1');
      state.out.push(key);
      return { requestNo: 'T-1' };
    },
  });
}

test('첫 요청이 닿지 않았으면 같은 번호로 한 번 다시 보내 접수된다', async () => {
  const w = world({
    send: async (key) => (w.calls.send.length === 1 ? lost() : server.reach(key)),
    transfer: () => transfer({ status: 'COMPLETED' }),
    status: () => server.status,
  });
  const server = bank(w.clock);
  const start = send();
  assert.equal((await w.run(start)).kind, 'done');
  assert.deepEqual([w.calls.send, server.out, w.calls.status], [['key-1', 'key-1'], ['key-1'], 1]);
  assert.equal(mayLandLate(start.attempt, w.clock.now), false);
});

test('첫 요청이 늦게 닿고 다시 보낸 것도 닿으면 어느 쪽이 먼저여도 출금은 한 번', async () => {
  for (const lateBy of [2_000, 30_000]) {
    let late: Promise<void> | null = null;
    const w = world({
      send: async (key) => {
        if (w.calls.send.length > 1) return w.sleep(4_000).then(() => server.reach(key));
        late = w.sleep(lateBy).then(() => void server.reach(key));
        return lost();
      },
      transfer: () => transfer({ status: w.clock.now > 40_000 ? 'COMPLETED' : 'CONFIRMING' }),
      status: () => server.status,
    });
    const server = bank(w.clock);
    assert.equal((await w.run(send())).kind, 'done');
    await late;
    assert.deepEqual([w.calls.send, server.out], [['key-1', 'key-1'], ['key-1']]);
  }
});

test('다시 보낸 요청이 첫 요청과 겹쳐 토큰을 이미 썼다는 답을 받아도 실패로 보지 않는다', async () => {
  const w = world({
    send: () => (w.calls.send.length === 1 ? lost() : Promise.reject(api('PIN_APPROVAL_INVALID', 403))),
    status: () => (w.calls.send.length === 1 ? 'CONCLUDED' : w.clock.now < 9_000 ? 'DISBURSING' : 'REPAYING'),
  });
  assert.deepEqual(await w.run(send()), { kind: 'done', transfer: null });
  assert.equal(w.calls.send.length, 2);
});

test('다시 보낸 것도 답을 잃으면 세 번 보내지 않고, 접수됐으면 약속 상태로 안다', async () => {
  const w = world({
    send: async (key) => {
      if (w.calls.send.length === 2) server.reach(key);
      return lost();
    },
    status: () => (w.clock.now > 20_000 && server.status === 'DISBURSING' ? 'REPAYING' : server.status),
  });
  const server = bank(w.clock);
  assert.deepEqual(await w.run(send()), { kind: 'done', transfer: null });
  assert.deepEqual([w.calls.send.length, server.out.length], [2, 1]);
});

test('둘 다 닿지 않으면 60초가 아니라 승인 토큰이 끝난 뒤에 못 보낸 것으로 본다. 그 뒤 닿은 요청은 서버가 받지 않는다', async () => {
  const w = world({ send: lost, status: () => server.status });
  const server = bank(w.clock);
  const start = send();
  assert.equal((await w.run(start)).kind, 'notReceived');
  assert.ok(w.clock.now >= LAPSE && w.clock.now < LAPSE + 4_000, String(w.clock.now));
  assert.equal(w.calls.send.length, 2);
  assert.equal(w.calls.accepted, 0);
  assert.throws(() => server.reach('key-1'), { code: 'PIN_APPROVAL_INVALID' });
});

test('승인 토큰이 끝나기 직전이면 다시 보내지 않고, 직전에 닿은 첫 요청은 못 보냄이라 하지 않는다', async () => {
  let late: Promise<void> | null = null;
  const w = world({
    send: async (key) => {
      late = w.sleep(179_000).then(() => void server.reach(key));
      return lost();
    },
    // 연결이 돌아온 때가 토큰이 끝나기 15초 전
    status: () => {
      if (w.clock.now < 165_000) throw api('NETWORK_ERROR', 0);
      return w.clock.now > 210_000 ? 'REPAYING' : server.status;
    },
  });
  const server = bank(w.clock);
  assert.deepEqual(await w.run(send()), { kind: 'done', transfer: null });
  await late;
  assert.deepEqual([w.calls.send.length, server.out.length], [1, 1]);
});

test('503 UPSTREAM_UNAVAILABLE: 접수됐으면 기다리고, 두 번 다 503 이고 보내기 전일 때만 a12', async () => {
  const gone = async (): Promise<never> => Promise.reject(api('UPSTREAM_UNAVAILABLE', 503));
  const w = world({ send: gone, status: () => (w.clock.now < 9_000 ? 'DISBURSING' : 'REPAYING') });
  assert.equal((await w.run(send())).kind, 'done');
  assert.equal(w.calls.send.length, 1);
  const w2 = world({ send: gone, status: () => 'CONCLUDED' });
  const start = send();
  const outcome = await w2.run(start);
  assert.equal(outcome.kind === 'alert' && outcome.alert, 'a12');
  assert.equal(w2.calls.send.length, 2);
  assert.ok(w2.clock.now < 5_000);
  assert.equal(mayLandLate(start.attempt, w2.clock.now), true);
  // 답을 잃은 적이 있으면 503 이 와도 토큰이 끝날 때까지 모르는 것으로 둔다
  const w3 = world({ send: () => (w3.calls.send.length === 1 ? lost() : gone()), status: () => 'CONCLUDED' });
  assert.equal((await w3.run(send())).kind, 'notReceived');
  assert.ok(w3.clock.now >= LAPSE);
});

test('INVALID_STATE: 다른 기기가 보내는 중이면 기다리고, 보내기 전이면 상세를 다시 읽는다. 다시 보내지 않는다', async () => {
  const busy = async (): Promise<never> => Promise.reject(api('INVALID_STATE', 409));
  const w = world({ send: busy, status: () => (w.clock.now < 9_000 ? 'DISBURSING' : 'REPAYING') });
  assert.equal((await w.run(send())).kind, 'done');
  const w2 = world({ send: busy, status: () => 'CONCLUDED' });
  assert.equal((await w2.run(send())).kind, 'refresh');
  assert.deepEqual([w.calls.send.length, w2.calls.send.length], [1, 1]);
});

test('다시 보낸 답이 INVALID_STATE 면 바로 상세를 다시 읽지만, 앞 요청이 늦게 닿을 수 있어 새 시도는 토큰이 끝날 때까지 막는다', async () => {
  const gone = async (): Promise<never> => Promise.reject(api('UPSTREAM_UNAVAILABLE', 503));
  for (const first of [lost, gone]) {
    clearFundAttempts();
    const attempt = beginFundAttempt(1, 7, () => 'key-1', LAPSE, 0)!;
    // 다시 보내기가 닿은 순간만 약속이 보낼 수 없는 상태였다가 돌아온다
    const w = world({
      send: async (key) => {
        if (w.calls.send.length === 1) return first();
        server.status = 'SIGNING';
        try {
          return server.reach(key);
        } finally {
          server.status = 'CONCLUDED';
        }
      },
      status: () => server.status,
    });
    const server = bank(w.clock);
    assert.equal((await w.run({ kind: 'send', attempt })).kind, 'refresh');
    assert.ok(w.clock.now < 10_000, '3분 20초를 기다리지 않는다');
    assert.deepEqual([w.calls.send, server.out], [['key-1', 'key-1'], []]);
    closeFundAttempt(1, 7, attempt, w.clock.now);
    // 새 PIN, 새 번호는 열리지 않는다. 앞 요청이 이제 닿아도 출금은 그 한 번뿐이다
    assert.equal(beginFundAttempt(1, 7, () => 'key-2', LAPSE * 2, w.clock.now + 1_000), null);
    w.clock.now = 100_000;
    server.reach('key-1');
    assert.deepEqual(server.out, ['key-1']);
    assert.equal(beginFundAttempt(1, 7, () => 'key-2', LAPSE * 2, LAPSE - 1), null);
  }
});

test('다시 보낸 답이 INVALID_STATE 인데 약속이 처리 중이면(앞 요청이 그사이 접수됨) 실패로 보지 않고 도착까지 본다', async () => {
  const w = world({
    send: () => (w.calls.send.length === 1 ? lost() : Promise.reject(api('INVALID_STATE', 409))),
    status: () => (w.calls.send.length === 1 ? 'CONCLUDED' : w.clock.now < 9_000 ? 'DISBURSING' : 'REPAYING'),
  });
  assert.deepEqual(await w.run(send()), { kind: 'done', transfer: null });
  assert.equal(w.calls.send.length, 2);
});

test('첫 보내기가 재발급을 못 해 끊기면(TOKEN_REFRESH_FAILED) 조회도 다시 보내기도 없이 알리고 잠그지 않는다. 답을 잃은 뒤의 것이면 결과 모름', async () => {
  const cut = async (): Promise<never> => Promise.reject(api('TOKEN_REFRESH_FAILED', 0, '요청을 처리하지 못했어요.'));
  const w = world({ send: cut });
  const start = send();
  assert.deepEqual(await w.run(start), { kind: 'alert', alert: 'common', message: null });
  assert.deepEqual([w.calls.send.length, w.calls.status, mayLandLate(start.attempt, w.clock.now)], [1, 0, false]);
  const w2 = world({ send: () => (w2.calls.send.length === 1 ? lost() : cut()), status: () => 'CONCLUDED' });
  assert.equal((await w2.run(send())).kind, 'notReceived');
  assert.ok(w2.clock.now >= LAPSE);
});

test('다시 보내다 로그인이 끝나면 결과를 모르는 채로 시도를 남긴다', async () => {
  const w = world({ send: () => (w.calls.send.length === 1 ? lost() : Promise.reject(api('UNAUTHENTICATED', 401))), status: () => 'CONCLUDED' });
  const start = send();
  assert.deepEqual(await w.run(start), { kind: 'login', unresolved: true });
  assert.deepEqual([start.attempt.outcome, start.attempt.lost, mayLandLate(start.attempt, w.clock.now)], [null, true, true]);
});

test('떠난 사이 첫 보내기가 401 로 끊겼으면, 다시 로그인하고 들어왔을 때 또 로그인으로 보내지 않고 못 보냈다고 알린다', async () => {
  const w = world({ send: () => Promise.reject(api('UNAUTHENTICATED', 401)) });
  const start = send();
  assert.deepEqual(await w.run(start), { kind: 'login', unresolved: false });
  const w2 = world({});
  assert.equal((await w2.run({ kind: 'watch', attempt: start.attempt })).kind, 'notReceived');
  assert.equal(mayLandLate(start.attempt, 0), false);
});

test('답을 잃은 시도가 다른 이유로 끝나면 토큰이 끝날 때까지 새 시도를 열지 않는다', async () => {
  clearFundAttempts();
  const attempt = beginFundAttempt(1, 7, () => 'key-1', LAPSE, 0)!;
  const w = world({ send: () => (w.calls.send.length === 1 ? lost() : Promise.reject(api('INSUFFICIENT_BALANCE', 422))), status: () => 'CONCLUDED' });
  const outcome = await w.run({ kind: 'send', attempt });
  assert.equal(outcome.kind === 'alert' && outcome.alert, 'a2');
  closeFundAttempt(1, 7, attempt, w.clock.now);
  assert.equal(fundHoldLeft(1, 7, w.clock.now), LAPSE - w.clock.now);
  assert.equal(beginFundAttempt(1, 7, () => 'key-2', LAPSE * 2, LAPSE - 1), null);
  assert.equal(beginFundAttempt(1, 7, () => 'key-2', LAPSE * 2, LAPSE)?.key, 'key-2');
  assert.equal(fundHoldLeft(2, 7, 0), 0);
  // 서버가 답한 실패만 있으면 바로 다시 열 수 있다
  clearFundAttempts();
  const clean = beginFundAttempt(1, 7, () => 'key-3', LAPSE, 0)!;
  await world({ send: async () => Promise.reject(api('INSUFFICIENT_BALANCE', 422)) }).run({ kind: 'send', attempt: clean });
  closeFundAttempt(1, 7, clean, 0);
  assert.equal(fundHoldLeft(1, 7, 0), 0);
});

test('승인 토큰이 확실히 끝나는 때: 서버가 준 만료 + 20초. 휴대폰 시계가 빠르거나 크게 틀리면 3분 + 20초보다 짧지 않다', () => {
  const at = (ms: number) => new Date(ms).toISOString();
  const T = Date.parse('2026-12-23T00:00:00Z');
  assert.equal(approvalLapseMs(at(T + 180_000), T), LAPSE);
  assert.equal(approvalLapseMs(at(T + 300_000), T), 320_000);
  assert.equal(approvalLapseMs(at(T + 60_000), T), LAPSE);
  assert.equal(approvalLapseMs(at(T - 3_600_000), T), LAPSE);
  assert.equal(approvalLapseMs(at(T + 3_600_000), T), LAPSE);
  assert.equal(approvalLapseMs('?', T), LAPSE);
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
  const known = Object.assign(newFundAttempt('k', LAPSE), { requestNo: 'T-1' });
  const w = world({ transfer: () => transfer({ status: 'FAILED', failureCode: 'DEPOSIT_REJECTED_RETURNED', failureMessage: '돌려드렸어요' }) });
  assert.deepEqual(await w.run({ kind: 'watch', attempt: known }), { kind: 'alert', alert: 'a6', message: '돌려드렸어요' });
  const settled = Object.assign(newFundAttempt('k', LAPSE), { outcome: { kind: 'alert', alert: 'a2', message: null } });
  const w2 = world({});
  assert.deepEqual(await w2.run({ kind: 'watch', attempt: settled }), { kind: 'alert', alert: 'a2', message: null });
  const w3 = world({ status: () => (w3.clock.now < 5_000 ? 'DISBURSING' : 'CONCLUDED') });
  assert.equal((await w3.run({ kind: 'watch', attempt: null })).kind, 'returned');
  assert.deepEqual([w.calls.send.length, w2.calls.send.length, w3.calls.send.length], [0, 0, 0]);
});

test('답을 잃은 뒤 처리 중을 보고 화면을 나갔다 오면, 돌아온 약속을 기다리지 않고 돌아옴으로 안다. 새 시도는 토큰이 끝날 때까지 막는다', async () => {
  clearFundAttempts();
  const attempt = beginFundAttempt(1, 7, () => 'key-1', LAPSE, 0)!;
  const w = world({ send: lost, status: () => 'DISBURSING' });
  assert.equal((await w.run({ kind: 'send', attempt }, 4_000)).kind, 'stopped');
  assert.deepEqual([attempt.requestNo, attempt.outcome, attempt.lost], [null, null, true]);
  const again = world({ status: () => 'CONCLUDED' });
  again.clock.now = 10_000;
  assert.equal((await again.run({ kind: 'watch', attempt })).kind, 'returned');
  assert.equal(again.clock.now, 10_000);
  assert.equal(again.calls.send.length, 0);
  // 본 것이 다른 기기의 송금이었다면 이 번호는 아직 늦게 닿을 수 있다
  closeFundAttempt(1, 7, attempt, 10_000);
  assert.equal(fundHoldLeft(1, 7, 10_000), LAPSE - 10_000);
  assert.equal(beginFundAttempt(1, 7, () => 'key-2', LAPSE * 2, LAPSE - 1), null);
});

test('INVALID_STATE 로 거절된 시도는 그 뒤에 본 처리 중(다른 기기의 송금)을 제 것으로 적지 않는다', async () => {
  const w = world({ send: () => Promise.reject(api('INVALID_STATE', 409)), status: () => 'DISBURSING' });
  const start = send();
  assert.equal((await w.run(start, 4_000)).kind, 'stopped');
  assert.deepEqual([start.attempt.sawSending, start.attempt.requestNo], [false, null]);
  const again = world({ status: () => 'CONCLUDED' });
  assert.equal((await again.run({ kind: 'watch', attempt: start.attempt })).kind, 'refresh');
});

test('결과를 모르는 채 로그인이 끝나면 시도를 남겨 다음에 이어 본다', async () => {
  const w = world({ send: accepted, transfer: () => { throw api('UNAUTHENTICATED', 401); } });
  const start = send();
  assert.deepEqual(await w.run(start), { kind: 'login', unresolved: true });
  assert.equal(start.attempt.outcome, null);
});

test('다시 보낸 답은 이 번호를 받은 적 없다고 분명히 말한 것만 쓴다', () => {
  for (const [code, status, kind] of [['INSUFFICIENT_BALANCE', 422, 'alert'], ['BANK_MAINTENANCE', 503, 'alert'], ['UPSTREAM_UNAVAILABLE', 503, 'alert'], ['CANCEL_PENDING', 409, 'refresh'],
    ['ACCOUNT_SUSPENDED', 422, 'alert'], ['ACCOUNT_CLOSED', 422, 'alert'],
    ['INVALID_STATE', 409, 'refresh'], ['UNAUTHENTICATED', 401, 'login'],
    ['PIN_APPROVAL_INVALID', 403, 'unknown'], ['TOKEN_REFRESH_FAILED', 0, 'unknown'], ['SESSION_CHANGED', 0, 'unknown'], ['RATE_LIMITED', 429, 'unknown'], ['HTTP_404', 404, 'unknown'], ['NO_BASE_URL', 0, 'unknown']] as const) {
    assert.equal(resendErrorOutcome(api(code, status)).kind, kind, code);
  }
});

test('결과 조회가 코드 없는 404 여도 처리 중이고, 계속 500 이면 5초 뒤 약속 상태로 안다', async () => {
  const w = world({
    send: accepted,
    transfer: () => {
      if (w.clock.now < 3_000) throw api('HTTP_404', 404);
      return transfer({ status: 'COMPLETED' });
    },
  });
  assert.equal((await w.run(send())).kind, 'done');
  const w2 = world({ send: accepted, transfer: () => { throw api('INTERNAL_ERROR', 500); }, status: () => 'REPAYING' });
  assert.deepEqual(await w2.run(send()), { kind: 'done', transfer: null });
  assert.ok(w2.clock.now < 12_000);
});

test('보내기 오류 가르기', () => {
  const kinds: [string, number, unknown][] = [
    ['INSUFFICIENT_BALANCE', 422, 'a2'], ['BANK_MAINTENANCE', 503, 'a3'], ['DAILY_LIMIT_EXCEEDED', 422, 'a5'], ['UPSTREAM_UNAVAILABLE', 503, 'a12'],
    ['PIN_APPROVAL_INVALID', 403, 'common'], ['INSECURE_API_BASE', 0, 'common'], ['TOKEN_REFRESH_FAILED', 0, 'common'], ['SESSION_CHANGED', 0, 'common'],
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

test('503 뒤 다시 보낸 답이 401 이면 결과를 모름으로 남겨, 다시 로그인해도 a12 로 단정하지 않고 토큰이 끝날 때까지 확인한다', async () => {
  const w = world({ send: () => Promise.reject(w.calls.send.length === 1 ? api('UPSTREAM_UNAVAILABLE', 503) : api('UNAUTHENTICATED', 401)), status: () => 'CONCLUDED' });
  const attempt = newFundAttempt('k', LAPSE);
  assert.deepEqual(await w.run({ kind: 'send', attempt }), { kind: 'login', unresolved: true });
  assert.equal(attempt.outcome, null);
  assert.ok(mayLandLate(attempt, w.clock.now));
  const again = world({ status: () => 'CONCLUDED' });
  assert.deepEqual(await again.run({ kind: 'watch', attempt }), { kind: 'notReceived' });
  assert.ok(again.clock.now >= LAPSE);
  assert.equal(again.calls.send.length, 0);
});

// ─── 정해 둔 실패가 옛말이 됐을 때(위 9) ───

const a12 = { kind: 'alert', alert: 'a12', message: null } as const;
/** 결과가 정해졌지만 아직 알리지 않은 시도 */
const decided = (over: Partial<FundAttempt>): FundAttempt => ({ ...newFundAttempt('key-1', LAPSE), resent: true, outcome: a12, ...over });

test('답을 잃었거나 503 을 받은 시도의 실패는 알리기 전에 약속을 새로 읽는다: 도착, 처리 중, 취소면 그대로 알리지 않는다', async () => {
  for (const loose of [{ lost: true }, { bounced: true }]) {
    for (const outcome of [a12, { kind: 'alert', alert: 'a2', message: null }, { kind: 'notReceived' }, { kind: 'returned' }] as const) {
      const after = async (status: () => ContractStatus) => {
        const attempt = decided({ ...loose, outcome });
        const w = world({ status });
        const seen = await w.run({ kind: 'watch', attempt });
        assert.deepEqual(attempt.outcome, seen, '새로 안 결과를 시도에 남긴다');
        assert.equal(w.calls.send.length, 0);
        return seen;
      };
      assert.deepEqual(await after(() => 'CONCLUDED'), outcome);
      assert.deepEqual(await after(() => 'REPAYING'), { kind: 'done', transfer: null });
      assert.deepEqual(await after(() => 'CANCELLED'), { kind: 'cancelled' });
      let reads = 0;
      assert.deepEqual(await after(() => ((reads += 1) === 1 ? 'DISBURSING' : 'CONCLUDED')), { kind: 'returned' });
    }
  }
});

test('정해 둔 실패를 확인하는 읽기가 실패하면 못 보냈다고 하지 않고 계속 확인한다. 로그인이 끝나면 결과 모름이고, 읽히면 끝난다', async () => {
  const attempt = decided({ bounced: true });
  const w = world({
    status: () => {
      if (w.clock.now < 300_000) throw api('NETWORK_ERROR', 0);
      return 'CONCLUDED';
    },
  });
  assert.deepEqual(await w.run({ kind: 'watch', attempt }), a12);
  assert.equal(w.clock.now, 300_000);
  const ended = decided({ bounced: true });
  const out = world({ status: () => { throw api('SESSION_REPLACED', 401); } });
  assert.deepEqual(await out.run({ kind: 'watch', attempt: ended }), { kind: 'login', unresolved: true });
  assert.equal(ended.outcome, a12);
});

test('늦게 닿을 수 없는 시도의 실패(거절이 분명하거나 송금 번호를 받음)는 다시 읽지 않고 바로 알린다', async () => {
  for (const over of [{}, { lost: true, requestNo: 'T-1' }]) {
    const w = world({});
    assert.deepEqual(await w.run({ kind: 'watch', attempt: decided(over) }), a12);
    assert.equal(w.calls.status, 0);
  }
});

test('이미 놓은 옛 시도로 다시 닫아도 그 뒤에 연 새 시도와 잠금은 그대로다', () => {
  clearFundAttempts();
  const old = beginFundAttempt(1, 7, () => 'old', LAPSE, 0)!;
  closeFundAttempt(1, 7, old, 0);
  const now = beginFundAttempt(1, 7, () => 'new', LAPSE, 0)!;
  old.lost = true;
  closeFundAttempt(1, 7, old, 0);
  assert.equal(beginFundAttempt(1, 7, () => 'third', LAPSE, 0), null, '새 송금 중에 또 열리지 않는다');
  assert.equal(fundHoldLeft(1, 7, 0), 0);
  closeFundAttempt(1, 7, now, 0);
  assert.ok(beginFundAttempt(1, 7, () => 'third', LAPSE, 0));
  clearFundAttempts();
});

// ─── 송금 번호를 받은 뒤 결과 조회(API-TR-13)가 안 될 때(위 2) ───

const down = (): never => {
  throw api('UPSTREAM_UNAVAILABLE', 503);
};
const unknown = (): never => {
  throw api('TRANSFER_NOT_FOUND', 404);
};

test('송금 번호가 있는데 결과 조회가 잠깐 안 되면, 약속이 보내기 전으로 돌아와도 기다렸다가 그 번호로 까닭을 알린다', async () => {
  const failed = transfer({ status: 'FAILED', failureCode: 'DEPOSIT_REJECTED_RETURNED', failureMessage: '돌려드렸어요' });
  for (const seen of [false, true]) {
    const w = world({
      send: accepted,
      transfer: () => (w.clock.now < 300_000 ? down() : failed),
      status: () => (seen && w.clock.now < 9_000 ? 'DISBURSING' : 'CONCLUDED'),
    });
    const start = send();
    assert.deepEqual(await w.run(start), { kind: 'alert', alert: 'a6', message: '돌려드렸어요' }, String(seen));
    assert.equal(start.attempt.requestNo, 'T-1');
    assert.ok(w.clock.now >= 300_000 && w.clock.now < 304_000);
    assert.equal(w.calls.send.length, 1);
  }
});

test('보내기의 202 에 송금 번호가 없으면 답을 잃은 것으로 본다: 같은 번호로 한 번만 다시 보내고, 토큰이 끝날 때까지 새 시도를 막는다', async () => {
  for (const body of [undefined, null, {}, { requestNo: null }, { requestNo: '' }, { requestNo: 7 }]) {
    const name = JSON.stringify(body) ?? 'undefined';
    const reply = async () => body as unknown as { requestNo: string };
    const start = send();
    const w = world({ send: reply, status: () => 'CONCLUDED' });
    assert.equal((await w.run(start)).kind, 'notReceived', name);
    assert.deepEqual([w.calls.send, w.calls.transfer, start.attempt.requestNo, start.attempt.lost], [['key-1', 'key-1'], 0, null, true], name);
    assert.ok(w.clock.now >= LAPSE, name);
    // 다시 보낸 답이 잔액 부족이어도 앞 요청이 늦게 닿을 수 있다
    const refused = send();
    const again = world({
      send: () => (again.calls.send.length === 1 ? reply() : Promise.reject(api('INSUFFICIENT_BALANCE', 422))),
      status: () => 'CONCLUDED',
    });
    assert.equal((await again.run(refused)).kind, 'alert', name);
    assert.equal(mayLandLate(refused.attempt, again.clock.now), true, name);
  }
});

test('결과 조회가 200 인데 본문이 비면 읽지 못한 것으로 본다: 도착은 약속으로 알고, 보내기 전으로 보여도 까닭이 읽힐 때까지 기다린다', async () => {
  for (const body of [undefined, null, '', {}]) {
    const arrived = world({ send: accepted, transfer: () => body as unknown as TransferStatus, status: () => 'REPAYING' });
    assert.deepEqual(await arrived.run(send()), { kind: 'done', transfer: null }, String(body));
    const start = send();
    const back = world({
      send: accepted,
      transfer: () => (back.clock.now < LAPSE + 30_000 ? (body as unknown as TransferStatus) : transfer({ status: 'FAILED', failureCode: 'DEPOSIT_REJECTED_RETURNED' })),
      status: () => 'CONCLUDED',
    });
    const outcome = await back.run(start);
    assert.ok(outcome.kind === 'alert' && outcome.alert === 'a6', String(body));
    assert.ok(back.clock.now >= LAPSE + 30_000);
    assert.equal(back.calls.send.length, 1);
  }
});

test('결과 조회가 안 돼도 약속 상태로 분명한 것(도착, 취소)은 바로 안다', async () => {
  for (const [status, kind] of [['REPAYING', 'done'], ['COMPLETED', 'done'], ['CANCELLED', 'cancelled']] as const) {
    const w = world({ send: accepted, transfer: down, status: () => status });
    assert.equal((await w.run(send())).kind, kind);
    assert.ok(w.clock.now < 10_000);
  }
});

test('송금이 아직 만들어지지 않았는데(404) 약속이 옛 상태(CONCLUDED)로 읽혀도 돌아왔다고 하지 않아, 새 송금이 열리지 않는다', async () => {
  // 떠났다 바로 다시 들어온 때도 같다(watch 는 처음부터 약속 상태를 같이 읽는다)
  for (const leaves of [false, true]) {
    clearFundAttempts();
    const attempt = beginFundAttempt(1, 7, () => 'key-1', LAPSE, 0)!;
    if (leaves) attempt.requestNo = 'T-1';
    const w = world({
      send: accepted,
      transfer: () => (w.clock.now < 20_000 ? unknown() : transfer({ status: w.clock.now < 30_000 ? 'CONFIRMING' : 'COMPLETED' })),
      status: () => (w.clock.now < 20_000 ? 'CONCLUDED' : 'DISBURSING'),
    });
    const outcome = await w.run({ kind: leaves ? 'watch' : 'send', attempt } as FundStart);
    assert.equal(outcome.kind, 'done', String(leaves));
    assert.ok(w.clock.now >= 30_000);
  }
  clearFundAttempts();
});

test('결과 조회가 그 송금을 끝내 모르고(404) 약속도 보내기 전이면, 승인 토큰이 끝난 뒤 돌아왔다고 알려 새 송금이 영영 막히지 않는다', async () => {
  clearFundAttempts();
  const attempt = beginFundAttempt(1, 7, () => 'key-1', LAPSE, 0)!;
  const w = world({ send: accepted, transfer: unknown, status: () => 'CONCLUDED' });
  assert.deepEqual(await w.run({ kind: 'send', attempt }), { kind: 'returned' });
  assert.ok(w.clock.now >= LAPSE && w.clock.now < LAPSE + 4_000);
  closeFundAttempt(1, 7, attempt, w.clock.now);
  assert.ok(beginFundAttempt(1, 7, () => 'key-2', LAPSE * 2, w.clock.now));
  clearFundAttempts();
});

test('토큰이 끝난 뒤 결과 조회가 번호를 한 번 모른 것(404)으로는 돌아왔다고 하지 않는다. 다른 답이 끼면 다시 센다', async () => {
  const failed = transfer({ status: 'FAILED', failureCode: 'DEPOSIT_REJECTED_RETURNED', failureMessage: '돌려드렸어요' });
  const told = { kind: 'alert', alert: 'a6', message: '돌려드렸어요' };
  // 토큰이 끝난 뒤 읽은 차례마다의 답. u: 404, d: 503, s: 404 인데 약속이 DISBURSING, x: 404 인데 약속도 못 읽음, f: 실패가 읽힘
  for (const [answers, outcome] of [
    ['uf', told],
    ['uduf', told],
    ['usuf', told],
    ['uxuf', told],
    ['uu', { kind: 'returned' }],
    ['uduu', { kind: 'returned' }],
  ] as const) {
    for (const leaves of [false, true]) {
      // 남아 있으면 토큰이 끝날 때까지 5xx, 나갔으면 210초에 다시 들어옴
      clearFundAttempts();
      const attempt = beginFundAttempt(1, 7, () => 'key-1', LAPSE, 0)!;
      let turn = -1;
      const w = world({
        send: accepted,
        transfer: () => {
          if (w.clock.now < LAPSE) return down();
          turn += 1;
          return answers[turn] === 'f' ? failed : answers[turn] === 'd' ? down() : unknown();
        },
        status: () => (answers[turn] === 's' ? 'DISBURSING' : answers[turn] === 'x' ? down() : 'CONCLUDED'),
      });
      if (leaves) {
        attempt.requestNo = 'T-1';
        w.clock.now = 210_000;
      }
      const label = answers + ' ' + leaves;
      assert.deepEqual(await w.run({ kind: leaves ? 'watch' : 'send', attempt } as FundStart), outcome, label);
      assert.equal(turn, answers.length - 1, label);
      assert.equal(w.calls.send.length, leaves ? 0 : 1, label);
    }
  }
  clearFundAttempts();
});
