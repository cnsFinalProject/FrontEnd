import assert from 'node:assert/strict';
import { test } from 'node:test';

import { type GateRead, type ReceiptGateInput, receiptGate, receiptRecheck } from './receiptGate.ts';

const done = <T>(data: T, after = true): GateRead<T> => ({ data, isError: false, error: null, isFetching: false, isFetchedAfterMount: after });
const failedRead = <T>(code: string, data?: T): GateRead<T> => ({
  data,
  isError: true,
  error: { code, message: '', status: code === 'NETWORK_ERROR' ? 0 : 403 },
  isFetching: false,
  isFetchedAfterMount: true,
});
/** 아직 읽지 않은 읽기(data 없음) */
const idle: GateRead<never> = { data: undefined, isError: false, error: null, isFetching: false, isFetchedAfterMount: false };

const SCHEDULE = {
  installments: [
    { label: '1', status: 'PAID' },
    { label: '2-1', status: 'PAID' },
    { label: '2-2', status: 'SCHEDULED' },
    { label: '3', status: 'SCHEDULED' },
  ],
};

/** 약속 42 의 「2-2」(목록에 영수증 없음): 약속, 목록, 회차를 이 화면을 연 뒤 읽음 */
function missing(over: Partial<ReceiptGateInput> = {}): ReceiptGateInput {
  return {
    contractId: 42,
    label: '2-2',
    found: false,
    contract: done({}),
    documents: done({ items: [] }),
    installments: done(SCHEDULE),
    pdf: idle,
    ...over,
  };
}

test('목록에 있으면 영수증. 문서를 읽는 중이면 빈 틀, 문서 읽기가 실패하면 a1', () => {
  assert.deepEqual(receiptGate(missing({ label: '2-1', found: true, pdf: done({}) })), { kind: 'receipt' });
  assert.deepEqual(receiptGate(missing({ label: '2-1', found: true })), { kind: 'wait' });
  const offline = failedRead('NETWORK_ERROR');
  assert.deepEqual(receiptGate(missing({ label: '2-1', found: true, pdf: offline })), { kind: 'failed', error: offline.error });
});

test('목록에 없으면: 그 약속에 있는 회차는 「아직 영수증이 없어요」, 없는 회차는 a2(잘못된 주소)', () => {
  assert.deepEqual(receiptGate(missing()), { kind: 'noReceipt' });
  assert.deepEqual(receiptGate(missing({ label: '9' })), { kind: 'badAddress' });
  // 대체된 회차(2)는 서버가 회차 목록에서 빼고 주므로 잘못된 주소와 같다
  assert.deepEqual(receiptGate(missing({ label: '2' })), { kind: 'badAddress' });
});

test('대체된 회차(SUPERSEDED)는 회차 목록에 와도 그 약속에 없는 회차와 같이 a2', () => {
  const withSuperseded = done({ installments: [...SCHEDULE.installments, { label: '2', status: 'SUPERSEDED' }] });
  assert.deepEqual(receiptGate(missing({ label: '2', installments: withSuperseded })), { kind: 'badAddress' });
  // 같은 목록의 예정 회차는 그대로 「아직 영수증이 없어요」
  assert.deepEqual(receiptGate(missing({ label: '3', installments: withSuperseded })), { kind: 'noReceipt' });
});

test('회차 이름이 없거나 약속 번호가 잘못된 주소는 읽기를 기다리지 않고 a2', () => {
  for (const label of [undefined, '']) assert.deepEqual(receiptGate(missing({ label, contract: idle, documents: idle, installments: idle })), { kind: 'badAddress' });
  assert.deepEqual(receiptGate(missing({ contractId: undefined })), { kind: 'badAddress' });
});

test('이 화면을 연 뒤 목록과 회차를 한 번씩 읽기 전에는 판단하지 않고 다시 읽는다', () => {
  const cached = missing({ documents: done({ items: [] }, false), installments: done(SCHEDULE, false) });
  assert.deepEqual(receiptGate(cached), { kind: 'wait' });
  assert.deepEqual(receiptRecheck(cached), { documents: true, installments: true });
  // 읽는 중이면 또 부르지 않는다
  const reading = missing({ documents: { ...done({ items: [] }, false), isFetching: true }, installments: done(SCHEDULE, false) });
  assert.deepEqual(receiptRecheck(reading), { documents: false, installments: true });
  // 다 읽었으면 다시 읽지 않는다. 목록에 있으면 다시 읽을 것이 없다
  assert.deepEqual(receiptRecheck(missing()), { documents: false, installments: false });
  assert.deepEqual(receiptRecheck(missing({ found: true, documents: done({ items: [] }, false) })), { documents: false, installments: false });
});

test('인터넷이 끊겨 다시 읽기가 실패하면 빈 틀에 머물지 않고 a1', () => {
  const offline = failedRead('NETWORK_ERROR', { items: [] });
  assert.deepEqual(receiptGate(missing({ documents: offline, installments: done(SCHEDULE, false) })), { kind: 'failed', error: offline.error });
  const scheduleOffline = failedRead('NETWORK_ERROR', SCHEDULE);
  assert.deepEqual(receiptGate(missing({ installments: scheduleOffline })), { kind: 'failed', error: scheduleOffline.error });
  // 목록에 있으면 회차 목록 실패는 영수증을 막지 않는다(머리 말풍선 금액만 빠짐)
  assert.deepEqual(receiptGate(missing({ label: '2-1', found: true, pdf: done({}), installments: failedRead('NETWORK_ERROR') })), { kind: 'receipt' });
});

test('볼 수 없음(403, 404)은 예전 data 가 있어도 a2 가 먼저', () => {
  const notParty = failedRead('NOT_PARTY', {});
  assert.deepEqual(receiptGate(missing({ label: '2-1', found: true, pdf: done({}), contract: notParty })), { kind: 'cannotSee', error: notParty.error });
  const gone = failedRead('CONTRACT_NOT_FOUND', SCHEDULE);
  assert.deepEqual(receiptGate(missing({ installments: gone })), { kind: 'cannotSee', error: gone.error });
});
