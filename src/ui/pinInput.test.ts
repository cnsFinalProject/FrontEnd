// 숫자는 모두 지어낸 값이다(실제 PIN 아님)
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { EMPTY_PIN, PIN_DIGITS, PIN_LENGTH, makeRandomIndex, nextPin, shuffleDigits, type PinState } from './pinInput.ts';

function pressAll(keys: string[], start: PinState = EMPTY_PIN) {
  let state = start;
  const completes: string[] = [];
  for (const digit of keys) {
    const result = nextPin(state, { type: 'press', digit });
    state = result.state;
    if (result.complete !== undefined) completes.push(result.complete);
  }
  return { state, completes };
}

test('숫자를 넣으면 점이 하나씩 찬다', () => {
  const { state, completes } = pressAll(['1', '2', '3']);
  assert.deepEqual(state, { digits: '123', filled: 3, done: false });
  assert.deepEqual(completes, []);
});

test('6자리가 차면 그 한 번만 넘기고, 들고 있던 숫자는 비운다', () => {
  const { state, completes } = pressAll(['1', '2', '3', '4', '5', '6']);
  assert.deepEqual(completes, ['123456']);
  assert.deepEqual(state, { digits: '', filled: PIN_LENGTH, done: true });
});

test('넘긴 뒤에는 clear 전까지 누르기와 지우기를 받지 않는다', () => {
  const full = pressAll(['1', '2', '3', '4', '5', '6']).state;
  const again = pressAll(['7', '8'], full);
  assert.deepEqual(again.completes, []);
  assert.equal(again.state, full);
  assert.equal(nextPin(full, { type: 'erase' }).state, full);
});

test('clear 하면 처음부터 다시 받고, 다시 6자리가 차면 또 한 번 넘긴다', () => {
  const full = pressAll(['1', '2', '3', '4', '5', '6']).state;
  const cleared = nextPin(full, { type: 'clear' }).state;
  assert.deepEqual(cleared, EMPTY_PIN);
  assert.deepEqual(pressAll(['6', '5', '4', '3', '2', '1'], cleared).completes, ['654321']);
});

test('지우기는 마지막 숫자 하나만, 비어 있으면 그대로', () => {
  const some = pressAll(['1', '2']).state;
  assert.deepEqual(nextPin(some, { type: 'erase' }).state, { digits: '1', filled: 1, done: false });
  assert.equal(nextPin(EMPTY_PIN, { type: 'erase' }).state, EMPTY_PIN);
});

test('숫자 한 글자가 아니면 무시한다', () => {
  for (const digit of ['', 'a', '12', ' ', '١']) {
    assert.equal(nextPin(EMPTY_PIN, { type: 'press', digit }).state, EMPTY_PIN, JSON.stringify(digit));
  }
});

test('자리 수를 바꿔도 그 자리 수에서 넘긴다', () => {
  let state = EMPTY_PIN;
  const first = nextPin(state, { type: 'press', digit: '1' }, 2);
  state = first.state;
  const second = nextPin(state, { type: 'press', digit: '2' }, 2);
  assert.equal(first.complete, undefined);
  assert.equal(second.complete, '12');
});

test('섞은 숫자판은 0~9 가 한 번씩 다 있다', () => {
  for (let round = 0; round < 50; round += 1) {
    const digits = shuffleDigits();
    assert.equal(digits.length, 10);
    assert.deepEqual([...digits].sort(), [...PIN_DIGITS].sort());
  }
});

test('섞기는 받은 수 뽑기로 자리를 바꾼다(늘 0 이면 정해진 순서)', () => {
  assert.deepEqual(shuffleDigits(() => 0), ['2', '3', '4', '5', '6', '7', '8', '9', '0', '1']);
  assert.deepEqual(shuffleDigits((max) => max - 1), [...PIN_DIGITS]);
});

test('crypto 로 뽑을 때 범위 안 값만 내고, 쏠리는 끝 구간은 버리고 다시 뽑는다', () => {
  const values = [2 ** 32 - 1, 7];
  let calls = 0;
  const randomIndex = makeRandomIndex((buffer) => {
    buffer[0] = values[calls] ?? 0;
    calls += 1;
  });
  // 2^32 은 10 으로 나눠떨어지지 않아 맨 끝 값은 버린다
  assert.equal(randomIndex(10), 7);
  assert.equal(calls, 2);
});

test('crypto 가 없으면 Math.random 으로 범위 안 값을 낸다', () => {
  const randomIndex = makeRandomIndex(null);
  for (let round = 0; round < 100; round += 1) {
    const value = randomIndex(10);
    assert.ok(Number.isInteger(value) && value >= 0 && value < 10, String(value));
  }
});
