import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { DevFlags } from '../../../store/devState.ts';
import {
  LOGIN_FAILED_MESSAGE,
  MOCK_LOGIN,
  maskLoginId,
  mockFindLoginId,
  mockLogin,
  mockResetPassword,
  mockVerifyIdentity,
  resetAuthMock,
  VERIFICATION_TOKEN_TTL_MS,
} from './auth.ts';
import { doyunMe } from './user.ts';

// devState.ts 는 zustand 를 불러오므로 테스트는 로그인 목업이 읽는 스위치만 넣어 만든다
const off = { noMainAccount: false, loginReplacedDevice: false, loginRateLimited: false, accountNotFound: false } as DevFlags;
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

const code = (fn: () => unknown) => {
  try {
    fn();
  } catch (error) {
    return (error as { code?: string }).code;
  }
  return 'NO_ERROR';
};

test('계정 찾기 목업: 본인인증 → 아이디 찾기 → 비밀번호 바꾸기 → 새 비밀번호로 로그인 (API-USR-16~18)', () => {
  resetAuthMock();
  const now = 1_000;
  const verified = mockVerifyIdentity({ identityVerificationId: 'mock-iv-1', purpose: 'FIND_LOGIN_ID' }, now);
  assert.equal(verified.name, doyunMe.name);
  const found = mockFindLoginId(off, { verificationToken: verified.verificationToken }, now);
  assert.equal(found.maskedLoginId, maskLoginId(MOCK_LOGIN.loginId));
  assert.equal(found.maskedLoginId, 'doy****');
  // 확인 토큰은 한 번만
  assert.equal(code(() => mockFindLoginId(off, { verificationToken: verified.verificationToken }, now)), 'VERIFICATION_TOKEN_INVALID');
  const reset = (newPassword: string, confirm = newPassword) =>
    code(() => mockResetPassword({ verificationToken: found.passwordResetToken, newPassword, newPasswordConfirm: confirm }, now));
  assert.equal(reset('abc12345'), 'PASSWORD_POLICY');
  assert.equal(reset('newpass1!', 'newpass2!'), 'PASSWORD_CONFIRM_MISMATCH');
  assert.equal(reset(MOCK_LOGIN.password), 'PASSWORD_SAME_AS_BEFORE');
  // 틀린 요청은 토큰을 쓰지 않아 고쳐서 다시 보낼 수 있다
  assert.equal(reset('newpass1!'), 'NO_ERROR');
  assert.equal(reset('other1!aa'), 'VERIFICATION_TOKEN_INVALID');
  assert.equal(code(() => mockLogin(off, MOCK_LOGIN)), 'LOGIN_FAILED');
  assert.equal(mockLogin(off, { loginId: MOCK_LOGIN.loginId, password: 'newpass1!' }).status, 'ACTIVE');
  resetAuthMock();
  assert.equal(mockLogin(off, MOCK_LOGIN).status, 'ACTIVE');
});

test('계정 찾기 목업: 가입 없음, 다른 용도 토큰, 5분 지난 토큰, 인증 안 한 ID', () => {
  resetAuthMock();
  const now = 1_000;
  const first = mockVerifyIdentity({ identityVerificationId: 'mock-iv-1', purpose: 'FIND_LOGIN_ID' }, now);
  assert.equal(code(() => mockFindLoginId(on({ accountNotFound: true }), { verificationToken: first.verificationToken }, now)), 'ACCOUNT_NOT_FOUND');
  const resetToken = mockVerifyIdentity({ identityVerificationId: 'mock-iv-2', purpose: 'RESET_PASSWORD' }, now).verificationToken;
  assert.equal(code(() => mockFindLoginId(off, { verificationToken: resetToken }, now)), 'VERIFICATION_TOKEN_INVALID');
  const late = mockVerifyIdentity({ identityVerificationId: 'mock-iv-3', purpose: 'FIND_LOGIN_ID' }, now).verificationToken;
  assert.equal(code(() => mockFindLoginId(off, { verificationToken: late }, now + VERIFICATION_TOKEN_TTL_MS)), 'VERIFICATION_TOKEN_INVALID');
  assert.equal(code(() => mockVerifyIdentity({ identityVerificationId: 'portone-x', purpose: 'FIND_LOGIN_ID' })), 'IDENTITY_NOT_VERIFIED');
  assert.equal(
    code(() => mockVerifyIdentity({ identityVerificationId: 'mock-iv-4', purpose: 'RESET_PASSWORD', loginId: 'someone' })),
    'IDENTITY_MISMATCH',
  );
  resetAuthMock();
});
