import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseWon, shownDraft, wonDigits } from './installmentDraft.ts';

test('칸 글은 숫자만 9자리까지, 비었으면 0 원', () => {
  assert.equal(wonDigits('5만 0,000원'), '50000');
  assert.equal(wonDigits('12345678901'), '123456789');
  assert.equal(parseWon('50,000'), 50_000);
  assert.equal(parseWon(''), 0);
});

test('열린 칸은 쓰던 글을 보이고, 밖에서 금액을 바꾸면(초기화) 그 금액을 보인다', () => {
  assert.equal(shownDraft('50000', 50_000), '50000');
  assert.equal(shownDraft('', 0), '');
  assert.equal(shownDraft('50000', 100_000), '100000');
});
