import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import type { DevFlags } from '../../../store/devState.ts';
import {
  MOCK_RESUME_LOGIN_ID,
  MOCK_SIGNUP_TERMS,
  mockAgreeTerms,
  mockCheckLoginId,
  mockKakaoLogin,
  mockStartSignup,
  mockSubmitIdentity,
  resetSignupMock,
} from './signup.ts';

const off = {
  loginIdTaken: false,
  signupUnderage: false,
  signupDuplicate: false,
  signupResume: false,
  signupResultUnknown: false,
  signupExpired: false,
  kakaoNotLinked: false,
  loginReplacedDevice: false,
} as DevFlags;

const body = { loginId: 'doyun99', password: 'barobaro1!', passwordConfirm: 'barobaro1!' };
const agreeAll = { agreements: MOCK_SIGNUP_TERMS.map(({ termsId, version }) => ({ termsId, version, agreed: true as const })) };

/** 가입 시작 + 약관 동의까지 하고 토큰과 본인인증 ID 를 돌려준다 */
function readyForIdentity(flags = off) {
  const token = mockStartSignup(flags, body).tokens.accessToken;
  const { identityVerificationId } = mockAgreeTerms(flags, token, agreeAll);
  return { token, identityVerificationId };
}

beforeEach(() => resetSignupMock());

test('아이디 확인: 목업 계정 아이디는 못 쓰고 새 아이디는 쓸 수 있다, 규칙 밖은 VALIDATION_FAILED', () => {
  assert.deepEqual(mockCheckLoginId(off, 'doyun99'), { available: true });
  assert.deepEqual(mockCheckLoginId({ ...off, loginIdTaken: true }, 'doyun99'), { available: false });
  assert.throws(() => mockCheckLoginId(off, 'ab'), { code: 'VALIDATION_FAILED' });
});

test('가입 시작: 잡아 둔 아이디는 다음 사람에게 쓰는 중, 규칙과 확인 오류', () => {
  assert.equal(mockStartSignup(off, body).nextStep, 'TERMS');
  assert.deepEqual(mockCheckLoginId(off, 'doyun99'), { available: false });
  assert.throws(() => mockStartSignup(off, body), { code: 'LOGIN_ID_TAKEN', status: 409 });
  assert.throws(() => mockStartSignup(off, { ...body, loginId: 'other1', password: 'short' }), { code: 'PASSWORD_POLICY' });
  assert.throws(() => mockStartSignup(off, { ...body, loginId: 'other2', passwordConfirm: 'barobaro2!' }), { code: 'PASSWORD_CONFIRM_MISMATCH' });
});

test('약관 동의: 필수 3개를 모두 같은 버전으로, 없으면 TERMS_REQUIRED', () => {
  const token = mockStartSignup(off, body).tokens.accessToken;
  assert.throws(() => mockAgreeTerms(off, token, { agreements: agreeAll.agreements.slice(0, 2) }), { code: 'TERMS_REQUIRED' });
  const changed = { agreements: agreeAll.agreements.map((item) => ({ ...item, version: 'old' })) };
  assert.throws(() => mockAgreeTerms(off, token, changed), { code: 'TERMS_VERSION_MISMATCH' });
  assert.equal(mockAgreeTerms(off, token, agreeAll).nextStep, 'IDENTITY');
  assert.throws(() => mockAgreeTerms(off, 'nope', agreeAll), { code: 'UNAUTHENTICATED', status: 401 });
});

test('본인인증 확인: 성공하면 PENDING 과 가입 전용 토큰, 그 뒤 같은 토큰은 401', () => {
  const { token, identityVerificationId } = readyForIdentity();
  const result = mockSubmitIdentity(off, token, { identityVerificationId });
  assert.equal(result.status, 'PENDING');
  assert.equal(result.nextStep, 'ACCOUNT');
  assert.equal(result.resumeLoginId, undefined);
  assert.throws(() => mockSubmitIdentity(off, token, { identityVerificationId }), { code: 'UNAUTHENTICATED' });
});

test('본인인증 확인: 다른 ID 는 a2, 결과 모름은 a8 뒤 다시 확인하면 성공', () => {
  const { token, identityVerificationId } = readyForIdentity();
  assert.throws(() => mockSubmitIdentity(off, token, { identityVerificationId: 'mock-iv-9' }), { code: 'IDENTITY_NOT_VERIFIED' });
  assert.throws(() => mockSubmitIdentity({ ...off, signupResultUnknown: true }, token, { identityVerificationId }), {
    code: 'UPSTREAM_UNAVAILABLE',
    status: 503,
  });
  assert.equal(mockSubmitIdentity(off, token, { identityVerificationId }).status, 'PENDING');
});

test('본인인증 확인: 만 19세 미만 a3, 이미 가입 a4(가린 아이디), 진행하던 가입 a7', () => {
  const minor = readyForIdentity();
  assert.throws(() => mockSubmitIdentity({ ...off, signupUnderage: true }, minor.token, { identityVerificationId: minor.identityVerificationId }), {
    code: 'UNDERAGE',
  });
  resetSignupMock();
  const dup = readyForIdentity();
  assert.throws(
    () => mockSubmitIdentity({ ...off, signupDuplicate: true }, dup.token, { identityVerificationId: dup.identityVerificationId }),
    (error: { code: string; details?: { maskedLoginId?: string } }) => error.code === 'DUPLICATE_IDENTITY' && error.details?.maskedLoginId === 'doy****',
  );
  const resume = mockSubmitIdentity({ ...off, signupResume: true }, dup.token, { identityVerificationId: dup.identityVerificationId });
  assert.equal(resume.resumeLoginId, MOCK_RESUME_LOGIN_ID);
});

test('가입 시간 지남: 약관 동의와 본인인증 확인 모두 SIGNUP_EXPIRED(410)', () => {
  const { token, identityVerificationId } = readyForIdentity();
  assert.throws(() => mockSubmitIdentity({ ...off, signupExpired: true }, token, { identityVerificationId }), { code: 'SIGNUP_EXPIRED', status: 410 });
  assert.throws(() => mockAgreeTerms({ ...off, signupExpired: true }, token, agreeAll), { code: 'SIGNUP_EXPIRED' });
});

test('카카오 로그인: 연동됐으면 ACTIVE, 미연동 스위치면 KAKAO_NOT_LINKED(404)', () => {
  const request = { authorizationCode: 'mock-kakao-code', redirectUri: 'barobaro://kakao' };
  assert.equal(mockKakaoLogin(off, request).status, 'ACTIVE');
  assert.throws(() => mockKakaoLogin({ ...off, kakaoNotLinked: true }, request), { code: 'KAKAO_NOT_LINKED', status: 404 });
  assert.throws(() => mockKakaoLogin(off, { ...request, authorizationCode: '' }), { code: 'KAKAO_AUTH_FAILED' });
});
