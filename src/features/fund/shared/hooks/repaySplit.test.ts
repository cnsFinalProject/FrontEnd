// 나눠 갚는 모양 글, 주인 진성민(4.4.7)

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { repaySplit } from './repaySplit.ts';

test('같은 금액이면 얼마씩 몇 번, 다르면 금액을 뭉뚱그리지 않는다', () => {
  assert.equal(repaySplit([100_000, 100_000, 100_000]), '10만 원씩 3번');
  assert.equal(repaySplit([33_333, 33_333, 33_334]), '3번에 나눠');
  assert.equal(repaySplit([300_000]), '한 번에');
  assert.equal(repaySplit([]), '');
});
