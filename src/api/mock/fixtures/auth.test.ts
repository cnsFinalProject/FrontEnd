import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { DevFlags } from '../../../store/devState.ts';
import { LOGIN_FAILED_MESSAGE, MOCK_LOGIN, mockLogin } from './auth.ts';
import { doyunMe } from './user.ts';

// devState.ts 는 zustand 를 불러오므로 테스트는 로그인 목업이 읽는 스위치만 넣어 만든다
const off = { noMainAccount: false, loginReplacedDevice: false, loginRateLimited: false } as DevFlags;
const on = (patch: Partial<DevFlags>): DevFlags => ({ ...off, ...patch });

test('로그인 목업: 목업 계정이면 ACTIVE, nextStep=NONE (API-USR-11)', () => {
  const result = mockLogin(off, MOCK_LOGIN);
  assert.equal(result.status, 'ACTIVE');
  assert.equal(result.nextStep, 'NONE');
  assert.equal(result.replacedOtherDevice, false);
  assert.ok(result.tokens.accessToken.length > 0);
  // 목업 아이디는 내 정보 목업과 같은 사람
  assert.equal(MOCK_LOGIN.loginId, doyunMe.loginId);
});

test('로그인 목업: 「주계좌 없음」이면 가입 대기(PENDING, nextStep=ACCOUNT), 다른 기기는 끊지 않음', () => {
  const result = mockLogin(on({ noMainAccount: true, loginReplacedDevice: true }), MOCK_LOGIN);
  assert.equal(result.status, 'PENDING');
  assert.equal(result.nextStep, 'ACCOUNT');
  assert.equal(result.replacedOtherDevice, false);
});

test('로그인 목업: 「다른 기기 로그인 끊음」이면 replacedOtherDevice=true (F-USR-14)', () => {
  assert.equal(mockLogin(on({ loginReplacedDevice: true }), MOCK_LOGIN).replacedOtherDevice, true);
});

test('로그인 목업: 아이디나 비밀번호가 다르면 LOGIN_FAILED(401), 어느 쪽인지 구분하지 않음', () => {
  for (const body of [
    { loginId: MOCK_LOGIN.loginId, password: 'wrong-pass1!' },
    { loginId: 'nobody', password: MOCK_LOGIN.password },
  ]) {
    assert.throws(
      () => mockLogin(off, body),
      (error: unknown) => {
        const e = error as { code: string; status: number; message: string };
        return e.code === 'LOGIN_FAILED' && e.status === 401 && e.message === LOGIN_FAILED_MESSAGE;
      },
    );
  }
});

test('로그인 목업: 「로그인 너무 많이 시도」면 맞게 넣어도 RATE_LIMITED(429)', () => {
  assert.throws(
    () => mockLogin(on({ loginRateLimited: true }), MOCK_LOGIN),
    (error: unknown) => (error as { code: string; status: number }).code === 'RATE_LIMITED' && (error as { status: number }).status === 429,
  );
});
