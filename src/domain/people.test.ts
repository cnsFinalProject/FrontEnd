import assert from 'node:assert/strict';
import { test } from 'node:test';

import { callName } from './people.ts';

test('부름말: 세 글자 실명은 성을 뺀다', () => {
  assert.equal(callName('이하린'), '하린');
  assert.equal(callName('박도윤'), '도윤');
  assert.equal(callName(' 이하린 '), '하린');
});

test('부름말: 두 글자 이름, 가린 이름, 한글이 아닌 이름, 빈 값은 그대로', () => {
  assert.equal(callName('이준'), '이준');
  assert.equal(callName('이하*'), '이하*');
  assert.equal(callName('Alex Kim'), 'Alex Kim');
  assert.equal(callName(''), '');
});
