// 가입(F1b)과 카카오 로그인(F1a) 목업 데이터, 주인 탁유진
// 모양: API 명세 초안 v0.6.15 API-USR-01~05(가입), API-USR-03 OPENBANKING(F1c 동의), API-USR-14(카카오 로그인).
// 본인인증까지 마친 사람(가입 대기)은 아래 signupPerson 에 남겨, 내 정보(mockMe)와 가입 완료(user.ts mockCompleteSignup)가 같이 읽는다.
// 가입 요청은 메모리 표 하나로 흉내 낸다: 가입 시작(02)이 가입 요청 토큰을 주고, 약관 동의(04)와 본인인증 확인(05)은 그 토큰만 받는다.
// 본인인증 결과(이름, 생년월일, 휴대폰)는 시험 값이다(피그마 F1b s5 박도윤). 예외는 개발 패널 스위치로 연다(src/store/devState.ts).
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { apiError } from '../../client.ts';
import type { DevFlags } from '../../../store/devState.ts';
import type {
  KakaoLoginRequest,
  LoginIdAvailability,
  LoginResponse,
  SignupIdentityRequest,
  SignupIdentityResponse,
  SignupRequest,
  SignupResponse,
  Terms,
  TermsAgreementRequest,
  TermsAgreementResponse,
  TermsList,
  TermsScope,
} from '../../../types/index.ts';
import { isPasswordValid } from '../../../domain/passwordRules.ts';
import { isLoginIdValid } from '../../../domain/signup.ts';
import {
  activateMockAccount,
  addMockPendingAccount,
  MOCK_LOGIN,
  maskLoginId,
  mockAccountIds,
  mockCurrentLoginId,
  mockDoyunPending,
  mockKakaoOwner,
  setMockCurrentLoginId,
} from './auth.ts';

/** 가입 약관 3개(기능명세 v0.21 F-USR-07, API-USR-03, 12.18 결정). code 는 명세 값 SERVICE, PRIVACY, ESIGN */
export const MOCK_SIGNUP_TERMS: Terms[] = [
  { termsId: 'terms-service', code: 'SERVICE', title: '서비스 이용약관', version: '2026-12-01', required: true, contentUrl: 'https://example.com/terms/service' },
  { termsId: 'terms-privacy', code: 'PRIVACY', title: '개인정보 수집과 이용', version: '2026-12-01', required: true, contentUrl: 'https://example.com/terms/privacy' },
  { termsId: 'terms-esign', code: 'ESIGN', title: '전자서명 방식', version: '2026-12-01', required: true, contentUrl: 'https://example.com/terms/e-signature' },
];

/** 오픈뱅킹 동의 2개(F1c 「은행 연결 동의」, 명세 API-USR-03 code OPENBANKING_INQUIRY, OPENBANKING_WITHDRAW) */
export const MOCK_OPENBANKING_TERMS: Terms[] = [
  { termsId: 'terms-ob-inquiry', code: 'OPENBANKING_INQUIRY', title: '계좌 조회', version: '2026-12-01', required: true, contentUrl: 'https://example.com/terms/openbanking-inquiry' },
  { termsId: 'terms-ob-withdraw', code: 'OPENBANKING_WITHDRAW', title: '출금이체', version: '2026-12-01', required: true, contentUrl: 'https://example.com/terms/openbanking-withdraw' },
];

/** 본인인증 결과 시험 값(피그마 F1b s5). 생년월일 원문은 목업 안에서만(F1d 생년월일 PIN 막기, 피그마 예시 0412) */
const MOCK_PERSON = { name: '박도윤', birthDateMasked: '1999.**.**', phoneMasked: '010-****-2280' };
const MOCK_BIRTH_DATE = '1999-04-12';

/** 본인인증까지 마친 가입 대기 사람. active 는 가입 완료(API-USR-08) 뒤 */
export type MockSignupPerson = { loginId: string; name: string; birthDate: string; phoneMasked: string; active: boolean };

/** a7 진행하던 가입의 아이디(피그마 F1b a7) */
export const MOCK_RESUME_LOGIN_ID = 'doyun99';

const TOKEN_TIME = { accessTokenExpiresAt: '2027-02-19T10:15:00+09:00', refreshTokenExpiresAt: '2027-02-19T10:30:00+09:00' };

/**
 * 가입 요청 하나. password 는 목업 서버 안에서만 둔다(가입 대기 계정 로그인 흉내).
 * unknownShown: 「본인인증 결과 모름」 스위치가 이 요청에 503 을 이미 한 번 줬는지(다음 확인은 성공)
 */
type SignupRequestState = {
  loginId: string;
  password: string;
  agreed: boolean;
  identityVerificationId: string | null;
  unknownShown: boolean;
  /** 가입 시작(API-USR-02) 시각. 30분이 지나면 잡아 둔 아이디를 푼다 */
  startedAt: number;
};

/** 가입 요청(본인인증 전) 유효 시간 30분(docs/frontend.md 가입 요청 토큰). 지나면 그 아이디를 다시 쓸 수 있다 */
export const SIGNUP_REQUEST_TTL_MS = 30 * 60_000;

/** 목업 안 가입 요청들. 키는 가입 요청 토큰 */
const signupMock = {
  seq: 0,
  requests: new Map<string, SignupRequestState>(),
  /** 이 목업에서 본인인증까지 한 사람(아이디별). 내 정보와 가입 완료는 로그인한 아이디의 사람을 쓴다(PR #37 코드레빗) */
  persons: new Map<string, MockSignupPerson>(),
  /** 기한이 지나 지운 가입 요청 토큰. 지운 뒤에 그 토큰으로 다시 와도 401 이 아니라 410(가입 시간 지남)으로 답한다(PR #37 코드레빗) */
  expired: new Set<string>(),
};

export function resetSignupMock(): void {
  signupMock.seq = 0;
  signupMock.requests.clear();
  signupMock.persons.clear();
  signupMock.expired.clear();
}

/**
 * 그 아이디(주지 않으면 지금 로그인한 아이디)로 이 목업에서 가입한(또는 가입 중인) 사람.
 * 박도윤이거나 아무도 로그인하지 않았으면 null
 */
export function mockSignupPerson(loginId: string | null = mockCurrentLoginId()): MockSignupPerson | null {
  return loginId === null ? null : (signupMock.persons.get(loginId) ?? null);
}

/** 가입 완료(API-USR-08) 목업이 부른다. 요청을 보낸 그 사람만 바꾼다 */
export function activateMockSignupPerson(loginId: string): void {
  const person = mockSignupPerson(loginId);
  if (!person) return;
  signupMock.persons.set(person.loginId, { ...person, active: true });
  activateMockAccount(person.loginId);
}

/** 30분이 지난 가입 요청을 지운다(잡아 둔 아이디도 풀림). 앱이 가입 요청 토큰을 잃어도(로그인, 로그아웃) 아이디가 영영 묶이지 않게(PR #37 코드레빗) */
function dropOldRequests(now: number): void {
  for (const [token, state] of signupMock.requests) {
    if (now - state.startedAt >= SIGNUP_REQUEST_TTL_MS) {
      signupMock.requests.delete(token);
      signupMock.expired.add(token);
    }
  }
}

/** 가입 요청 토큰이 살아 있는지. 30분이 지났으면(이미 지웠어도) SIGNUP_EXPIRED(410), 모르는 토큰이면 UNAUTHENTICATED(401) */
function requestOf(token: string, now = Date.now()): SignupRequestState {
  const found = signupMock.requests.get(token);
  if (!found) {
    if (signupMock.expired.has(token)) throw apiError('SIGNUP_EXPIRED', '가입 기한이 지났어요.', 410);
    throw apiError('UNAUTHENTICATED', '가입 정보를 확인하지 못했어요.', 401);
  }
  if (now - found.startedAt >= SIGNUP_REQUEST_TTL_MS) expire(token);
  return found;
}

/** 가입 시간 지남: 그 요청과 잡아 둔 아이디를 풀고 SIGNUP_EXPIRED(410). 다른 요청은 그대로 */
function expire(token: string): never {
  signupMock.requests.delete(token);
  signupMock.expired.add(token);
  throw apiError('SIGNUP_EXPIRED', '가입 기한이 지났어요.', 410);
}

function takenIds(flags: DevFlags, now: number): Set<string> {
  dropOldRequests(now);
  const ids = new Set(mockAccountIds());
  for (const { loginId } of signupMock.requests.values()) ids.add(loginId);
  if (flags.loginIdTaken) ids.add('*');
  return ids;
}

function isTaken(flags: DevFlags, loginId: string, now: number): boolean {
  const ids = takenIds(flags, now);
  return ids.has('*') || ids.has(loginId);
}

/** API-USR-01 아이디 확인. 규칙에 안 맞으면 VALIDATION_FAILED(400). 「이미 쓰는 아이디」 스위치면 available=false */
export function mockCheckLoginId(flags: DevFlags, loginId: string, now = Date.now()): LoginIdAvailability {
  if (!isLoginIdValid(loginId)) throw apiError('VALIDATION_FAILED', '아이디 규칙에 맞지 않아요.', 400);
  return { available: !isTaken(flags, loginId, now) };
}

/** API-USR-02 가입 시작. 아이디를 잡아 두고 가입 요청 토큰을 준다 */
export function mockStartSignup(flags: DevFlags, body: SignupRequest, now = Date.now()): SignupResponse {
  if (!isLoginIdValid(body.loginId)) throw apiError('VALIDATION_FAILED', '아이디 규칙에 맞지 않아요.', 400);
  if (isTaken(flags, body.loginId, now)) throw apiError('LOGIN_ID_TAKEN', '이미 쓰는 아이디예요.', 409);
  if (!isPasswordValid(body.password)) throw apiError('PASSWORD_POLICY', '8자 이상, 영문 소문자, 숫자, 특수문자를 섞어 주세요.', 422);
  if (body.password !== body.passwordConfirm) throw apiError('PASSWORD_CONFIRM_MISMATCH', '비밀번호와 달라요.', 422);
  signupMock.seq += 1;
  const accessToken = `mock-signup-${signupMock.seq}`;
  signupMock.requests.set(accessToken, { loginId: body.loginId, password: body.password, agreed: false, identityVerificationId: null, unknownShown: false, startedAt: now });
  return { nextStep: 'TERMS', tokens: { accessToken, refreshToken: `${accessToken}-refresh`, ...TOKEN_TIME } };
}

/** API-USR-03 약관 목록. SIGNUP 3개(F1b s2), OPENBANKING 2개(F1c) */
export function mockTerms(scope: TermsScope = 'SIGNUP'): TermsList {
  return { items: scope === 'OPENBANKING' ? MOCK_OPENBANKING_TERMS : MOCK_SIGNUP_TERMS };
}

/** API-USR-04 약관 동의. 필수 약관이 모두 같은 버전으로 동의되어야 한다 */
export function mockAgreeTerms(flags: DevFlags, token: string, body: TermsAgreementRequest, now = Date.now()): TermsAgreementResponse {
  const state = requestOf(token, now);
  if (flags.signupExpired) expire(token);
  for (const terms of MOCK_SIGNUP_TERMS.filter((item) => item.required)) {
    const agreed = body.agreements.find((item) => item.termsId === terms.termsId);
    if (!agreed || !agreed.agreed) throw apiError('TERMS_REQUIRED', '필수 약관에 동의해 주세요.', 422);
    if (agreed.version !== terms.version) throw apiError('TERMS_VERSION_MISMATCH', '약관이 바뀌었어요. 다시 확인해 주세요.', 422);
  }
  state.agreed = true;
  state.identityVerificationId = `mock-iv-signup-${signupMock.seq}-${now}`;
  return { agreedAt: new Date(now).toISOString(), nextStep: 'IDENTITY', identityVerificationId: state.identityVerificationId };
}

/**
 * API-USR-05 본인인증 확인. 성공하면 가입 대기(PENDING) 계정과 가입 전용 토큰.
 * 스위치: 결과 모름 a8(503, 요청마다 처음 한 번), 만 19세 미만 a3, 이미 가입 a4, 진행하던 가입 a7, 가입 시간 지남.
 * 성공하면 가입 요청 토큰은 끝나고(다시 부르면 401) 가입 대기 계정이 남는다(같은 아이디는 쓰는 중, 그 아이디와 비밀번호로 로그인하면 F1c 부터)
 */
export function mockSubmitIdentity(flags: DevFlags, token: string, body: SignupIdentityRequest): SignupIdentityResponse {
  const state = requestOf(token);
  if (flags.signupExpired) expire(token);
  if (!state.agreed) throw apiError('TERMS_REQUIRED', '필수 약관에 동의해 주세요.', 422);
  if (body.identityVerificationId !== state.identityVerificationId) {
    throw apiError('IDENTITY_NOT_VERIFIED', '본인인증이 끝나지 않았어요.', 422);
  }
  // 결과 모름은 요청마다 처음 한 번만(웹에서 a8 이 개발 버튼을 가려 스위치를 끌 수 없어도 「다시 확인하기」로 넘어가게)
  if (flags.signupResultUnknown && !state.unknownShown) {
    state.unknownShown = true;
    throw apiError('UPSTREAM_UNAVAILABLE', '본인인증 결과를 확인하지 못했어요.', 503);
  }
  if (flags.signupUnderage) {
    signupMock.requests.delete(token);
    throw apiError('UNDERAGE', '만 19세부터 가입할 수 있어요.', 422);
  }
  if (flags.signupDuplicate) {
    throw { ...apiError('DUPLICATE_IDENTITY', '이미 가입한 계정이 있어요.', 409), details: { maskedLoginId: maskLoginId(MOCK_LOGIN.loginId) } };
  }
  signupMock.requests.delete(token);
  signupMock.persons.set(state.loginId, { loginId: state.loginId, name: MOCK_PERSON.name, birthDate: MOCK_BIRTH_DATE, phoneMasked: MOCK_PERSON.phoneMasked, active: false });
  addMockPendingAccount(state.loginId, state.password);
  const tokens = { accessToken: 'mock-pending-token', refreshToken: 'mock-pending-refresh', ...TOKEN_TIME };
  const base = { status: 'PENDING', nextStep: 'ACCOUNT', ...MOCK_PERSON, tokens } as const;
  return flags.signupResume ? { ...base, resumeLoginId: MOCK_RESUME_LOGIN_ID } : base;
}

/**
 * API-USR-14 카카오 로그인. 목업 카카오가 연결된 계정(처음은 박도윤, 카카오 연동에 성공한 아이디로 바뀜)으로 로그인한다.
 * 그 계정이 가입 대기면 PENDING(F1c 부터), 아니면 ACTIVE. 가입 대기인지는 아이디 로그인(mockLogin), 내 정보(mockMe)와 같은 기준이다.
 * 「카카오 미연동 로그인」 스위치: KAKAO_NOT_LINKED(404) → F1a a1. 인가 값이 비면 KAKAO_AUTH_FAILED(422)
 */
export function mockKakaoLogin(flags: DevFlags, body: KakaoLoginRequest): LoginResponse {
  if (!body.authorizationCode) throw apiError('KAKAO_AUTH_FAILED', '카카오 로그인을 하지 못했어요.', 422);
  if (flags.kakaoNotLinked) throw apiError('KAKAO_NOT_LINKED', '연결된 계정이 없어요.', 404);
  // 연동과 로그인이 같은 기록(mockKakaoOwner)을 본다. 내 정보 목업이 그 사람으로 주게 로그인한 아이디를 적는다(PR #37 코드레빗)
  const owner = mockKakaoOwner();
  // 박도윤은 「주계좌 없음」 스위치를 켜고 가입을 마치기 전(mockDoyunPending), 새로 가입한 사람은 가입 완료 전(active false)이면 가입 대기(PR #37 코드레빗)
  const pending = owner === MOCK_LOGIN.loginId ? mockDoyunPending(flags) : mockSignupPerson(owner)?.active === false;
  setMockCurrentLoginId(owner);
  return {
    tokens: { accessToken: 'mock-access-token', refreshToken: 'mock-refresh-token', ...TOKEN_TIME },
    status: pending ? 'PENDING' : 'ACTIVE',
    nextStep: pending ? 'ACCOUNT' : 'NONE',
    // 가입 전용 토큰은 다른 기기 세션을 끊지 않는다(아이디 로그인과 같게, API-USR-11 설명)
    replacedOtherDevice: pending ? false : flags.loginReplacedDevice,
  };
}
