// 휴대폰 앱 포트원 본인인증 창 열고 닫기와 결과 읽기(portoneWindow.ts) 시험, 주인 탁유진
// 상점 ID 와 채널 키, 본인인증 ID 는 모두 가짜 값이다.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  finishPortOneWindow,
  getPortOneWindow,
  openPortOneWindow,
  registerPortOneWindowHost,
  subscribePortOneWindow,
  MOBILE_SAFARI_USER_AGENT,
  PORTONE_TEST_CHANNEL,
  toPortOneResult,
  webViewUserAgent,
} from './portoneWindow.ts';

const REQUEST = { storeId: 'store-test', channelKey: 'channel-key-test', identityVerificationId: 'iv-test-1' };

test('창 자리가 없으면 포트원 창을 열 수 없다(null)', () => {
  assert.equal(openPortOneWindow(REQUEST), null);
  assert.equal(getPortOneWindow(), null);
});

test('열면 요청과 새 번호가 보이고, 결과로 끝나면 창이 닫힌다', async () => {
  const unregister = registerPortOneWindowHost();
  let seen = 0;
  const unsubscribe = subscribePortOneWindow(() => {
    seen += 1;
  });

  const waiting = openPortOneWindow(REQUEST);
  assert.ok(waiting);
  const opened = getPortOneWindow();
  assert.ok(opened);
  assert.equal(opened.identityVerificationId, 'iv-test-1');
  assert.equal(opened.storeId, 'store-test');
  // 같은 창이면 같은 값(useSyncExternalStore 가 다시 그리지 않게)
  assert.equal(getPortOneWindow(), opened);

  finishPortOneWindow({ kind: 'result', result: { identityVerificationId: 'iv-test-1', failed: false } }, opened.key);
  assert.deepEqual(await waiting, { kind: 'result', result: { identityVerificationId: 'iv-test-1', failed: false } });
  assert.equal(getPortOneWindow(), null);
  assert.equal(seen, 2);

  unsubscribe();
  unregister();
});

test('닫기(취소)와 창 오류도 기다림을 끝낸다', async () => {
  const unregister = registerPortOneWindowHost();
  const cancelled = openPortOneWindow(REQUEST);
  finishPortOneWindow({ kind: 'cancel' });
  assert.deepEqual(await cancelled, { kind: 'cancel' });

  const errored = openPortOneWindow(REQUEST);
  finishPortOneWindow({ kind: 'error' }, getPortOneWindow()?.key);
  assert.deepEqual(await errored, { kind: 'error' });
  unregister();
});

test('열린 채 다시 열면 앞 창은 취소로 끝나고 새 번호로 열린다', async () => {
  const unregister = registerPortOneWindowHost();
  const first = openPortOneWindow(REQUEST);
  const firstKey = getPortOneWindow()?.key;
  const second = openPortOneWindow({ ...REQUEST, identityVerificationId: 'iv-test-2' });
  assert.deepEqual(await first, { kind: 'cancel' });
  const now = getPortOneWindow();
  assert.ok(now);
  assert.notEqual(now.key, firstKey);
  assert.equal(now.identityVerificationId, 'iv-test-2');

  // 앞 창 웹뷰가 늦게 보낸 결과는 새 창을 닫지 않는다
  finishPortOneWindow({ kind: 'result', result: { identityVerificationId: 'iv-test-1', failed: false } }, firstKey);
  assert.equal(getPortOneWindow(), now);

  finishPortOneWindow({ kind: 'cancel' }, now.key);
  assert.deepEqual(await second, { kind: 'cancel' });
  unregister();
});

test('마지막 창 자리가 사라지면 열린 창은 취소로 끝나고, 그 뒤로는 열 수 없다', async () => {
  const unregisterA = registerPortOneWindowHost();
  const unregisterB = registerPortOneWindowHost();
  const waiting = openPortOneWindow(REQUEST);
  unregisterA();
  // 자리가 하나 남아 있으면 그대로 열려 있다
  assert.ok(getPortOneWindow());
  unregisterA();
  assert.ok(getPortOneWindow());
  unregisterB();
  assert.deepEqual(await waiting, { kind: 'cancel' });
  assert.equal(getPortOneWindow(), null);
  assert.equal(openPortOneWindow(REQUEST), null);
});

test('닫힌 뒤 또 닫아도 아무 일 없다', () => {
  finishPortOneWindow({ kind: 'cancel' });
  finishPortOneWindow({ kind: 'error' }, 999);
  assert.equal(getPortOneWindow(), null);
});

test('결과 읽기: code 가 없고 같은 ID 면 성공', () => {
  const response = {
    transactionType: 'IDENTITY_VERIFICATION',
    identityVerificationId: 'iv-test-1',
    identityVerificationTxId: 'tx-test-1',
  };
  assert.deepEqual(toPortOneResult('iv-test-1', response), { identityVerificationId: 'iv-test-1', failed: false });
  // transactionType 이 없어도(옛 응답) ID 가 같고 code 가 없으면 성공
  assert.deepEqual(toPortOneResult('iv-test-1', { identityVerificationId: 'iv-test-1' }), { identityVerificationId: 'iv-test-1', failed: false });
});

test('결과 읽기: code 가 있으면(취소, 실패) 실패. 포트원 글은 결과에 담지 않는다', () => {
  // 포트원 취소 모양(12.22 총괄이 브라우저로 확인한 쿼리 이름). 글은 가짜 값
  const cancelled = {
    code: 'IDENTITY_VERIFICATION_FAILED',
    identityVerificationId: 'iv-test-1',
    identityVerificationTxId: 'tx-test-1',
    message: 'fake-message',
    pgCode: 'fake-pg-code',
    pgMessage: 'cancel',
    transactionType: 'IDENTITY_VERIFICATION',
  };
  const result = toPortOneResult('iv-test-1', cancelled);
  assert.deepEqual(result, { identityVerificationId: 'iv-test-1', failed: true });
  assert.equal(JSON.stringify(result).includes('fake-message'), false);
  assert.equal(JSON.stringify(result).includes('cancel'), false);
});

test('결과 읽기: 연 ID 와 다르거나 비었으면 실패이고, 돌려주는 ID 는 연 ID 다', () => {
  assert.deepEqual(toPortOneResult('iv-test-1', { transactionType: 'IDENTITY_VERIFICATION', identityVerificationId: 'iv-other' }), {
    identityVerificationId: 'iv-test-1',
    failed: true,
  });
  assert.equal(toPortOneResult('iv-test-1', { transactionType: 'IDENTITY_VERIFICATION' }).failed, true);
  assert.equal(toPortOneResult('iv-test-1', { identityVerificationId: '  ' }).failed, true);
  assert.equal(toPortOneResult('', { identityVerificationId: '' }).failed, true);
});

test('결과 읽기: 본인인증이 아닌 거래 종류나 모양이 아닌 값은 실패', () => {
  assert.equal(toPortOneResult('iv-test-1', { transactionType: 'PAYMENT', identityVerificationId: 'iv-test-1' }).failed, true);
  assert.equal(toPortOneResult('iv-test-1', null).failed, true);
  assert.equal(toPortOneResult('iv-test-1', 'iv-test-1').failed, true);
  assert.equal(toPortOneResult('iv-test-1', undefined).failed, true);
});

test('아이패드만 아이폰 사파리 User-Agent 를 준다(포트원이 리디렉션 방식으로 열게)', () => {
  assert.equal(webViewUserAgent({ OS: 'ios', isPad: true }), MOBILE_SAFARI_USER_AGENT);
  assert.equal(webViewUserAgent({ OS: 'ios', isPad: false }), undefined);
  assert.equal(webViewUserAgent({ OS: 'ios' }), undefined);
  assert.equal(webViewUserAgent({ OS: 'android' }), undefined);
  assert.match(MOBILE_SAFARI_USER_AGENT, /iPhone; CPU iPhone OS .* Mobile\/\S+ Safari\//);
  assert.equal(MOBILE_SAFARI_USER_AGENT.includes('Macintosh'), false);
});

test('지금은 포트원 테스트 채널이라 테스트 표시 스위치가 켜져 있다(실제 채널로 바꿀 때 false)', () => {
  assert.equal(PORTONE_TEST_CHANNEL, true);
});
