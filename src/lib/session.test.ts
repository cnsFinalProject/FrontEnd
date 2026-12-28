import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import type { TokenPair } from '../types/index.ts';
import {
  clearTokens,
  clearTokensIf,
  configureSessionStorage,
  createDeviceId,
  createMemoryStorage,
  currentLogin,
  getAccessToken,
  getDeviceId,
  hasSession,
  loginKindNow,
  parseTokens,
  readLoginKind,
  renewTokensIf,
  saveTokens,
  saveTokensIf,
  SESSION_KEYS,
  sessionGeneration,
  type SessionStorage,
} from './session.ts';

const tokens: TokenPair = {
  accessToken: 'test-access',
  accessTokenExpiresAt: '2027-02-19T10:15:00+09:00',
  refreshToken: 'test-refresh',
  refreshTokenExpiresAt: '2027-03-05T10:00:00+09:00',
};

let storage: SessionStorage;

beforeEach(() => {
  storage = createMemoryStorage();
  configureSessionStorage(storage);
});

test('기기 번호: UUID v4 모양이고 만들 때마다 다르다', () => {
  const pattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
  const a = createDeviceId();
  const b = createDeviceId();
  assert.match(a, pattern);
  assert.notEqual(a, b);
});

test('기기 번호: 처음 한 번 만들어 저장하고, 다시 켜도(저장소를 다시 읽어도) 같은 값', async () => {
  const first = await getDeviceId();
  assert.equal(await getDeviceId(), first);
  assert.equal(await storage.get(SESSION_KEYS.deviceId), first);
  configureSessionStorage(storage);
  assert.equal(await getDeviceId(), first);
});

test('기기 번호: 동시에 여러 요청이 물어도 하나만 만든다', async () => {
  const ids = await Promise.all([getDeviceId(), getDeviceId(), getDeviceId()]);
  assert.equal(new Set(ids).size, 1);
});

test('토큰: 저장 전에는 없고, 저장하면 다시 켜도 남고, 지우면 기기 번호만 남는다', async () => {
  assert.equal(await getAccessToken(), null);
  assert.equal(await hasSession(), false);
  await saveTokens(tokens, 'ACTIVE');
  assert.equal(await getAccessToken(), 'test-access');
  configureSessionStorage(storage);
  assert.equal(await getAccessToken(), 'test-access');
  const deviceId = await getDeviceId();
  await clearTokens();
  assert.equal(await getAccessToken(), null);
  assert.equal(await storage.get(SESSION_KEYS.tokens), null);
  assert.equal(await getDeviceId(), deviceId);
});

test('토큰: 저장된 글이 깨졌거나 모양이 다르면 없는 것으로 본다', () => {
  assert.equal(parseTokens(null), null);
  assert.equal(parseTokens('{'), null);
  assert.equal(parseTokens(JSON.stringify({ accessToken: 'a' })), null);
  assert.deepEqual(parseTokens(JSON.stringify(tokens)), tokens);
});

test('가입 대기 표시: 서버가 PENDING 이라고 준 토큰에만 붙고, 다시 켜도 남는다. 마친 뒤 받은 토큰이 지운다', async () => {
  assert.equal(await readLoginKind(), 'none');
  await saveTokens(tokens, 'PENDING');
  assert.equal(loginKindNow(), 'pending');
  configureSessionStorage(storage);
  assert.equal(loginKindNow(), null, '아직 읽지 않음');
  assert.equal(await readLoginKind(), 'pending');
  assert.equal(await saveTokensIf(sessionGeneration(), tokens, 'ACTIVE'), true);
  assert.equal(loginKindNow(), 'member');
  configureSessionStorage(storage);
  assert.equal(await readLoginKind(), 'member');
  await clearTokens();
  assert.equal(loginKindNow(), 'none');
});

test('가입 대기 표시: 토큰을 재발급해도 남고, 마친 계정에 생기지도 않는다', async () => {
  const renewed = { ...tokens, accessToken: 'renewed' };
  for (const [status, kind] of [['PENDING', 'pending'], ['ACTIVE', 'member']] as const) {
    await saveTokens(tokens, status);
    assert.equal(await renewTokensIf(sessionGeneration(), renewed), true);
    configureSessionStorage(storage);
    assert.equal(await readLoginKind(), kind);
    assert.equal(await getAccessToken(), 'renewed');
  }
});

test('가입 대기 표시가 없던 때 저장한 토큰은 그대로 읽고 가입을 마친 것으로 본다', async () => {
  await storage.set(SESSION_KEYS.tokens, JSON.stringify(tokens));
  configureSessionStorage(storage);
  assert.equal(await readLoginKind(), 'member');
  assert.equal(await getAccessToken(), tokens.accessToken);
});

test('가입 대기 표시와 토큰은 같이 바뀐다: 저장이 실패하면 둘 다 앞의 것, 겹친 저장은 뒤의 것', async () => {
  await saveTokens(tokens, 'PENDING');
  const next = { ...tokens, accessToken: 'next' };
  let broken = true;
  const flaky: SessionStorage = {
    ...storage,
    set: async (key, value) => {
      if (broken) throw new Error('저장 실패');
      await storage.set(key, value);
    },
  };
  configureSessionStorage(flaky);
  await assert.rejects(saveTokens(next, 'ACTIVE'));
  assert.deepEqual([await readLoginKind(), await getAccessToken()], ['pending', tokens.accessToken]);
  broken = false;
  const sentIn = sessionGeneration();
  const results = await Promise.all([saveTokens(next, 'ACTIVE'), saveTokensIf(sentIn, tokens, 'PENDING'), renewTokensIf(sentIn, tokens)]);
  assert.deepEqual(results.slice(1), [false, false]);
  configureSessionStorage(storage);
  assert.deepEqual([await readLoginKind(), await getAccessToken()], ['member', 'next']);
});

test('저장소가 실패하거나 끝내 답하지 않아도 로그인 전으로 보고 넘어간다. 저장된 토큰은 지우지 않는다', async () => {
  await saveTokens(tokens, 'ACTIVE');
  configureSessionStorage({ ...storage, get: () => Promise.reject(new Error('읽기 실패')) });
  assert.equal(await readLoginKind(), 'none');
  configureSessionStorage({ ...storage, get: () => new Promise(() => undefined) });
  assert.equal(await readLoginKind(10), 'none');
  configureSessionStorage(storage);
  assert.equal(await readLoginKind(), 'member');
});

test('토큰 읽기만 실패하면 로그인 안 한 것으로 보고, 기기 번호는 그대로 쓴다', async () => {
  const id = await getDeviceId();
  configureSessionStorage({
    ...storage,
    get: async (key) => {
      if (key === SESSION_KEYS.tokens) throw new Error('토큰 읽기 실패');
      return storage.get(key);
    },
  });
  assert.equal(await getDeviceId(), id);
  assert.equal(await getAccessToken(), null);
  assert.equal(await hasSession(), false);
});

test('기기 번호 읽기에 실패하면 오류를 넘기고, 다음 호출에서 다시 읽는다', async () => {
  let fail = true;
  configureSessionStorage({
    ...storage,
    get: async (key) => {
      if (fail) throw new Error('읽기 실패');
      return storage.get(key);
    },
  });
  await assert.rejects(getDeviceId());
  fail = false;
  assert.ok((await getDeviceId()).length > 0);
});

test('기기 번호 저장에 실패하면 오류를 넘기고(로그인 전에 멈춤), 다음 호출에서 다시 저장한다', async () => {
  let fail = true;
  configureSessionStorage({
    ...storage,
    set: async (key, value) => {
      if (fail) throw new Error('저장 실패');
      return storage.set(key, value);
    },
  });
  await assert.rejects(getDeviceId());
  assert.equal(await storage.get(SESSION_KEYS.deviceId), null);
  fail = false;
  const id = await getDeviceId();
  assert.equal(await storage.get(SESSION_KEYS.deviceId), id);
  assert.equal(await getDeviceId(), id);
});

test('토큰 지우기: 저장소에서 못 지우면 메모리 토큰을 남겨 다시 로그아웃할 때 쓸 수 있다', async () => {
  await saveTokens(tokens, 'ACTIVE');
  configureSessionStorage({
    ...storage,
    remove: async () => {
      throw new Error('지우기 실패');
    },
  });
  const before = sessionGeneration();
  await assert.rejects(clearTokens());
  assert.equal(await getAccessToken(), 'test-access');
  // 지우기에 실패하면 같은 세션이라 차례 번호도 그대로
  assert.equal(sessionGeneration(), before);
  configureSessionStorage(storage);
  await clearTokens();
  assert.equal(await getAccessToken(), null);
  assert.equal(await storage.get(SESSION_KEYS.tokens), null);
});

test('세션 차례 번호: 토큰을 넣거나 지우면 오른다', async () => {
  const start = sessionGeneration();
  await saveTokens(tokens, 'ACTIVE');
  assert.equal(sessionGeneration(), start + 1);
  await clearTokens();
  assert.equal(sessionGeneration(), start + 2);
});

/** 저장이 느린 저장소(set 이 다음 차례까지 기다림). 저장끼리 겹치는지 보려고 쓴다 */
function slowStorage(): SessionStorage {
  const inner = createMemoryStorage();
  const later = () => new Promise<void>((resolve) => setTimeout(resolve, 5));
  return {
    get: inner.get,
    set: async (key, value) => {
      await later();
      await inner.set(key, value);
    },
    remove: async (key) => {
      await later();
      await inner.remove(key);
    },
  };
}

const other: TokenPair = { ...tokens, accessToken: 'other-access', refreshToken: 'other-refresh' };

test('조건부 저장: 보낸 뒤 다른 로그인 저장이 먼저 시작됐으면 늦게 온 저장은 하지 않는다(덮지 않음)', async () => {
  configureSessionStorage(slowStorage());
  const sentIn = sessionGeneration();
  const login = saveTokens(other, 'ACTIVE');
  const late = saveTokensIf(sentIn, tokens, 'ACTIVE');
  await login;
  assert.equal(await late, false);
  assert.equal(await getAccessToken(), 'other-access');
});

test('조건부 저장: 세션이 그대로면 저장하고, 뒤에 온 로그인 저장은 그 뒤에 한다', async () => {
  configureSessionStorage(slowStorage());
  const sentIn = sessionGeneration();
  const first = saveTokensIf(sentIn, tokens, 'ACTIVE');
  const login = saveTokens(other, 'ACTIVE');
  assert.equal(await first, true);
  await login;
  assert.equal(await getAccessToken(), 'other-access');
});

test('조건부 지우기: 그사이 다른 계정으로 로그인했으면 그 토큰은 지우지 않는다', async () => {
  configureSessionStorage(slowStorage());
  const sentIn = sessionGeneration();
  await saveTokens(other, 'ACTIVE');
  assert.equal(await clearTokensIf(sentIn), false);
  assert.equal(await getAccessToken(), 'other-access');
  assert.equal(await clearTokensIf(sessionGeneration()), true);
  assert.equal(await hasSession(), false);
});

test('저장이 실패해도 다음 저장은 이어서 한다', async () => {
  const inner = createMemoryStorage();
  let fail = true;
  configureSessionStorage({
    ...inner,
    set: async (key, value) => {
      if (fail && key === SESSION_KEYS.tokens) {
        fail = false;
        throw new Error('disk full');
      }
      await inner.set(key, value);
    },
  });
  await assert.rejects(saveTokens(tokens, 'ACTIVE'));
  await saveTokens(other, 'ACTIVE');
  assert.equal(await getAccessToken(), 'other-access');
});

test('지금 로그인: 토큰과 차례 번호를 같이 준다. 로그인 전이면 null', async () => {
  assert.equal(await currentLogin(), null);
  await saveTokens(tokens, 'ACTIVE');
  assert.deepEqual(await currentLogin(), { tokens, generation: sessionGeneration() });
});

const renewed: TokenPair = { ...tokens, accessToken: 'renewed-access', refreshToken: 'renewed-refresh' };

test('재발급 저장: 토큰만 바꾸고 차례 번호는 올리지 않는다(같은 세션). 다시 켜도 새 토큰', async () => {
  await saveTokens(tokens, 'ACTIVE');
  const before = sessionGeneration();
  assert.equal(await renewTokensIf(before, renewed), true);
  assert.equal(sessionGeneration(), before);
  configureSessionStorage(storage);
  assert.equal(await getAccessToken(), 'renewed-access');
});

test('재발급 저장: 그사이 로그아웃했거나 다른 계정이면 바꾸지 않고, 앞에 줄 선 로그아웃도 지킨다', async () => {
  await saveTokens(tokens, 'ACTIVE');
  const before = sessionGeneration();
  const logout = clearTokens();
  assert.equal(await renewTokensIf(before, renewed), false);
  await logout;
  assert.equal(await hasSession(), false);
  await saveTokens({ ...tokens, accessToken: 'other' }, 'ACTIVE');
  assert.equal(await renewTokensIf(before, renewed), false);
  assert.equal(await getAccessToken(), 'other');
});

test('재발급 저장: 기기에 못 적어도 메모리의 새 토큰으로 이어 간다', async () => {
  await saveTokens(tokens, 'ACTIVE');
  storage.set = () => Promise.reject(new Error('disk full'));
  assert.equal(await renewTokensIf(sessionGeneration(), renewed), true);
  assert.equal(await getAccessToken(), 'renewed-access');
});
