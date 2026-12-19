import assert from 'node:assert/strict';
import { test } from 'node:test';

// 홈은 user.ts 를 auth.ts 보다 먼저 읽는다. 그 순서로 읽어도 멈추지 않는지(PR #37 코드레빗, 목업끼리 서로 읽기)
// node --test 는 파일마다 따로 돌아서 이 파일의 첫 import 가 처음 읽기다
import { doyunMe } from './user.ts';
import { MOCK_LOGIN } from './auth.ts';

test('목업 user.ts 를 먼저 읽어도 auth.ts 가 박도윤 아이디를 읽는다', () => {
  assert.equal(MOCK_LOGIN.loginId, doyunMe.loginId);
});
