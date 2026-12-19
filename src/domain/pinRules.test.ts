import assert from 'node:assert/strict';
import { test } from 'node:test';

import { pinProblem } from './pinRules.ts';

test('같은 숫자 3번 이어지면 막는다', () => {
  assert.equal(pinProblem('501117'), 'repeat');
  assert.equal(pinProblem('505117'), null);
});

test('오르거나 내리는 숫자 3개는 막는다', () => {
  assert.equal(pinProblem('912340'), 'sequence');
  assert.equal(pinProblem('598761'), 'sequence');
  assert.equal(pinProblem('890175'), null);
});

test('생년월일의 월일이나 6자리 생년월일은 막는다', () => {
  assert.equal(pinProblem('904125', '1999-04-12'), 'birth');
  assert.equal(pinProblem('990412', '1999-04-12'), 'birth');
  assert.equal(pinProblem('904125', null), null);
  assert.equal(pinProblem('518274', '1999-04-12'), null);
});
