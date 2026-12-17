import assert from 'node:assert/strict';
import { test } from 'node:test';

import { compareMonth, dayLabel, monthOf, monthTitle, monthWeeks, pickableDate, shiftMonth } from './calendarMonth.ts';

test('2027년 4월은 목요일에 시작해 5줄, 앞 4칸은 빈칸', () => {
  const weeks = monthWeeks({ year: 2027, month: 4 });
  assert.equal(weeks.length, 5);
  assert.deepEqual(weeks[0].map((cell) => cell.day), [null, null, null, null, 1, 2, 3]);
  assert.equal(weeks[4].filter((cell) => cell.day !== null).length, 6);
  assert.equal(weeks[4][6].date, null);
});

test('min, max 밖의 날은 고를 수 없다(둘 다 포함)', () => {
  const weeks = monthWeeks({ year: 2026, month: 12 }, '2026-12-18', '2026-12-20').flat();
  const open = weeks.filter((cell) => cell.date && !cell.disabled).map((cell) => cell.date);
  assert.deepEqual(open, ['2026-12-18', '2026-12-19', '2026-12-20']);
});

test('달 넘기기와 비교, 제목', () => {
  assert.deepEqual(shiftMonth({ year: 2026, month: 12 }, 1), { year: 2027, month: 1 });
  assert.deepEqual(shiftMonth({ year: 2027, month: 1 }, -1), { year: 2026, month: 12 });
  assert.ok(compareMonth({ year: 2026, month: 12 }, { year: 2027, month: 1 }) < 0);
  assert.deepEqual(monthOf('2027-04-30'), { year: 2027, month: 4 });
  assert.equal(monthOf('bad'), null);
  assert.equal(monthTitle({ year: 2027, month: 4 }), '2027년 4월');
});

test('윤년 2월은 29일', () => {
  const days = monthWeeks({ year: 2028, month: 2 }).flat().filter((cell) => cell.day !== null);
  assert.equal(days.length, 29);
});

test('처음 고른 날: min~max 밖이면 고르지 않은 상태로 시작(막힌 날을 그대로 넘기지 않음)', () => {
  assert.equal(pickableDate('2026-12-01', '2026-12-18'), null);
  assert.equal(pickableDate('2026-12-18', '2026-12-18'), '2026-12-18');
  assert.equal(pickableDate('2027-05-01', '2026-12-18', '2027-04-30'), null);
  assert.equal(pickableDate('2027-04-30', '2026-12-18', '2027-04-30'), '2027-04-30');
  assert.equal(pickableDate(null, '2026-12-18'), null);
  assert.equal(pickableDate('bad', '2026-12-18'), null);
});

test('읽기 도구 날짜 이름에 해를 넣는다', () => {
  assert.equal(dayLabel({ year: 2027, month: 1 }, 5), '2027년 1월 5일');
});
