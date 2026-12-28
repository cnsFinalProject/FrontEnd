// 대여 송금(API-CTR-23)을 실제 API 모드로 불러 보내는 모양과 막는 것을 본다. 주소와 fetch 만 가짜다. 주인 진성민(4.4.5)
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { real } from '../features/connect/shared/testing/renderScreen.ts';
import type * as Session from '../lib/session.ts';
import type * as TokenRefresh from '../lib/tokenRefresh.ts';
import type * as Client from './client.ts';
import type * as Fund from './fund.ts';

const client = real<{ USE_MOCK: boolean; API_BASE_URL: string }>('api/client');
const { disburseLoan, fundSignalKeys } = real<typeof Fund>('api/fund');
const { request, setAuthSource } = real<typeof Client>('api/client');
const { createAuthSource } = real<typeof TokenRefresh>('lib/tokenRefresh');
const session = real<typeof Session>('lib/session');

async function sendTo(base: string) {
  const calls: { url: string; init: RequestInit }[] = [];
  const before = { mock: client.USE_MOCK, base: client.API_BASE_URL, fetch: globalThis.fetch };
  client.USE_MOCK = false;
  client.API_BASE_URL = base;
  globalThis.fetch = (async (url: unknown, init: RequestInit) => {
    calls.push({ url: String(url), init });
    return new Response(JSON.stringify({ requestNo: 'T-1', status: 'DISBURSING' }), { status: 202 });
  }) as typeof fetch;
  try {
    const result = await disburseLoan(7, { approvalToken: 'test-approval' }, 'key-1').catch((error: { code: string }) => error.code);
    return { calls, result };
  } finally {
    client.USE_MOCK = before.mock;
    client.API_BASE_URL = before.base;
    globalThis.fetch = before.fetch;
  }
}

test('요청번호는 Idempotency-Key 헤더로, 본문은 승인 토큰만 보낸다', async () => {
  const { calls, result } = await sendTo('https://api.example.test');
  assert.deepEqual(result, { requestNo: 'T-1', status: 'DISBURSING' });
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /\/contracts\/7\/disburse$/);
  assert.equal(calls[0].init.method, 'POST');
  assert.equal(new Headers(calls[0].init.headers).get('Idempotency-Key'), 'key-1');
  assert.deepEqual(JSON.parse(String(calls[0].init.body)), { approvalToken: 'test-approval' });
});

test('https 가 아니면 승인 토큰을 보내지 않는다', async () => {
  const { calls, result } = await sendTo('http://api.example.test');
  assert.equal(result, 'INSECURE_API_BASE');
  assert.equal(calls.length, 0);
});

/** 로그인한 채 보낸다. 송금 답은 answers 를 차례로 준다. 재발급은 새 토큰을 준다 */
async function sendLoggedIn(answers: [number, unknown][]) {
  const pair = (name: string) => ({ accessToken: `${name}-access`, accessTokenExpiresAt: '2027-02-19T10:15:00+09:00', refreshToken: `${name}-refresh`, refreshTokenExpiresAt: '2027-03-05T10:00:00+09:00' });
  const paid: RequestInit[] = [];
  let renewed = 0;
  const before = { mock: client.USE_MOCK, base: client.API_BASE_URL, fetch: globalThis.fetch };
  client.USE_MOCK = false;
  client.API_BASE_URL = 'https://api.example.test';
  globalThis.fetch = (async (url: unknown, init: RequestInit) => {
    if (String(url).endsWith('/auth/token/refresh')) {
      renewed += 1;
      return new Response(JSON.stringify({ tokens: pair('new') }), { status: 200 });
    }
    paid.push(init);
    const [status, body] = answers[paid.length - 1];
    return new Response(JSON.stringify(body), { status });
  }) as typeof fetch;
  session.configureSessionStorage(session.createMemoryStorage());
  await session.saveTokens(pair('old'), 'ACTIVE');
  setAuthSource(createAuthSource((refreshToken) => request('/auth/token/refresh', { method: 'POST', body: { refreshToken }, auth: false })));
  try {
    const result = await disburseLoan(7, { approvalToken: 'test-approval' }, 'key-1').catch((error: { code: string }) => error.code);
    return { paid, renewed, result };
  } finally {
    setAuthSource(null);
    await session.clearTokens();
    client.USE_MOCK = before.mock;
    client.API_BASE_URL = before.base;
    globalThis.fetch = before.fetch;
  }
}

const EXPIRED: [number, unknown] = [401, { code: 'TOKEN_EXPIRED', message: '' }];

test('로그인 토큰이 만료되면 재발급 뒤 같은 요청번호, 같은 승인 토큰으로 한 번 다시 보낸다. 바뀌는 것은 Authorization 뿐', async () => {
  const { paid, renewed, result } = await sendLoggedIn([EXPIRED, [202, { requestNo: 'T-1', status: 'DISBURSING' }]]);
  assert.deepEqual(result, { requestNo: 'T-1', status: 'DISBURSING' });
  assert.deepEqual([paid.length, renewed], [2, 1]);
  const seen = paid.map((init) => {
    const { Authorization, ...rest } = init.headers as Record<string, string>;
    return { token: Authorization, rest, body: init.body };
  });
  assert.deepEqual(seen.map((one) => one.token), ['Bearer old-access', 'Bearer new-access']);
  assert.deepEqual([seen[0].rest, seen[0].body], [seen[1].rest, seen[1].body]);
  assert.equal(seen[1].rest['Idempotency-Key'], 'key-1');
  assert.deepEqual(JSON.parse(String(seen[1].body)), { approvalToken: 'test-approval' });
});

test('새 토큰도 만료라고 하거나 다시 보낸 답이 503 이면 요청 층은 세 번째로 보내지 않는다', async () => {
  const twice = await sendLoggedIn([EXPIRED, EXPIRED]);
  assert.deepEqual([twice.paid.length, twice.result], [2, 'TOKEN_REFRESH_FAILED']);
  const down = await sendLoggedIn([EXPIRED, [503, { code: 'UPSTREAM_UNAVAILABLE', message: '' }]]);
  assert.deepEqual([down.paid.length, down.result], [2, 'UPSTREAM_UNAVAILABLE']);
});

test('송금 신호(RT-10)는 DISBURSED, DISBURSE_FAILED, UNSENT_24H 만 상세를 다시 읽게 한다', () => {
  const read = (type: string) => fundSignalKeys({ type, contractId: 7, version: 1 } as never).length;
  for (const type of ['DISBURSED', 'DISBURSE_FAILED', 'UNSENT_24H']) assert.ok(read(type) > 0, type);
  for (const type of ['DISBURSE_STARTED', 'RETURN_HELD']) assert.equal(read(type), 0, type);
});
