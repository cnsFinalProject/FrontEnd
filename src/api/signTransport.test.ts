// 서명(API-CTR-22) 실제 API 길이 http 주소로 나가지 않는지(PR #79 코드래빗). 주인 진성민
// client.ts 는 파일을 읽을 때 주소와 목업 여부를 정하므로, 값을 넣은 뒤에 sign.ts 를 읽는다. node --test 는 테스트 파일마다 따로 돈다.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as SignApi from './sign.ts';
import { real } from '../features/connect/shared/testing/renderScreen.ts';

process.env.EXPO_PUBLIC_USE_MOCK = '0';
process.env.EXPO_PUBLIC_API_BASE_URL = 'http://api.example.com';

test('http 주소면 서명 요청을 만들기 전에 INSECURE_API_BASE 로 멈춘다(fetch 를 부르지 않음)', async () => {
  let calls = 0;
  const original = globalThis.fetch;
  globalThis.fetch = (async () => {
    calls += 1;
    return new Response('{}', { status: 200 });
  }) as typeof fetch;
  try {
    const { submitSignature } = real<typeof SignApi>('api/sign');
    const input = { version: 1, signImage: new Uint8Array([0x89, 0x50, 0x4e, 0x47]), docHash: 'a'.repeat(64), consents: { readAll: true, eSignAgree: true }, identityVerificationId: 'iv-test' };
    await assert.rejects(submitSignature(1, input), { code: 'INSECURE_API_BASE' });
    assert.equal(calls, 0);
  } finally {
    globalThis.fetch = original;
  }
});
