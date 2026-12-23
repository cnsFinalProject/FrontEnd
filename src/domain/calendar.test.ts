import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { CalendarItem, MeCalendar } from '../types/index.ts';
import { dayDirections, dayLabelOf, dayTitle, defaultDay, itemLine, monthLines, monthParam, noPromiseLine, overdueNote, promiseDays, selectedDay } from './calendar.ts';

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
  assert.equal(dayLabelOf('2026-12-06', false, ['RECEIVE']), '12월 6일 일요일, 받는 약속 있음');
  assert.equal(dayLabelOf('2026-12-17', false, ['REPAY']), '12월 17일 목요일, 갚는 약속 있음');
  assert.equal(dayLabelOf('2026-12-17', true, ['RECEIVE', 'REPAY']), '12월 17일 목요일, 오늘, 받는 약속, 갚는 약속 있음');
  assert.equal(dayLabelOf('2027-03-01', true, []), '3월 1일 월요일, 오늘, 약속 없음');
  assert.equal(dayLabelOf('2027-03-01', true), '3월 1일 월요일, 오늘');
});

test('그날 약속의 방향: 하나씩만, 받을 것 먼저. 약속이 없으면 빈 목록', () => {
  const day = (...directions: CalendarItem['direction'][]) => ({ date: '2026-12-06', items: directions.map((direction) => item({ direction })) });
  assert.deepEqual(dayDirections(day('RECEIVE', 'RECEIVE')), ['RECEIVE']);
  assert.deepEqual(dayDirections(day('REPAY')), ['REPAY']);
  assert.deepEqual(dayDirections(day('REPAY', 'RECEIVE', 'REPAY')), ['RECEIVE', 'REPAY']);
  assert.deepEqual(dayDirections({ date: '2026-12-06', items: [item({ status: 'PAID' })] }), ['RECEIVE'], '다 낸 회차만 있어도 점은 남는다');
  assert.deepEqual(dayDirections(undefined), []);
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

test('서버가 모르는 값이나 빈 칸을 보내도 죽지 않는다: 모르는 방향은 거르고, 그래서 빈 날은 점도 없다', () => {
  const broken = (value: unknown) => value as MeCalendar;
  assert.deepEqual(promiseDays(broken({}), DEC), []);
  assert.deepEqual(promiseDays(broken({ days: null }), DEC), []);
  const days = promiseDays(
    broken({
      days: [
        { date: '2026-12-06', items: [item(), { ...item(), direction: 'GIFT' }, null] },
        { date: '2026-12-10', items: [{ ...item(), direction: 'GIFT' }, { ...item(), direction: undefined }] },
        { date: '2026-12-17', items: null },
        { items: [item()] },
        { date: '2026-12-24', items: [{ ...item(), label: null, peerName: null }] },
      ],
    }),
    DEC,
  );
  assert.deepEqual(
    days.map(({ date, items }) => [date, items.length]),
    [
      ['2026-12-06', 1],
      ['2026-12-24', 1],
    ],
  );
  const [empty] = days[1].items;
  assert.equal(empty.peerName, '상대');
  assert.equal(itemLine(empty, false), '3만원 받을 날');
});

test('모르는 상태는 아직 안 낸 회차처럼, 밀린 회차의 빈 칸은 빼고 쓴다', () => {
  const strange = item({ status: 'HELD' as CalendarItem['status'] });
  assert.equal(itemLine(strange, false), '3회차 3만원 받을 날');
  const late = { installmentId: 9, label: '2', dueDate: '2026-11-18', amount: 30_000 };
  assert.equal(overdueNote({ ...strange, overdue: [{ ...late, label: '' }] })?.label, '11월 18일에 못 받은 3만원도 같이 받아요');
  assert.equal(overdueNote({ ...strange, overdue: [{ ...late, dueDate: '' }] }), null);
});

test('누른 날은 보고 있는 달의 날짜일 때만 쓴다', () => {
  const days = dates('2026-12-06', '2026-12-17');
  assert.equal(selectedDay('2026-12-10', days, DEC, '2026-12-01'), '2026-12-10');
  assert.equal(selectedDay('2026-12-10', null, DEC, '2026-12-01'), '2026-12-10');
  assert.equal(selectedDay('2026-11-30', days, DEC, '2026-12-01'), '2026-12-06');
  assert.equal(selectedDay('2026-11-30', null, DEC, '2026-12-01'), null);
  assert.equal(selectedDay(null, days, DEC, '2026-12-01'), '2026-12-06');
});
