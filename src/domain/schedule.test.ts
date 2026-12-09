import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  compareInstallmentNo,
  isBalanced,
  makeSchedule,
  monthlyDate,
  splitInstallment,
  validDate,
} from './schedule.ts';

test('30만원 3회는 10만원씩, 말일 기준 1/31 → 2/28 → 3/31', () => {
  const schedule = makeSchedule(300_000, '2027-01-31', 3);
  assert.deepEqual(
    schedule.map(({ no, amount, dueDate }) => [no, amount, dueDate]),
    [
      ['1', 100_000, '2027-01-31'],
      ['2', 100_000, '2027-02-28'],
      ['3', 100_000, '2027-03-31'],
    ],
  );
  assert.ok(isBalanced(schedule, 300_000));
});

test('나누어떨어지지 않으면 나머지는 마지막 회차에 더해 합계 = 원금', () => {
  const schedule = makeSchedule(100_000, '2027-01-15', 3);
  assert.deepEqual(
    schedule.map((item) => item.amount),
    [33_333, 33_333, 33_334],
  );
  assert.ok(isBalanced(schedule, 100_000));
});

test('잘못된 조건이면 빈 일정', () => {
  assert.deepEqual(makeSchedule(300_000, '2027-02-30', 3), []);
  assert.deepEqual(makeSchedule(300_000, '2027-01-31', 0), []);
  assert.deepEqual(makeSchedule(300_000, '2027-01-31', 37), []);
  assert.deepEqual(makeSchedule(2, '2027-01-31', 3), []);
});

test('말일이 아닌 날은 그 날짜를 유지하고 없으면 말일', () => {
  assert.equal(monthlyDate('2027-01-30', 1), '2027-02-28');
  assert.equal(monthlyDate('2027-01-30', 2), '2027-03-30');
  assert.equal(validDate('2028-02-29'), true);
  assert.equal(validDate('2027-02-29'), false);
});

test('2회차를 2-1(7만원), 2-2(3만원)로 나눈다', () => {
  const schedule = makeSchedule(300_000, '2027-01-31', 3);
  const split = splitInstallment(schedule, '2', [
    { amount: 70_000, dueDate: '2027-02-05' },
    { amount: 30_000, dueDate: '2027-02-26' },
  ]);
  assert.ok(split);
  assert.deepEqual(
    split.map(({ no, amount }) => [no, amount]),
    [
      ['1', 100_000],
      ['2-1', 70_000],
      ['2-2', 30_000],
      ['3', 100_000],
    ],
  );
  assert.ok(isBalanced(split, 300_000));
});

test('합이 안 맞거나 다 갚은 회차는 나누지 않는다', () => {
  const schedule = makeSchedule(300_000, '2027-01-31', 3);
  assert.equal(
    splitInstallment(schedule, '2', [
      { amount: 70_000, dueDate: '2027-02-05' },
      { amount: 20_000, dueDate: '2027-02-26' },
    ]),
    null,
  );
  const paid = schedule.map((item) => (item.no === '1' ? { ...item, status: 'paid' as const } : item));
  assert.equal(
    splitInstallment(paid, '1', [
      { amount: 50_000, dueDate: '2027-01-20' },
      { amount: 50_000, dueDate: '2027-01-31' },
    ]),
    null,
  );
});

test('회차 번호 정렬', () => {
  assert.deepEqual(['3', '2-2', '1', '2-1'].sort(compareInstallmentNo), ['1', '2-1', '2-2', '3']);
});

test('나눈 회차 2-2를 다시 나누면 2-2-1, 2-2-2 (F-CTR-27)', () => {
  const schedule = makeSchedule(300_000, '2027-01-31', 3);
  const once = splitInstallment(schedule, '2', [
    { amount: 70_000, dueDate: '2027-02-05' },
    { amount: 30_000, dueDate: '2027-02-26' },
  ]);
  assert.ok(once);
  const twice = splitInstallment(once, '2-2', [
    { amount: 10_000, dueDate: '2027-02-26' },
    { amount: 20_000, dueDate: '2027-03-12' },
  ]);
  assert.ok(twice);
  assert.deepEqual(
    twice.map(({ no, amount }) => [no, amount]),
    [
      ['1', 100_000],
      ['2-1', 70_000],
      ['2-2-1', 10_000],
      ['2-2-2', 20_000],
      ['3', 100_000],
    ],
  );
  assert.ok(isBalanced(twice, 300_000));
});

test('다시 나눈 번호도 깊이와 상관없이 정렬', () => {
  assert.deepEqual(
    ['3', '2-2-2', '2-1', '10', '2-2-1', '2-2', '1'].sort(compareInstallmentNo),
    ['1', '2-1', '2-2', '2-2-1', '2-2-2', '3', '10'],
  );
});

test('연체 회차를 나누면 조각도 연체', () => {
  const schedule = makeSchedule(300_000, '2027-01-31', 3).map((item) =>
    item.no === '1' ? { ...item, status: 'overdue' as const } : item,
  );
  const split = splitInstallment(schedule, '1', [
    { amount: 50_000, dueDate: '2027-02-20' },
    { amount: 50_000, dueDate: '2027-03-05' },
  ]);
  assert.ok(split);
  assert.deepEqual(
    split.slice(0, 2).map(({ no, status }) => [no, status]),
    [
      ['1-1', 'overdue'],
      ['1-2', 'overdue'],
    ],
  );
});
