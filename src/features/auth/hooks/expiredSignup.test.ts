import assert from 'node:assert/strict';
import { test } from 'node:test';

import { clearTokens, configureSessionStorage, createMemoryStorage, getAccessToken, hasSession, saveTokens, SESSION_KEYS, sessionGeneration } from '../../../lib/session.ts';
import { leaveExpiredSignup, placeOfCurrentSession } from './expiredSignup.ts';

const pending = { accessToken: 'pending', refreshToken: 'pending-r', accessTokenExpiresAt: '2027-01-01T00:00:00+09:00', refreshTokenExpiresAt: '2027-01-02T00:00:00+09:00' };
const other = { ...pending, accessToken: 'other', refreshToken: 'other-r' };
const active = async () => ({ status: 'ACTIVE' });
const waiting = async () => ({ status: 'PENDING' });
const offline = async (): Promise<{ status: string }> => {
  throw new Error('offline');
};

test('가입 기한 지남: 같은 세션이면 가입 전용 토큰을 지우고 로그인으로', async () => {
  configureSessionStorage(createMemoryStorage());
  await saveTokens(pending, 'PENDING');
  assert.equal(await leaveExpiredSignup(sessionGeneration(), active), 'login');
  assert.equal(await hasSession(), false);
});

test('가입 기한 지남: 그사이 다른 계정으로 로그인했으면 그 토큰은 두고 홈으로', async () => {
  configureSessionStorage(createMemoryStorage());
  await saveTokens(pending, 'PENDING');
  const sentIn = sessionGeneration();
  await saveTokens(other, 'ACTIVE');
  assert.equal(await leaveExpiredSignup(sentIn, active), 'home');
  assert.equal(await getAccessToken(), 'other');
});

test('가입 기한 지남: 그사이 로그아웃했으면 로그인으로', async () => {
  configureSessionStorage(createMemoryStorage());
  await saveTokens(pending, 'PENDING');
  const sentIn = sessionGeneration();
  await clearTokens();
  assert.equal(await leaveExpiredSignup(sentIn, active), 'login');
});

test('가입 기한 지남: 기기 저장소에서 못 지워도 로그인으로(메모리 토큰은 남음)', async () => {
  const inner = createMemoryStorage();
  configureSessionStorage({
    ...inner,
    remove: async (key) => {
      if (key === SESSION_KEYS.tokens) throw new Error('locked');
      await inner.remove(key);
    },
  });
  await saveTokens(pending, 'PENDING');
  assert.equal(await leaveExpiredSignup(sessionGeneration(), active), 'login');
  assert.equal(await getAccessToken(), 'pending');
});

test('가입 기한 지남: 그사이 로그인한 다른 계정이 가입 대기면 홈이 아니라 그 계정의 F1c 로(PR #37 코드레빗)', async () => {
  configureSessionStorage(createMemoryStorage());
  await saveTokens(pending, 'PENDING');
  const sentIn = sessionGeneration();
  await saveTokens(other, 'ACTIVE');
  assert.equal(await leaveExpiredSignup(sentIn, waiting), 'account');
  assert.equal(await getAccessToken(), 'other');
});

test('지금 세션이 갈 곳: 세션이 없으면 로그인, 가입 대기면 F1c, 그 밖에는 홈, 상태를 못 읽으면 홈', async () => {
  configureSessionStorage(createMemoryStorage());
  assert.equal(await placeOfCurrentSession(active), 'login');
  await saveTokens(other, 'ACTIVE');
  assert.equal(await placeOfCurrentSession(active), 'home');
  assert.equal(await placeOfCurrentSession(waiting), 'account');
  assert.equal(await placeOfCurrentSession(offline), 'home');
});
