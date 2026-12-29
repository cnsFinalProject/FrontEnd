// 7o 회차 직접 고치기의 셈. 주인 진성민(4.6.13)

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { ScheduleItem } from '../types/index.ts';
import { addRow, arrange, canAddRow, dateRange, directFromPlan, directGap, directNote, directProblem, directRows, directSchedule, directType, removeRow, type DirectRow } from './directEdit.ts';

const item = (label: string, dueDate: string, amount: number): ScheduleItem => ({ label, dueDate, amount });
const OPEN = [item('2', '2027-02-28', 100_000), item('3', '2027-03-31', 100_000)];
const TODAY = '2027-02-10';
const TOTAL = 200_000;
const start = () => directRows(OPEN, OPEN)!;
const set = (rows: DirectRow[], key: string, patch: Partial<DirectRow>) => rows.map((row) => (row.key === key ? { ...row, ...patch } : row));
const added = (dueDate: string | null, amount: number, rows = start()) => set(addRow(rows), 'new-1', { dueDate, amount });
const labels = (rows: DirectRow[], open = OPEN) => arrange(open, rows).map(({ sendLabel }) => sendLabel);
const problem = (rows: DirectRow[], today = TODAY, open = OPEN) => directProblem(open, rows, TOTAL, today)?.kind ?? null;

test('7a 에서 고치던 안을 가져오면 첫 조각이 원래 회차이고 나머지가 더한 회차다', () => {
  const rows = directRows(OPEN, [item('2-1', '2027-02-28', 72_000), item('2-2', '2027-03-05', 28_000), OPEN[1]])!;
  assert.deepEqual(rows.map(({ label }) => label), ['2', null, '3']);
  assert.deepEqual(labels(rows), ['2-1', '2-2', '3']);
  assert.equal(problem(rows), null);
  assert.equal(directType(rows), 'SPLIT');
  // 원래 회차가 빠진 일정은 표로 만들지 않는다
  assert.equal(directRows(OPEN, [OPEN[0]]), null);
  assert.equal(directRows(OPEN, [...OPEN, item('4', '2027-04-30', 1)]), null);
  assert.equal(directFromPlan([OPEN[1]], { before: OPEN, after: OPEN }), null);
  // 회차 번호는 같아도 그사이 금액이나 날짜가 바뀌었으면 거절된 안을 이어받지 않는다
  assert.equal(directFromPlan([OPEN[0], { ...OPEN[1], dueDate: '2027-04-05' }], { before: OPEN, after: OPEN }), null);
  assert.deepEqual(directFromPlan(OPEN, { before: OPEN, after: OPEN }), start());
});

test('더한 회차는 날짜로 자리와 이름을 정한다', () => {
  assert.deepEqual(labels(added(null, 0)), ['2', '3', null]);
  assert.deepEqual(labels(added('2027-03-05', 1)), ['2-1', '2-2', '3']);
  assert.deepEqual(labels(added('2027-04-05', 1)), ['2', '3-1', '3-2']);
  // 원래 회차를 뒤로 미루고 그 앞에 더함
  assert.deepEqual(labels(added('2027-03-05', 1, set(start(), '2', { dueDate: '2027-03-15' }))), ['2-1', '2-2', '3']);
  assert.deepEqual(labels(added('2027-04-02', 1, set(start(), '3', { dueDate: '2027-04-20' }))), ['2', '3-1', '3-2']);
  // 이미 나눈 회차를 다시 나눔
  const again = [item('2-1', '2027-02-28', 100_000), OPEN[1]];
  assert.deepEqual(labels(added('2027-03-05', 1, directRows(again, again)!), again), ['2-1-1', '2-1-2', '3']);
});

test('보낼 일정은 안 끝난 회차 전부이고 날짜 순서다', () => {
  const rows = set(added('2027-03-05', 28_000), '2', { amount: 72_000 });
  assert.deepEqual(directSchedule(OPEN, rows), [item('2-1', '2027-02-28', 72_000), item('2-2', '2027-03-05', 28_000), OPEN[1]]);
  assert.equal(directSchedule(OPEN, addRow(start())), null);
  assert.equal(directType(start()), 'POSTPONE');
});

test('막는 까닭: 빈 회차, 지난 날짜, 같은 날, 합계, 금액, 그대로', () => {
  assert.equal(problem(start()), 'SAME');
  assert.equal(problem(addRow(start())), 'FILL');
  assert.equal(problem(added('2027-03-05', 0)), 'FILL');
  assert.equal(problem(set(start(), '2', { dueDate: '2027-03-10' }), '2027-03-11'), 'PAST');
  assert.equal(problem(added('2027-03-31', 10_000)), 'ORDER');
  assert.equal(problem(set(start(), '2', { dueDate: '2027-04-10' })), 'ORDER');
  assert.equal(problem(added('2027-03-05', 10_000)), 'SUM');
  assert.equal(directGap(added('2027-03-05', 10_000), TOTAL), '1만 원 넘어요');
  assert.equal(problem(set(set(start(), '2', { amount: 0 }), '3', { amount: 200_000 })), 'AMOUNT');
  const big = [item('2', '2027-02-28', 10_000_001), OPEN[1]];
  assert.equal(directProblem(big, set(directRows(big, big)!, '3', { dueDate: '2027-04-01' }), 10_100_001, TODAY)?.key, '2');
  assert.equal(problem(set(start(), '2', { dueDate: '2027-03-30' })), null);
  assert.match(directNote({ kind: 'PAST', key: '2' }, '2회차')!.text, /^2회차 날짜가 지났어요/);
  assert.equal(directNote({ kind: 'SUM', key: null }, ''), null);
});

test('날짜는 원래 날짜부터 다음 회차 전날까지', () => {
  assert.deepEqual(dateRange(OPEN, start(), '2', TODAY), { min: '2027-02-28', max: '2027-03-30', blockedBy: null });
  assert.deepEqual(dateRange(OPEN, start(), '3', TODAY), { min: '2027-03-31', blockedBy: null });
  // 앞 회차를 3회차의 원래 날 뒤로 미뤘으면 그다음 날부터
  assert.equal(dateRange(OPEN, set(set(start(), '3', { dueDate: '2027-04-20' }), '2', { dueDate: '2027-04-10' }), '3', TODAY).min, '2027-04-11');
  assert.deepEqual(dateRange(OPEN, addRow(start()), 'new-1', TODAY), { min: '2027-02-28', blockedBy: null });
  assert.deepEqual(dateRange(OPEN, addRow(start()), 'new-1', '2027-03-05'), { min: '2027-03-05', blockedBy: null });
  // 지난 회차는 오늘부터. 다음 회차가 오늘이면 고를 날이 없어 먼저 미뤄야 할 회차를 알린다
  assert.deepEqual(dateRange(OPEN, start(), '2', '2027-03-05'), { min: '2027-03-05', max: '2027-03-30', blockedBy: null });
  assert.equal(dateRange(OPEN, start(), '2', '2027-03-31').blockedBy, '3');
  // 다음 회차도 지났으면 끝으로 치지 않는다
  assert.deepEqual(dateRange(OPEN, start(), '2', '2027-04-05'), { min: '2027-04-05', blockedBy: null });
});

test('더한 회차를 빼면 모자라는 만큼만 나눴던 회차로 돌아간다. 원래 회차는 빼지 않는다', () => {
  const split = set(added('2027-03-05', 28_000), '2', { amount: 72_000 });
  assert.deepEqual(removeRow(OPEN, split, 'new-1', TOTAL), start());
  assert.deepEqual(removeRow(OPEN, added('2027-03-05', 28_000), 'new-1', TOTAL), start());
  assert.deepEqual(removeRow(OPEN, split, '2', TOTAL), split);
  // 날짜를 안 고른 새 회차: 줄어든 회차부터 원래 금액까지만 채운다. 안 줄였으면 그대로
  const lowered = set(set(start(), '2', { amount: 70_000 }), '3', { amount: 80_000 });
  assert.deepEqual(removeRow(OPEN, added(null, 50_000, lowered), 'new-1', TOTAL), start());
  assert.deepEqual(removeRow(OPEN, added(null, 40_000, lowered), 'new-1', TOTAL).map(({ amount }) => amount), [100_000, 90_000]);
  assert.deepEqual(removeRow(OPEN, added(null, 50_000), 'new-1', TOTAL), start());
  const again = set(addRow(set(split, '3', { amount: 60_000 })), 'new-2', { amount: 40_000 });
  assert.deepEqual(removeRow(OPEN, again, 'new-2', TOTAL), split);
  assert.deepEqual(addRow(addRow(start())).map(({ key }) => key), ['2', '3', 'new-1', 'new-2']);
});

test('가져온 안이 36회를 넘으면 더한 회차를 뺄 때까지 막는다. 원래 36회인 일정은 미룰 수 있다', () => {
  const many = (count: number) => Array.from({ length: count }, (_, index) => item(String(index + 1), `${2027 + Math.floor((index + 2) / 12)}-${String(((index + 2) % 12) + 1).padStart(2, '0')}-10`, 10_000));
  const split = (open: ScheduleItem[]) => {
    const last = open[open.length - 1];
    return directRows(open, [...open.slice(0, -1), { ...last, label: `${last.label}-1`, amount: 4_000 }, { ...last, label: `${last.label}-2`, dueDate: '2031-01-01', amount: 6_000 }])!;
  };
  const check = (open: ScheduleItem[], rows: DirectRow[]) => directProblem(open, rows, open.length * 10_000, TODAY)?.kind ?? null;
  const [open, below] = [many(36), many(35)];
  assert.deepEqual([split(below).length, check(below, split(below))], [36, null]);
  const over = split(open);
  assert.deepEqual([over.length, check(open, over)], [37, 'COUNT']);
  assert.match(directNote({ kind: 'COUNT', key: null }, '')!.text, /36회까지예요/);
  assert.equal(check(open, removeRow(open, over, '36-2', 360_000)), 'SAME');
  assert.equal(check(open, set(directRows(open, open)!, '36', { dueDate: '2031-01-01' })), null);
});

test('회차는 36회까지 더한다', () => {
  let rows = start();
  while (rows.length < 35) rows = addRow(rows);
  assert.equal(canAddRow(rows), true);
  assert.equal(canAddRow(addRow(rows)), false);
});
