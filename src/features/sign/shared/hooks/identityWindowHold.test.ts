import assert from 'node:assert/strict';
import { test } from 'node:test';

import { getPortOneWindow, openPortOneWindow, registerPortOneWindowHost } from '../../../../lib/portoneWindow.ts';
import { getTestIdentityOpenId, openTestIdentityWindow, registerTestIdentityHost } from '../../../../lib/testIdentity.ts';
import { holdIdentityWindow } from './identityWindowHold.ts';

test('잡아 둔 테스트 인증 창이 아직 열려 있으면 취소로 닫는다', async () => {
  const unregister = registerTestIdentityHost();
  const waiting = openTestIdentityWindow()!;
  const release = holdIdentityWindow();
  release();
  assert.equal(getTestIdentityOpenId(), 0);
  assert.equal(await waiting, false);
  unregister();
});

test('그사이 새 창이 열렸으면(다른 화면) 그 창은 닫지 않는다', async () => {
  const unregister = registerTestIdentityHost();
  void openTestIdentityWindow();
  const release = holdIdentityWindow();
  void openTestIdentityWindow();
  const newer = getTestIdentityOpenId();
  release();
  assert.equal(getTestIdentityOpenId(), newer);
  unregister();
});

test('잡아 둔 포트원 앱 창도 그 번호일 때만 닫는다', async () => {
  const unregister = registerPortOneWindowHost();
  const request = { storeId: 'store-test', channelKey: 'channel-test', identityVerificationId: 'iv-test' };
  const first = openPortOneWindow(request)!;
  const release = holdIdentityWindow();
  release();
  assert.deepEqual(await first, { kind: 'cancel' });
  assert.equal(getPortOneWindow(), null);
  void openPortOneWindow(request);
  const releaseOld = holdIdentityWindow();
  const second = getPortOneWindow();
  void openPortOneWindow(request);
  releaseOld();
  assert.notEqual(getPortOneWindow(), null);
  assert.notEqual(getPortOneWindow()?.key, second?.key);
  unregister();
});

test('창이 열리지 않았으면 아무것도 하지 않는다', () => {
  const release = holdIdentityWindow();
  assert.doesNotThrow(release);
  assert.equal(getTestIdentityOpenId(), 0);
  assert.equal(getPortOneWindow(), null);
});
