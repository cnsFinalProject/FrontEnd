import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { TransferStatus } from '../../../../types/index.ts';
import {
  CONFIRMING_POLL_MS,
  detailPollMs,
  paidReceiptWaitId,
  RECEIPT_WAIT_LIMIT,
  RECEIPT_WAIT_POLL_MS,
  receiptArrived,
  receiptMissing,
  receiptWaitOver,
  type DetailPollInput,
} from './detailPoll.ts';

const confirming: TransferStatus = {
  transferId: 9,
  transferNo: 'T-20270305-0001',
  kind: 'REPAY',
  contractId: 42,
  installmentId: 23,
  amount: 30_000,
  status: 'CONFIRMING',
  nextAction: 'WAIT',
  requestedAt: '2027-03-05T01:00:00Z',
};

const paidNoReceipt = [
  { installmentId: 21, status: 'PAID' as const, receiptDocumentId: 301 },
  { installmentId: 23, status: 'PAID' as const, receiptDocumentId: null },
];
const paidWithReceipt = [{ installmentId: 23, status: 'PAID' as const, receiptDocumentId: 302 }];

const base: DetailPollInput = { focused: true, read: 'ok', pending: null, installments: paidNoReceipt, waitingId: null, tries: 0 };

test('갚기 확인 중이면 5초마다 읽고, 연결이 끊겨 읽기가 실패해도 계속 읽는다', () => {
  assert.equal(detailPollMs({ ...base, pending: confirming }), CONFIRMING_POLL_MS);
  assert.equal(detailPollMs({ ...base, pending: confirming, read: 'failed' }), CONFIRMING_POLL_MS);
  // 끝난 갚기(완료, 실패)는 확인 중이 아니다
  assert.equal(detailPollMs({ ...base, pending: { ...confirming, status: 'COMPLETED' } }), false);
});

test('볼 수 없음(403, 404)이나 화면이 안 보이면 예전 data 가 확인 중이어도 멈춘다', () => {
  assert.equal(detailPollMs({ ...base, pending: confirming, read: 'cannotSee' }), false);
  assert.equal(detailPollMs({ ...base, pending: confirming, focused: false }), false);
  assert.equal(detailPollMs({ ...base, waitingId: 23, read: 'cannotSee' }), false);
});

test('확인이 끝났는데 방금 낸 회차의 영수증 번호가 비어 있으면 3초마다 10번까지 읽는다', () => {
  assert.equal(detailPollMs({ ...base, waitingId: 23, tries: 0 }), RECEIPT_WAIT_POLL_MS);
  assert.equal(detailPollMs({ ...base, waitingId: 23, tries: RECEIPT_WAIT_LIMIT - 1 }), RECEIPT_WAIT_POLL_MS);
  assert.equal(detailPollMs({ ...base, waitingId: 23, tries: RECEIPT_WAIT_LIMIT }), false);
  assert.equal(RECEIPT_WAIT_LIMIT, 10);
});

test('영수증 기다리기는 읽기가 하나라도 실패하면 멈추고, 번호가 오면 멈춘다', () => {
  assert.equal(detailPollMs({ ...base, waitingId: 23, read: 'failed' }), false);
  assert.equal(detailPollMs({ ...base, waitingId: 23, installments: paidWithReceipt }), false);
  // 기다리는 회차가 없으면(확인 중을 본 적 없음) 읽지 않는다
  assert.equal(detailPollMs({ ...base, waitingId: null }), false);
});

test('영수증 번호를 기다리는 회차는 다 낸 회차뿐이다(갚기가 실패해 아직 낼 회차면 기다리지 않음)', () => {
  assert.equal(receiptMissing(paidNoReceipt, 23), true);
  assert.equal(receiptMissing(paidNoReceipt, 21), false);
  assert.equal(receiptMissing([{ installmentId: 23, status: 'SCHEDULED', receiptDocumentId: null }], 23), false);
  assert.equal(receiptMissing(undefined, 23), false);
  assert.equal(receiptMissing(paidNoReceipt, null), false);
});

test('빌린 사람은 들어왔을 때 가장 늦게 낸 회차의 영수증 번호가 비어 있으면 그 회차를 기다린다(한 회차에 한 번, 빌려준 사람은 아님)', () => {
  const items = [
    { installmentId: 1, label: '1', status: 'PAID' as const, paidAt: '2027-01-31T09:00:00Z', receiptDocumentId: 11 },
    { installmentId: 2, label: '2', status: 'PAID' as const, paidAt: '2027-02-28T09:00:00Z', receiptDocumentId: null },
    { installmentId: 3, label: '3', status: 'SCHEDULED' as const, paidAt: null, receiptDocumentId: null },
  ];
  assert.equal(paidReceiptWaitId(items, 'borrower', new Set()), 2);
  assert.equal(paidReceiptWaitId(items, 'borrower', new Set([2])), null, '이미 기다린 회차');
  assert.equal(paidReceiptWaitId(items, 'lender', new Set()), null);
  assert.equal(paidReceiptWaitId(items.map((item) => ({ ...item, receiptDocumentId: item.installmentId })), 'borrower', new Set()), null);
  assert.equal(paidReceiptWaitId(undefined, 'borrower', new Set()), null);
});

test('영수증 기다리기는 번호가 오거나, 한도에 닿거나, 읽기가 실패하면 끝난다(다음 회차를 기다릴 수 있게 놓음)', () => {
  const paid = (receiptDocumentId: number | null) => [{ installmentId: 7, status: 'PAID' as const, receiptDocumentId }];
  assert.equal(receiptWaitOver({ installments: paid(null), waitingId: 7, tries: 3, read: 'ok' }), false, '아직 기다림');
  assert.equal(receiptWaitOver({ installments: paid(9701), waitingId: 7, tries: 3, read: 'ok' }), true, '번호가 옴');
  assert.equal(receiptWaitOver({ installments: paid(null), waitingId: 7, tries: RECEIPT_WAIT_LIMIT, read: 'ok' }), true, '한도');
  assert.equal(receiptWaitOver({ installments: paid(null), waitingId: 7, tries: 3, read: 'failed' }), true, '읽기 실패');
});

test('영수증 번호가 생겼는지: 번호가 있으면 true, 없거나 그 회차가 없으면 false', () => {
  assert.equal(receiptArrived([{ installmentId: 7, status: 'PAID', receiptDocumentId: 9701 }], 7), true);
  assert.equal(receiptArrived([{ installmentId: 7, status: 'PAID', receiptDocumentId: null }], 7), false);
  assert.equal(receiptArrived([], 7), false);
  assert.equal(receiptArrived(undefined, 7), false);
});
