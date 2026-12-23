// 대여 송금(API-CTR-23)을 실제 API 모드로 불러 보내는 모양과 막는 것을 본다. 주소와 fetch 만 가짜다. 주인 진성민(4.4.5)
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { real } from '../features/connect/shared/testing/renderScreen.ts';
import type * as Fund from './fund.ts';

const client = real<{ USE_MOCK: boolean; API_BASE_URL: string }>('api/client');
const { disburseLoan } = real<typeof Fund>('api/fund');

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
