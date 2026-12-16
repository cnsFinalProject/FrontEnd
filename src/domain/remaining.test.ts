import assert from 'node:assert/strict';
import { test } from 'node:test';

import { formatClock, formatDeadline, formatRemaining, formatTimeOfDay, parseDeadline, remainingMs, toTime } from './remaining.ts';

const H = 3_600_000;
const M = 60_000;

test('남은 시간 글', () => {
  assert.equal(formatRemaining(23 * H + 55 * M + 30_000), '23시간 55분');
  assert.equal(formatRemaining(11 * H + 4 * M), '11시간 4분');
  assert.equal(formatRemaining(3 * H), '3시간');
  assert.equal(formatRemaining(5 * M + 59_000), '5분');
  assert.equal(formatRemaining(59_000), '1분 미만');
  assert.equal(formatRemaining(0), '0분');
  assert.equal(formatRemaining(26 * H + 10 * M), '1일 2시간');
  assert.equal(formatRemaining(48 * H), '2일');
});

test('QR 짧은 남은 시간', () => {
  assert.equal(formatClock(179_999), '2:59');
  assert.equal(formatClock(180_000), '3:00');
  assert.equal(formatClock(5_000), '0:05');
  assert.equal(formatClock(-1), '0:00');
  assert.equal(formatClock(H + 2 * M + 3_000), '1:02:03');
});

test('남은 밀리초는 지나면 0, 잘못된 기한은 막는다', () => {
  const now = Date.parse('2027-02-10T11:14:00Z');
  assert.equal(remainingMs('2027-02-11T11:14:00Z', now), 24 * H);
  assert.equal(remainingMs('2027-02-10T11:00:00Z', now), 0);
  assert.throws(() => remainingMs('어제', now), RangeError);
});

test('잘못된 기한은 던지지 않고 null', () => {
  assert.equal(parseDeadline('2027-02-11T11:14:00Z'), Date.parse('2027-02-11T11:14:00Z'));
  assert.equal(parseDeadline('어제'), null);
  assert.equal(parseDeadline(''), null);
  assert.equal(parseDeadline(null), null);
  assert.equal(parseDeadline(undefined), null);
});

test('달력에 없는 날짜는 잘못된 값', () => {
  assert.equal(parseDeadline('2027-02-30T11:14:00Z'), null);
  assert.equal(parseDeadline('2027-04-31T00:00:00Z'), null);
  assert.ok(Number.isNaN(toTime('2027-02-29T00:00:00Z')));
  assert.throws(() => formatDeadline('2027-02-30T11:14:00Z'), RangeError);
  assert.throws(() => remainingMs('2027-02-30T11:14:00Z', 0), RangeError);
  assert.equal(formatDeadline('2027-02-28T11:14:00Z'), '2월 28일 20:14');
  assert.equal(parseDeadline('2028-02-29T00:00:00Z'), Date.parse('2028-02-29T00:00:00Z'));
  assert.equal(toTime(Date.parse('2027-02-28T00:00:00Z')), Date.parse('2027-02-28T00:00:00Z'));
});

test('기한 연말 경계', () => {
  assert.equal(formatDeadline('2026-12-31T15:00:00Z'), '1월 1일 00:00');
  assert.equal(formatDeadline('2026-12-31T14:59:00Z'), '12월 31일 23:59');
});

test('기한은 한국 시간으로', () => {
  assert.equal(formatDeadline('2027-02-11T11:14:00Z'), '2월 11일 20:14');
  assert.equal(formatDeadline('2027-02-11T20:14:00+09:00'), '2월 11일 20:14');
  assert.equal(formatDeadline('2027-01-31T15:05:00Z'), '2월 1일 00:05');
});

test('시각만 「18:40」(한국 시간), 자정 앞뒤와 잘못된 값', () => {
  assert.equal(formatTimeOfDay('2027-02-19T09:40:00Z'), '18:40');
  assert.equal(formatTimeOfDay('2027-02-19T14:59:00Z'), '23:59');
  assert.equal(formatTimeOfDay('2027-02-19T15:00:00Z'), '00:00');
  assert.equal(formatTimeOfDay('2027-02-19T15:05:00+09:00'), '15:05');
  assert.equal(formatTimeOfDay(null), null);
  assert.equal(formatTimeOfDay(''), null);
  assert.equal(formatTimeOfDay('2027-02-30T09:40:00Z'), null);
  assert.equal(formatTimeOfDay('아무 글'), null);
});
