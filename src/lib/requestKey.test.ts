import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isRequestKey, newRequestKey } from './requestKey.ts';

const V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

test('요청번호는 crypto.randomUUID 가 있으면 그 값을 쓴다', () => {
  assert.equal(newRequestKey({ randomUUID: () => 'b6f1c2d0-1111-4222-8333-444455556666' }), 'b6f1c2d0-1111-4222-8333-444455556666');
});

test('randomUUID 가 없으면 getRandomValues 로 UUID v4 모양을 만든다', () => {
  const key = newRequestKey({
    getRandomValues: (bytes) => {
      bytes.fill(0xff);
      return bytes;
    },
  });
  assert.match(key, V4);
  assert.equal(key, 'ffffffff-ffff-4fff-bfff-ffffffffffff');
});

test('crypto 에 randomUUID, getRandomValues 가 다 없어도(Math.random) UUID v4 모양이고 부를 때마다 다르다', () => {
  // undefined 를 넘기면 기본값(이 기기의 crypto)이 쓰여 Math.random 길을 타지 않는다. 두 함수가 없는 빈 객체를 넘긴다(PR #69 코드레빗)
  const keys = Array.from({ length: 50 }, () => newRequestKey({}));
  assert.equal(new Set(keys).size, keys.length);
  for (const key of keys) assert.match(key, V4);
});

test('Math.random 길을 정말 탄다: Math.random 이 늘 같으면 번호도 같다', (t) => {
  t.mock.method(Math, 'random', () => 0.5);
  assert.equal(newRequestKey({}), '80808080-8080-4080-8080-808080808080');
});

test('이 기기의 crypto 로 만든 번호도 UUID 모양이고 매번 다르다', () => {
  const first = newRequestKey();
  const second = newRequestKey();
  assert.ok(isRequestKey(first));
  assert.ok(isRequestKey(second));
  assert.notEqual(first, second);
});

test('UUID 모양이 아니면 요청번호가 아니다', () => {
  assert.equal(isRequestKey('mock-pin-approval-1'), false);
  assert.equal(isRequestKey(''), false);
  assert.equal(isRequestKey('B6F1C2D0-1111-4222-8333-444455556666'), true);
});
