import assert from 'node:assert/strict';
import { beforeEach, mock, test } from 'node:test';

import { clearTokens, configureSessionStorage, createMemoryStorage, saveTokens } from '../../../lib/session.ts';
import { forgetSignup, readSavedSignup, saveSignup, SIGNUP_TICKET_TTL_MS } from './signupMemory.ts';

const sample = { loginId: 'doyun99', password: 'barobaro1!', token: 'mock-signup-1', startedAt: 1_000 };

beforeEach(() => forgetSignup());

test('가입 요청 메모리: 30분 안이면 이어 가고, 지나면 버린다', () => {
  saveSignup(sample, 1_000);
  assert.equal(readSavedSignup(1_000 + SIGNUP_TICKET_TTL_MS - 1)?.loginId, 'doyun99');
  assert.equal(readSavedSignup(1_000 + SIGNUP_TICKET_TTL_MS), null);
  assert.equal(readSavedSignup(1_000), null);
});

test('가입 요청 메모리: 끝나면 지운다', () => {
  saveSignup(sample, 1_000);
  forgetSignup();
  assert.equal(readSavedSignup(1_000), null);
});

test('가입 요청 메모리: 다시 읽지 않아도 30분이 되면 타이머가 비밀번호와 토큰을 지운다', () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    saveSignup(sample, 1_000);
    mock.timers.tick(SIGNUP_TICKET_TTL_MS - 1);
    assert.equal(readSavedSignup(1_000)?.loginId, 'doyun99');
    mock.timers.tick(1);
    assert.equal(readSavedSignup(1_000), null);
  } finally {
    mock.timers.reset();
  }
});

test('가입 요청 메모리: 로그인하거나 로그아웃하면 지운다', async () => {
  configureSessionStorage(createMemoryStorage());
  saveSignup(sample, 1_000);
  await saveTokens({ accessToken: 'a', refreshToken: 'r', accessTokenExpiresAt: '2027-01-01T00:00:00+09:00', refreshTokenExpiresAt: '2027-01-02T00:00:00+09:00' }, 'ACTIVE');
  assert.equal(readSavedSignup(1_000), null);

  saveSignup(sample, 1_000);
  await clearTokens();
  assert.equal(readSavedSignup(1_000), null);
});
