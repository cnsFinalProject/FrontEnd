import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import type { DevFlags } from '../../../store/devState.ts';
import {
  activateMockSignupPerson,
  MOCK_OPENBANKING_TERMS,
  MOCK_RESUME_LOGIN_ID,
  MOCK_SIGNUP_TERMS,
  mockAgreeTerms,
  mockCheckLoginId,
  mockKakaoLogin,
  mockStartSignup,
  mockSubmitIdentity,
  resetSignupMock,
  SIGNUP_REQUEST_TTL_MS,
} from './signup.ts';
import { mockChangePassword, mockCheckPassword, mockLogin, mockWithdraw, resetAuthMock, setMockKakaoOwner } from './auth.ts';
import {
  mockAccountCandidates,
  mockCompleteSignup,
  mockLinkKakao,
  mockMe,
  mockRegisterAccount,
  mockSetPrimaryAccount,
  resetUserMock,
} from './user.ts';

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
  activateMockSignupPerson(body.loginId);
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
  const request = { authorizationCode: 'mock-kakao-code', redirectUri: 'baroborrow://kakao' };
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
  activateMockSignupPerson('mina01');
  assert.equal(mockMe(off).status, 'ACTIVE');
  assert.equal(mockLogin(off, { loginId: 'jun02', password: 'barobaro2@' }).status, 'PENDING');
  assert.equal(mockMe(off).loginId, 'jun02');
  assert.equal(mockMe(off).status, 'PENDING');
});

test('가입 계정의 비밀번호 확인과 바꾸기, 탈퇴는 그 계정 것만 바꾼다(박도윤은 그대로)', () => {
  joinAs('mina01');
  activateMockSignupPerson('mina01');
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
  mockKakaoLogin(off, { authorizationCode: 'mock-code', redirectUri: 'baroborrow://kakao' });
  assert.equal(mockMe(off).loginId, 'doyun_park');
  assert.equal(mockMe(off).status, 'ACTIVE');
});

test('카카오 연동과 카카오 로그인은 같은 기록을 본다: 새로 가입한 사람이 연동하면 다음 카카오 로그인은 그 사람(PR #37 코드레빗)', () => {
  resetUserMock();
  joinAs('mina01');
  assert.equal(mockCompleteSignup(off, finishBody()).status, 'ACTIVE');
  mockLinkKakao(off, { authorizationCode: 'mock-code', redirectUri: 'baroborrow://kakao' });
  assert.equal(mockMe(off).kakaoLinked, true);
  mockLogin(off, { loginId: 'doyun_park', password: 'barobaro1!' });
  const login = mockKakaoLogin(off, { authorizationCode: 'mock-code', redirectUri: 'baroborrow://kakao' });
  assert.equal(login.status, 'ACTIVE');
  assert.equal(mockMe(off).loginId, 'mina01');
  assert.equal(mockMe(off).kakaoLinked, true);
  // 처음으로 되돌리면 다시 박도윤
  resetAuthMock();
  mockKakaoLogin(off, { authorizationCode: 'mock-code', redirectUri: 'baroborrow://kakao' });
  assert.equal(mockMe(off).loginId, 'doyun_park');
});

test('카카오 로그인도 아이디 로그인, 내 정보와 같은 기준으로 가입 대기를 본다: 「주계좌 없음」 박도윤은 가입을 마치기 전 PENDING(PR #37 코드레빗)', () => {
  resetUserMock();
  const pending = { ...off, noMainAccount: true, loginReplacedDevice: true } as DevFlags;
  const kakao = { authorizationCode: 'mock-code', redirectUri: 'baroborrow://kakao' };
  const before = mockKakaoLogin(pending, kakao);
  assert.equal(before.status, 'PENDING');
  assert.equal(before.nextStep, 'ACCOUNT');
  // 가입 전용 토큰은 다른 기기 세션을 끊지 않는다(아이디 로그인과 같게)
  assert.equal(before.replacedOtherDevice, false);
  assert.equal(mockLogin(pending, { loginId: 'doyun_park', password: 'barobaro1!' }).status, 'PENDING');
  assert.equal(mockMe(pending).status, 'PENDING');
  assert.equal(mockCompleteSignup(pending, finishBody(pending), 'doyun_park').status, 'ACTIVE');
  const after = mockKakaoLogin(pending, kakao);
  assert.equal(after.status, 'ACTIVE');
  assert.equal(after.nextStep, 'NONE');
  assert.equal(after.replacedOtherDevice, true);
  assert.equal(mockMe(pending).status, 'ACTIVE');
});

test('카카오가 연결된 새 가입 계정: 가입 완료 전이면 PENDING 으로 그 사람, 마친 뒤에는 ACTIVE(PR #37 코드레빗)', () => {
  resetUserMock();
  const kakao = { authorizationCode: 'mock-code', redirectUri: 'baroborrow://kakao' };
  joinAs('jun02');
  setMockKakaoOwner('jun02');
  mockLogin(off, { loginId: 'doyun_park', password: 'barobaro1!' });
  const before = mockKakaoLogin(off, kakao);
  assert.equal(before.status, 'PENDING');
  assert.equal(before.nextStep, 'ACCOUNT');
  assert.equal(mockMe(off).loginId, 'jun02');
  assert.equal(mockMe(off).status, 'PENDING');
  assert.equal(mockCompleteSignup(off, finishBody()).status, 'ACTIVE');
  assert.equal(mockKakaoLogin(off, kakao).status, 'ACTIVE');
  assert.equal(mockMe(off).status, 'ACTIVE');
});

test('「주계좌 없음」 박도윤 가입 완료도 박도윤 생년월일(1990-05-12)로 PIN 을 막는다(PR #37 코드레빗)', () => {
  resetUserMock();
  const pending = { ...off, noMainAccount: true } as DevFlags;
  const body = finishBody(pending);
  assert.throws(() => mockCompleteSignup(pending, { ...body, pin: '905128', pinConfirm: '905128' }, 'doyun_park'), { code: 'PIN_POLICY', status: 422 });
  assert.equal(mockMe(pending).status, 'PENDING');
  assert.equal(mockCompleteSignup(pending, body, 'doyun_park').status, 'ACTIVE');
});

/** 가입 완료(API-USR-08)에 보낼 값(F1c 후보와 오픈뱅킹 동의 2개) */
function finishBody(flags = off) {
  const candidateId = mockAccountCandidates(flags, 'SIGNUP').items[0].accountRef;
  const consents = MOCK_OPENBANKING_TERMS.map(({ termsId, version }) => ({ termsId, version, agreed: true as const }));
  return { pin: '582917', pinConfirm: '582917', candidateId, consents };
}

test('지금 비밀번호 확인 토큰은 받은 계정에만 쓴다: 다른 계정으로 바꾼 뒤에는 VERIFICATION_TOKEN_INVALID', () => {
  joinAs('mina01');
  activateMockSignupPerson('mina01');
  mockLogin(off, { loginId: 'doyun_park', password: 'barobaro1!' });
  const change = mockCheckPassword({ password: 'barobaro1!', purpose: 'CHANGE_PASSWORD' });
  const withdraw = mockCheckPassword({ password: 'barobaro1!', purpose: 'WITHDRAW' });
  mockLogin(off, { loginId: 'mina01', password: 'barobaro2@' });
  assert.throws(() => mockChangePassword({ verificationToken: change.verificationToken, newPassword: 'barobaro3#', newPasswordConfirm: 'barobaro3#' }), {
    code: 'VERIFICATION_TOKEN_INVALID',
  });
  assert.throws(() => mockWithdraw({ ...off, emptyList: true }, { verificationToken: withdraw.verificationToken, retentionConsent: true }), {
    code: 'VERIFICATION_TOKEN_INVALID',
  });
  // 두 계정 모두 그대로(비밀번호 안 바뀜, 탈퇴 안 됨)
  assert.equal(mockLogin(off, { loginId: 'mina01', password: 'barobaro2@' }).status, 'ACTIVE');
  assert.equal(mockLogin(off, { loginId: 'doyun_park', password: 'barobaro1!' }).status, 'ACTIVE');
});

test('주계좌, 카카오 연동, 계좌 등록(F10b)은 계정마다 따로: 두 계정을 번갈아 써도 서로 덮지 않는다', () => {
  resetUserMock();
  joinAs('mina01');
  mockLogin(off, { loginId: 'doyun_park', password: 'barobaro1!' });
  // 주계좌 바꾸기는 계좌 등록(API-TR-11 CHANGE)부터(PR #39)
  mockRegisterAccount(off, { purpose: 'CHANGE' });
  mockSetPrimaryAccount(off, { candidateId: 'acc-doyun-02' });
  mockLinkKakao(off, { authorizationCode: 'mock-code', redirectUri: 'baroborrow://kakao' });
  mockLogin(off, { loginId: 'mina01', password: 'barobaro2@' });
  assert.equal(mockCompleteSignup(off, finishBody()).status, 'ACTIVE');
  assert.equal(mockMe(off).primaryAccount?.accountRef, 'acc-doyun-01');
  assert.equal(mockMe(off).kakaoLinked, false);
  // 박도윤이 한 계좌 등록은 mina01 에 없다: mina01 은 등록 전이라 바꿀 후보가 비어 있다
  assert.deepEqual(mockAccountCandidates(off, 'CHANGE').items, []);
  mockLogin(off, { loginId: 'doyun_park', password: 'barobaro1!' });
  assert.equal(mockMe(off).primaryAccount?.accountRef, 'acc-doyun-02');
  assert.equal(mockMe(off).kakaoLinked, true);
  assert.notEqual(mockAccountCandidates(off, 'CHANGE').items.length, 0);
});

test('계좌 등록(F10b)은 요청을 보낸 계정에만 남는다: 응답 전에 다른 계정으로 바뀌어도 그 계정은 후보가 그대로 비어 있다', () => {
  resetUserMock();
  joinAs('mina01');
  mockLogin(off, { loginId: 'mina01', password: 'barobaro2@' });
  assert.equal(mockCompleteSignup(off, finishBody()).status, 'ACTIVE');
  // 박도윤이 등록을 보내고(보낸 때 아이디를 적음), 응답 전에 mina01 로 로그인
  mockLogin(off, { loginId: 'doyun_park', password: 'barobaro1!' });
  mockLogin(off, { loginId: 'mina01', password: 'barobaro2@' });
  mockRegisterAccount(off, { purpose: 'CHANGE' }, 'doyun_park');
  // 지금 계정(mina01)은 등록하지 않았으므로 후보도 없고 바꾸기도 안 된다(PR #39 코드레빗)
  assert.deepEqual(mockAccountCandidates(off, 'CHANGE').items, []);
  assert.throws(() => mockSetPrimaryAccount(off, { candidateId: 'acc-doyun-02' }), { code: 'ACCOUNT_NOT_CANDIDATE' });
  // 보낸 계정(박도윤)에는 남아 있다
  mockLogin(off, { loginId: 'doyun_park', password: 'barobaro1!' });
  assert.deepEqual(
    mockAccountCandidates(off, 'CHANGE').items.map((account) => account.accountRef),
    ['acc-doyun-02'],
  );
});

test('가입 완료는 요청을 보낸 계정만 마친다: 응답 전에 다른 계정으로 바뀌어도 그 계정은 그대로', () => {
  resetUserMock();
  joinAs('mina01');
  joinAs('jun02');
  mockLogin(off, { loginId: 'mina01', password: 'barobaro2@' });
  const body = finishBody();
  // 보낸 때 아이디를 적고, 응답 전에 jun02 로 로그인
  mockLogin(off, { loginId: 'jun02', password: 'barobaro2@' });
  assert.equal(mockCompleteSignup(off, body, 'mina01').status, 'ACTIVE');
  assert.equal(mockMe(off).loginId, 'jun02');
  assert.equal(mockMe(off).status, 'PENDING');
  assert.equal(mockLogin(off, { loginId: 'mina01', password: 'barobaro2@' }).status, 'ACTIVE');
  // 보낸 계정이 가입 대기가 아니면(로그인 안 함) 401
  assert.throws(() => mockCompleteSignup(off, body, null), { code: 'UNAUTHENTICATED' });
});

test('잡아 둔 아이디는 가입 요청 30분이 지나면 풀린다(앱이 가입 요청 토큰을 잃어도 영영 묶이지 않음)', () => {
  const start = Date.parse('2027-01-10T10:00:00+09:00');
  const { tokens } = mockStartSignup(off, body, start);
  assert.equal(mockCheckLoginId(off, body.loginId, start + SIGNUP_REQUEST_TTL_MS - 1).available, false);
  assert.equal(mockCheckLoginId(off, body.loginId, start + SIGNUP_REQUEST_TTL_MS).available, true);
  // 아이디 확인이 지난 요청을 지운 뒤에도, 그 토큰으로 약관 동의를 보내면 401 이 아니라 가입 시간 지남(410)
  assert.throws(() => mockAgreeTerms(off, tokens.accessToken, agreeAll, start + SIGNUP_REQUEST_TTL_MS), { code: 'SIGNUP_EXPIRED', status: 410 });
  // 모르는 토큰은 그대로 401
  assert.throws(() => mockAgreeTerms(off, 'mock-signup-unknown', agreeAll, start + SIGNUP_REQUEST_TTL_MS), { code: 'UNAUTHENTICATED', status: 401 });
  // 같은 아이디로 새로 가입을 시작할 수 있다
  assert.equal(mockStartSignup(off, body, start + SIGNUP_REQUEST_TTL_MS).nextStep, 'TERMS');
});

test('가입 요청 30분이 지난 뒤 약관 동의를 보내면 SIGNUP_EXPIRED(410), 다른 아이디로 가입을 시작해 지운 뒤에도 410', () => {
  const start = Date.parse('2027-01-10T10:00:00+09:00');
  const { tokens } = mockStartSignup(off, body, start);
  assert.throws(() => mockAgreeTerms(off, tokens.accessToken, agreeAll, start + SIGNUP_REQUEST_TTL_MS), { code: 'SIGNUP_EXPIRED', status: 410 });
  assert.throws(() => mockAgreeTerms(off, tokens.accessToken, agreeAll, start + SIGNUP_REQUEST_TTL_MS + 1), { code: 'SIGNUP_EXPIRED', status: 410 });
  const other = mockStartSignup(off, { ...body, loginId: 'jun02' }, start).tokens.accessToken;
  mockStartSignup(off, { ...body, loginId: 'mina01' }, start + SIGNUP_REQUEST_TTL_MS);
  assert.throws(() => mockAgreeTerms(off, other, agreeAll, start + SIGNUP_REQUEST_TTL_MS), { code: 'SIGNUP_EXPIRED', status: 410 });
});

test('「주계좌 없음」으로 가입 대기인 박도윤이 가입을 마치면 스위치가 켜져 있어도 그 뒤로는 ACTIVE', () => {
  resetUserMock();
  const pending = { ...off, noMainAccount: true } as DevFlags;
  assert.equal(mockLogin(pending, { loginId: 'doyun_park', password: 'barobaro1!' }).status, 'PENDING');
  assert.equal(mockMe(pending).status, 'PENDING');
  assert.equal(mockCompleteSignup(pending, finishBody(pending)).status, 'ACTIVE');
  assert.equal(mockMe(pending).status, 'ACTIVE');
  assert.equal(mockLogin(pending, { loginId: 'doyun_park', password: 'barobaro1!' }).status, 'ACTIVE');
  // 마친 뒤 다시 보내면 401(가입 전용 토큰이 끝남)
  assert.throws(() => mockCompleteSignup(pending, finishBody(pending)), { code: 'UNAUTHENTICATED' });
  // 처음으로 되돌리면 다시 가입 대기
  resetAuthMock();
  assert.equal(mockMe(pending).status, 'PENDING');
});

test('「주계좌 없음」 가입 완료는 박도윤이 보낸 것만: 가입한 사람도 박도윤도 아닌 아이디는 401, 박도윤은 그대로 가입 대기', () => {
  resetUserMock();
  const pending = { ...off, noMainAccount: true } as DevFlags;
  assert.throws(() => mockCompleteSignup(pending, finishBody(pending), 'ghost01'), { code: 'UNAUTHENTICATED', status: 401 });
  assert.equal(mockMe(pending).status, 'PENDING');
  assert.equal(mockLogin(pending, { loginId: 'doyun_park', password: 'barobaro1!' }).status, 'PENDING');
  // 박도윤이 보낸 것은 된다. null 은 내 정보 목업과 같이 기본 계정 박도윤(새로 고쳐 목업의 로그인 기록이 빈 때)
  assert.equal(mockCompleteSignup(pending, finishBody(pending), 'doyun_park').status, 'ACTIVE');
  resetAuthMock();
  assert.equal(mockCompleteSignup(pending, finishBody(pending), null).status, 'ACTIVE');
  // 스위치가 꺼져 있으면 박도윤은 가입 대기가 아니라 401
  resetAuthMock();
  assert.throws(() => mockCompleteSignup(off, finishBody(), 'doyun_park'), { code: 'UNAUTHENTICATED', status: 401 });
});
