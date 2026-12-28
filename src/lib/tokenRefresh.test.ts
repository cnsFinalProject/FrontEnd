// 토큰 재발급을 실제 요청 층(client.ts), 세션(session.ts)과 가짜 서버(fetch)로 확인한다. 주인 탁유진 (4.1.4)
// 가짜 서버는 gateway, user-service 처럼 답한다: 만료 토큰은 401 TOKEN_EXPIRED, 재발급은 갱신 토큰도 바꾸고 옛것은 바로 401.

import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';

import type { ApiError, TokenPair } from '../types/index.ts';
import {
  clearTokens,
  configureSessionStorage,
  createMemoryStorage,
  currentLogin,
  getDeviceId,
  hasSession,
  onSessionChange,
  parseTokens,
  renewTokensIf,
  saveTokens,
  SESSION_KEYS,
  sessionGeneration,
  type SessionStorage,
} from './session.ts';
import { hostSessionEnd, type LoginHref, whileUserEnds } from './sessionEnd.ts';

// client.ts 는 읽을 때 주소를 정한다
process.env.EXPO_PUBLIC_API_BASE_URL = 'https://api.example.com';
const { isApiError, request, setAuthSource, setDeviceIdProvider } = await import('../api/client.ts');
const { createAuthSource } = await import('./tokenRefresh.ts');

const pair = (name: string): TokenPair => ({
  accessToken: `${name}-access`,
  accessTokenExpiresAt: '2027-02-19T10:15:00+09:00',
  refreshToken: `${name}-refresh`,
  refreshTokenExpiresAt: '2027-03-05T10:00:00+09:00',
});

type Sent = { url: string; path: string; init: RequestInit; token: string | null; headers: Record<string, string> };
type Answer = Response | Promise<Response>;

const REFRESH = '/auth/token/refresh';
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const fail = (status: number, code: string) => json(status, { code, message: `${code} 서버 글`, traceId: 'trace-1' });
const tick = (ms = 5) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** 서버가 아직 받아 주는 토큰 */
let valid: Set<string>;
let refreshable: string;
let sent: Sent[];
let onRefresh: (sent: Sent) => Answer;
let onApi: (sent: Sent) => Answer;
let storage: SessionStorage;
/** 로그인으로 보낸 주소. 가입 기한 지남이면 그 말을 붙인다 */
let went: (LoginHref | string)[];
let segments: string[];
let unhost: () => void;

const calls = (path: string) => sent.filter((one) => one.path === path);
const refreshes = () => calls(REFRESH);
let issued = 0;

/** 갱신 토큰을 바꿔 주는 정상 재발급 */
const rotate = (one: Sent): Response => {
  const { refreshToken } = JSON.parse(String(one.init.body)) as { refreshToken: string };
  if (refreshToken !== refreshable) return fail(401, 'UNAUTHENTICATED');
  issued += 1;
  const next = pair(`new${issued}`);
  refreshable = next.refreshToken;
  valid.add(next.accessToken);
  return json(200, { tokens: next });
};

const fakeFetch = async (input: string | URL | Request, init: RequestInit = {}) => {
  const url = String(input);
  const headers = init.headers as Record<string, string>;
  const one: Sent = { url, path: new URL(url).pathname.replace('/api/v1', ''), init, headers, token: headers.Authorization?.replace('Bearer ', '') ?? null };
  sent.push(one);
  await tick(1);
  if (init.signal?.aborted) throw new Error('aborted');
  if (one.path === REFRESH) return onRefresh(one);
  if (one.token && !valid.has(one.token)) return fail(401, 'TOKEN_EXPIRED');
  return onApi(one);
};

/** 실제 시간 초과처럼 끊길 때까지 답하지 않는다 */
const never = (one: Sent) => new Promise<Response>((_resolve, reject) => one.init.signal?.addEventListener('abort', () => reject(new Error('aborted'))));

const codeOf = async (work: Promise<unknown>): Promise<Pick<ApiError, 'code' | 'status'>> => {
  try {
    await work;
  } catch (error) {
    assert.ok(isApiError(error), String(error));
    assert.doesNotMatch(JSON.stringify(error), /-access|-refresh/, '오류 객체에 토큰이 들어가지 않는다');
    return { code: error.code, status: error.status };
  }
  return assert.fail('실패해야 한다');
};

const originalFetch = globalThis.fetch;

beforeEach(async () => {
  globalThis.fetch = fakeFetch as typeof fetch;
  issued = 0;
  sent = [];
  went = [];
  segments = ['(tabs)', 'home'];
  valid = new Set();
  refreshable = 'old-refresh';
  onRefresh = rotate;
  onApi = (one) => json(200, { token: one.token });
  storage = createMemoryStorage();
  configureSessionStorage(storage);
  setDeviceIdProvider(getDeviceId);
  setAuthSource(createAuthSource((refreshToken) => request(REFRESH, { method: 'POST', body: { refreshToken }, auth: false, timeoutMs: 30 })));
  await saveTokens(pair('old'), 'ACTIVE');
  unhost = hostSessionEnd({ segments: () => segments, goToLogin: (href, signupExpired) => void went.push(signupExpired ? `${String(href)} 가입 기한 지남` : href), goToSignup: () => assert.fail() });
});

afterEach(() => {
  unhost();
  setAuthSource(null);
  setDeviceIdProvider(() => null);
  globalThis.fetch = originalFetch;
});

// ─── 이어 가기 ───

test('한꺼번에 5개가 만료되면 재발급은 1번, 5개 모두 새 토큰으로 성공한다', async () => {
  const results = await Promise.all(['/a', '/b', '/c', '/d', '/e'].map((path) => request<{ token: string }>(path)));
  assert.equal(refreshes().length, 1);
  assert.deepEqual(results.map((result) => result.token), Array(5).fill('new1-access'));
  assert.equal(sent.length, 11, '처음 5 + 재발급 1 + 다시 5');
});

test('재발급은 갱신 토큰만 보내고, 액세스 토큰은 싣지 않고 기기 번호는 싣는다', async () => {
  await request('/a');
  const [refresh] = refreshes();
  assert.equal(refresh.init.method, 'POST');
  assert.deepEqual(JSON.parse(String(refresh.init.body)), { refreshToken: 'old-refresh' });
  assert.equal(refresh.token, null);
  assert.equal(refresh.headers['X-Device-Id'], await getDeviceId());
});

test('늦게 온 만료는 재발급 없이, 이미 받아 둔 새 토큰으로 다시 보낸다', async () => {
  let release: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => (release = resolve));
  const inner = fakeFetch;
  globalThis.fetch = (async (input: string, init: RequestInit) => {
    const answer = await inner(input, init);
    if (input.endsWith('/slow') && answer.status === 401) await gate;
    return answer;
  }) as typeof fetch;
  const slow = request<{ token: string }>('/slow');
  await request('/fast');
  assert.equal(refreshes().length, 1);
  release();
  assert.equal((await slow).token, 'new1-access');
  assert.equal(refreshes().length, 1);
});

test('재발급은 하나가 끝난 뒤 다음 만료에서 새 갱신 토큰으로 다시 한다', async () => {
  await request('/a');
  valid.clear();
  assert.equal((await request<{ token: string }>('/b')).token, 'new2-access');
  assert.equal(JSON.parse(String(refreshes()[1].init.body)).refreshToken, 'new1-refresh');
});

test('다시 보낸 것이 또 만료면 멈춘다. TOKEN_EXPIRED 를 화면에 주지 않고 로그인도 끝내지 않는다', async () => {
  onRefresh = (one) => {
    const answer = rotate(one);
    valid.clear();
    return answer;
  };
  assert.deepEqual(await codeOf(request('/a')), { code: 'TOKEN_REFRESH_FAILED', status: 0 });
  assert.equal(calls('/a').length, 2);
  assert.equal(refreshes().length, 1);
  await tick();
  assert.equal(await hasSession(), true);
  assert.deepEqual(went, []);
});

test('다시 보낼 때 주소, 방법, 본문, 요청번호가 처음과 같고 토큰만 다르다', async () => {
  const body = { approvalToken: 'approval-1', amount: 30_000 };
  const work = request('/installments/7/repay', { method: 'POST', body, query: { a: 1 }, headers: { 'Idempotency-Key': 'key-1' } });
  // 기다리는 사이 부른 쪽이 본문을 고쳐도 처음 것을 보낸다
  await tick(0);
  body.amount = 1;
  await work;
  const [first, second] = calls('/installments/7/repay');
  assert.equal(calls('/installments/7/repay').length, 2);
  assert.equal(second.url, first.url);
  assert.equal(second.init.method, 'POST');
  assert.equal(second.init.body, first.init.body);
  assert.equal(second.init.body, JSON.stringify({ approvalToken: 'approval-1', amount: 30_000 }));
  assert.deepEqual({ ...second.headers, Authorization: '' }, { ...first.headers, Authorization: '' });
  assert.equal(second.headers['Idempotency-Key'], 'key-1');
  assert.deepEqual([first.token, second.token], ['old-access', 'new1-access']);
});

test('서명처럼 바이트 본문과 넘긴 fetcher, 제한 시간도 처음과 같다', async () => {
  const data = new Uint8Array([0, 137, 80, 255]);
  let used = 0;
  const work = request('/contracts/1/sign', {
    method: 'POST',
    rawBody: { data, contentType: 'multipart/form-data; boundary=B' },
    timeoutMs: 60,
    fetcher: async (url, init) => {
      used += 1;
      return used === 1 ? fakeFetch(url, init) : never({ init } as Sent);
    },
  });
  const started = Date.now();
  assert.deepEqual(await codeOf(work), { code: 'TIMEOUT', status: 0 });
  assert.ok(Date.now() - started >= 55, '다시 보낸 것도 60ms 를 다 기다린다');
  assert.equal(used, 2, '재발급은 기본 fetch 로 갔다');
  assert.equal(calls('/contracts/1/sign')[0].init.body, data);
  assert.equal(calls('/contracts/1/sign')[0].headers['Content-Type'], 'multipart/form-data; boundary=B');

  sent = [];
  valid.clear();
  await request('/contracts/1/sign', { method: 'POST', rawBody: { data, contentType: 'multipart/form-data; boundary=B' }, fetcher: fakeFetch });
  assert.deepEqual(calls('/contracts/1/sign').map((one) => [one.init.body === data, one.headers['Content-Type']]), Array(2).fill([true, 'multipart/form-data; boundary=B']));
});

test('가입 전용 토큰(ONBOARDING)도 만료되면 재발급하고 이어 간다(서버가 토큰 종류를 본다)', async () => {
  segments = ['(auth)', 'pin'];
  assert.equal((await request<{ token: string }>('/me/pin', { method: 'PUT', body: { pin: '582917' } })).token, 'new1-access');
  assert.equal(refreshes().length, 1);
});

// ─── 재발급하지 않는 것 ───

test('LOGIN_FAILED, 공개 요청(auth: false)의 만료, 본문 없는 401 은 재발급하지 않고 로그인도 끝내지 않는다', async () => {
  onApi = () => fail(401, 'LOGIN_FAILED');
  assert.deepEqual(await codeOf(request('/auth/login', { method: 'POST', body: {}, auth: false })), { code: 'LOGIN_FAILED', status: 401 });
  // 가입 요청 토큰을 직접 싣는 요청
  assert.deepEqual(await codeOf(request('/me/identity', { auth: false, headers: { Authorization: 'Bearer signup' } })), { code: 'TOKEN_EXPIRED', status: 401 });
  valid.add('old-access');
  onApi = () => new Response('', { status: 401 });
  assert.deepEqual(await codeOf(request('/a')), { code: 'HTTP_401', status: 401 });
  await tick();
  assert.equal(refreshes().length, 0);
  assert.equal(await hasSession(), true);
  assert.deepEqual(went, []);
});

test('시간 초과, 연결 끊김, 5xx, 409 는 다시 보내지 않는다', async () => {
  valid.add('old-access');
  for (const [answer, code] of [
    [never, 'TIMEOUT'],
    [() => Promise.reject(new Error('offline')), 'NETWORK_ERROR'],
    [() => fail(503, 'UPSTREAM_UNAVAILABLE'), 'UPSTREAM_UNAVAILABLE'],
    [() => new Response('', { status: 502 }), 'HTTP_502'],
    [() => fail(409, 'TOKEN_EXPIRED'), 'TOKEN_EXPIRED'],
  ] as const) {
    sent = [];
    onApi = answer;
    assert.equal((await codeOf(request('/pay', { method: 'POST', body: {}, timeoutMs: 20 }))).code, code);
    assert.equal(sent.length, 1, code);
  }
});

test('로그인 전(토큰 없음)의 401 은 재발급도, 로그인 끝 처리도 하지 않는다', async () => {
  await clearTokens();
  onApi = () => fail(401, 'UNAUTHENTICATED');
  assert.equal((await codeOf(request('/me'))).code, 'UNAUTHENTICATED');
  await tick();
  assert.equal(sent.length, 1);
  assert.deepEqual(went, []);
});

// ─── 로그인이 끝남 ───

for (const [status, code, seen, href] of [
  [401, 'UNAUTHENTICATED', { code: 'UNAUTHENTICATED', status: 401 }, '/(auth)/login'],
  [401, 'REFRESH_TOKEN_INVALID', { code: 'UNAUTHENTICATED', status: 401 }, '/(auth)/login'],
  [401, 'TOKEN_EXPIRED', { code: 'UNAUTHENTICATED', status: 401 }, '/(auth)/login'],
  [401, 'SESSION_REPLACED', { code: 'SESSION_REPLACED', status: 401 }, { pathname: '/(auth)/login', params: { reason: 'replaced' } }],
  [403, 'ACCOUNT_WITHDRAWN', { code: 'UNAUTHENTICATED', status: 401 }, '/(auth)/login'],
  [403, 'ACCOUNT_SUSPENDED', { code: 'UNAUTHENTICATED', status: 401 }, '/(auth)/login'],
  [410, 'SIGNUP_EXPIRED', { code: 'SIGNUP_EXPIRED', status: 410 }, '/(auth)/login 가입 기한 지남'],
] as const) {
  test(`재발급이 ${status} ${code} 면 로그인 끝 처리를 한 번만 하고, 요청에는 ${seen.code} 를 준다`, async () => {
    onRefresh = () => fail(status, code);
    const codes = await Promise.all(['/a', '/b', '/c'].map((path) => codeOf(request(path))));
    assert.deepEqual(codes, [seen, seen, seen]);
    assert.equal(sent.length, 4, '다시 보내지 않는다');
    await tick();
    assert.equal(await hasSession(), false);
    assert.deepEqual(went, [href]);
  });
}

test('만료가 아니라 바로 SESSION_REPLACED 면 재발급하지 않고 로그인 끝 처리로 간다(여러 개여도 한 번)', async () => {
  valid.add('old-access');
  onApi = () => fail(401, 'SESSION_REPLACED');
  await Promise.all(['/a', '/b'].map((path) => codeOf(request(path))));
  await tick();
  assert.equal(refreshes().length, 0);
  assert.deepEqual(went, [{ pathname: '/(auth)/login', params: { reason: 'replaced' } }]);
});

// ─── 재발급만 못 함 ───

for (const [name, answer, seen] of [
  ['503', () => fail(503, 'UPSTREAM_UNAVAILABLE'), { code: 'UPSTREAM_UNAVAILABLE', status: 503 }],
  ['429', () => fail(429, 'RATE_LIMITED'), { code: 'RATE_LIMITED', status: 429 }],
  ['시간 초과', never, { code: 'TIMEOUT', status: 0 }],
  ['연결 끊김', () => Promise.reject(new Error('offline')), { code: 'NETWORK_ERROR', status: 0 }],
  // 그대로 주면 화면이 「없는 약속」으로 읽는다
  ['404', () => fail(404, 'NOT_FOUND'), { code: 'TOKEN_REFRESH_FAILED', status: 0 }],
  ['모르는 403', () => new Response('', { status: 403 }), { code: 'TOKEN_REFRESH_FAILED', status: 0 }],
  ['모양이 다른 200', () => json(200, { tokens: { accessToken: 'x-access' } }), { code: 'TOKEN_REFRESH_FAILED', status: 0 }],
] as const) {
  test(`재발급이 ${name} 면 토큰을 남기고 그 요청만 실패, 다음 요청에서 다시 재발급한다`, async () => {
    onRefresh = answer as (one: Sent) => Answer;
    assert.deepEqual(await codeOf(request('/a')), seen);
    await tick();
    assert.equal((await currentLogin())?.tokens.refreshToken, 'old-refresh');
    assert.deepEqual(went, []);
    assert.equal(calls('/a').length, 1);
    onRefresh = rotate;
    assert.equal((await request<{ token: string }>('/b')).token, 'new1-access');
  });
}

// ─── 세션 ───

test('재발급은 세션 차례 번호를 올리지 않고 듣는 곳에도 알리지 않는다', async () => {
  const before = sessionGeneration();
  let heard = 0;
  const off = onSessionChange(() => (heard += 1));
  await request('/a');
  off();
  assert.equal(sessionGeneration(), before);
  assert.equal(heard, 0);
  assert.equal(parseTokens(await storage.get(SESSION_KEYS.tokens))?.refreshToken, 'new1-refresh', '기기에도 적는다');
});

test('기기 저장에 실패해도 메모리의 새 토큰으로 이어 가고, 다음 재발급 때 다시 적는다', async () => {
  let full = true;
  configureSessionStorage({
    ...storage,
    set: async (key, value) => {
      if (full) throw new Error('disk full');
      await storage.set(key, value);
    },
  });
  assert.equal((await request<{ token: string }>('/a')).token, 'new1-access');
  assert.equal((await request<{ token: string }>('/b')).token, 'new1-access');
  assert.equal(refreshes().length, 1);
  assert.equal(parseTokens(await storage.get(SESSION_KEYS.tokens))?.accessToken, 'old-access');
  full = false;
  valid.clear();
  await request('/c');
  assert.equal(parseTokens(await storage.get(SESSION_KEYS.tokens))?.accessToken, 'new2-access');
  assert.deepEqual(went, []);
});

for (const [name, change, after] of [
  ['로그아웃', clearTokens, null],
  ['다른 계정 로그인', () => saveTokens(pair('other'), 'ACTIVE'), 'other-access'],
] as const) {
  for (const [result, answer] of [
    ['성공', rotate],
    ['거절(401)', () => fail(401, 'UNAUTHENTICATED')],
    ['503', () => fail(503, 'UPSTREAM_UNAVAILABLE')],
  ] as const) {
    test(`재발급 중 ${name}하면, 재발급 답이 ${result}이어도 저장, 지우기, 다시 보내기를 하지 않는다`, async () => {
      onRefresh = async (one) => {
        await change();
        return answer(one);
      };
      assert.deepEqual(await codeOf(request('/pay', { method: 'POST', body: {} })), { code: 'SESSION_CHANGED', status: 0 });
      await tick();
      assert.equal(calls('/pay').length, 1);
      assert.equal((await currentLogin())?.tokens.accessToken ?? null, after);
      assert.equal(parseTokens(await storage.get(SESSION_KEYS.tokens))?.accessToken ?? null, after);
      assert.deepEqual(went, []);
    });
  }
}

test('재발급을 기다리는 다른 요청도, 그사이 로그아웃했으면 다시 보내지 않는다', async () => {
  let release: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => (release = resolve));
  onRefresh = async (one) => {
    await gate;
    return rotate(one);
  };
  const codes = Promise.all(['/a', '/b', '/c'].map((path) => codeOf(request(path))));
  await tick();
  await clearTokens();
  release();
  assert.deepEqual((await codes).map((one) => one.code), Array(3).fill('SESSION_CHANGED'));
  assert.equal(sent.length, 4, '처음 3 + 재발급 1');
  assert.equal(await hasSession(), false);
});

test('앞 계정의 재발급이 도는 동안 로그인한 계정은 제 갱신 토큰으로 따로 재발급한다', async () => {
  let release: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => (release = resolve));
  onRefresh = async (one) => {
    if (String(one.init.body).includes('old-refresh')) await gate;
    return rotate(one);
  };
  const mine = codeOf(request('/mine'));
  await tick();
  await saveTokens(pair('other'), 'ACTIVE');
  refreshable = 'other-refresh';
  assert.equal((await request<{ token: string }>('/theirs')).token, 'new1-access');
  refreshable = 'old-refresh';
  release();
  assert.equal((await mine).code, 'SESSION_CHANGED');
  assert.equal((await currentLogin())?.tokens.accessToken, 'new1-access');
});

test('앞 계정의 만료가 다른 계정으로 로그인한 뒤에 오면 새 계정 토큰으로 다시 보내지 않는다', async () => {
  valid.add('other-access');
  const mine = codeOf(request('/mine'));
  await saveTokens(pair('other'), 'ACTIVE');
  assert.equal((await mine).code, 'SESSION_CHANGED');
  assert.deepEqual(calls('/mine').map((one) => one.token), ['old-access']);
  assert.equal(refreshes().length, 0);
});

test('다시 보내기 직전에 로그아웃이 끝나면 앞 세션의 토큰으로 보내지 않는다', async () => {
  // 다른 요청이 새 토큰을 받아 둔 뒤 온 만료. 로그아웃이 끝나는 때를 한 걸음씩 옮겨 가며 본다
  for (let steps = 0; steps < 20; steps += 1) {
    await saveTokens(pair('old'), 'ACTIVE');
    const mine = sessionGeneration();
    let loggedOut: Promise<void> = Promise.resolve();
    globalThis.fetch = (async (_url: string, init: RequestInit) => {
      if ((init.headers as Record<string, string>).Authorization !== 'Bearer old-access') {
        assert.equal(sessionGeneration(), mine, `${steps}걸음`);
        return new Response(null, { status: 204 });
      }
      await renewTokensIf(mine, pair('new'));
      loggedOut = (async () => {
        for (let i = 0; i < steps; i += 1) await null;
        await clearTokens();
      })();
      return fail(401, 'TOKEN_EXPIRED');
    }) as typeof fetch;
    const error: unknown = await request('/mine').then(() => null, (reason: unknown) => reason);
    assert.ok(error === null || (isApiError(error) && error.code === 'SESSION_CHANGED'), `${steps}걸음 ${JSON.stringify(error)}`);
    await loggedOut;
  }
});

// ─── 로그아웃 ───

/** src/api/auth.ts logoutAndClearTokens 와 같은 모양(실제 함수는 sessionSetup.test.ts 에서 본다) */
const logout = async () => {
  await whileUserEnds(() => request('/auth/logout', { method: 'POST' }).catch(() => undefined));
  await clearTokens();
};

test('만료된 채 로그아웃하면 재발급 뒤 서버 로그아웃까지 간다', async () => {
  await logout();
  assert.deepEqual(calls('/auth/logout').map((one) => one.token), ['old-access', 'new1-access']);
  assert.equal(await hasSession(), false);
});

test('다른 기기에서 이미 끝난 세션으로 로그아웃해도 「다른 기기」 안내로 보내지 않는다', async () => {
  onRefresh = () => fail(401, 'SESSION_REPLACED');
  // 화면의 다른 요청도 같이 막힌다
  const other = codeOf(request('/me'));
  await logout();
  await other;
  await tick();
  assert.equal(await hasSession(), false);
  assert.deepEqual(went, []);
});
