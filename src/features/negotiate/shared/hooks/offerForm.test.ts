import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  evenPart,
  formBalanced,
  formFromTerms,
  formProblem,
  formTerms,
  maxCountOf,
  refillTerms,
  resetAmounts,
  setAmount,
  setCount,
  setDueDate,
  setInstallmentAmount,
} from './offerForm.ts';
import { scheduleFromDue } from '../../../../domain/schedule.ts';
import type { Offer } from '../../../../types/index.ts';

const TODAY = '2026-12-17';

test('첫 제안: 빈 칸에서 빌릴 돈과 기한을 정하면 3회로 똑같이 나눔(피그마 F3a s1)', () => {
  let form = formFromTerms(null);
  assert.equal(formProblem(form, TODAY), 'MISSING_AMOUNT');
  form = setAmount(form, 300_000, TODAY);
  assert.equal(formProblem(form, TODAY), 'MISSING_DUE');
  assert.equal(form.installments.length, 0);
  form = setDueDate(form, '2027-04-30', TODAY);
  assert.deepEqual(form.installments.map((item) => [item.dueDate, item.amount]), [
    ['2027-02-28', 100_000],
    ['2027-03-31', 100_000],
    ['2027-04-30', 100_000],
  ]);
  assert.equal(formProblem(form, TODAY), null);
  assert.ok(formTerms(form));
});

test('기한을 앞당기면 회차 수가 남은 달 수로 줄어든다', () => {
  let form = setDueDate(setAmount(formFromTerms(null), 300_000, TODAY), '2027-04-30', TODAY);
  form = setCount(form, 5, TODAY);
  assert.equal(form.count, 5);
  assert.equal(maxCountOf(form, TODAY), 5);
  form = setDueDate(form, '2027-01-31', TODAY);
  // 1/31, 12/31 만 오늘 뒤
  assert.equal(form.count, 2);
  assert.deepEqual(form.installments.map((item) => item.dueDate), ['2026-12-31', '2027-01-31']);
});

test('회차 금액을 고치면 합계가 어긋나고, 초기화하면 날짜는 두고 다시 똑같이', () => {
  const terms = { amount: 300_000, dueDate: '2027-04-15', installments: scheduleFromDue(300_000, '2027-04-15', 3) };
  let form = formFromTerms(terms);
  form = setInstallmentAmount(form, 1, 50_000);
  assert.equal(formBalanced(form), false);
  assert.equal(formProblem(form, TODAY), 'SUM');
  assert.equal(evenPart(form.installments), null);
  form = resetAmounts(form);
  assert.equal(formBalanced(form), true);
  assert.equal(evenPart(form.installments), 100_000);
  assert.deepEqual(form.installments.map((item) => item.dueDate), ['2027-02-15', '2027-03-15', '2027-04-15']);
});

test('빌릴 돈이 한도를 넘으면 AMOUNT', () => {
  const form = setDueDate(setAmount(formFromTerms(null), 10_000_001, TODAY), '2027-04-30', TODAY);
  assert.equal(formProblem(form, TODAY), 'AMOUNT');
});

test('회차 금액을 0원으로 고치면 INSTALLMENT_ZERO(「1,000만 원까지」 글이 아니라 「1원 이상」 글로)', () => {
  const terms = { amount: 300_000, dueDate: '2027-04-15', installments: scheduleFromDue(300_000, '2027-04-15', 3) };
  let form = formFromTerms(terms);
  form = setInstallmentAmount(form, 1, 0);
  form = setInstallmentAmount(form, 3, 200_000);
  assert.equal(formProblem(form, TODAY), 'INSTALLMENT_ZERO');
  // 한도를 넘는 회차는 그대로 INSTALLMENT_AMOUNT
  const big = setInstallmentAmount(formFromTerms(terms), 1, 10_000_001);
  assert.equal(formProblem(big, TODAY), 'INSTALLMENT_AMOUNT');
});

test('같은 빌릴 돈이나 기한을 다시 정하면 고친 회차 금액을 그대로 두고, 실제로 바꾸거나 초기화하면 다시 나눈다', () => {
  const amounts = (state: ReturnType<typeof formFromTerms>) => state.installments.map((item) => item.amount);
  let form = setDueDate(setAmount(formFromTerms(null), 300_000, TODAY), '2027-04-30', TODAY);
  form = setInstallmentAmount(setInstallmentAmount(form, 1, 50_000), 3, 150_000);
  assert.deepEqual(amounts(setAmount(form, 300_000, TODAY)), [50_000, 100_000, 150_000]);
  assert.deepEqual(amounts(setDueDate(form, '2027-04-30', TODAY)), [50_000, 100_000, 150_000]);
  assert.deepEqual(amounts(setAmount(form, 600_000, TODAY)), [200_000, 200_000, 200_000]);
  assert.deepEqual(amounts(setDueDate(form, '2027-03-31', TODAY)), [100_000, 100_000, 100_000]);
  assert.deepEqual(amounts(resetAmounts(form)), [100_000, 100_000, 100_000]);
});

test('다시 채울 조건: 내가 거둔 제안과 풀린 합의안만. 첫 회차만 지난 조건도 그대로는 보낼 수 없다', () => {
  const terms = { amount: 300_000, dueDate: '2027-04-30', installments: scheduleFromDue(300_000, '2027-04-30', 3) };
  const refill = (status: Offer['status'], proposerRole: Offer['proposerRole']) => refillTerms({ status, proposerRole, terms }, 'BORROWER');
  assert.equal(refill('ACCEPTED', 'BORROWER'), terms);
  assert.equal(refill('ACCEPTED', 'LENDER'), terms);
  assert.equal(refill('WITHDRAWN', 'BORROWER'), terms);
  assert.equal(refill('WITHDRAWN', 'LENDER'), null);
  for (const status of ['PROPOSED', 'REJECTED', 'COUNTERED', 'EXPIRED'] as const) assert.equal(refill(status, 'BORROWER'), null, status);
  assert.equal(refillTerms(null, 'BORROWER'), null);
  assert.equal(formProblem(formFromTerms(terms), '2027-02-27'), null);
  assert.equal(formProblem(formFromTerms(terms), '2027-02-28'), 'PAST_DATE');
});

test('같은 기한을 다시 정해도 그사이 날이 지나 회차가 남은 달보다 많으면 다시 나눈다', () => {
  const form = formFromTerms({ amount: 300_000, dueDate: '2027-04-30', installments: scheduleFromDue(300_000, '2027-04-30', 3) });
  assert.equal(setDueDate(form, '2027-04-30', '2027-03-10').count, 2);
  // 첫 회차 날이 온 날에도 같은 기한을 다시 고르면 보낼 수 있는 조건이 된다
  for (const today of ['2027-02-28', '2027-03-10', '2027-04-29']) {
    assert.equal(formProblem(form, today), 'PAST_DATE', today);
    assert.equal(formProblem(setDueDate(form, '2027-04-30', today), today), null, today);
  }
});
