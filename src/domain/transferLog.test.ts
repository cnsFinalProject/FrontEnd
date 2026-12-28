// 송금 기록 F4o 의 글과 줄. 결과를 모르면 됐다거나 안 됐다고 하지 않는지, 두 사람 말이 맞는지 본다. 주인 진성민(4.4.11)

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { TransferRecord } from '../types/index.ts';
import { transferLine, transferLogView } from './transferLog.ts';

const record = (patch: Partial<TransferRecord> = {}): TransferRecord => ({
  transferId: 2,
  transferNo: 'T-20261119-0193',
  kind: 'DISBURSE',
  amount: 300_000,
  status: 'COMPLETED',
  requestedAt: '2026-11-19T09:52:00Z',
  withdrawnAt: '2026-11-19T09:52:00Z',
  depositedAt: '2026-11-19T09:53:00Z',
  fromLabel: '내 주계좌',
  toLabel: '이하린님 주계좌',
  returned: false,
  ...patch,
});
const LENDER = { mine: 'LENDER', call: '하린님' } as const;
const BORROWER = { mine: 'BORROWER', call: '도윤님' } as const;
/** 금액 안의 줄 안 바뀌는 빈칸을 보통 빈칸으로 */
const plain = (text: string) => text.replace(/[^\S\n]/g, ' ');
const lines = (view: ReturnType<typeof transferLogView>) => view.tiles.flatMap((tile) => tile.steps.map((step) => [step.title, step.sub].filter(Boolean).join(' / ')));

test('도착: 나간 시각과 들어간 시각, 두 사람 말', () => {
  const lender = transferLogView([record()], LENDER);
  assert.equal(plain(lender.title), '30만 원을\n보냈어요');
  assert.deepEqual(lender.tiles.map(({ label, badge, strike }) => [label, badge.text, strike]), [['송금', '도착', false]]);
  assert.deepEqual(lines(lender), ['내 주계좌에서 나갔어요 / 11월 19일 18:52', '하린님 주계좌에 들어갔어요 / 11월 19일 18:53']);
  assert.equal(lender.waiting, false);
  const borrower = transferLogView([record()], BORROWER);
  assert.equal(plain(borrower.title), '30만 원을\n받았어요');
  assert.deepEqual(lines(borrower), ['도윤님 주계좌에서 나갔어요 / 11월 19일 18:52', '내 주계좌에 들어왔어요 / 11월 19일 18:53']);
});

test('REQUESTED, CONFIRMING 은 확인 중이고 됐다거나 안 됐다고 하지 않는다', () => {
  for (const status of ['REQUESTED', 'CONFIRMING'] as const) {
    const view = transferLogView([record({ status, depositedAt: null })], LENDER);
    assert.equal(plain(view.title), '30만 원을\n확인하고 있어요');
    assert.equal(view.waiting, true);
    assert.deepEqual(lines(view), ['내 주계좌에서 나갔어요 / 11월 19일 18:52', '확인하고 있어요 / 하린님 주계좌에 들어갔는지 은행 답을 기다려요']);
    // 나간 시각도 모르면 나갔다고 하지 않는다
    assert.deepEqual(lines(transferLogView([record({ status, withdrawnAt: null, depositedAt: null })], LENDER)), ['확인하고 있어요 / 내 주계좌에서 나갔는지 은행 답을 기다려요']);
  }
});

test('돌려받은 뒤 다시 보냄: 새 송금이 위, 돌려받은 송금은 줄을 긋고 아래', () => {
  const first = record({ transferId: 1, status: 'FAILED', returned: true, requestedAt: '2026-11-19T09:50:00Z', withdrawnAt: '2026-11-19T09:50:00Z', depositedAt: null });
  const view = transferLogView([first, record()], LENDER);
  assert.equal(plain(view.title), '다시 보낸 30만 원이\n도착했어요');
  assert.deepEqual(view.tiles.map(({ label, badge, strike }) => [label, badge.text, strike]), [['다시 보낸 송금', '도착', false], ['처음 보낸 송금', '돌려받음', true]]);
  assert.deepEqual(lines(view).slice(2), ['내 주계좌에서 나갔어요 / 11월 19일 18:50', '하린님 주계좌에 들어가지 못했어요', '내 주계좌로 돌려받았어요']);
  const three = transferLogView([{ ...first, transferId: 0, requestedAt: '2026-11-19T09:48:00Z' }, first, record()], LENDER);
  assert.deepEqual(three.tiles.map(({ label }) => label), ['다시 보낸 송금', '2번째 보낸 송금', '처음 보낸 송금']);
});

test('돌려받았다는 말은 returned 일 때만 한다', () => {
  const failed = record({ status: 'FAILED', withdrawnAt: null, depositedAt: null });
  assert.deepEqual(lines(transferLogView([failed], LENDER)), ['내 주계좌에서 나가지 않았어요']);
  const unknown = lines(transferLogView([{ ...failed, withdrawnAt: '2026-11-19T09:52:00Z' }], LENDER)).join();
  assert.ok(!unknown.includes('돌려받') && !unknown.includes('나가지 않'));
});

test('갚기 기록은 빼고, 대여 송금이 없으면 없다고 한다', () => {
  const view = transferLogView([record({ kind: 'REPAY' })], LENDER);
  assert.deepEqual([view.title, view.tiles.length], ['아직 송금한\n기록이 없어요', 0]);
});

test('차용증 보기의 송금 기록 줄은 도착한 송금만', () => {
  assert.equal(plain(transferLine([record()]) ?? ''), '11월 19일 18:53, 30만 원');
  for (const items of [[record({ status: 'CONFIRMING', depositedAt: null })], [], undefined]) assert.equal(transferLine(items), null);
});
