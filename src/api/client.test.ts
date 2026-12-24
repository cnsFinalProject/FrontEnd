import assert from 'node:assert/strict';
import { test } from 'node:test';

// API_BASE_URL 은 모듈을 읽을 때 정해지므로 환경 변수를 먼저 넣고 불러온다
process.env.EXPO_PUBLIC_API_BASE_URL = 'http://localhost:0';
const { request, setAuthSource, setDeviceIdProvider, isApiError } = await import('./client.ts');

test('로그인 정보 읽기가 실패하면 fetch 전에 ApiError(TOKEN_PROVIDER_FAILED)로 바뀐다', async () => {
  const originalFetch = globalThis.fetch;
  let fetched = false;
  globalThis.fetch = (async () => {
    fetched = true;
    return new Response('{}');
  }) as typeof fetch;
  setAuthSource({ read: () => Promise.reject(new Error('secure-store 읽기 실패')), renew: () => assert.fail(), assertCurrent: () => assert.fail(), onSessionEnded: () => assert.fail(), onSignupIncomplete: () => assert.fail() });
  try {
    await assert.rejects(request('/contracts'), (error: unknown) => {
      assert.ok(isApiError(error));
      assert.equal(error.code, 'TOKEN_PROVIDER_FAILED');
      assert.equal(error.status, 0);
      return true;
    });
    assert.equal(fetched, false);
  } finally {
    globalThis.fetch = originalFetch;
    setAuthSource(null);
  }
});

test('경로 앞에 /api/v1 을 붙이고, 실패 응답 Error 의 값을 그대로 옮긴다(v0.6.15 공통 규칙)', async () => {
  const originalFetch = globalThis.fetch;
  let calledUrl = '';
  globalThis.fetch = (async (url: string) => {
    calledUrl = url;
    return new Response(
      JSON.stringify({
        code: 'ONBOARDING_INCOMPLETE',
        message: '주계좌를 먼저 등록해 주세요.',
        details: { nextStep: 'ACCOUNT' },
        traceId: 'trace-1',
      }),
      { status: 403 },
    );
  }) as typeof fetch;
  try {
    await assert.rejects(request('/join', { method: 'POST', body: { method: 'QR', myRole: 'LENDER' } }), (error: unknown) => {
      assert.ok(isApiError(error));
      assert.equal(error.code, 'ONBOARDING_INCOMPLETE');
      assert.equal(error.status, 403);
      assert.deepEqual(error.details, { nextStep: 'ACCOUNT' });
      assert.equal(error.traceId, 'trace-1');
      return true;
    });
    assert.equal(calledUrl, 'http://localhost:0/api/v1/join');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('기기 번호를 로그인 전 API 에도 X-Device-Id 헤더로 붙인다(v0.6.15 공통 규칙 「기기와 세션」)', async () => {
  const originalFetch = globalThis.fetch;
  let sentHeaders: Record<string, string> = {};
  globalThis.fetch = (async (_url: string, init?: RequestInit) => {
    sentHeaders = (init?.headers ?? {}) as Record<string, string>;
    return new Response('{}');
  }) as typeof fetch;
  setDeviceIdProvider(async () => 'device-1');
  try {
    await request('/auth/login', { method: 'POST', body: {}, auth: false });
    assert.equal(sentHeaders['X-Device-Id'], 'device-1');
    assert.equal(sentHeaders.Authorization, undefined);
  } finally {
    globalThis.fetch = originalFetch;
    setDeviceIdProvider(() => null);
  }
});

test('기기 번호 공급자가 실패하면 fetch 전에 ApiError(DEVICE_ID_FAILED)로 바뀐다', async () => {
  const originalFetch = globalThis.fetch;
  let fetched = false;
  globalThis.fetch = (async () => {
    fetched = true;
    return new Response('{}');
  }) as typeof fetch;
  setDeviceIdProvider(() => Promise.reject(new Error('secure-store 읽기 실패')));
  try {
    await assert.rejects(request('/auth/login', { method: 'POST', auth: false }), (error: unknown) => {
      assert.ok(isApiError(error));
      assert.equal(error.code, 'DEVICE_ID_FAILED');
      return true;
    });
    assert.equal(fetched, false);
  } finally {
    globalThis.fetch = originalFetch;
    setDeviceIdProvider(() => null);
  }
});

test('바이트 본문(rawBody)은 그대로, Content-Type 은 넘긴 값, 넘긴 fetcher 로 보낸다(서명 multipart)', async () => {
  const originalFetch = globalThis.fetch;
  let globalUsed = false;
  globalThis.fetch = (async () => {
    globalUsed = true;
    return new Response('{}');
  }) as typeof fetch;
  const seen: { url: string; init: RequestInit }[] = [];
  const fetcher = async (url: string, init: RequestInit) => {
    seen.push({ url, init });
    return new Response(JSON.stringify({ status: 'SIGNING' }), { status: 200 });
  };
  const data = new Uint8Array([1, 2, 3]);
  try {
    const result = await request<{ status: string }>('/contracts/1/sign', {
      method: 'POST',
      rawBody: { data, contentType: 'multipart/form-data; boundary=B' },
      fetcher,
    });
    assert.equal(result.status, 'SIGNING');
    assert.equal(globalUsed, false);
    assert.equal(seen[0].url, 'http://localhost:0/api/v1/contracts/1/sign');
    assert.equal(seen[0].init.body, data);
    assert.equal((seen[0].init.headers as Record<string, string>)['Content-Type'], 'multipart/form-data; boundary=B');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('브라우저의 fetch 는 다른 객체의 함수로 부르면 실패하므로 그냥 부른다', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async function (this: unknown) {
    if (this !== undefined && this !== globalThis) throw new TypeError('Illegal invocation');
    return new Response('{"ok":true}');
  } as typeof fetch;
  try {
    assert.deepEqual(await request('/contracts'), { ok: true });
  } finally {
    globalThis.fetch = originalFetch;
  }
});
