import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Installment } from '../types/index.ts';
import {
  compareInstallmentLabel,
  isBalanced,
  makeSchedule,
  monthlyDate,
  splitInstallment,
  validDate,
} from './schedule.ts';

test('30만원 3회는 10만원씩, 말일 기준 1/31 → 2/28 → 3/31', () => {
  const schedule = makeSchedule(300_000, '2027-01-31', 3);
  assert.deepEqual(
    schedule.map(({ seq, amount, dueDate }) => [seq, amount, dueDate]),
    [
      [1, 100_000, '2027-01-31'],
      [2, 100_000, '2027-02-28'],
      [3, 100_000, '2027-03-31'],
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

/** 제안 회차(seq)를 변경 일정 줄(label)로. 나누기 테스트의 시작 일정 */
const asItems = (principal: number, first: string, count: number) =>
  makeSchedule(principal, first, count).map(({ seq, dueDate, amount }) => ({ label: String(seq), dueDate, amount }));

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
  const schedule = asItems(300_000, '2027-01-31', 3);
  const split = splitInstallment(schedule, '2', [
    { amount: 70_000, dueDate: '2027-02-05' },
    { amount: 30_000, dueDate: '2027-02-26' },
  ]);
  assert.ok(split);
  assert.deepEqual(
    split.map(({ label, amount }) => [label, amount]),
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
  const schedule = asItems(300_000, '2027-01-31', 3);
  assert.equal(
    splitInstallment(schedule, '2', [
      { amount: 70_000, dueDate: '2027-02-05' },
      { amount: 20_000, dueDate: '2027-02-26' },
    ]),
    null,
  );
  const paid = schedule.map((item) => (item.label === '1' ? { ...item, status: 'PAID' as const } : item));
  assert.equal(
    splitInstallment(paid, '1', [
      { amount: 50_000, dueDate: '2027-01-20' },
      { amount: 50_000, dueDate: '2027-01-31' },
    ]),
    null,
  );
});

test('회차 번호 정렬', () => {
  assert.deepEqual(['3', '2-2', '1', '2-1'].sort(compareInstallmentLabel), ['1', '2-1', '2-2', '3']);
});

test('나눈 회차 2-2를 다시 나누면 2-2-1, 2-2-2 (F-CTR-26)', () => {
  const schedule = asItems(300_000, '2027-01-31', 3);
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
    twice.map(({ label, amount }) => [label, amount]),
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
    ['3', '2-2-2', '2-1', '10', '2-2-1', '2-2', '1'].sort(compareInstallmentLabel),
    ['1', '2-1', '2-2', '2-2-1', '2-2-2', '3', '10'],
  );
});

test('서버 회차를 그대로 넘겨 나눌 수 있고, 대체된 회차는 나누지 않는다', () => {
  const installments: Installment[] = [
    { installmentId: 1, label: '1', dueDate: '2027-01-31', amount: 100_000, status: 'OVERDUE', overdueDays: 3, payable: true },
    { installmentId: 2, label: '2', dueDate: '2027-02-28', amount: 100_000, status: 'SUPERSEDED', overdueDays: 0, payable: false },
  ];
  const split = splitInstallment(installments, '1', [
    { amount: 50_000, dueDate: '2027-02-20' },
    { amount: 50_000, dueDate: '2027-03-05' },
  ]);
  // 조각의 상태는 서버가 다시 정하므로 새 조각은 label, dueDate, amount 뿐이고, 안 바꾼 회차는 받은 줄 그대로다
  assert.equal(split?.[2], installments[1]);
  assert.deepEqual(split?.slice(0, 2), [
    { label: '1-1', dueDate: '2027-02-20', amount: 50_000 },
    { label: '1-2', dueDate: '2027-03-05', amount: 50_000 },
  ]);
  assert.equal(
    splitInstallment(installments, '2', [
      { amount: 50_000, dueDate: '2027-03-10' },
      { amount: 50_000, dueDate: '2027-03-20' },
    ]),
    null,
  );
});

test('나눈 결과로 다시 나눠도 다 갚은 회차와 대체된 회차는 막힌다', () => {
  const schedule = [
    { label: '1', dueDate: '2027-01-31', amount: 100_000, status: 'PAID' as const },
    { label: '2', dueDate: '2027-02-28', amount: 100_000, status: 'OVERDUE' as const },
    { label: '3', dueDate: '2027-03-31', amount: 100_000, status: 'SUPERSEDED' as const },
    { label: '4', dueDate: '2027-04-30', amount: 100_000 },
  ];
  const once = splitInstallment(schedule, '2', [
    { amount: 50_000, dueDate: '2027-02-28' },
    { amount: 50_000, dueDate: '2027-03-15' },
  ]);
  assert.ok(once);
  // 안 바꾼 회차는 상태까지 그대로 남는다
  assert.deepEqual(
    once.map(({ label, status }) => [label, status]),
    [
      ['1', 'PAID'],
      ['2-1', undefined],
      ['2-2', undefined],
      ['3', 'SUPERSEDED'],
      ['4', undefined],
    ],
  );
  const halves = [
    { amount: 50_000, dueDate: '2027-04-10' },
    { amount: 50_000, dueDate: '2027-04-20' },
  ];
  assert.equal(splitInstallment(once, '1', halves), null);
  assert.equal(splitInstallment(once, '3', halves), null);
  // 새 조각과 상태가 없는 회차는 다시 나눌 수 있다
  const again = splitInstallment(once, '2-1', [
    { amount: 20_000, dueDate: '2027-02-28' },
    { amount: 30_000, dueDate: '2027-03-05' },
  ]);
  assert.ok(again);
  assert.deepEqual(
    again.map(({ label }) => label),
    ['1', '2-1-1', '2-1-2', '2-2', '3', '4'],
  );
  assert.ok(splitInstallment(once, '4', halves));
});
