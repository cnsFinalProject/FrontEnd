import assert from 'node:assert/strict';
import { test } from 'node:test';

import { clearTokens, configureSessionStorage, createMemoryStorage, getAccessToken, hasSession, saveTokens, SESSION_KEYS, sessionGeneration } from '../../../lib/session.ts';
import { endRegisterSession } from './registerSession.ts';

const mine = { accessToken: 'mine', refreshToken: 'mine-r', accessTokenExpiresAt: '2027-01-01T00:00:00+09:00', refreshTokenExpiresAt: '2027-01-02T00:00:00+09:00' };
const other = { ...mine, accessToken: 'other', refreshToken: 'other-r' };

test('계좌 등록 401: 보낸 세션이면 토큰을 지우고 로그인으로(캐시도 지움)', async () => {
  configureSessionStorage(createMemoryStorage());
  await saveTokens(mine, 'ACTIVE');
  assert.equal(await endRegisterSession(sessionGeneration()), 'login');
  assert.equal(await hasSession(), false);
});

test('계좌 등록 401: 그사이 다른 계정으로 로그인했으면 그 계정의 화면과 토큰은 그대로(PR #39 코드레빗)', async () => {
  configureSessionStorage(createMemoryStorage());
  await saveTokens(mine, 'ACTIVE');
  const sentIn = sessionGeneration();
  await saveTokens(other, 'ACTIVE');
  assert.equal(await endRegisterSession(sentIn), 'stay');
  assert.equal(await getAccessToken(), 'other');
});

test('계좌 등록 401: 그사이 로그아웃했으면 이미 로그인 화면이라 그대로', async () => {
  configureSessionStorage(createMemoryStorage());
  await saveTokens(mine, 'ACTIVE');
  const sentIn = sessionGeneration();
  await clearTokens();
  assert.equal(await endRegisterSession(sentIn), 'stay');
});

test('계좌 등록 401: 번호 확인 뒤 지우기 전에 다른 계정 로그인이 끼어도 그 토큰은 지우지 않는다', async () => {
  configureSessionStorage(createMemoryStorage());
  await saveTokens(mine, 'ACTIVE');
  const sentIn = sessionGeneration();
  // 로그인 저장이 먼저 줄을 서고, 등록 401 처리가 그 뒤에 온다
  const login = saveTokens(other, 'ACTIVE');
  assert.equal(await endRegisterSession(sentIn), 'stay');
  await login;
  assert.equal(await getAccessToken(), 'other');
});

test('계좌 등록 401: 기기 저장소에서 못 지워도 보낸 세션이면 로그인으로만(메모리 토큰은 남음)', async () => {
  const inner = createMemoryStorage();
  configureSessionStorage({
    ...inner,
    remove: async (key) => {
      if (key === SESSION_KEYS.tokens) throw new Error('locked');
      await inner.remove(key);
    },
  });
  await saveTokens(mine, 'ACTIVE');
  assert.equal(await endRegisterSession(sessionGeneration()), 'loginOnly');
  assert.equal(await getAccessToken(), 'mine');
});
