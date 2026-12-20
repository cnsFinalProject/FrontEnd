import assert from 'node:assert/strict';
import test from 'node:test';

import { clockNow, elapsedMs } from './elapsedClock.ts';

const MIN = 60_000;

test('두 시계가 같이 가면 그만큼 흐른 것으로 본다', () => {
  assert.equal(elapsedMs({ wall: 1_000, mono: 50 }, { wall: 1_000 + 3 * MIN, mono: 50 + 3 * MIN }), 3 * MIN);
});

test('기기 시계를 뒤로 돌려도 앱 시계로 흐른 시간을 잰다(4분 45초 뒤 시계를 1분 뒤로)', () => {
  const from = { wall: 10 * MIN, mono: 0 };
  const to = { wall: 10 * MIN + 4.75 * MIN - MIN, mono: 4.75 * MIN };
  assert.equal(elapsedMs(from, to), 4.75 * MIN);
});

test('기기가 잠들어 앱 시계가 멈춰도 기기 시계로 흐른 시간을 잰다', () => {
  assert.equal(elapsedMs({ wall: 0, mono: 100 }, { wall: 6 * MIN, mono: 100 + 10_000 }), 6 * MIN);
});

test('기기 시계를 앞으로 돌리면 길게 보고 일찍 끝난 것으로 본다(안전한 쪽)', () => {
  assert.equal(elapsedMs({ wall: 0, mono: 0 }, { wall: 30 * MIN, mono: MIN }), 30 * MIN);
});

test('앱 시계가 없으면 기기 시계만, 거꾸로 가면 끝난 것으로 본다', () => {
  assert.equal(elapsedMs({ wall: 0, mono: null }, { wall: 2 * MIN, mono: null }), 2 * MIN);
  assert.equal(elapsedMs({ wall: 5 * MIN, mono: null }, { wall: 4 * MIN, mono: null }), Number.POSITIVE_INFINITY);
});

test('clockNow 는 넘긴 두 시계를 읽는다', () => {
  assert.deepEqual(clockNow({ wall: () => 7, mono: () => 3 }), { wall: 7, mono: 3 });
  assert.deepEqual(clockNow({ wall: () => 7, mono: null }), { wall: 7, mono: null });
});
