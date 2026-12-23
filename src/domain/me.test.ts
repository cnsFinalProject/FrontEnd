import assert from 'node:assert/strict';
import { test } from 'node:test';

import { accountChangeNote, accountLine, alertDays, alertDaysLabel, closedCountText, contractIdParam, holderText, kakaoStateText, registerBroken, registerFailure } from './me.ts';

test('F10a 끝난 약속 건수와 카카오 연결 글', () => {
  assert.equal(closedCountText(4), '4건');
  assert.equal(closedCountText(0), '0건');
  assert.equal(closedCountText(undefined), null);
  assert.equal(kakaoStateText(false), '연결 안 됨');
  assert.equal(kakaoStateText(true), '연결됨');
});

test('F10b 안내 한 줄: 약속이 있으면 건수, 없거나 모르면 건수 없이', () => {
  assert.equal(accountChangeNote(3), '약속 3건은 그대로, 다음 돈부터 새 계좌로 오가요');
  assert.equal(accountChangeNote(0), '다음 돈부터 새 계좌로 오가요');
  assert.equal(accountChangeNote(undefined), '다음 돈부터 새 계좌로 오가요');
});

test('계좌 한 줄과 명의는 서버가 가린 번호 그대로', () => {
  const account = { accountRef: 'a', bankCode: '088', bankName: '모의은행', productName: '모의은행 입출금', maskedNumber: '110-***-***482' };
  assert.equal(accountLine(account), '모의은행 110-***-***482');
  assert.equal(holderText('박도윤'), '박도윤 명의');
});

test('계좌 등록 실패 나누기: 503, 500, 네트워크, 시간 초과는 a2, 401 은 로그인, 400 은 a2 와 로그', () => {
  assert.equal(registerFailure('UPSTREAM_UNAVAILABLE', 503), 'a2');
  assert.equal(registerFailure('INTERNAL_ERROR', 500), 'a2');
  assert.equal(registerFailure('NETWORK_ERROR', 0), 'a2');
  assert.equal(registerFailure('TIMEOUT', 0), 'a2');
  assert.equal(registerFailure(undefined, undefined), 'a2');
  assert.equal(registerFailure('UNAUTHENTICATED', 401), 'login');
  assert.equal(registerFailure('SESSION_REPLACED', 401), 'replaced');
  assert.equal(registerFailure('SIGNUP_EXPIRED', 410), 'signupExpired');
  assert.equal(registerFailure('VALIDATION_FAILED', 400), 'a2Bug');
});

test('TESTBED 인데 authorizeUrl 이 비면 서버 문제(a2), MOCK 은 괜찮다', () => {
  assert.equal(registerBroken({ mode: 'TESTBED', authorizeUrl: null }), true);
  assert.equal(registerBroken({ mode: 'TESTBED', authorizeUrl: '' }), true);
  assert.equal(registerBroken({ mode: 'TESTBED', authorizeUrl: 'https://testbed.example/authorize' }), false);
  assert.equal(registerBroken({ mode: 'MOCK', authorizeUrl: null }), false);
});

test('F10h 알림 날: 먼 날부터, 겹친 값과 이상한 값은 뺀다', () => {
  assert.deepEqual(alertDays([1, 3, 5, 7]), [7, 5, 3, 1]);
  assert.deepEqual(alertDays([10, 1, 10, 0, -1, 1.5]), [10, 1]);
  assert.deepEqual(alertDays([]), []);
  assert.equal(alertDaysLabel([3, 1]), '갚는 날 3일 전, 1일 전에 알려요');
});

test('F10h 로 넘어온 약속 번호: 숫자만 받는다', () => {
  assert.equal(contractIdParam('42'), 42);
  assert.equal(contractIdParam(['42', '7']), 42);
  for (const raw of [undefined, '', '0', '-1', '4x', '../me']) assert.equal(contractIdParam(raw), undefined, String(raw));
});
