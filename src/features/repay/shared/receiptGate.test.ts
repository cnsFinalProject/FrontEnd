import assert from 'node:assert/strict';
import { test } from 'node:test';

import { documentLists } from '../../../api/mock/fixtures/document.ts';
import type { DocumentItem } from '../../../types/index.ts';
import { type GateRead, type ReceiptGateInput, receiptFound, receiptGate, receiptIdOf, receiptRecheck } from './receiptGate.ts';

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

// ─── 목록에 아직 없는 영수증을 회차의 영수증 번호로(PR #65 코드래빗) ───

const storyItems = documentLists[42].items;
const receipt21 = storyItems.find((item) => item.kind === 'RECEIPT' && item.installmentLabel === '2-1') as DocumentItem;
/** 목록이 늦어 2-1 영수증이 아직 없는 문서 목록 */
const lagging = storyItems.filter((item) => item !== receipt21);

test('receiptIdOf: 그 회차의 영수증 번호. 번호가 없거나, 없는 회차거나, 대체된 회차면 쓰지 않는다', () => {
  const schedule = [
    { label: '1', status: 'PAID', receiptDocumentId: 9001 },
    { label: '2-1', status: 'PAID', receiptDocumentId: 9002 },
    { label: '2-2', status: 'SCHEDULED', receiptDocumentId: null },
    { label: '2', status: 'SUPERSEDED', receiptDocumentId: 9000 },
  ];
  assert.equal(receiptIdOf(schedule, '2-1'), 9002);
  assert.equal(receiptIdOf(schedule, '2-2'), undefined);
  assert.equal(receiptIdOf(schedule, '9'), undefined);
  assert.equal(receiptIdOf(schedule, '2'), undefined, '대체된 회차');
  assert.equal(receiptIdOf(schedule, undefined), undefined);
  assert.equal(receiptIdOf(undefined, '2-1'), undefined);
});

test('receiptFound: 목록에 있으면 그대로, 없으면 번호로 읽은 그 회차 영수증을 목록 끝에 붙여 순서를 센다', () => {
  // 목록에 있으면 번호로 읽은 문서는 보지 않는다
  assert.deepEqual(receiptFound(storyItems, '2-1', undefined), { item: receipt21, index: 2, total: 2 });
  // 목록이 늦으면 번호로 읽은 문서로(「2 / 2」)
  assert.deepEqual(receiptFound(lagging, '2-1', receipt21), { item: receipt21, index: 2, total: 2 });
  // 아직 못 읽었거나, 다른 회차 영수증이거나, 영수증이 아니거나, 목록을 못 읽었으면 null
  assert.equal(receiptFound(lagging, '2-1', undefined), null);
  assert.equal(receiptFound(lagging, '2-2', receipt21), null);
  assert.equal(receiptFound(lagging, '2-1', { ...receipt21, kind: 'SIGNED' }), null);
  assert.equal(receiptFound(undefined, '2-1', receipt21), null);
});

test('목록에 없어도 회차의 영수증 번호가 있으면 그 문서를 기다리고, 실패는 a1, 볼 수 없음은 a2', () => {
  // 읽는 중: 「아직 영수증이 없어요」로 가지 않고 빈 틀
  assert.deepEqual(receiptGate(missing({ label: '2-1', byId: true })), { kind: 'wait' });
  // 읽혀서 그 회차 영수증이면 found 로 영수증
  assert.deepEqual(receiptGate(missing({ label: '2-1', byId: true, found: true, pdf: done({}) })), { kind: 'receipt' });
  const offline = failedRead('NETWORK_ERROR');
  assert.deepEqual(receiptGate(missing({ label: '2-1', byId: true, pdf: offline })), { kind: 'failed', error: offline.error });
  const gone = failedRead('DOCUMENT_NOT_FOUND');
  assert.deepEqual(receiptGate(missing({ label: '2-1', byId: true, pdf: gone })), { kind: 'cannotSee', error: gone.error });
  // 읽었는데 그 회차 영수증이 아니면 예전 판단 그대로(약속에 있는 회차면 「아직 영수증이 없어요」)
  assert.deepEqual(receiptGate(missing({ label: '2-1', byId: true, pdf: done({}) })), { kind: 'noReceipt' });
  // 번호가 없으면 예전 그대로
  assert.deepEqual(receiptGate(missing({ label: '2-1' })), { kind: 'noReceipt' });
});
