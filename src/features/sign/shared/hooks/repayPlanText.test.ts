import assert from 'node:assert/strict';
import { test } from 'node:test';

import { repayPlanText } from './repayPlanText.ts';

const terms = (...amounts: number[]) => ({
  amount: amounts.reduce((sum, amount) => sum + amount, 0),
  dueDate: '2027-03-31',
  installments: amounts.map((amount, i) => ({ seq: i + 1, dueDate: ['2027-01-31', '2027-02-28', '2027-03-31'][i], amount })),
});

test('갚는 일정 한 줄: 고르게 나눔, 나머지 원, 한 번에, 회차마다 다름', () => {
  assert.equal(repayPlanText(terms(100_000, 100_000, 100_000)), '1월 31일부터 10만 원씩 3번');
  assert.equal(repayPlanText(terms(33_333, 33_333, 33_334)), '1월 31일부터 33,333원씩 3번, 마지막은 33,334원');
  assert.equal(repayPlanText(terms(300_000)), '1월 31일에 30만 원 한 번');
  assert.equal(repayPlanText(terms(50_000, 50_000, 100_000)), '1월 31일부터 3번, 금액은 회차마다 달라요');
  assert.equal(repayPlanText(terms()), '');
});
