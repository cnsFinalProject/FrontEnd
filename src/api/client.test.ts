import assert from 'node:assert/strict';
import { test } from 'node:test';

// API_BASE_URL 은 모듈을 읽을 때 정해지므로 환경 변수를 먼저 넣고 불러온다
process.env.EXPO_PUBLIC_API_BASE_URL = 'http://localhost:0';
const { request, setTokenProvider, isApiError } = await import('./client.ts');

test('토큰 공급자가 실패하면 fetch 전에 ApiError(TOKEN_PROVIDER_FAILED)로 바뀐다', async () => {
  const originalFetch = globalThis.fetch;
  let fetched = false;
  globalThis.fetch = (async () => {
    fetched = true;
    return new Response('{}');
  }) as typeof fetch;
  setTokenProvider(() => Promise.reject(new Error('secure-store 읽기 실패')));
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
    setTokenProvider(() => null);
  }
});
