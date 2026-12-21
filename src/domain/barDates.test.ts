import assert from 'node:assert/strict';
import { test } from 'node:test';

import { dateTextWidth, shownBarDates } from './barDates.ts';

type Bar = { key: string; date: string | null };

/** n 칸, 날짜는 dates 에 적은 칸에만 */
function barsWith(count: number, dates: Record<number, string>): Bar[] {
  return Array.from({ length: count }, (_, index) => ({ key: String(index + 1), date: dates[index + 1] ?? null }));
}

const keys = (set: Set<string>) => [...set].sort((a, b) => Number(a) - Number(b));

test('날짜 폭 어림은 웹에서 잰 Noto Sans KR Bold 폭보다 조금 크다', () => {
  // 잰 값: 12 「11/30」 32.98, 「3/1」 18.81, 10 「12/24」 27.48
  assert.ok(dateTextWidth('11/30', 12) >= 32.98 && dateTextWidth('11/30', 12) < 34);
  assert.ok(dateTextWidth('3/1', 12) >= 18.81 && dateTextWidth('3/1', 12) < 20);
  assert.ok(dateTextWidth('12/24', 10) >= 27.48 && dateTextWidth('12/24', 10) < 28.5);
});

test('겹치지 않으면 그대로: 6회차(날짜 모두), 8회차(이번 차례와 연체)', () => {
  const six = barsWith(6, { 1: '1/31', 2: '2/28', 3: '3/31', 4: '4/30', 5: '5/31', 6: '6/30' });
  assert.deepEqual(keys(shownBarDates(six, 47, 4, 12)), ['1', '2', '3', '4', '5', '6']);
  // 8회차 칸 약 35: 「11/30」 33.6 이 칸 안에 든다
  const eight = barsWith(8, { 6: '11/30', 7: '12/31' });
  assert.deepEqual(keys(shownBarDates(eight, 35, 4, 12)), ['6', '7']);
});

test('12회차: 연체 칸 바로 뒤가 이번 차례면 연체 날짜를 감추고 이번 차례 날짜를 남긴다', () => {
  const bars = barsWith(12, { 9: '11/30', 10: '12/31' });
  assert.deepEqual(keys(shownBarDates(bars, 23, 4, 12)), ['10']);
  // 짧은 날짜(「9/30」 26.4)는 다음 칸 시작(27)까지 닿지 않아 둘 다 남는다
  const short = barsWith(12, { 9: '9/30', 10: '10/31' });
  assert.deepEqual(keys(shownBarDates(short, 23, 4, 12)), ['9', '10']);
});

test('12회차: 연체가 연달아 있으면 오른쪽부터 남기고, 남긴 날짜와 겹치는 앞 날짜만 감춘다', () => {
  const bars = barsWith(12, { 10: '10/31', 11: '11/30', 12: '12/31' });
  // 12 를 남기면 11 이 겹쳐 감추고, 10 은 남긴 12 와 겹치지 않아 남는다(가장 최근 연체가 남음)
  assert.deepEqual(keys(shownBarDates(bars, 23, 4, 12)), ['10', '12']);
});

test('홈 카드(날짜 10): 칸 21.9 에 「12/24」 28 이면 바로 앞 칸 날짜를 감춘다', () => {
  const bars = barsWith(12, { 5: '5/24', 6: '6/24', 7: '7/24' });
  // 「5/24」 등 4글자 22 는 칸 간격 25.9 안이라 모두 남는다
  assert.deepEqual(keys(shownBarDates(bars, 21.9, 4, 10)), ['5', '6', '7']);
  const wide = barsWith(12, { 10: '11/24', 11: '12/24' });
  assert.deepEqual(keys(shownBarDates(wide, 21.9, 4, 10)), ['11']);
});

test('실제로 겹칠 때만 감춘다. 날짜 없는 칸은 넣지 않는다', () => {
  // 「11/30」 12 = 33.6. 칸 + 사이가 33.65 면 겹치지 않아 남기고, 33.5 면 0.1 겹쳐 앞 날짜를 감춘다
  const bars = barsWith(3, { 1: '11/30', 2: '12/31' });
  assert.deepEqual(keys(shownBarDates(bars, 29.65, 4, 12)), ['1', '2']);
  assert.deepEqual(keys(shownBarDates(bars, 29.5, 4, 12)), ['2']);
  assert.deepEqual(keys(shownBarDates(barsWith(4, {}), 20, 4, 12)), []);
});

test('휴대폰 글자 크기를 키우면(fontScale) 커진 폭으로 겹침을 본다. 배율 1 은 그대로', () => {
  // 8회차 칸 35: 「11/30」 12 는 33.6 이라 겹치지 않지만, 1.3 배(43.7)면 다음 칸 시작(39)을 넘는다
  const eight = barsWith(8, { 6: '11/30', 7: '12/31' });
  assert.deepEqual(keys(shownBarDates(eight, 35, 4, 12, 1)), ['6', '7']);
  assert.deepEqual(keys(shownBarDates(eight, 35, 4, 12)), ['6', '7']);
  assert.deepEqual(keys(shownBarDates(eight, 35, 4, 12, 1.3)), ['7']);
  // 6회차(칸 47, 날짜 모두)는 1.3 배(「1/31」 34.3)여도 칸 간격 51 안이라 그대로
  const six = barsWith(6, { 1: '1/31', 2: '2/28', 3: '3/31', 4: '4/30', 5: '5/31', 6: '6/30' });
  assert.deepEqual(keys(shownBarDates(six, 47, 4, 12, 1.3)), ['1', '2', '3', '4', '5', '6']);
});
