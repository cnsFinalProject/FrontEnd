// 가입 완료(API-USR-08) 요청의 문을 실제 공용 요청 헬퍼(request)와 가짜 fetch 로 확인한다(PR #37 코드레빗).
// request 는 파일을 읽을 때 주소(EXPO_PUBLIC_API_BASE_URL)를 정해서, 주소를 넣은 뒤에 불러온다. node --test 는 테스트 파일마다 따로 돌아 다른 테스트에 번지지 않는다.

import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';

process.env.EXPO_PUBLIC_API_BASE_URL = 'https://api.example.com';

type Call = { url: string; method: string; body: string };

/** 가짜 fetch: 나간 요청을 적고 가입 완료 응답(200)을 준다. 실제 네트워크는 쓰지 않는다 */
function fakeFetch(t: TestContext): Call[] {
  const calls: Call[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(input), method: init?.method ?? 'GET', body: String(init?.body ?? '') });
    return new Response(JSON.stringify({ status: 'ACTIVE' }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }) as typeof fetch;
  t.after(() => {
    globalThis.fetch = original;
  });
  return calls;
}

/** auth.ts completeSignup 의 실제 모드와 같은 모양: 문을 거쳐 PUT /me/pin */
async function completeSignupAt(base: string, devBuild: boolean) {
  const { request } = await import('../api/client.ts');
  const { sendToSecureBase } = await import('./secureTransport.ts');
  return sendToSecureBase(base, devBuild, () => request<{ status: string }>('/me/pin', { method: 'PUT', body: { pin: '582917', pinConfirm: '582917' } }));
}

test('실제 판: http 주소면 요청을 만들기 전에 INSECURE_API_BASE 로 멈춘다(fetch 를 부르지 않음)', async (t) => {
  const calls = fakeFetch(t);
  for (const base of ['http://api.example.com', 'http://192.168.0.12:8080', 'http://localhost:8080']) {
    await assert.rejects(completeSignupAt(base, false), { code: 'INSECURE_API_BASE' }, base);
  }
  assert.equal(calls.length, 0);
});

test('실제 판: https 주소면 PUT /api/v1/me/pin 을 한 번 보내고 답을 그대로 돌려준다', async (t) => {
  const calls = fakeFetch(t);
  const { API_BASE_URL } = await import('../api/client.ts');
  assert.equal(API_BASE_URL, 'https://api.example.com');
  assert.deepEqual(await completeSignupAt(API_BASE_URL, false), { status: 'ACTIVE' });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://api.example.com/api/v1/me/pin');
  assert.equal(calls[0].method, 'PUT');
});

test('개발 판이라도 바깥 http 주소는 멈춘다', async (t) => {
  const calls = fakeFetch(t);
  await assert.rejects(completeSignupAt('http://api.example.com', true), { code: 'INSECURE_API_BASE' });
  assert.equal(calls.length, 0);
});
