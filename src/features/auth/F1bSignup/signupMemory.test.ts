import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { forgetSignup, readSavedSignup, saveSignup, SIGNUP_TICKET_TTL_MS } from './signupMemory.ts';

beforeEach(() => forgetSignup());

test('가입 요청 메모리: 30분 안이면 이어 가고, 지나면 버린다', () => {
  saveSignup({ loginId: 'doyun99', password: 'barobaro1!', token: 'mock-signup-1', startedAt: 1_000 });
  assert.equal(readSavedSignup(1_000 + SIGNUP_TICKET_TTL_MS - 1)?.loginId, 'doyun99');
  assert.equal(readSavedSignup(1_000 + SIGNUP_TICKET_TTL_MS), null);
  assert.equal(readSavedSignup(1_000), null);
});

test('가입 요청 메모리: 끝나면 지운다', () => {
  saveSignup({ loginId: 'doyun99', password: 'barobaro1!', token: 'mock-signup-1', startedAt: 1_000 });
  forgetSignup();
  assert.equal(readSavedSignup(1_000), null);
});
