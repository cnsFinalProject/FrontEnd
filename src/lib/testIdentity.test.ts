import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  closeTestIdentityWindow,
  getTestIdentityOpenId,
  openTestIdentityWindow,
  registerTestIdentityHost,
  subscribeTestIdentity,
} from './testIdentity.ts';

test('창 자리가 없으면 테스트 인증 창을 열 수 없다', () => {
  assert.equal(openTestIdentityWindow(), null);
  assert.equal(getTestIdentityOpenId(), 0);
});

test('인증 완료면 true, 취소면 false 로 끝나고 창이 닫힌다', async () => {
  const unregister = registerTestIdentityHost();
  let seen = 0;
  const unsubscribe = subscribeTestIdentity(() => {
    seen += 1;
  });

  const first = openTestIdentityWindow();
  assert.ok(first);
  assert.notEqual(getTestIdentityOpenId(), 0);
  closeTestIdentityWindow(true);
  assert.equal(await first, true);
  assert.equal(getTestIdentityOpenId(), 0);

  const second = openTestIdentityWindow();
  assert.ok(second);
  closeTestIdentityWindow(false);
  assert.equal(await second, false);
  assert.equal(seen, 4);

  unsubscribe();
  unregister();
});

test('다시 열면 앞선 기다림은 취소로 끝나고 창 번호가 바뀐다', async () => {
  const unregister = registerTestIdentityHost();
  const first = openTestIdentityWindow();
  const firstId = getTestIdentityOpenId();
  const second = openTestIdentityWindow();
  assert.equal(await first, false);
  assert.notEqual(getTestIdentityOpenId(), firstId);
  closeTestIdentityWindow(true);
  assert.equal(await second, true);
  unregister();
});

test('마지막 창 자리가 사라지면 열린 창은 취소로 끝난다', async () => {
  const unregisterA = registerTestIdentityHost();
  const unregisterB = registerTestIdentityHost();
  const result = openTestIdentityWindow();
  unregisterA();
  unregisterA();
  assert.notEqual(getTestIdentityOpenId(), 0);
  unregisterB();
  assert.equal(await result, false);
  assert.equal(getTestIdentityOpenId(), 0);
  assert.equal(openTestIdentityWindow(), null);
});
