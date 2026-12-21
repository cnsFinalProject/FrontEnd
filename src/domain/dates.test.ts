import assert from 'node:assert/strict';
import { test } from 'node:test';

import { daysBetween, dotDateOf, dotDateTimeOf, kstDateOf, longDate, shortDate, shortDateTimeOf, shortDateWithDay } from './dates.ts';

test('한국 날짜: UTC 15시는 한국 다음 날 0시', () => {
  assert.equal(kstDateOf(Date.parse('2027-02-18T14:59:59Z')), '2027-02-18');
  assert.equal(kstDateOf(Date.parse('2027-02-18T15:00:00Z')), '2027-02-19');
});

test('짧은 날짜와 긴 날짜: 앞자리 0 없이, 잘못된 날은 빈 글', () => {
  assert.equal(shortDate('2027-02-07'), '2/7');
  assert.equal(shortDate('2026-12-24'), '12/24');
  assert.equal(longDate('2027-03-08'), '3월 8일');
  assert.equal(shortDate('2027-02-30'), '');
  assert.equal(longDate('2027-2-7'), '');
});

test('남은 날: 2027-02-19 → 3/8 은 17일(2월 28일까지), 지난 날은 음수', () => {
  assert.equal(daysBetween('2027-02-19', '2027-03-08'), 17);
  assert.equal(daysBetween('2027-02-19', '2027-02-19'), 0);
  assert.equal(daysBetween('2027-02-19', '2027-02-07'), -12);
  assert.ok(Number.isNaN(daysBetween('2027-02-19', '')));
});

test('점 날짜: 한국 날짜로, 잘못된 값은 빈 글', () => {
  assert.equal(dotDateOf('2026-10-02T14:20:00+09:00'), '2026.10.02');
  assert.equal(dotDateOf('2026-12-09T16:00:00Z'), '2026.12.10');
  assert.equal(dotDateOf('nope'), '');
});

test('요일 붙인 짧은 날짜: 2027-02-28 은 일요일, 잘못된 날은 빈 글', () => {
  assert.equal(shortDateWithDay('2027-02-28'), '2/28(일)');
  assert.equal(shortDateWithDay('2027-03-05'), '3/5(금)');
  assert.equal(shortDateWithDay('2027-03-31'), '3/31(수)');
  assert.equal(shortDateWithDay('2027-02-30'), '');
});

test('한국 시각 글: UTC 05:07 은 한국 14:07, 자정을 넘기면 다음 날', () => {
  assert.equal(dotDateTimeOf('2027-01-31T05:07:22Z'), '2027.01.31 14:07');
  assert.equal(dotDateTimeOf('2027-02-28T11:05:00Z'), '2027.02.28 20:05');
  assert.equal(dotDateTimeOf('2027-02-28T15:10:00Z'), '2027.03.01 00:10');
  assert.equal(dotDateTimeOf('잘못된 값'), '');
  assert.equal(shortDateTimeOf('2027-03-02T05:00:00Z'), '3/2 14:00');
  assert.equal(shortDateTimeOf(''), '');
});
