import assert from 'node:assert/strict';
import { test } from 'node:test';

import { scheduleFromDue } from '../../../../domain/schedule.ts';
import type { OfferTerms } from '../../../../types/index.ts';
import { changedLines, hasChanges, termsChanges } from './termsDiff.ts';

const even = (amount = 300_000, due = '2027-04-30', count = 3): OfferTerms => ({ amount, dueDate: due, installments: scheduleFromDue(amount, due, count) });
const withAmounts = (terms: OfferTerms, amounts: number[]): OfferTerms => ({
  ...terms,
  installments: terms.installments.map((item, i) => ({ ...item, amount: amounts[i] })),
});
const lines = (previous: OfferTerms | null, next: OfferTerms) => [...changedLines(previous, next)];

test('회차별 금액만 바뀐 역제안: 위 칸에는 바뀐 것이 없어도 그 회차 줄에 이전 금액을 보인다', () => {
  const next = withAmounts(even(), [50_000, 100_000, 150_000]);
  assert.equal(hasChanges(termsChanges(even(), next)), false);
  assert.deepEqual(lines(even(), next), [
    [1, { amount: 100_000 }],
    [3, { amount: 100_000 }],
  ]);
});

test('중간 회차 날짜만 바뀐 역제안: 그 회차 줄에 이전 날짜', () => {
  const next = { ...even(), installments: even().installments.map((item) => (item.seq === 2 ? { ...item, dueDate: '2027-03-15' } : item)) };
  assert.deepEqual(lines(even(), next), [[2, { dueDate: '2027-03-31' }]]);
});

test('기한이나 빌릴 돈이 바뀌어 회차가 같이 달라진 것은 위 칸이 알리므로 줄에는 표시하지 않는다(피그마 F3a s3)', () => {
  assert.deepEqual(lines(even(), even(300_000, '2027-03-31')), []);
  assert.deepEqual(lines(even(), even(600_000)), []);
  // 원 단위 나머지가 마지막 회차에 붙어도 똑같이 나눈 것
  assert.deepEqual(lines(even(), even(100_000)), []);
  // 빌릴 돈도 바꾸고 회차 금액도 직접 고쳤으면 표시
  assert.equal(lines(even(), withAmounts(even(600_000), [100_000, 200_000, 300_000])).length, 2);
  // 기한을 바꾸면서 금액도 고침: 금액만
  assert.deepEqual(lines(even(), withAmounts(even(300_000, '2027-03-31'), [50_000, 100_000, 150_000])), [
    [1, { amount: 100_000 }],
    [3, { amount: 100_000 }],
  ]);
});

test('직전 제안이 없거나 회차 수가 바뀌면 줄에는 표시하지 않는다', () => {
  assert.deepEqual(lines(null, even()), []);
  assert.deepEqual(lines(even(), even(300_000, '2027-04-30', 2)), []);
});
