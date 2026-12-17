import assert from 'node:assert/strict';
import { test } from 'node:test';

import { compareMonth, monthOf, monthTitle, monthWeeks, shiftMonth } from './calendarMonth.ts';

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
