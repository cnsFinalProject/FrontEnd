import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { DevFlags } from '../../../store/devState.ts';
import {
  LOGIN_FAILED_MESSAGE,
  MOCK_LOGIN,
  markMockIdentityVerified,
  maskLoginId,
  mockChangePassword,
  mockCheckPassword,
  mockFindLoginId,
  mockLogin,
  mockResetPassword,
  mockVerifyIdentity,
  mockWithdraw,
  resetAuthMock,
  VERIFICATION_TOKEN_TTL_MS,
} from './auth.ts';
import { doyunMe } from './user.ts';

// devState.ts 는 zustand 를 불러오므로 테스트는 로그인 목업이 읽는 스위치만 넣어 만든다
const off = { noMainAccount: false, loginReplacedDevice: false, loginRateLimited: false, accountNotFound: false, emptyList: false } as DevFlags;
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

test('계정 찾기 목업: 포트원 테스트 창을 마친 ID 는 적어 둔 뒤에만 받는다 (API-USR-16, PR #54 코드레빗)', () => {
  resetAuthMock();
  const now = 1_000;
  const portoneId = '0f6d2c1e-1111-4222-8333-944455556666';
  assert.equal(code(() => mockVerifyIdentity({ identityVerificationId: portoneId, purpose: 'FIND_LOGIN_ID' }, now)), 'IDENTITY_NOT_VERIFIED');
  markMockIdentityVerified(portoneId);
  const verified = mockVerifyIdentity({ identityVerificationId: portoneId, purpose: 'FIND_LOGIN_ID' }, now);
  assert.equal(mockFindLoginId(off, { verificationToken: verified.verificationToken }, now).maskedLoginId, 'doy****');
  // 적어 둔 ID 만 받는다
  assert.equal(code(() => mockVerifyIdentity({ identityVerificationId: 'portone-x', purpose: 'FIND_LOGIN_ID' }, now)), 'IDENTITY_NOT_VERIFIED');
  // 처음으로 돌리면 적어 둔 ID 도 지운다
  resetAuthMock();
  assert.equal(code(() => mockVerifyIdentity({ identityVerificationId: portoneId, purpose: 'FIND_LOGIN_ID' }, now)), 'IDENTITY_NOT_VERIFIED');
});

test('계정 관리 목업: 지금 비밀번호 확인 → 비밀번호 바꾸기 → 새 비밀번호로 로그인 (API-USR-24, 21)', () => {
  resetAuthMock();
  const now = 1_000;
  assert.equal(code(() => mockCheckPassword({ password: 'wrong1!x', purpose: 'CHANGE_PASSWORD' }, now)), 'CURRENT_PASSWORD_MISMATCH');
  const { verificationToken } = mockCheckPassword({ password: MOCK_LOGIN.password, purpose: 'CHANGE_PASSWORD' }, now);
  // 규칙, 확인 칸이 틀리면 토큰을 쓰지 않아 고쳐서 다시 보낼 수 있다
  assert.equal(code(() => mockChangePassword({ verificationToken, newPassword: 'short', newPasswordConfirm: 'short' }, now)), 'PASSWORD_POLICY');
  assert.equal(
    code(() => mockChangePassword({ verificationToken, newPassword: 'newpass1!', newPasswordConfirm: 'newpass1?' }, now)),
    'PASSWORD_CONFIRM_MISMATCH',
  );
  // 지금 비밀번호와 같으면 PASSWORD_SAME_AS_BEFORE(422, 명세 v0.6.90). 토큰도 남는다
  assert.throws(
    () => mockChangePassword({ verificationToken, newPassword: MOCK_LOGIN.password, newPasswordConfirm: MOCK_LOGIN.password }, now),
    (error: { code: string; status: number }) => error.code === 'PASSWORD_SAME_AS_BEFORE' && error.status === 422,
  );
  mockChangePassword({ verificationToken, newPassword: 'newpass1!', newPasswordConfirm: 'newpass1!' }, now);
  // 한 번 쓴 토큰은 다시 못 쓴다
  assert.equal(
    code(() => mockChangePassword({ verificationToken, newPassword: 'other1!x', newPasswordConfirm: 'other1!x' }, now)),
    'VERIFICATION_TOKEN_INVALID',
  );
  assert.equal(code(() => mockLogin(off, MOCK_LOGIN)), 'LOGIN_FAILED');
  assert.equal(mockLogin(off, { ...MOCK_LOGIN, password: 'newpass1!' }).status, 'ACTIVE');
  resetAuthMock();
});

test('계정 관리 목업: 탈퇴 토큰은 비밀번호 바꾸기에 못 쓰고, 5분 지나면 못 씀', () => {
  resetAuthMock();
  const now = 1_000;
  const withdrawToken = mockCheckPassword({ password: MOCK_LOGIN.password, purpose: 'WITHDRAW' }, now).verificationToken;
  assert.equal(
    code(() => mockChangePassword({ verificationToken: withdrawToken, newPassword: 'newpass1!', newPasswordConfirm: 'newpass1!' }, now)),
    'VERIFICATION_TOKEN_INVALID',
  );
  const late = mockCheckPassword({ password: MOCK_LOGIN.password, purpose: 'WITHDRAW' }, now).verificationToken;
  const empty = on({ emptyList: true });
  assert.equal(code(() => mockWithdraw(empty, { verificationToken: late, retentionConsent: true }, now + VERIFICATION_TOKEN_TTL_MS)), 'VERIFICATION_TOKEN_INVALID');
  resetAuthMock();
});

test('계정 관리 목업: 탈퇴는 진행 중 약속이 있으면 막고, 동의가 있어야 하고, 되면 로그인이 막힌다 (API-USR-22)', () => {
  resetAuthMock();
  const now = 1_000;
  const token = () => mockCheckPassword({ password: MOCK_LOGIN.password, purpose: 'WITHDRAW' }, now).verificationToken;
  const verificationToken = token();
  assert.equal(code(() => mockWithdraw(off, { verificationToken, retentionConsent: true }, now)), 'WITHDRAWAL_BLOCKED');
  const empty = on({ emptyList: true });
  assert.equal(code(() => mockWithdraw(empty, { verificationToken, retentionConsent: false }, now)), 'CONSENT_REQUIRED');
  // 막히거나 동의가 없던 요청은 토큰을 쓰지 않는다
  mockWithdraw(empty, { verificationToken, retentionConsent: true }, now);
  assert.equal(code(() => mockLogin(off, MOCK_LOGIN)), 'ACCOUNT_WITHDRAWN');
  resetAuthMock();
  assert.equal(mockLogin(off, MOCK_LOGIN).status, 'ACTIVE');
});
