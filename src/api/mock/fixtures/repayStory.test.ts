import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { DevFlags } from '../../../store/devState.ts';
import type { InstallmentList } from '../../../types/index.ts';
import { resetAuthMock } from './auth.ts';
import { baseInstallmentList, BORROWER_CONTRACT_ID, confirmingRepayment, LENDER_CONTRACT_ID } from './contract.ts';
import { documentLists } from './document.ts';
import { MOCK_PIN, mockApprovePin, resetPinMock } from './pin.ts';
import {
  COMPLETE_DELAY_MS,
  F6A_CONTRACT_ID,
  F6B_BEFORE_CONTRACT_ID,
  F6B_CONTRACT_ID,
  F6B_LATE_CONTRACT_ID,
  F6G_CONTRACT_ID,
  mockDocumentsWithRepays,
  mockRepay,
  mockRepayReceipt,
  mockTransfer,
  repayStoryContract,
  repayStoryList,
  repayStoryToday,
  resetRepayMock,
  setMockRepayScenario,
  withMockRepays,
} from './repayStory.ts';

const flags = { insufficientBalance: false, repayConfirming: false, pinLocked: false } as DevFlags;
const T0 = Date.parse('2027-03-05T09:40:00Z');
const KEY = 'b6f1c2d0-1111-4222-8333-444455556666';
const OTHER_KEY = 'c7a2d3e1-2222-4333-9444-555566667777';
/** 42 는 기본 이야기 약속 회차 목록(devState 「오늘 갚는 날」이 켜진 모습처럼 2-2회차를 갚을 수 있게) */
const base42 = (contractId: number): InstallmentList | null =>
  contractId === BORROWER_CONTRACT_ID
    ? { ...baseInstallmentList, installments: baseInstallmentList.installments.map((item) => (item.label === '2-2' ? { ...item, dueDate: '2027-03-01', payable: true } : item)) }
    : null;

function fresh(scenario: string | null = null) {
  resetAuthMock();
  resetPinMock();
  resetRepayMock();
  setMockRepayScenario(scenario);
}

const approve = (installmentId: number, now = T0) => mockApprovePin(flags, { pin: MOCK_PIN, purpose: 'REPAY', targetId: installmentId }, now).approvalToken;

function rejectsWith(run: () => unknown, code: string, status?: number) {
  assert.throws(run, (error: { code: string; status: number }) => {
    assert.equal(error.code, code);
    if (status !== undefined) assert.equal(error.status, status);
    return true;
  });
}

test('갚기 이야기 약속은 그 날짜의 오늘과 회차를 준다(F6a 3/5 2-2회차, F6g 2/28 2회차)', () => {
  fresh();
  assert.equal(repayStoryToday(F6A_CONTRACT_ID), '2027-03-05');
  assert.equal(repayStoryToday(F6G_CONTRACT_ID), '2027-02-28');
  assert.equal(repayStoryToday(BORROWER_CONTRACT_ID), null);
  const f6a = repayStoryList(F6A_CONTRACT_ID, T0) as InstallmentList;
  assert.deepEqual(
    f6a.installments.map((item) => [item.label, item.status, item.payable]),
    [
      ['1', 'PAID', false],
      ['2-1', 'PAID', false],
      ['2-2', 'SCHEDULED', true],
      ['3', 'SCHEDULED', false],
    ],
  );
  assert.equal(repayStoryContract(F6A_CONTRACT_ID, T0)?.myAction, 'REPAY');
  assert.equal(repayStoryContract(BORROWER_CONTRACT_ID, T0), null);
});

test('갚기 전에는 기본 약속 42, 1042 의 회차와 문서가 그대로다', () => {
  fresh();
  assert.equal(withMockRepays(BORROWER_CONTRACT_ID, baseInstallmentList, T0), baseInstallmentList);
  assert.equal(withMockRepays(LENDER_CONTRACT_ID, baseInstallmentList, T0), baseInstallmentList);
  assert.equal(mockDocumentsWithRepays(BORROWER_CONTRACT_ID, documentLists[BORROWER_CONTRACT_ID], T0), documentLists[BORROWER_CONTRACT_ID]);
});

test('정상 갚기: 202 뒤 확인 중을 거쳐 완료되면 회차가 PAID 가 되고 영수증이 생긴다', () => {
  fresh();
  const token = approve(4605);
  const accepted = mockRepay(flags, 4605, { approvalToken: token, amount: 30_000 }, KEY, base42, T0);
  assert.equal(accepted.status, 'REQUESTED');
  assert.equal(mockTransfer(flags, accepted.transferId, T0).status, 'REQUESTED');
  // 결과를 모르는 동안 회차 목록에 pendingRepayment 가 있고 아무 회차도 갚을 수 없다
  const waiting = repayStoryList(F6A_CONTRACT_ID, T0 + 1_500) as InstallmentList;
  assert.equal(waiting.pendingRepayment?.transferId, accepted.transferId);
  assert.equal(waiting.pendingRepayment?.status, 'CONFIRMING');
  assert.ok(waiting.installments.every((item) => !item.payable));

  const done = mockTransfer(flags, accepted.transferId, T0 + 2_400);
  assert.equal(done.status, 'COMPLETED');
  assert.equal(done.transferNo, 'T-20270305-0371');
  assert.equal(done.requestedAt, '2027-03-05T09:40:00.000Z');
  const after = repayStoryList(F6A_CONTRACT_ID, T0 + 2_400) as InstallmentList;
  const paid = after.installments.find((item) => item.installmentId === 4605);
  assert.equal(paid?.status, 'PAID');
  assert.equal(after.paid, 200_000);
  assert.equal(after.remaining, 100_000);
  assert.equal(after.pendingRepayment, null);
  assert.equal(repayStoryContract(F6A_CONTRACT_ID, T0 + 2_400)?.myAction, 'WAIT_REPAYMENT');

  const receipt = mockRepayReceipt(paid?.receiptDocumentId as number);
  assert.equal(receipt?.document.docNo, 'R-20270305-0003');
  assert.deepEqual(
    [receipt?.content.installmentLabel, receipt?.content.amount, receipt?.content.remainingAfter, receipt?.content.remainingInstallments, receipt?.content.transferNo],
    ['2-2', 30_000, 100_000, 1, 'T-20270305-0371'],
  );
  const docs = mockDocumentsWithRepays(F6A_CONTRACT_ID, undefined, T0 + 2_400);
  assert.ok(docs?.items.some((item) => item.documentId === paid?.receiptDocumentId));
});

test('같은 요청번호와 같은 내용이면 첫 결과를 그대로, 송금은 하나만 생긴다', () => {
  fresh();
  const body = { approvalToken: approve(4605), amount: 30_000 };
  const first = mockRepay(flags, 4605, body, KEY, base42, T0);
  const again = mockRepay(flags, 4605, body, KEY, base42, T0 + 500);
  assert.deepEqual(again, first);
  // 내용이 다르면 422
  rejectsWith(() => mockRepay(flags, 4605, { ...body, amount: 10_000 }, KEY, base42, T0 + 600), 'IDEMPOTENCY_KEY_REUSED', 422);
  // 새 PIN, 새 번호로 또 보내도 앞의 갚기가 처리 중이라 막힌다
  rejectsWith(() => mockRepay(flags, 4605, { approvalToken: approve(4605), amount: 30_000 }, OTHER_KEY, base42, T0 + 700), 'REPAYMENT_IN_PROGRESS', 409);
});

test('처음 거절도 같은 번호로 다시 보내면 같은 거절이다', () => {
  fresh('a3');
  const body = { approvalToken: approve(4605), amount: 30_000 };
  rejectsWith(() => mockRepay(flags, 4605, body, KEY, base42, T0), 'INSUFFICIENT_BALANCE', 422);
  setMockRepayScenario('done');
  rejectsWith(() => mockRepay(flags, 4605, body, KEY, base42, T0 + 500), 'INSUFFICIENT_BALANCE', 422);
});

test('승인 토큰을 쓰기 전에 거절되면 토큰은 남아 새 번호로 다시 쓸 수 있다', () => {
  fresh('a4');
  const token = approve(4605);
  rejectsWith(() => mockRepay(flags, 4605, { approvalToken: token, amount: 30_000 }, KEY, base42, T0), 'BANK_MAINTENANCE', 503);
  setMockRepayScenario('done');
  assert.equal(mockRepay(flags, 4605, { approvalToken: token, amount: 30_000 }, OTHER_KEY, base42, T0 + 100).status, 'REQUESTED');
});

test('승인 토큰은 한 번만, 그 회차의 갚기에만 쓴다', () => {
  fresh();
  rejectsWith(() => mockRepay(flags, 4605, { approvalToken: 'mock-pin-approval-999', amount: 30_000 }, KEY, base42, T0), 'PIN_APPROVAL_INVALID', 403);
  const other = approve(4603);
  rejectsWith(() => mockRepay(flags, 4605, { approvalToken: other, amount: 30_000 }, OTHER_KEY, base42, T0), 'PIN_APPROVAL_INVALID', 403);
});

test('금액이 다르거나, 상환일 전이거나, 이미 갚았으면 막는다', () => {
  fresh();
  rejectsWith(() => mockRepay(flags, 4605, { approvalToken: approve(4605), amount: 29_000 }, KEY, base42, T0), 'AMOUNT_MISMATCH', 422);
  rejectsWith(() => mockRepay(flags, 4603, { approvalToken: approve(4603), amount: 100_000 }, OTHER_KEY, base42, T0), 'INSTALLMENT_NOT_DUE', 422);
  rejectsWith(() => mockRepay(flags, 4601, { approvalToken: approve(4601), amount: 100_000 }, 'd8b3e4f2-3333-4444-a555-666677778888', base42, T0), 'INSTALLMENT_NOT_PAYABLE', 409);
  rejectsWith(() => mockRepay(flags, 4605, { approvalToken: approve(4605), amount: 30_000 }, undefined, base42, T0), 'VALIDATION_ERROR', 400);
});

test('목업 상황: 돈이 돌아옴(a6), 오래 걸린 뒤 완료(a7), 계좌 정지(공통 알림창)', () => {
  fresh('a6');
  const returned = mockRepay(flags, 4605, { approvalToken: approve(4605), amount: 30_000 }, KEY, base42, T0);
  const failed = mockTransfer(flags, returned.transferId, T0 + 3_000);
  assert.deepEqual([failed.status, failed.failureCode, failed.nextAction], ['FAILED', 'DEPOSIT_REJECTED_RETURNED', 'RETRY']);
  assert.equal((repayStoryList(F6A_CONTRACT_ID, T0 + 3_000) as InstallmentList).installments.find((item) => item.installmentId === 4605)?.status, 'SCHEDULED');

  fresh('a7');
  const slow = mockRepay(flags, 4605, { approvalToken: approve(4605), amount: 30_000 }, KEY, base42, T0);
  assert.equal(mockTransfer(flags, slow.transferId, T0 + 6_000).status, 'CONFIRMING');
  assert.equal(mockTransfer(flags, slow.transferId, T0 + 11_000).status, 'COMPLETED');

  fresh('suspended');
  const stopped = mockRepay(flags, 4605, { approvalToken: approve(4605), amount: 30_000 }, KEY, base42, T0);
  assert.equal(mockTransfer(flags, stopped.transferId, T0 + 2_000).failureCode, 'ACCOUNT_SUSPENDED');
});

test('목업 상황: 앞의 갚기 처리 중(a5)은 409 와 그 송금 번호, 그 송금은 따로 끝난다', () => {
  fresh('a5');
  assert.throws(
    () => mockRepay(flags, 4605, { approvalToken: approve(4605), amount: 30_000 }, KEY, base42, T0),
    (error: { code: string; details?: { transferId?: number } }) => {
      assert.equal(error.code, 'REPAYMENT_IN_PROGRESS');
      const transferId = error.details?.transferId as number;
      assert.equal(mockTransfer(flags, transferId, T0 + 1_000).status, 'CONFIRMING');
      assert.equal(mockTransfer(flags, transferId, T0 + 10_000).status, 'COMPLETED');
      return true;
    },
  );
});

test('목업 상황: 응답을 잃음(lost)은 서버가 처리했고, 같은 번호로 다시 보내면 첫 결과', () => {
  fresh('lost');
  const body = { approvalToken: approve(4605), amount: 30_000 };
  rejectsWith(() => mockRepay(flags, 4605, body, KEY, base42, T0), 'NETWORK_ERROR', 0);
  const pending = (repayStoryList(F6A_CONTRACT_ID, T0 + 100) as InstallmentList).pendingRepayment;
  assert.ok(pending, '회차 목록에 결과 모르는 갚기가 보인다');
  assert.equal(mockRepay(flags, 4605, body, KEY, base42, T0 + 200).transferId, pending?.transferId);
});

test('목업 상황: 서버에 닿지 않음(unsent)은 아무것도 남지 않고, 같은 번호로 다시 보내면 처리된다', () => {
  fresh('unsent');
  const body = { approvalToken: approve(4605), amount: 30_000 };
  rejectsWith(() => mockRepay(flags, 4605, body, KEY, base42, T0), 'NETWORK_ERROR', 0);
  assert.equal((repayStoryList(F6A_CONTRACT_ID, T0 + 100) as InstallmentList).pendingRepayment, null);
  assert.equal(mockRepay(flags, 4605, body, KEY, base42, T0 + 200).status, 'REQUESTED');
});

test('기본 약속 42 로 갚으면 1042(박도윤 쪽)에도 결과가 보인다', () => {
  fresh();
  const accepted = mockRepay(flags, 4205, { approvalToken: approve(4205), amount: 30_000 }, KEY, base42, T0);
  assert.equal(mockTransfer(flags, accepted.transferId, T0 + 2_400).status, 'COMPLETED');
  for (const contractId of [BORROWER_CONTRACT_ID, LENDER_CONTRACT_ID]) {
    const list = withMockRepays(contractId, baseInstallmentList, T0 + 2_400) as InstallmentList;
    assert.equal(list.installments.find((item) => item.installmentId === 4205)?.status, 'PAID');
    assert.ok(mockDocumentsWithRepays(contractId, documentLists[contractId], T0 + 2_400)?.items.some((item) => item.docNo === 'R-20270301-0003'));
  }
});

test('확인 중 스위치의 송금(7212)은 스위치가 켜져 있을 때만 보인다', () => {
  fresh();
  assert.equal(mockTransfer({ ...flags, repayConfirming: true }, confirmingRepayment.transferId, T0).status, 'CONFIRMING');
  rejectsWith(() => mockTransfer(flags, confirmingRepayment.transferId, T0), 'TRANSFER_NOT_FOUND', 404);
});

// ─── F6b 한 번에 갚는 약속(1050~1052) ───────────────────────

const B0 = Date.parse('2026-12-17T10:20:00Z');

test('F6b 이야기 약속: 박도윤이 정유나에게 한 번에 5만원(12/17), b1 상환일 전 12/14, b2 연체 1일 12/18', () => {
  fresh();
  assert.equal(repayStoryToday(F6B_CONTRACT_ID), '2026-12-17');
  assert.equal(repayStoryToday(F6B_BEFORE_CONTRACT_ID), '2026-12-14');
  assert.equal(repayStoryToday(F6B_LATE_CONTRACT_ID), '2026-12-18');
  const contract = repayStoryContract(F6B_CONTRACT_ID, B0);
  assert.deepEqual([contract?.myRole, contract?.peer?.name, contract?.peer?.loginId, contract?.contractNo, contract?.status, contract?.myAction], [
    'BORROWER',
    '정유나',
    'yuna_jung',
    'L-20261203-0021',
    'REPAYING',
    'REPAY',
  ]);
  const list = repayStoryList(F6B_CONTRACT_ID, B0) as InstallmentList;
  assert.deepEqual(
    list.installments.map((item) => [item.label, item.dueDate, item.amount, item.status, item.payable]),
    [['1', '2026-12-17', 50_000, 'SCHEDULED', true]],
  );
  assert.equal(repayStoryContract(F6B_BEFORE_CONTRACT_ID, B0)?.myAction, 'WAIT_REPAYMENT');
  const late = repayStoryList(F6B_LATE_CONTRACT_ID, B0) as InstallmentList;
  assert.deepEqual([late.installments[0].status, late.installments[0].overdueDays, late.installments[0].payable], ['OVERDUE', 1, true]);
  assert.deepEqual(
    mockDocumentsWithRepays(F6B_CONTRACT_ID, undefined, B0)?.items.map((item) => [item.kind, item.docNo]),
    [['SIGNED', 'L-20261203-0021']],
  );
});

test('F6b 갚으면 회차 PAID, 영수증 R-20261217-0005(보낸 사람 박도윤, 받은 사람 정유나), 1.5초 뒤 약속 완납(COMPLETED)', () => {
  fresh();
  const accepted = mockRepay(flags, 5501, { approvalToken: approve(5501, B0), amount: 50_000 }, KEY, base42, B0);
  const done = mockTransfer(flags, accepted.transferId, B0 + 2_400);
  assert.deepEqual([done.status, done.transferNo, done.requestedAt], ['COMPLETED', 'T-20261217-0214', '2026-12-17T10:20:00.000Z']);
  const list = repayStoryList(F6B_CONTRACT_ID, B0 + 2_400) as InstallmentList;
  assert.deepEqual([list.installments[0].status, list.paid, list.remaining], ['PAID', 50_000, 0]);
  // 회차가 PAID 가 된 바로 뒤에는 아직 상환 중(EVT-09 가 늦음), 조금 뒤 완납
  assert.equal(repayStoryContract(F6B_CONTRACT_ID, B0 + 2_400)?.status, 'REPAYING');
  const ended = repayStoryContract(F6B_CONTRACT_ID, B0 + 2_400 + COMPLETE_DELAY_MS);
  assert.deepEqual([ended?.status, ended?.myAction, ended?.closedAt], ['COMPLETED', 'NONE', done.depositedAt]);
  const receipt = mockRepayReceipt(list.installments[0].receiptDocumentId as number);
  assert.equal(receipt?.document.docNo, 'R-20261217-0005');
  assert.deepEqual([receipt?.content.borrower, receipt?.content.lender], [
    { name: '박도윤', loginId: 'doyun99' },
    { name: '정유나', loginId: 'yuna_jung' },
  ]);
  assert.deepEqual([receipt?.content.remainingAfter, receipt?.content.remainingInstallments, receipt?.content.contractNo], [0, 0, 'L-20261203-0021']);
});

test('목업 상황 a10: 다른 기기에서 먼저 다 갚은 모습(회차 PAID, 약속 완납), 이번 요청은 INSTALLMENT_NOT_PAYABLE', () => {
  fresh('a10');
  rejectsWith(() => mockRepay(flags, 5501, { approvalToken: approve(5501, B0), amount: 50_000 }, KEY, base42, B0), 'INSTALLMENT_NOT_PAYABLE', 409);
  assert.equal((repayStoryList(F6B_CONTRACT_ID, B0) as InstallmentList).installments[0].status, 'PAID');
  assert.equal(repayStoryContract(F6B_CONTRACT_ID, B0)?.status, 'COMPLETED');
  // paid 상황은 약속을 그대로 둔다(화면은 공통 알림창)
  fresh('paid');
  rejectsWith(() => mockRepay(flags, 5501, { approvalToken: approve(5501, B0), amount: 50_000 }, KEY, base42, B0), 'INSTALLMENT_NOT_PAYABLE', 409);
  assert.equal(repayStoryContract(F6B_CONTRACT_ID, B0)?.status, 'REPAYING');
});
