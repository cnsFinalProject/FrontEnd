import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { CalendarItem, MeCalendar } from '../types/index.ts';
import { dayLabelOf, dayTitle, defaultDay, itemLine, monthLines, monthParam, noPromiseLine, overdueNote, promiseDays } from './calendar.ts';

const item = (over: Partial<CalendarItem> = {}): CalendarItem => ({
  contractId: 1,
  installmentId: 11,
  label: '3',
  direction: 'RECEIVE',
  amount: 30_000,
  status: 'SCHEDULED',
  peerName: '최민재',
  ...over,
});
const calendar = (...days: [string, CalendarItem[]][]): MeCalendar => ({ receiveTotal: 0, repayTotal: 0, days: days.map(([date, items]) => ({ date, items })) });
const DEC = { year: 2026, month: 12 };
const dates = (...list: string[]) => list.map((date) => ({ date, items: [item()] }));

test('month 값은 두 자리 달', () => {
  assert.equal(monthParam({ year: 2027, month: 5 }), '2027-05');
  assert.equal(monthParam(DEC), '2026-12');
});

test('약속 있는 날: 빈 날과 다른 달은 빼고 같은 날은 합쳐 날짜 순서로', () => {
  const days = promiseDays(
    calendar(['2026-12-17', [item({ installmentId: 2 })]], ['2026-12-10', []], ['2026-12-06', [item()]], ['2027-01-01', [item()]], ['2026-12-17', [item({ installmentId: 3 })]], ['이상한 값', [item()]]),
    DEC,
  );
  assert.deepEqual(
    days.map(({ date, items }) => [date, items.length]),
    [
      ['2026-12-06', 1],
      ['2026-12-17', 2],
    ],
  );
});

test('처음 고를 날: 오늘 → 오늘 뒤 첫 날 → 그 달 첫 날', () => {
  const days = dates('2026-12-06', '2026-12-17', '2026-12-24');
  assert.equal(defaultDay(days, DEC, '2026-12-17'), '2026-12-17');
  assert.equal(defaultDay(days, DEC, '2026-12-07'), '2026-12-17');
  assert.equal(defaultDay(days, DEC, '2026-12-25'), '2026-12-06');
  // 다른 달을 보면 오늘과 상관없이 첫 날
  assert.equal(defaultDay(days, DEC, '2026-11-30'), '2026-12-06');
  assert.equal(defaultDay(days, DEC, '2027-03-01'), '2026-12-06');
  assert.equal(defaultDay([], DEC, '2026-12-17'), null);
});

test('말풍선, 그날 제목, 약속 없는 날 글', () => {
  assert.deepEqual(monthLines(DEC, 3), ['12월엔 약속 날이', '3번 있어요']);
  assert.deepEqual(monthLines({ year: 2027, month: 5 }, 0), ['5월엔 약속 날이', '없어요']);
  assert.equal(dayTitle('2026-12-06'), '12월 6일(일)');
  assert.equal(dayTitle('2026-12-17'), '12월 17일(목)');
  assert.equal(noPromiseLine('2026-12-10'), '12월 10일엔 약속이 없어요');
});

test('읽기 도구 날짜 이름', () => {
  assert.equal(dayLabelOf('2026-12-06', false, true), '12월 6일 일요일, 약속 있음');
  assert.equal(dayLabelOf('2027-03-01', true, false), '3월 1일 월요일, 오늘, 약속 없음');
  assert.equal(dayLabelOf('2027-03-01', true), '3월 1일 월요일, 오늘');
});

test('약속 한 줄: 받을, 갚을, 낸 회차, 밀린 회차', () => {
  assert.equal(itemLine(item(), false), '3회차 3만원 받을 날');
  assert.equal(itemLine(item({ direction: 'REPAY', label: '2-1', amount: 28_000 }), false), '2-1회차 2만 8천원 갚을 날');
  assert.equal(itemLine(item({ status: 'PAID' }), false), '3회차 3만원 받았어요');
  assert.equal(itemLine(item({ status: 'PAID', direction: 'REPAY' }), false), '3회차 3만원 갚았어요');
  assert.equal(itemLine(item({ status: 'OVERDUE', label: '2' }), false), '2회차 3만원 받을 날이 지났어요');
  assert.equal(itemLine(item({ status: 'OVERDUE', direction: 'REPAY', label: '2' }), false), '2회차 3만원 갚을 날이 지났어요');
});

test('회차가 하나인 약속은 회차 이름을 뺀다. 나눈 회차는 남긴다', () => {
  assert.equal(itemLine(item({ label: '1', amount: 50_000, direction: 'REPAY' }), true), '5만원 갚을 날');
  assert.equal(itemLine(item({ label: '1-2' }), true), '1-2회차 3만원 받을 날');
});

test('밀린 회차 덧줄: 날짜만 따로, 여러 건이면 줄마다', () => {
  const late = { installmentId: 9, label: '2', dueDate: '2026-11-18', amount: 30_000 };
  assert.deepEqual(overdueNote(item({ overdue: [late] })), {
    lines: [{ key: 9, date: '11/18', rest: '에 못 받은 2회차 3만원도' }],
    tail: '같이 받아요',
    label: '11월 18일에 못 받은 2회차 3만원도 같이 받아요',
  });
  const two = overdueNote(item({ direction: 'REPAY', overdue: [late, { ...late, installmentId: 10, label: '3', dueDate: '2026-12-01' }] }));
  assert.equal(two?.lines.length, 2);
  assert.equal(two?.lines[1].rest, '에 못 갚은 3회차 3만원도');
  assert.equal(two?.tail, '같이 갚아요');
  assert.equal(overdueNote(item()), null);
  assert.equal(overdueNote(item({ overdue: [] })), null);
  assert.equal(overdueNote(item({ status: 'PAID', overdue: [late] })), null);
});
