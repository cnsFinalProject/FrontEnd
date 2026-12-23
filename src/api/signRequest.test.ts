// 서명(API-CTR-22) multipart 칸(src/api/sign.ts signRequestBody). sign.ts 는 '@/' 별칭과 expo/fetch 를 불러 화면 시험 도우미로 읽는다. 주인 진성민

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as SignApi from './sign.ts';
import { real } from '../features/connect/shared/testing/renderScreen.ts';

const { signRequestBody, SIGN_TIMEOUT_MS } = real<typeof SignApi>('api/sign');

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 9]);
const base = { signImage: PNG, docHash: 'a'.repeat(64), consents: { readAll: true, eSignAgree: true }, identityVerificationId: 'iv-1' };
const names = (data: Uint8Array) => [...Buffer.from(data).toString('latin1').matchAll(/; name="([^"]+)"/g)].map((match) => match[1]);

test('처음 차용증(version 1)은 다섯 칸, 그림은 image/png, 확인은 JSON 글', () => {
  const { data, contentType } = signRequestBody({ ...base, version: 1 });
  assert.match(contentType, /^multipart\/form-data; boundary=/);
  assert.deepEqual(names(data), ['version', 'signImage', 'docHash', 'consents', 'identityVerificationId']);
  const text = Buffer.from(data).toString('latin1');
  assert.ok(text.includes('filename="sign.png"\r\nContent-Type: image/png'));
  assert.ok(text.includes('{"readAll":true,"eSignAgree":true}'));
});

test('변경 새 차용증(version 2 이상)은 그림과 확인을 싣지 않는다(API 상세)', () => {
  const { data } = signRequestBody({ ...base, version: 2 });
  assert.deepEqual(names(data), ['version', 'docHash', 'identityVerificationId']);
});

test('서명 응답은 20초 기다린다(team-hub 업무)', () => {
  assert.equal(SIGN_TIMEOUT_MS, 20_000);
});
