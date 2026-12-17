import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isPasswordValid, passwordProblem, passwordRuleState } from './passwordRules.ts';

test('규칙 4개를 따로 본다', () => {
  assert.deepEqual(passwordRuleState('abc12345'), { length: true, lower: true, digit: true, special: false });
  assert.deepEqual(passwordRuleState('A!1'), { length: false, lower: false, digit: true, special: true });
  assert.deepEqual(passwordRuleState('가나다라마바사아'), { length: true, lower: false, digit: false, special: false });
});

test('처음 어긋난 규칙 하나를 알려 주고, 다 지키면 null', () => {
  assert.equal(passwordProblem('abc12345'), '특수문자를 하나 넣어 주세요');
  assert.equal(passwordProblem('abc!'), '8자 이상으로 써 주세요');
  assert.equal(passwordProblem('ABCD1234!'), '영문 소문자를 하나 넣어 주세요');
  assert.equal(passwordProblem('abc 1234!'), '빈칸 없이 써 주세요');
  assert.equal(passwordProblem('newpass1!'), null);
  assert.equal(isPasswordValid('newpass1!'), true);
  assert.equal(isPasswordValid('Newpass1!'), true);
  assert.equal(isPasswordValid('abc 1234!'), false);
});
