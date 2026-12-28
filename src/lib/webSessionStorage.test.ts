import assert from 'node:assert/strict';
import { test } from 'node:test';

import { configureSessionStorage, getAccessToken, getDeviceId, saveTokens, SESSION_KEYS } from './session.ts';
import { createWebStorage } from './webSessionStorage.ts';

function fakeLocalStorage() {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
}

function securityError() {
  return new Error('The operation is insecure.', { cause: 'SecurityError' });
}

const tokens = {
  accessToken: 'test-access',
  accessTokenExpiresAt: '2027-02-19T10:15:00+09:00',
  refreshToken: 'test-refresh',
  refreshTokenExpiresAt: '2027-03-05T10:00:00+09:00',
};

test('웹: 기기 번호만 localStorage 에 두고 토큰은 메모리에만 둔다', async () => {
  const local = fakeLocalStorage();
  configureSessionStorage(createWebStorage(() => local));
  const id = await getDeviceId();
  await saveTokens(tokens, 'ACTIVE');
  assert.deepEqual([...local.data.keys()], [SESSION_KEYS.deviceId]);
  assert.equal(local.data.get(SESSION_KEYS.deviceId), id);
  assert.equal(await getAccessToken(), 'test-access');
});

test('웹: 브라우저가 저장소를 막아 localStorage 를 읽기만 해도 오류가 나면, 멈추지 않고 메모리로 쓴다', async () => {
  configureSessionStorage(
    createWebStorage(() => {
      throw securityError();
    }),
  );
  const id = await getDeviceId();
  assert.ok(id.length > 0);
  assert.equal(await getDeviceId(), id);
  await saveTokens(tokens, 'ACTIVE');
  assert.equal(await getAccessToken(), 'test-access');
});

test('웹: localStorage 쓰기, 읽기가 실패해도(용량 초과 등) 메모리로 넘어간다', async () => {
  const broken = {
    getItem: () => {
      throw securityError();
    },
    setItem: () => {
      throw securityError();
    },
    removeItem: () => {
      throw securityError();
    },
  };
  const storage = createWebStorage(() => broken);
  await storage.set(SESSION_KEYS.deviceId, 'id-1');
  assert.equal(await storage.get(SESSION_KEYS.deviceId), 'id-1');
  await storage.remove(SESSION_KEYS.deviceId);
  assert.equal(await storage.get(SESSION_KEYS.deviceId), null);
});
