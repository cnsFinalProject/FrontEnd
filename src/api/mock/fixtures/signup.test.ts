import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import type { DevFlags } from '../../../store/devState.ts';
import {
  activateMockSignupPerson,
  MOCK_RESUME_LOGIN_ID,
  MOCK_SIGNUP_TERMS,
  mockAgreeTerms,
  mockCheckLoginId,
  mockKakaoLogin,
  mockStartSignup,
  mockSubmitIdentity,
  resetSignupMock,
} from './signup.ts';
import { mockChangePassword, mockCheckPassword, mockLogin, mockWithdraw, resetAuthMock } from './auth.ts';
import { mockMe, resetUserMock } from './user.ts';

const off = {
  loginIdTaken: false,
  signupUnderage: false,
  signupDuplicate: false,
  signupResume: false,
  signupResultUnknown: false,
  signupExpired: false,
  kakaoNotLinked: false,
  loginReplacedDevice: false,
  loginRateLimited: false,
  noMainAccount: false,
} as DevFlags;

const body = { loginId: 'doyun99', password: 'barobaro1!', passwordConfirm: 'barobaro1!' };
const agreeAll = { agreements: MOCK_SIGNUP_TERMS.map(({ termsId, version }) => ({ termsId, version, agreed: true as const })) };

/** 가입 시작 + 약관 동의까지 하고 토큰과 본인인증 ID 를 돌려준다 */
function readyForIdentity(flags = off) {
  const token = mockStartSignup(flags, body).tokens.accessToken;
  const { identityVerificationId } = mockAgreeTerms(flags, token, agreeAll);
  return { token, identityVerificationId };
}

beforeEach(() => {
  resetSignupMock();
  resetAuthMock();
});

test('아이디 확인: 목업 계정 아이디는 못 쓰고 새 아이디는 쓸 수 있다, 규칙 밖은 VALIDATION_FAILED', () => {
  assert.deepEqual(mockCheckLoginId(off, 'doyun99'), { available: true });
  assert.deepEqual(mockCheckLoginId({ ...off, loginIdTaken: true }, 'doyun99'), { available: false });
  assert.throws(() => mockCheckLoginId(off, 'ab'), { code: 'VALIDATION_FAILED' });
});

test('가입 시작: 잡아 둔 아이디는 다음 사람에게 쓰는 중, 규칙과 확인 오류', () => {
  assert.equal(mockStartSignup(off, body).nextStep, 'TERMS');
  assert.deepEqual(mockCheckLoginId(off, 'doyun99'), { available: false });
  assert.throws(() => mockStartSignup(off, body), { code: 'LOGIN_ID_TAKEN', status: 409 });
  assert.throws(() => mockStartSignup(off, { ...body, loginId: 'other1', password: 'short' }), { code: 'PASSWORD_POLICY', status: 422 });
  assert.throws(() => mockStartSignup(off, { ...body, loginId: 'other2', passwordConfirm: 'barobaro2!' }), { code: 'PASSWORD_CONFIRM_MISMATCH', status: 422 });
});

test('약관 동의: 필수 3개를 모두 같은 버전으로, 없으면 TERMS_REQUIRED', () => {
  const token = mockStartSignup(off, body).tokens.accessToken;
  assert.throws(() => mockAgreeTerms(off, token, { agreements: agreeAll.agreements.slice(0, 2) }), { code: 'TERMS_REQUIRED', status: 422 });
  const changed = { agreements: agreeAll.agreements.map((item) => ({ ...item, version: 'old' })) };
  assert.throws(() => mockAgreeTerms(off, token, changed), { code: 'TERMS_VERSION_MISMATCH', status: 422 });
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

test('가입한 계정은 남는다: 같은 아이디는 쓰는 중, 그 아이디와 비밀번호로 로그인하면 가입 대기(F1c 부터)', () => {
  const { token, identityVerificationId } = readyForIdentity();
  mockSubmitIdentity(off, token, { identityVerificationId });
  assert.deepEqual(mockCheckLoginId(off, body.loginId), { available: false });
  const login = mockLogin(off, { loginId: body.loginId, password: body.password });
  assert.equal(login.status, 'PENDING');
  assert.equal(login.nextStep, 'ACCOUNT');
  assert.throws(() => mockLogin(off, { loginId: body.loginId, password: 'barobaro2!' }), { code: 'LOGIN_FAILED', status: 401 });
});

test('내 정보 목업은 로그인한 계정을 준다: 가입하던 중 박도윤으로 로그인하면 박도윤(PR #37 리뷰)', () => {
  resetUserMock();
  const { token, identityVerificationId } = readyForIdentity();
  mockSubmitIdentity(off, token, { identityVerificationId });
  assert.equal(mockMe(off).loginId, body.loginId);
  assert.equal(mockMe(off).status, 'PENDING');
  mockLogin(off, { loginId: 'doyun_park', password: 'barobaro1!' });
  assert.equal(mockMe(off).loginId, 'doyun_park');
  assert.equal(mockMe(off).status, 'ACTIVE');
  mockLogin(off, { loginId: body.loginId, password: body.password });
  assert.equal(mockMe(off).loginId, body.loginId);
});

test('가입 완료(API-USR-08) 뒤에는 그 아이디 로그인이 ACTIVE', () => {
  const { token, identityVerificationId } = readyForIdentity();
  mockSubmitIdentity(off, token, { identityVerificationId });
  activateMockSignupPerson();
  assert.equal(mockLogin(off, { loginId: body.loginId, password: body.password }).status, 'ACTIVE');
});

test('본인인증 확인: 다른 ID 는 a2, 결과 모름은 스위치를 켠 채로도 처음 한 번만 a8, 다시 확인하면 성공', () => {
  const { token, identityVerificationId } = readyForIdentity();
  assert.throws(() => mockSubmitIdentity(off, token, { identityVerificationId: 'mock-iv-9' }), { code: 'IDENTITY_NOT_VERIFIED', status: 422 });
  const unknown = { ...off, signupResultUnknown: true };
  assert.throws(() => mockSubmitIdentity(unknown, token, { identityVerificationId }), { code: 'UPSTREAM_UNAVAILABLE', status: 503 });
  assert.equal(mockSubmitIdentity(unknown, token, { identityVerificationId }).status, 'PENDING');
});

test('본인인증 확인: 만 19세 미만 a3, 이미 가입 a4(가린 아이디), 진행하던 가입 a7', () => {
  const minor = readyForIdentity();
  assert.throws(() => mockSubmitIdentity({ ...off, signupUnderage: true }, minor.token, { identityVerificationId: minor.identityVerificationId }), {
    code: 'UNDERAGE',
    status: 422,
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

test('가입 시간 지남: 약관 동의와 본인인증 확인 모두 SIGNUP_EXPIRED(410), 잡은 아이디는 풀려 같은 아이디로 다시 시작', () => {
  const expired = { ...off, signupExpired: true };
  const atTerms = mockStartSignup(off, body).tokens.accessToken;
  assert.throws(() => mockAgreeTerms(expired, atTerms, agreeAll), { code: 'SIGNUP_EXPIRED', status: 410 });
  assert.deepEqual(mockCheckLoginId(off, body.loginId), { available: true });

  const { token, identityVerificationId } = readyForIdentity();
  assert.throws(() => mockSubmitIdentity(expired, token, { identityVerificationId }), { code: 'SIGNUP_EXPIRED', status: 410 });
  assert.deepEqual(mockCheckLoginId(off, body.loginId), { available: true });
  assert.equal(readyForIdentity().identityVerificationId.startsWith('mock-iv-signup-'), true);
});

test('카카오 로그인: 연동됐으면 ACTIVE, 미연동 스위치면 KAKAO_NOT_LINKED(404)', () => {
  const request = { authorizationCode: 'mock-kakao-code', redirectUri: 'barobaro://kakao' };
  assert.equal(mockKakaoLogin(off, request).status, 'ACTIVE');
  assert.throws(() => mockKakaoLogin({ ...off, kakaoNotLinked: true }, request), { code: 'KAKAO_NOT_LINKED', status: 404 });
  assert.throws(() => mockKakaoLogin(off, { ...request, authorizationCode: '' }), { code: 'KAKAO_AUTH_FAILED', status: 422 });
});

/** 다른 아이디로 가입 시작부터 본인인증 확인까지 */
function joinAs(loginId: string, password = 'barobaro2@') {
  const token = mockStartSignup(off, { loginId, password, passwordConfirm: password }).tokens.accessToken;
  const { identityVerificationId } = mockAgreeTerms(off, token, agreeAll);
  mockSubmitIdentity(off, token, { identityVerificationId });
}

test('가입자 A, B 를 만들고 A 로 로그인해 가입을 마치면 A 만 ACTIVE, B 는 PENDING 그대로', () => {
  resetUserMock();
  joinAs('mina01');
  joinAs('jun02');
  mockLogin(off, { loginId: 'mina01', password: 'barobaro2@' });
  assert.equal(mockMe(off).loginId, 'mina01');
  activateMockSignupPerson();
  assert.equal(mockMe(off).status, 'ACTIVE');
  assert.equal(mockLogin(off, { loginId: 'jun02', password: 'barobaro2@' }).status, 'PENDING');
  assert.equal(mockMe(off).loginId, 'jun02');
  assert.equal(mockMe(off).status, 'PENDING');
});

test('가입 계정의 비밀번호 확인과 바꾸기, 탈퇴는 그 계정 것만 바꾼다(박도윤은 그대로)', () => {
  joinAs('mina01');
  activateMockSignupPerson();
  mockLogin(off, { loginId: 'mina01', password: 'barobaro2@' });
  assert.throws(() => mockCheckPassword({ password: 'barobaro1!', purpose: 'CHANGE_PASSWORD' }), { code: 'CURRENT_PASSWORD_MISMATCH' });
  const { verificationToken } = mockCheckPassword({ password: 'barobaro2@', purpose: 'CHANGE_PASSWORD' });
  mockChangePassword({ verificationToken, newPassword: 'barobaro3#', newPasswordConfirm: 'barobaro3#' });
  assert.equal(mockLogin(off, { loginId: 'mina01', password: 'barobaro3#' }).status, 'ACTIVE');
  const withdraw = mockCheckPassword({ password: 'barobaro3#', purpose: 'WITHDRAW' });
  mockWithdraw({ ...off, emptyList: true }, { verificationToken: withdraw.verificationToken, retentionConsent: true });
  assert.throws(() => mockLogin(off, { loginId: 'mina01', password: 'barobaro3#' }), { code: 'ACCOUNT_WITHDRAWN' });
  assert.equal(mockLogin(off, { loginId: 'doyun_park', password: 'barobaro1!' }).status, 'ACTIVE');
});

test('가입 대기에서 카카오로 로그인하면 내 정보는 박도윤(카카오가 연결된 계정)', () => {
  resetUserMock();
  joinAs('mina01');
  assert.equal(mockMe(off).loginId, 'mina01');
  mockKakaoLogin(off, { authorizationCode: 'mock-code', redirectUri: 'barobaro://kakao' });
  assert.equal(mockMe(off).loginId, 'doyun_park');
  assert.equal(mockMe(off).status, 'ACTIVE');
});
