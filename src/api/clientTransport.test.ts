// 비밀번호와 토큰이 http 주소로 나가지 않는지 실제 요청 층(client.ts)과 가짜 fetch 로 확인한다(PR #114 코드래빗). 주인 탁유진
// client.ts 는 읽을 때 주소를 정하므로 주소마다 새로 불러온다(at). 판은 __DEV__ 로 정하고, 시험 도우미(renderScreen)가 실제 판(false)으로 둔다.

import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';

import { real } from '../features/connect/shared/testing/renderScreen.ts';
import { clearTokens, configureSessionStorage, createMemoryStorage, currentLogin, hasSession, saveTokens } from '../lib/session.ts';
import { createAuthSource } from '../lib/tokenRefresh.ts';
import type { TokenPair } from '../types/index.ts';
import type * as Auth from './auth.ts';
import type * as Client from './client.ts';

process.env.EXPO_PUBLIC_USE_MOCK = '0';

const pair = (name: string): TokenPair => ({
  accessToken: `${name}-access`,
  accessTokenExpiresAt: '2027-02-19T10:15:00+09:00',
  refreshToken: `${name}-refresh`,
  refreshTokenExpiresAt: '2027-03-05T10:00:00+09:00',
});
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const setDev = (on: boolean) => ((globalThis as { __DEV__?: boolean }).__DEV__ = on);
const BLOCKED = { code: 'INSECURE_API_BASE', status: 0 };
const REFRESH = '/auth/token/refresh';

const originalFetch = globalThis.fetch;
let sent: string[];
/** 기기 번호와 토큰을 읽은 횟수 */
let reads: number;

beforeEach(async () => {
  setDev(false);
  sent = [];
  reads = 0;
  configureSessionStorage(createMemoryStorage());
  await saveTokens(pair('old'), 'ACTIVE');
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    const path = new URL(url).pathname.replace('/api/v1', '');
    sent.push(path);
    if (path === REFRESH) return json(200, { tokens: pair('new') });
    return (init.headers as Record<string, string>).Authorization === 'Bearer old-access' ? json(401, { code: 'TOKEN_EXPIRED', message: '' }) : json(200, {});
  }) as typeof fetch;
});
afterEach(async () => {
  globalThis.fetch = originalFetch;
  setDev(false);
  await clearTokens();
});

/** 그 주소로 빌드한 앱의 요청 층. 기기 번호와 로그인 정보를 앱처럼 잇는다 */
async function at(base: string) {
  process.env.EXPO_PUBLIC_API_BASE_URL = base;
  const file = `./client.ts?base=${encodeURIComponent(base)}`;
  const client = (await import(file)) as typeof Client;
  assert.equal(client.API_BASE_URL, base);
  const source = createAuthSource((refreshToken) => client.request(REFRESH, { method: 'POST', body: { refreshToken }, auth: false }));
  client.setAuthSource({
    ...source,
    read: () => {
      reads += 1;
      return source.read();
    },
  });
  client.setDeviceIdProvider(() => {
    reads += 1;
    return 'device-1';
  });
  return { ...client, source };
}

test('실제 판 http 주소: 로그인, 재발급, 회원 요청이 나가지 않고 기기 번호와 토큰도 읽지 않는다. 로그인은 그대로', async () => {
  for (const base of ['http://api.example.com', 'http://192.168.0.12:8080', 'http://10.0.2.2:8080']) {
    const { request, source } = await at(base);
    await assert.rejects(request('/auth/login', { method: 'POST', body: { loginId: 'a', password: 'b' }, auth: false }), BLOCKED, base);
    await assert.rejects(request('/me'), BLOCKED, base);
    assert.equal(reads, 0, base);
    const login = await currentLogin();
    assert.ok(login);
    await assert.rejects(source.renew({ accessToken: login.tokens.accessToken, generation: login.generation }), BLOCKED, base);
  }
  assert.deepEqual(sent, []);
  assert.equal(await hasSession(), true);
});

test('실제 판 http 주소: 화면이 부르는 로그인과 재발급 함수(auth.ts)도 멈추고, 글에 PIN 이라고 쓰지 않는다', async () => {
  process.env.EXPO_PUBLIC_API_BASE_URL = 'http://api.example.com';
  const auth = real<typeof Auth>('api/auth');
  for (const work of [() => auth.login({ loginId: 'a', password: 'b' }), () => auth.refreshTokens('old-refresh')]) {
    await assert.rejects(work(), (error: { code: string; message: string }) => {
      assert.equal(error.code, 'INSECURE_API_BASE');
      assert.doesNotMatch(error.message, /PIN/);
      return true;
    });
  }
  assert.deepEqual(sent, []);
});

test('실제 판 https 주소: 토큰이 만료되면 재발급이 한 번 나가고 이어 간다', async () => {
  const { request } = await at('https://api.example.com');
  await request('/me');
  assert.deepEqual(sent, ['/me', REFRESH, '/me']);
});

test('실제 판이라도 내 컴퓨터의 http 는 나간다', async () => {
  for (const base of ['http://localhost:4000', 'http://127.0.0.1:4000', 'http://[::1]:4000']) {
    const { request } = await at(base);
    await request('/auth/login', { method: 'POST', body: {}, auth: false });
  }
  assert.deepEqual(sent, ['/auth/login', '/auth/login', '/auth/login']);
});

test('개발 판: 같은 공유기 http 는 나가고, 바깥 http 는 멈춘다', async () => {
  setDev(true);
  await (await at('http://192.168.0.12:8080')).request('/auth/login', { auth: false });
  assert.deepEqual(sent, ['/auth/login']);
  await assert.rejects((await at('http://api.example.com')).request('/auth/login', { auth: false }), BLOCKED);
  assert.deepEqual(sent, ['/auth/login']);
});
