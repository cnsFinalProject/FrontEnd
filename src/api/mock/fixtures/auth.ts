// 로그인과 계정 찾기(auth) 목업 데이터, 주인 탁유진
// 모양: API 명세 초안 v0.6.15 API-USR-11 POST /auth/login 응답(LoginResponse), API-USR-16~18 계정 찾기(12.17 더함),
// API-USR-24 지금 비밀번호 확인, API-USR-21 비밀번호 바꾸기, API-USR-22 탈퇴(F10d, F10f, 12.17 더함).
// 목업 계정은 내 정보 목업(user.ts)의 박도윤 하나다. 아이디와 이름은 people.ts 에서 읽는다(user.ts 를 읽으면 서로 읽기가 돌아 앱이 멈춤).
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
  PasswordChangeRequest,
  PasswordCheckPurpose,
  PasswordCheckRequest,
  PasswordCheckResponse,
  PasswordResetRequest,
  WithdrawalRequest,
} from '../../../types/index.ts';
import { isPasswordValid } from '../../../domain/passwordRules.ts';
import { DOYUN } from './people.ts';

/** 목업에서 로그인되는 아이디와 비밀번호(시험 값) */
export const MOCK_LOGIN: LoginRequest = { loginId: DOYUN.loginId, password: 'barobaro1!' };

/** F-USR-03: 아이디와 비밀번호 중 어느 쪽이 틀렸는지 구분하지 않는다 */
export const LOGIN_FAILED_MESSAGE = '아이디나 비밀번호가 맞지 않아요.';

/** 목업 글. 실제 글은 서버가 준다(명세에 글이 없음, src/api/MISSING.md) */
export const LOGIN_RATE_LIMITED_MESSAGE = '로그인을 너무 많이 시도했어요. 잠시 뒤 다시 해 주세요.';

/** 탈퇴한 계정 로그인, 지금 비밀번호 틀림. 목업 글이고 실제 글은 서버가 준다 */
export const WITHDRAWN_MESSAGE = '탈퇴한 계정이에요.';
export const CURRENT_PASSWORD_MISMATCH_MESSAGE = '지금 비밀번호가 맞지 않아요.';

/** 확인 토큰 용도: 본인인증(API-USR-16)과 지금 비밀번호 확인(API-USR-24) */
type TokenPurpose = IdentityPurpose | PasswordCheckPurpose;

/**
 * 목업 안에서 바뀐 값. 비밀번호를 바꾸면(API-USR-18, 21) 그 뒤 로그인은 새 비밀번호로 된다.
 * 탈퇴하면(API-USR-22) 그 뒤 로그인은 ACCOUNT_WITHDRAWN 이다(새로 고치면 처음으로 돌아온다).
 * 확인 토큰은 5분, 한 번만, 용도에 묶인다(API-USR-16, 24 설명).
 */
const authMock = {
  password: MOCK_LOGIN.password,
  withdrawn: false,
  seq: 0,
  /** owner: 지금 비밀번호 확인(API-USR-24) 토큰을 받은 계정. 다른 계정으로 바뀐 뒤에는 그 토큰을 쓸 수 없다(PR #37 코드레빗) */
  tokens: new Map<string, { purpose: TokenPurpose; expiresAt: number; owner: string | null }>(),
  /**
   * 이 목업에서 가입한 계정(아이디 → 비밀번호, 가입 완료 여부, 탈퇴). 가입 완료(API-USR-08) 전에 로그인하면 주계좌 선택(F1c)부터 잇는다.
   * 비밀번호와 탈퇴는 계정마다 따로 둔다(F10d, F10f 가 로그인한 계정 것을 읽고 바꿈, PR #37 코드레빗)
   */
  pending: new Map<string, { password: string; active: boolean; withdrawn: boolean }>(),
  /** 지금 이 목업에 로그인한 아이디. 로그인 성공, 가입(API-USR-05) 때 적는다. 내 정보 목업이 이 사람으로 준다(PR #37 리뷰) */
  current: null as string | null,
  /** 「주계좌 없음」 스위치로 가입 대기가 된 박도윤이 가입 완료(API-USR-08)를 마쳤는지. 마치면 스위치가 켜져 있어도 ACTIVE(PR #37 코드레빗) */
  doyunSignedUp: false,
  /** 목업 카카오 계정이 연결된 아이디. null 이면 처음 값 박도윤. 카카오 연동(API-USR-15)에 성공한 아이디로 바뀐다(PR #37 코드레빗) */
  kakaoOwner: null as string | null,
  /** 목업 모드에서 포트원 테스트 창을 마친 본인인증 ID(markMockIdentityVerified). API-USR-16 이 mock-iv- 값처럼 받는다(PR #54 코드레빗) */
  verifiedIds: new Set<string>(),
};

/** 박도윤이 가입 대기인지: 「주계좌 없음」 스위치가 켜져 있고 아직 가입 완료를 하지 않았을 때 */
export function mockDoyunPending(flags: DevFlags): boolean {
  return flags.noMainAccount && !authMock.doyunSignedUp;
}

/** 「주계좌 없음」으로 가입 대기였던 박도윤이 가입 완료를 마쳤다(user.ts mockCompleteSignup 이 부른다) */
export function markMockDoyunSignedUp(): void {
  authMock.doyunSignedUp = true;
}

/** 지금 로그인한 목업 아이디(아직 아무도 로그인하지 않았으면 null) */
export function mockCurrentLoginId(): string | null {
  return authMock.current;
}

/** 가입(API-USR-05)이 만든 가입 대기 계정을 남긴다. 아이디 확인과 로그인이 같이 읽는다(PR #36 리뷰) */
export function addMockPendingAccount(loginId: string, password: string): void {
  authMock.pending.set(loginId, { password, active: false, withdrawn: false });
  authMock.current = loginId;
}

/** 카카오 로그인(API-USR-14) 목업이 부른다. 카카오가 연결된 아이디(mockKakaoOwner)로 로그인한다 */
export function setMockCurrentLoginId(loginId: string): void {
  authMock.current = loginId;
}

/** 목업 카카오 계정이 연결된 아이디. 아무도 연동하지 않았으면 박도윤 */
export function mockKakaoOwner(): string {
  return authMock.kakaoOwner ?? MOCK_LOGIN.loginId;
}

/** 카카오 연동(API-USR-15) 목업이 부른다. 그 뒤 카카오 로그인은 이 아이디로 들어간다(연동과 로그인이 같은 기록을 봄) */
export function setMockKakaoOwner(loginId: string): void {
  authMock.kakaoOwner = loginId;
}

/** 지금 로그인한 가입 계정(박도윤이거나 아무도 없으면 undefined) */
function currentJoined(): { password: string; active: boolean; withdrawn: boolean } | undefined {
  return authMock.current === null ? undefined : authMock.pending.get(authMock.current);
}

/** 가입 완료(API-USR-08) 뒤에는 그 계정 로그인이 ACTIVE(홈) */
export function activateMockAccount(loginId: string): void {
  const found = authMock.pending.get(loginId);
  if (found) authMock.pending.set(loginId, { ...found, active: true });
}

/** 목업에 있는 계정 아이디(고정 계정 + 가입 대기 계정) */
export function mockAccountIds(): string[] {
  return [MOCK_LOGIN.loginId, ...authMock.pending.keys()];
}

/**
 * 목업 모드에서 포트원 테스트 창(키가 있을 때)을 마친 본인인증 ID 를 「인증됨」으로 적는다(src/lib/identity.ts 가 부른다).
 * 실서버는 포트원에 다시 물어 확인하지만, 목업은 포트원에 묻지 않으므로 창이 돌려준 ID 를 여기 적어 API-USR-16 이 받게 한다
 */
export function markMockIdentityVerified(identityVerificationId: string): void {
  authMock.verifiedIds.add(identityVerificationId);
}

/** 바꾼 비밀번호, 탈퇴, 받은 확인 토큰을 처음으로 되돌린다(테스트, 개발 패널) */
export function resetAuthMock(): void {
  authMock.password = MOCK_LOGIN.password;
  authMock.withdrawn = false;
  authMock.seq = 0;
  authMock.tokens.clear();
  authMock.pending.clear();
  authMock.current = null;
  authMock.doyunSignedUp = false;
  authMock.kakaoOwner = null;
  authMock.verifiedIds.clear();
}

/** 확인 토큰 유효 시간 5분(API-USR-16) */
export const VERIFICATION_TOKEN_TTL_MS = 5 * 60_000;

/** 목업 계정의 가입한 때와 본인 정보(시험 값) */
const MOCK_JOINED_AT = '2026-10-02T14:20:00+09:00';
const MOCK_IDENTITY = { birthDateMasked: '1999.04.**', phoneMasked: '010-****-2280' };

/** owner: 토큰을 받은 계정. 기본은 지금 로그인한 아이디 */
function issueToken(purpose: TokenPurpose, now: number, owner: string | null = authMock.current): string {
  authMock.seq += 1;
  const token = `mock-verify-${purpose.toLowerCase()}-${authMock.seq}`;
  authMock.tokens.set(token, { purpose, expiresAt: now + VERIFICATION_TOKEN_TTL_MS, owner });
  return token;
}

/**
 * 토큰이 그 용도로 아직 쓸 수 있는지. 아니면 VERIFICATION_TOKEN_INVALID(400).
 * sameAccount: 로그인한 계정에 묶인 토큰(비밀번호 바꾸기, 탈퇴)이면 받은 계정과 지금 계정(account, 기본은 지금 로그인한 아이디)이 같아야 한다
 */
function checkToken(token: string, purpose: TokenPurpose, now: number, sameAccount = false, account: string | null = authMock.current): void {
  const found = authMock.tokens.get(token);
  const otherAccount = sameAccount && found !== undefined && found.owner !== account;
  if (!found || found.purpose !== purpose || found.expiresAt <= now || otherAccount) {
    // 이 용도와 이 계정의 토큰이 끝난 것일 때만 버린다. 다른 용도(비밀번호 재설정 등)나 다른 계정의 토큰은 거절만 하고 남겨
    // 잘못 넘어온 요청이 따로 진행 중인 절차를 처음부터 다시 하게 만들지 않는다(PR #52 코드레빗)
    if (found && found.purpose === purpose && !otherAccount) authMock.tokens.delete(token);
    throw apiError('VERIFICATION_TOKEN_INVALID', '본인인증을 다시 해 주세요.', 400);
  }
}

/**
 * PIN 다시 정하기(API-USR-10, fixtures/pin.ts)가 RESET_PIN 확인 토큰을 본다. 그 요청을 보낸 계정(loginId)이 받은 토큰만 된다.
 * 보고만 하고 지우지 않는다. 규칙에 맞아 PIN 을 바꿀 때 spendMockVerificationToken 으로 지운다(비밀번호 재설정 목업과 같음)
 */
export function checkMockResetPinToken(token: string, now: number, loginId: string | null = authMock.current): void {
  checkToken(token, 'RESET_PIN', now, true, loginId);
}

/** 쓴 확인 토큰을 지운다(한 번만) */
export function spendMockVerificationToken(token: string): void {
  authMock.tokens.delete(token);
}

/** 서버가 가린 아이디 모양(피그마 「doy****」: 앞 3글자 + 별 4개) */
export function maskLoginId(loginId: string): string {
  return `${loginId.slice(0, 3)}****`;
}

/**
 * API-USR-16 본인인증 확인 토큰.
 * - 인증 ID 는 목업 테스트 인증 창이 준 「mock-iv-」 값과, 목업 모드에서 포트원 테스트 창을 마쳐 적어 둔 값(markMockIdentityVerified)만 받는다.
 *   아니면 IDENTITY_NOT_VERIFIED(400)
 * - 아이디를 같이 보냈는데 목업 계정이 아니면 IDENTITY_MISMATCH(400)
 * - sentBy: 요청을 보낸 때 로그인한 아이디. 토큰은 이 계정에 묶는다(응답을 기다리는 사이 계정이 바뀌어도
 *   RESET_PIN 토큰이 보낸 계정 것으로 남게, PR #52 코드레빗). 기본은 지금 로그인한 아이디
 */
export function mockVerifyIdentity(body: IdentityVerificationRequest, now = Date.now(), sentBy: string | null = authMock.current): IdentityVerificationResponse {
  const id = body.identityVerificationId;
  if (!id.startsWith('mock-iv-') && !authMock.verifiedIds.has(id)) {
    throw apiError('IDENTITY_NOT_VERIFIED', '본인인증이 끝나지 않았어요.', 400);
  }
  if (body.loginId !== undefined && body.loginId !== MOCK_LOGIN.loginId) {
    throw apiError('IDENTITY_MISMATCH', '아이디와 본인 정보가 맞지 않아요.', 400);
  }
  return { verificationToken: issueToken(body.purpose, now, sentBy), name: DOYUN.name, ...MOCK_IDENTITY };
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
  // 가입하고 바로 앱이 가입 정보를 저장하지 못했을 때(SESSION_SAVE_FAILED) 로그인으로 잇는 계정
  const joined = authMock.pending.get(body.loginId);
  if (joined !== undefined) {
    if (body.password !== joined.password) throw apiError('LOGIN_FAILED', LOGIN_FAILED_MESSAGE, 401);
    if (joined.withdrawn) throw apiError('ACCOUNT_WITHDRAWN', WITHDRAWN_MESSAGE, 401);
    if (flags.loginRateLimited) throw apiError('RATE_LIMITED', LOGIN_RATE_LIMITED_MESSAGE, 429);
    authMock.current = body.loginId;
    if (joined.active) return { tokens: MOCK_TOKENS, status: 'ACTIVE', nextStep: 'NONE', replacedOtherDevice: flags.loginReplacedDevice };
    return { tokens: MOCK_TOKENS, status: 'PENDING', nextStep: 'ACCOUNT', replacedOtherDevice: false };
  }
  if (body.loginId !== MOCK_LOGIN.loginId || body.password !== authMock.password) {
    // mock/index.ts 의 mockFail 은 '@/' 별칭을 써서 node 테스트에서 못 읽는다. 같은 모양(apiError)으로 던진다
    throw apiError('LOGIN_FAILED', LOGIN_FAILED_MESSAGE, 401);
  }
  if (authMock.withdrawn) throw apiError('ACCOUNT_WITHDRAWN', WITHDRAWN_MESSAGE, 401);
  if (flags.loginRateLimited) throw apiError('RATE_LIMITED', LOGIN_RATE_LIMITED_MESSAGE, 429);
  authMock.current = body.loginId;
  if (mockDoyunPending(flags)) {
    // 가입 전용 토큰은 다른 기기 세션을 끊지 않는다(한 기기 정책은 ACTIVE 일반 토큰에만, API-USR-11 설명)
    return { tokens: MOCK_TOKENS, status: 'PENDING', nextStep: 'ACCOUNT', replacedOtherDevice: false };
  }
  return { tokens: MOCK_TOKENS, status: 'ACTIVE', nextStep: 'NONE', replacedOtherDevice: flags.loginReplacedDevice };
}

/**
 * API-USR-24 지금 비밀번호 확인(F10d CHANGE_PASSWORD, F10f WITHDRAW).
 * 맞으면 그 용도에만 쓰는 확인 토큰(5분, 한 번), 틀리면 CURRENT_PASSWORD_MISMATCH(400)
 */
export function mockCheckPassword(body: PasswordCheckRequest, now = Date.now()): PasswordCheckResponse {
  if (body.password !== (currentJoined()?.password ?? authMock.password)) throw apiError('CURRENT_PASSWORD_MISMATCH', CURRENT_PASSWORD_MISMATCH_MESSAGE, 400);
  return { verificationToken: issueToken(body.purpose, now) };
}

/**
 * API-USR-21 비밀번호 바꾸기(F10d). 성공하면 목업 비밀번호가 바뀐다(서버는 모든 기기 세션을 끝낸다).
 * 토큰, 규칙, 확인 칸, 지금 것과 같음 순으로 보고 토큰은 성공할 때만 쓴다(mockResetPassword 와 같은 까닭)
 */
export function mockChangePassword(body: PasswordChangeRequest, now = Date.now()): void {
  checkToken(body.verificationToken, 'CHANGE_PASSWORD', now, true);
  if (!isPasswordValid(body.newPassword)) {
    throw apiError('PASSWORD_POLICY', '8자 이상, 영문 소문자, 숫자, 특수문자를 섞어 주세요.', 400);
  }
  if (body.newPassword !== body.newPasswordConfirm) {
    throw apiError('PASSWORD_CONFIRM_MISMATCH', '새 비밀번호와 달라요.', 400);
  }
  const joined = currentJoined();
  if (body.newPassword === (joined?.password ?? authMock.password)) {
    throw apiError('PASSWORD_SAME_AS_BEFORE', '지금 비밀번호와 같아요.', 422);
  }
  authMock.tokens.delete(body.verificationToken);
  if (joined) joined.password = body.newPassword;
  else authMock.password = body.newPassword;
}

/**
 * API-USR-22 탈퇴(F10f).
 * - 진행 중 약속이 있으면 WITHDRAWAL_BLOCKED(409). 목업 약속 목록(API-CTR-01 ACTIVE)이 비어 있지 않으면, 곧 「약속 없음(빈 목록)」 스위치가 꺼져 있으면
 * - 보관 동의가 없으면 CONSENT_REQUIRED(422)
 * 성공하면 그 뒤 로그인은 ACCOUNT_WITHDRAWN. 토큰은 성공할 때만 쓴다
 */
export function mockWithdraw(flags: DevFlags, body: WithdrawalRequest, now = Date.now()): void {
  checkToken(body.verificationToken, 'WITHDRAW', now, true);
  if (!body.retentionConsent) throw apiError('CONSENT_REQUIRED', '기록 보관에 동의해 주세요.', 422);
  // 막는 약속 목록(details.openContracts)은 화면이 쓰지 않는다. 화면은 API-CTR-01 을 다시 불러 그린다(명세 API-USR-22)
  if (!flags.emptyList) throw apiError('WITHDRAWAL_BLOCKED', '아직 진행 중인 약속이 있어요.', 409);
  authMock.tokens.delete(body.verificationToken);
  const joined = currentJoined();
  if (joined) joined.withdrawn = true;
  else authMock.withdrawn = true;
}
