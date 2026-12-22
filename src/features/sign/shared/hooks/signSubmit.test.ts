import assert from 'node:assert/strict';
import { test } from 'node:test';

import { canSign, hasMySignature, reachedEnd, signFailureNext, signGateHint } from './signSubmit.ts';

const ALL = { verified: true, readToEnd: true, drawn: true, readAll: true, eSignAgree: true };

test('인증하고 서명하기: 다섯 가지가 모두 있어야 켜진다(F-CTR-18)', () => {
  assert.equal(canSign(ALL), true);
  for (const key of Object.keys(ALL) as (keyof typeof ALL)[]) {
    assert.equal(canSign({ ...ALL, [key]: false }), false, key);
  }
});

test('꺼진 버튼 안내는 남은 것 하나를 앞에서부터', () => {
  assert.equal(signGateHint({ ...ALL, readToEnd: false, drawn: false }), '원문을 끝까지 내려 읽어 주세요');
  assert.equal(signGateHint({ ...ALL, drawn: false }), '서명칸에 손으로 이름을 써 주세요');
  assert.equal(signGateHint({ ...ALL, eSignAgree: false }), '두 곳을 모두 체크해 주세요');
  assert.equal(signGateHint(ALL), '');
});

test('끝까지 내림: 원문 끝이 화면 아래(여유 24) 안에 들어와야', () => {
  assert.equal(reachedEnd({ offsetY: 0, viewportHeight: 700 }, null), false);
  assert.equal(reachedEnd({ offsetY: 1000, viewportHeight: 700 }, 1800), false);
  assert.equal(reachedEnd({ offsetY: 1080, viewportHeight: 700 }, 1800), true);
  assert.equal(reachedEnd({ offsetY: 1100, viewportHeight: 700 }, 1800), true);
});

const signing = { status: 'SIGNING' as const, myRole: 'LENDER' as const, document: { version: 1, signatures: [] } };
const signedByMe = { ...signing, document: { version: 1, signatures: [{ role: 'LENDER' as const, signedAt: '2026-12-22T09:42:10Z' }] } };
const signedByPeer = { ...signing, document: { version: 1, signatures: [{ role: 'BORROWER' as const, signedAt: '2026-12-22T09:42:10Z' }] } };
const err = (code: string, status = 409) => ({ code, message: 'x', status });
const fresh = { unread: false, rechecked: false };

test('내 서명이 있는지는 내 역할로만 본다', () => {
  assert.equal(hasMySignature(signedByMe), true);
  assert.equal(hasMySignature(signedByPeer), false);
  assert.equal(hasMySignature(undefined), false);
});

test('503 은 같은 값으로 다시 시도 알림창', () => {
  assert.equal(signFailureNext(err('UPSTREAM_UNAVAILABLE', 503), signing, fresh), 'retry');
});

test('응답 없음, 처리 중: 먼저 한 번 더 읽고, 그래도 내 서명이 없으면 알림창', () => {
  for (const error of [err('TIMEOUT', 0), err('NETWORK_ERROR', 0), err('REQUEST_IN_PROGRESS')]) {
    assert.equal(signFailureNext(error, signing, fresh), 'recheck');
    assert.equal(signFailureNext(error, signing, { unread: false, rechecked: true }), 'retry');
    assert.equal(signFailureNext(error, signedByMe, fresh), 'moved');
    assert.equal(signFailureNext(error, { ...signedByMe, status: 'CONCLUDED' }, fresh), 'moved');
  }
});

test('상대 서명만 있는 SIGNING 은 내 서명이 없는 것', () => {
  assert.equal(signFailureNext(err('TIMEOUT', 0), signedByPeer, { unread: false, rechecked: true }), 'retry');
});

test('상세를 못 읽었으면 화면의 「불러오지 못했어요」가 맡는다', () => {
  assert.equal(signFailureNext(err('TIMEOUT', 0), signing, { unread: true, rechecked: false }), 'unread');
});

test('코드별 할 일', () => {
  assert.equal(signFailureNext(err('IDENTITY_MISMATCH', 403), signing, fresh), 'identity');
  assert.equal(signFailureNext(err('HASH_MISMATCH'), signing, fresh), 'document');
  assert.equal(signFailureNext(err('CONSENT_REQUIRED', 422), signing, fresh), 'consent');
  assert.equal(signFailureNext(err('INVALID_STATE'), signing, fresh), 'other');
  // 이미 서명함: 다시 읽은 상세에 내 서명이 있으니 SignRoute 가 기다림 화면으로
  assert.equal(signFailureNext(err('ALREADY_SIGNED'), signedByMe, fresh), 'moved');
  // 그사이 상대가 끝냄
  assert.equal(signFailureNext(err('INVALID_STATE'), { ...signing, status: 'ENDED' }, fresh), 'moved');
});
