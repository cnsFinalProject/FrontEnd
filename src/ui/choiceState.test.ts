import assert from 'node:assert/strict';
import { test } from 'node:test';

import { toggleChoice } from './choiceState.ts';

test('하나만 고르기', () => {
  assert.deepEqual(toggleChoice([], 'DATE'), ['DATE']);
  assert.deepEqual(toggleChoice(['DATE'], 'AMOUNT'), ['AMOUNT']);
  assert.deepEqual(toggleChoice(['DATE'], 'DATE'), []);
  assert.deepEqual(toggleChoice(['DATE'], 'DATE', false, true), ['DATE']);
});

test('여러 개 고르기', () => {
  assert.deepEqual(toggleChoice(['DATE'], 'AMOUNT', true), ['DATE', 'AMOUNT']);
  assert.deepEqual(toggleChoice(['DATE', 'AMOUNT'], 'DATE', true), ['AMOUNT']);
});
