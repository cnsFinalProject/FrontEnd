import assert from 'node:assert/strict';
import { test } from 'node:test';

import { contractFixtures, homeInstallmentLists, MINJAE_CONTRACT_ID, SEOJUN_CONTRACT_ID, YUNA_CONTRACT_ID } from './contract.ts';
import { buildSummary, toSummaryContract } from './repay.ts';

const sum = (items: readonly { amount: number }[]) => items.reduce((total, item) => total + item.amount, 0);

test('홈 이야기 회차: 합계 = 원금, 갚은 돈 + 남은 돈 = 원금, 피그마 숫자(9만 원, 5만 원)', () => {
  for (const list of Object.values(homeInstallmentLists)) {
    assert.equal(sum(list.installments), list.principal);
    assert.equal(list.paid + list.remaining, list.principal);
  }
  assert.equal(homeInstallmentLists[MINJAE_CONTRACT_ID].remaining, 90_000);
  assert.equal(homeInstallmentLists[YUNA_CONTRACT_ID].remaining, 50_000);
});

test('홈 이야기 약속: 최민재 받을 연체, 정유나 갚을, 김서준 받을 서명 대기', () => {
  const byId = (id: number) => contractFixtures.find((item) => item.contractId === id);
  assert.equal(byId(MINJAE_CONTRACT_ID)?.myRole, 'LENDER');
  assert.equal(byId(YUNA_CONTRACT_ID)?.myRole, 'BORROWER');
  assert.equal(byId(SEOJUN_CONTRACT_ID)?.status, 'SIGNING');
  assert.equal(byId(SEOJUN_CONTRACT_ID)?.latestOffer?.terms.amount, 200_000);
});

test('요약 한 줄: 다음 상환은 안 낸 회차 중 가장 이른 것, 연체 일수는 가장 긴 것', () => {
  const row = toSummaryContract({ contractId: MINJAE_CONTRACT_ID, myRole: 'LENDER', status: 'REPAYING', list: homeInstallmentLists[MINJAE_CONTRACT_ID] });
  assert.equal(row.nextDueDate, '2027-02-17');
  assert.equal(row.nextAmount, 30_000);
  assert.equal(row.overdue, true);
  assert.equal(row.overdueDays, 12);
  assert.equal(row.remaining, 90_000);
  assert.deepEqual(
    row.installments.map((item) => item.status),
    ['PAID', 'OVERDUE', 'SCHEDULED', 'SCHEDULED'],
  );
});

test('요약 합계: 상환 중만 넣고 받을 돈, 갚을 돈을 역할로 나눠 더한다', () => {
  const lender = homeInstallmentLists[MINJAE_CONTRACT_ID];
  const borrower = homeInstallmentLists[YUNA_CONTRACT_ID];
  const summary = buildSummary([
    { contractId: 1, myRole: 'LENDER', status: 'REPAYING', list: lender },
    { contractId: 2, myRole: 'BORROWER', status: 'REPAYING', list: borrower },
    { contractId: 3, myRole: 'LENDER', status: 'SIGNING', list: lender },
    { contractId: 4, myRole: 'LENDER', status: 'COMPLETED', list: { ...lender, paid: lender.principal, remaining: 0 } },
  ]);
  assert.equal(summary.toReceive, 90_000);
  assert.equal(summary.toRepay, 50_000);
  assert.deepEqual(
    summary.contracts.map((item) => item.contractId),
    [1, 2],
  );
  const withDone = buildSummary([{ contractId: 4, myRole: 'LENDER', status: 'COMPLETED', list: { ...lender, paid: lender.principal, remaining: 0 } }], true);
  assert.equal(withDone.contracts.length, 1);
  assert.equal(withDone.toReceive, 0);
});
