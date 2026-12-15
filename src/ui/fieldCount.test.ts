import assert from 'node:assert/strict';
import { test } from 'node:test';

import { charCount, clampChars, countLabel } from './fieldCount.ts';

test('글자 수는 보이는 글자로 센다', () => {
  assert.equal(charCount('나머지 2만 8천 원은'), 12);
  assert.equal(charCount('😀가'), 2);
  assert.equal(charCount(''), 0);
});

test('「28 / 100」 표시', () => {
  assert.equal(countLabel('a'.repeat(28), 100), '28 / 100');
  assert.equal(countLabel('하린'), '2');
});

test('넘친 글자는 잘라낸다', () => {
  assert.equal(clampChars('가나다라', 3), '가나다');
  assert.equal(clampChars('😀😀😀', 2), '😀😀');
  assert.equal(clampChars('가나', 3), '가나');
  assert.equal(clampChars('가나', undefined), '가나');
});
