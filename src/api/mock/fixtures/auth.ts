// 로그인과 계정 찾기(auth) 목업 데이터, 주인 탁유진
// 모양: API 명세 초안 v0.6.15 API-USR-11 POST /auth/login 응답(LoginResponse), API-USR-16~18 계정 찾기(12.17 더함).
// 목업 계정은 내 정보 목업(user.ts)의 박도윤 하나다. 아이디는 doyunMe.loginId 를 그대로 쓴다.
// 비밀번호는 목업 전용 시험 값이다(실제 계정과 상관없음). 가입 규칙(8자 이상, 영문 소문자, 숫자, 특수문자)을 지킨다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { apiError } from '../../client.ts';
import type { DevFlags } from '../../../store/devState.ts';
import type {
  FindLoginIdRequest,
  FindLoginIdResponse,
  IdentityPurpose,
  IdentityVerificationRequest,
  IdentityVerificationResponse,
  LoginRequest,
  LoginResponse,
  PasswordResetRequest,
} from '../../../types/index.ts';
import { isPasswordValid } from '../../../domain/passwordRules.ts';
import { doyunMe } from './user.ts';

/** 목업에서 로그인되는 아이디와 비밀번호(시험 값) */
export const MOCK_LOGIN: LoginRequest = { loginId: doyunMe.loginId, password: 'barobaro1!' };

/** F-USR-03: 아이디와 비밀번호 중 어느 쪽이 틀렸는지 구분하지 않는다 */
export const LOGIN_FAILED_MESSAGE = '아이디나 비밀번호가 맞지 않아요.';

/** 목업 글. 실제 글은 서버가 준다(명세에 글이 없음, src/api/MISSING.md) */
export const LOGIN_RATE_LIMITED_MESSAGE = '로그인을 너무 많이 시도했어요. 잠시 뒤 다시 해 주세요.';

/**
 * 목업 안에서 바뀐 값. 비밀번호를 바꾸면(API-USR-18) 그 뒤 로그인은 새 비밀번호로 된다.
 * 확인 토큰은 5분, 한 번만, 용도에 묶인다(API-USR-16 설명).
 */
const authMock = {
  password: MOCK_LOGIN.password,
  seq: 0,
  tokens: new Map<string, { purpose: IdentityPurpose; expiresAt: number }>(),
};

/** 바꾼 비밀번호와 받은 확인 토큰을 처음으로 되돌린다(테스트, 개발 패널) */
export function resetAuthMock(): void {
  authMock.password = MOCK_LOGIN.password;
  authMock.seq = 0;
  authMock.tokens.clear();
}

/** 확인 토큰 유효 시간 5분(API-USR-16) */
export const VERIFICATION_TOKEN_TTL_MS = 5 * 60_000;

/** 목업 계정의 가입한 때와 본인 정보(시험 값) */
const MOCK_JOINED_AT = '2026-10-02T14:20:00+09:00';
const MOCK_IDENTITY = { birthDateMasked: '1999.04.**', phoneMasked: '010-****-2280' };

function issueToken(purpose: IdentityPurpose, now: number): string {
  authMock.seq += 1;
  const token = `mock-verify-${purpose.toLowerCase()}-${authMock.seq}`;
  authMock.tokens.set(token, { purpose, expiresAt: now + VERIFICATION_TOKEN_TTL_MS });
  return token;
}

/** 토큰이 그 용도로 아직 쓸 수 있는지. 아니면 VERIFICATION_TOKEN_INVALID(400) */
function checkToken(token: string, purpose: IdentityPurpose, now: number): void {
  const found = authMock.tokens.get(token);
  if (!found || found.purpose !== purpose || found.expiresAt <= now) {
    authMock.tokens.delete(token);
    throw apiError('VERIFICATION_TOKEN_INVALID', '본인인증을 다시 해 주세요.', 400);
  }
}

/** 서버가 가린 아이디 모양(피그마 「doy****」: 앞 3글자 + 별 4개) */
export function maskLoginId(loginId: string): string {
  return `${loginId.slice(0, 3)}****`;
}

/**
 * API-USR-16 본인인증 확인 토큰.
 * - 인증 ID 는 목업 문자 인증(src/lib/identity.ts)이 준 「mock-iv-」 값만 받는다. 아니면 IDENTITY_NOT_VERIFIED(400)
 * - 아이디를 같이 보냈는데 목업 계정이 아니면 IDENTITY_MISMATCH(400)
 */
export function mockVerifyIdentity(body: IdentityVerificationRequest, now = Date.now()): IdentityVerificationResponse {
  if (!body.identityVerificationId.startsWith('mock-iv-')) {
    throw apiError('IDENTITY_NOT_VERIFIED', '본인인증이 끝나지 않았어요.', 400);
  }
  if (body.loginId !== undefined && body.loginId !== MOCK_LOGIN.loginId) {
    throw apiError('IDENTITY_MISMATCH', '아이디와 본인 정보가 맞지 않아요.', 400);
  }
  return { verificationToken: issueToken(body.purpose, now), name: doyunMe.name, ...MOCK_IDENTITY };
}

/**
 * API-USR-17 아이디 찾기. 확인 토큰(FIND_LOGIN_ID)은 쓰면 없어진다.
 * 「가입한 아이디 없음」 스위치: ACCOUNT_NOT_FOUND(404) → F1h a3
 */
export function mockFindLoginId(flags: DevFlags, body: FindLoginIdRequest, now = Date.now()): FindLoginIdResponse {
  checkToken(body.verificationToken, 'FIND_LOGIN_ID', now);
  authMock.tokens.delete(body.verificationToken);
  if (flags.accountNotFound) throw apiError('ACCOUNT_NOT_FOUND', '이 본인 정보로 가입한 계정이 없어요.', 404);
  return {
    maskedLoginId: maskLoginId(MOCK_LOGIN.loginId),
    createdAt: MOCK_JOINED_AT,
    passwordResetToken: issueToken('RESET_PASSWORD', now),
  };
}

/**
 * API-USR-18 비밀번호 재설정. 성공하면 목업 비밀번호가 바뀐다.
 * 규칙, 확인, 지금 비밀번호와 같음을 먼저 보고 토큰은 성공할 때만 쓴다(틀려서 고쳐 다시 보낼 수 있게).
 * 실서버가 틀린 요청에도 토큰을 없애는지는 명세에 없다(src/api/MISSING.md).
 */
export function mockResetPassword(body: PasswordResetRequest, now = Date.now()): void {
  checkToken(body.verificationToken, 'RESET_PASSWORD', now);
  if (!isPasswordValid(body.newPassword)) {
    throw apiError('PASSWORD_POLICY', '8자 이상, 영문 소문자, 숫자, 특수문자를 섞어 주세요.', 400);
  }
  if (body.newPassword !== body.newPasswordConfirm) {
    throw apiError('PASSWORD_CONFIRM_MISMATCH', '새 비밀번호와 달라요.', 400);
  }
  if (body.newPassword === authMock.password) {
    throw apiError('PASSWORD_SAME_AS_BEFORE', '지금 비밀번호와 같아요.', 400);
  }
  authMock.tokens.delete(body.verificationToken);
  authMock.password = body.newPassword;
}

const MOCK_TOKENS: LoginResponse['tokens'] = {
  accessToken: 'mock-access-token',
  accessTokenExpiresAt: '2027-02-19T10:15:00+09:00',
  refreshToken: 'mock-refresh-token',
  refreshTokenExpiresAt: '2027-03-05T10:00:00+09:00',
};

/**
 * API-USR-11 로그인.
 * - 아이디와 비밀번호가 목업 계정과 같으면 ACTIVE(nextStep=NONE)
 * - 「주계좌 없음」 스위치가 켜져 있으면 가입 대기(PENDING, nextStep=ACCOUNT): 주계좌 선택(F1c)부터 이어간다(F-USR-03)
 * - 다르면 LOGIN_FAILED(401). 어느 쪽이 틀렸는지 알려 주지 않는다
 * - 「로그인 너무 많이 시도」 스위치: 맞게 넣어도 RATE_LIMITED(429)
 * - 「다른 기기 로그인 끊음」 스위치: ACTIVE 응답의 replacedOtherDevice=true → F1g 토스트 「다른 기기의 로그인을 끊었어요」
 */
export function mockLogin(flags: DevFlags, body: LoginRequest): LoginResponse {
  if (body.loginId !== MOCK_LOGIN.loginId || body.password !== authMock.password) {
    // mock/index.ts 의 mockFail 은 '@/' 별칭을 써서 node 테스트에서 못 읽는다. 같은 모양(apiError)으로 던진다
    throw apiError('LOGIN_FAILED', LOGIN_FAILED_MESSAGE, 401);
  }
  if (flags.loginRateLimited) throw apiError('RATE_LIMITED', LOGIN_RATE_LIMITED_MESSAGE, 429);
  if (flags.noMainAccount) {
    // 가입 전용 토큰은 다른 기기 세션을 끊지 않는다(한 기기 정책은 ACTIVE 일반 토큰에만, API-USR-11 설명)
    return { tokens: MOCK_TOKENS, status: 'PENDING', nextStep: 'ACCOUNT', replacedOtherDevice: false };
  }
  return { tokens: MOCK_TOKENS, status: 'ACTIVE', nextStep: 'NONE', replacedOtherDevice: flags.loginReplacedDevice };
}
