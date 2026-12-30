// 로그인, 가입, 계정 찾기(auth) API, 주인 탁유진
// 화면은 이 함수들(또는 아래 훅)만 부른다. 목업/실제 전환은 EXPO_PUBLIC_USE_MOCK.
// 경로 기준: API 명세 초안 v0.6.15 「API 목록」, 「API 상세」. 앞의 /api/v1 은 client.ts 가 붙인다.
//   API-USR-11  POST /auth/login   아이디로 로그인(F1g). 공개 API 라 토큰을 싣지 않는다
//   API-USR-12  POST /auth/token/refresh  토큰 재발급. 공개 API. 화면은 부르지 않고 src/lib/tokenRefresh.ts 가 부른다(4.1.4)
//   API-USR-13  POST /auth/logout  로그아웃(F10a). 204, 본문 없음. X-Device-Id 는 client.ts 가 붙인다
//   API-USR-16  POST /auth/identity-verifications  본인인증 확인 토큰(F1h). 공개 API
//   API-USR-17  POST /auth/find-login-id           아이디 찾기(F1h). 공개 API
//   API-USR-18  POST /auth/password/reset          비밀번호 재설정(F1h 이어서). 204, 그 계정의 모든 세션이 끝난다. 공개 API
//   API-USR-01  GET  /auth/login-ids/{loginId}/availability  아이디 쓸 수 있는지(F1b s1). 조회만, 잡아 두지 않음. 공개 API
//   API-USR-02  POST /auth/signup         가입 시작(F1b a1 뒤). 아이디를 잡고 가입 요청 전용 토큰(30분)을 준다. 공개 API
//   API-USR-03  GET  /terms               약관 목록(F1b s2). 공개 API
//   API-USR-04  PUT  /me/terms-agreements  약관 동의(F1b s2). 가입 요청 토큰. 본인인증 ID 를 준다
//   API-USR-05  POST /me/identity         본인인증 확인(F1b s4). 가입 요청 토큰. 가입 대기(PENDING)와 가입 전용 토큰을 준다
//   API-USR-14  POST /auth/kakao/login    카카오로 로그인(F1a). 공개 API, 연동된 ACTIVE 만
//   API-USR-03  GET  /terms?scope=OPENBANKING  오픈뱅킹 동의 2개(F1c). 공개 API
//   API-USR-08  PUT  /me/pin              가입 완료(F1d). 가입 전용 토큰(기기에 저장한 것). 주계좌, 동의, PIN 을 한 번에 보내고 ACTIVE 와 일반 토큰을 받는다
// F1c 의 주계좌 후보(API-USR-06 purpose=SIGNUP)는 src/api/user.ts 를 쓴다. 가입 중에는 주계좌 바꾸기(API-USR-07)를 부르지 않는다(ACTIVE 만).
// 가입 요청 토큰은 기기에 저장하지 않고 앱 메모리(signupMemory)에만 둔다(30분, USER 권한 없음). 그래서 04, 05 는 그 토큰을 인자로 받아 직접 싣는다.
// 로그인한 뒤 내 계정 지키기(F10d, F10f). 경로는 /me 아래지만 비밀번호와 세션을 다루어 여기 둔다:
//   API-USR-24  POST /me/password/verifications    지금 비밀번호 확인. 용도(CHANGE_PASSWORD, WITHDRAW)에 묶인 확인 토큰(5분, 한 번)
//   API-USR-21  PUT  /me/password                  비밀번호 바꾸기(F10d). 204, 이 기기를 포함한 모든 세션이 끝난다
//               (12.16 이우진 답. 명세 v0.6.30 API-USR-21, 기능명세 v0.28 F-USR-13 은 아직 「다른 기기만」)
//   API-USR-22  POST /me/withdrawal                탈퇴(F10f). 204, 모든 세션이 끝난다

import { useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { API_BASE_URL, apiError, request, USE_MOCK } from '@/api/client';
import { runFindStep } from '@/api/findLoginIdStep';
import { mockCall } from '@/api/mock';
import {
  mockChangePassword,
  mockCheckPassword,
  mockFindLoginId,
  mockCurrentLoginId,
  mockLogin,
  mockResetPassword,
  mockVerifyIdentity,
  mockWithdraw,
} from '@/api/mock/fixtures/auth';
import { mockCompleteSignup } from '@/api/mock/fixtures/user';
import { mockAgreeTerms, mockCheckLoginId, mockKakaoLogin, mockStartSignup, mockSubmitIdentity, mockTerms } from '@/api/mock/fixtures/signup';
import { requestKakaoAuth } from '@/lib/kakao';
import { oneAtATime } from '@/lib/oneAtATime';
import { sendToSecureBase } from '@/lib/secureTransport';
import { clearTokens, saveTokens, saveTokensIf, sessionGeneration } from '@/lib/session';
import { whileUserEnds } from '@/lib/sessionEnd';
import type {
  CompleteSignupRequest,
  CompleteSignupResponse,
  FindLoginIdRequest,
  FindLoginIdResponse,
  IdentityVerificationRequest,
  IdentityVerificationResponse,
  KakaoLoginRequest,
  LoginIdAvailability,
  LoginRequest,
  LoginResponse,
  PasswordChangeRequest,
  PasswordCheckRequest,
  PasswordCheckResponse,
  PasswordResetRequest,
  SignupIdentityRequest,
  SignupIdentityResponse,
  SignupRequest,
  SignupResponse,
  TermsAgreementRequest,
  TermsAgreementResponse,
  TermsList,
  TermsScope,
  WithdrawalRequest,
} from '@/types';

/**
 * API-USR-11 로그인. 실패는 ApiError 로 던진다.
 * - LOGIN_FAILED: 아이디나 비밀번호가 틀림(어느 쪽인지 구분하지 않음, F-USR-03)
 * - ACCOUNT_WITHDRAWN, RATE_LIMITED, SIGNUP_EXPIRED: 서버 message 를 그대로 보여 준다
 */
export async function login(body: LoginRequest): Promise<LoginResponse> {
  if (USE_MOCK) return mockCall((flags) => mockLogin(flags, body), { auth: false });
  // X-Device-Id(필수) 헤더는 client.ts 가 붙인다(src/lib/session.ts 의 기기 번호)
  return request<LoginResponse>('/auth/login', { method: 'POST', body, auth: false });
}

/**
 * 로그인하고 받은 토큰을 저장한다. 저장하지 못하면 로그인하지 않은 것으로 보고 실패로 던진다.
 * 요청부터 저장까지 앱 전체에서 한 번에 하나만 한다. 로그인 중에 화면을 나갔다 다시 들어와 다른 계정으로
 * 로그인해도, 앞 계정의 늦은 응답이 뒤 계정 토큰을 덮어쓰지 않게(앞 로그인이 끝날 때까지 새 로그인을 막는다).
 */
const loginOnce = oneAtATime(
  async (body: LoginRequest): Promise<LoginResponse> => {
    const result = await login(body);
    try {
      await saveTokens(result.tokens, result.status);
    } catch {
      throw apiError('SESSION_SAVE_FAILED', '로그인 정보를 저장하지 못했어요. 다시 해 주세요.', 0);
    }
    return result;
  },
  () => apiError('LOGIN_IN_PROGRESS', '로그인하고 있어요. 잠시 뒤 다시 해 주세요.', 0),
);

const LOGIN_KEY = ['auth', 'login'] as const;

/**
 * 로그인 요청 훅. 토큰을 저장한 뒤 앞 사람의 서버 데이터 캐시를 모두 지운다
 * (계정이 바뀌면 이전 응답을 버린다, docs/frontend.md 「실제 API로 바꿀 때」 4번).
 * PENDING 이 받는 가입 전용 토큰도 같은 곳에 저장한다. 주계좌 선택(F1c)부터 그 토큰으로 이어간다.
 *
 * onLoggedIn 은 훅 옵션으로 받는다. mutate(…, { onSuccess }) 로 넘긴 것은 화면이 닫히면 실행되지 않아,
 * 로그인 중 화면을 나가면 PENDING 계정이 F1c 로 못 간다. 훅 옵션은 화면이 닫혀도 실행된다(TanStack Query).
 * 그래서 onLoggedIn 안에서는 화면에 묶인 값 대신 expo-router 의 router 를 쓴다.
 */
export function useLogin(options: { onLoggedIn?: (result: LoginResponse) => void } = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: LOGIN_KEY,
    mutationFn: loginOnce.run,
    // 기본값(online)은 브라우저가 오프라인이면 요청을 시작하지 않고 기다려서 화면이 잠긴 채 멈춘다.
    // always 로 두면 바로 보내고, 오프라인은 client.ts 의 NETWORK_ERROR 로 끝난다(목업은 그대로 끝남)
    networkMode: 'always',
    onSuccess: (result) => {
      queryClient.clear();
      options.onLoggedIn?.(result);
    },
  });
}

/** 앱 어디서든 로그인이 진행 중인지. 화면을 다시 열었을 때도 버튼을 잠그는 데 쓴다 */
export function useLoginRunning(): boolean {
  return useIsMutating({ mutationKey: LOGIN_KEY }) > 0;
}

/** gateway 가 user-service 를 10초까지 기다린다. 앱이 먼저 끊으면 서버만 갱신 토큰을 바꿔 로그인이 풀리므로 재발급만 더 기다린다 */
const REFRESH_TIMEOUT_MS = 15_000;

/**
 * API-USR-12 토큰 재발급. 갱신 토큰도 새것이 오고 보낸 것은 바로 못 쓴다. 겹쳐 부르지 않게 src/lib/tokenRefresh.ts 만 부른다.
 * 목업은 토큰을 보지 않아 만료되지 않으므로 목업 답이 없다.
 * UNAUTHENTICATED(401, 명세는 REFRESH_TOKEN_INVALID), SESSION_REPLACED(401), ACCOUNT_WITHDRAWN, ACCOUNT_SUSPENDED(403), SIGNUP_EXPIRED(410), UPSTREAM_UNAVAILABLE(503)
 */
export async function refreshTokens(refreshToken: string): Promise<Pick<LoginResponse, 'tokens'>> {
  return request<Pick<LoginResponse, 'tokens'>>('/auth/token/refresh', { method: 'POST', body: { refreshToken }, auth: false, timeoutMs: REFRESH_TIMEOUT_MS });
}

/** API-USR-13 로그아웃. 서버는 이 기기 세션을 끝내고 푸시 주소를 지운다(EVT-11) */
export async function logout(): Promise<void> {
  if (USE_MOCK) return mockCall(() => undefined);
  await request<void>('/auth/logout', { method: 'POST' });
}

/**
 * 로그아웃하고 이 기기의 로그인 정보를 지운다(F-USR-03).
 * 토큰이 만료됐으면 client.ts 가 재발급한 뒤 다시 보내 서버 로그아웃까지 한다. 다른 기기 로그인으로 이미 끝난 세션이어도 그 안내를 띄우지 않는다(whileUserEnds).
 * 서버 요청이 실패해도(인터넷 끊김, 재발급 거절) 앱에서는 로그아웃한다. 사용자가 나가겠다고 한 뒤라 이 기기에 토큰을 남기지 않는다.
 * 토큰을 지우지 못하면 실패로 던진다(로그인한 채로 시작 화면에 가지 않게)
 */
export async function logoutAndClearTokens(): Promise<void> {
  await whileUserEnds(() =>
    logout().catch(() => {
      // 앱 쪽 정리는 그대로 한다. 서버 세션은 액세스 토큰이 만료돼도 남고, 갱신 토큰이 끝나거나(일반 14일) 다음에 로그인할 때 끝난다
    }),
  );
  try {
    await clearTokens();
  } catch {
    throw apiError('SESSION_CLEAR_FAILED', '로그아웃하지 못했어요. 다시 해 주세요.', 0);
  }
}

/**
 * 로그아웃 훅. 토큰을 지운 뒤 onLoggedOut(화면이 시작 화면 F1a 로 옮김)을 부르고, 앞 사람의 서버 데이터 캐시를 모두 지운다
 * (docs/frontend.md 「실제 API로 바꿀 때」 4번). onLoggedOut 은 useLogin 과 같은 까닭으로 훅 옵션으로 받는다
 */
export function useLogout(options: { onLoggedOut?: () => void } = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: logoutAndClearTokens,
    networkMode: 'always',
    onSuccess: () => {
      options.onLoggedOut?.();
      queryClient.clear();
    },
  });
}

/**
 * API-USR-16 본인인증 확인 토큰. 실패는 ApiError.
 * - IDENTITY_NOT_VERIFIED: 본인인증이 안 끝남, IDENTITY_MISMATCH: 같이 보낸 아이디(또는 로그인한 회원)와 다른 사람, UPSTREAM_UNAVAILABLE: 포트원이 답하지 않음
 * - PIN 다시 정하기(RESET_PIN, F1j)만 회원 로그인으로 부르고 https 주소로만 보낸다(INSECURE_API_BASE). 다른 용도는 로그인 전에 부른다
 */
export async function verifyIdentity(body: IdentityVerificationRequest): Promise<IdentityVerificationResponse> {
  if (USE_MOCK) {
    // 확인 토큰은 보낸 때 로그인한 계정에 묶는다(기다리는 사이 계정이 바뀌어도, PR #52 코드레빗)
    const sentBy = mockCurrentLoginId();
    return mockCall(() => mockVerifyIdentity(body, undefined, sentBy), { auth: body.purpose === 'RESET_PIN' });
  }
  // RESET_PIN 은 로그인 토큰을 싣는다. 토큰이 평문으로 나가지 않게 PIN 요청과 같은 https 문을 지난다(PR #52 코드레빗)
  if (body.purpose === 'RESET_PIN') {
    return sendToSecureBase(API_BASE_URL, __DEV__, () => request<IdentityVerificationResponse>('/auth/identity-verifications', { method: 'POST', body }));
  }
  return request<IdentityVerificationResponse>('/auth/identity-verifications', { method: 'POST', body, auth: false });
}

/** API-USR-17 아이디 찾기. ACCOUNT_NOT_FOUND(가입한 아이디 없음), VERIFICATION_TOKEN_INVALID(토큰 끝남) */
export async function findLoginId(body: FindLoginIdRequest): Promise<FindLoginIdResponse> {
  if (USE_MOCK) return mockCall((flags) => mockFindLoginId(flags, body), { auth: false });
  return request<FindLoginIdResponse>('/auth/find-login-id', { method: 'POST', body, auth: false });
}

/**
 * API-USR-18 비밀번호 재설정. 204.
 * PASSWORD_POLICY, PASSWORD_CONFIRM_MISMATCH, PASSWORD_SAME_AS_BEFORE, VERIFICATION_TOKEN_INVALID
 */
export async function resetPassword(body: PasswordResetRequest): Promise<void> {
  if (USE_MOCK) return mockCall(() => mockResetPassword(body), { auth: false });
  await request<void>('/auth/password/reset', { method: 'POST', body, auth: false });
}

/** F1h s1 → s2 결과: 아이디 찾기 응답 + 본인인증한 이름 */
export type FoundAccount = FindLoginIdResponse & { name: string };

/**
 * F1h 「아이디 찾기」: 본인인증 ID 로 확인 토큰(FIND_LOGIN_ID)을 받고 바로 아이디를 찾는다(API-USR-16 → 17).
 * 확인 토큰은 화면에 두지 않고 이 안에서만 쓴다.
 * API-USR-16 실패는 그대로 던진다(503 이면 화면이 같은 ID 로 다시 부를 수 있음). API-USR-17 실패는 ACCOUNT_NOT_FOUND 만 그대로,
 * 그 밖은 FIND_RESULT_UNKNOWN 으로 바꿔 던진다(src/api/findLoginIdStep.ts)
 */
export function useFindLoginId() {
  return useMutation({
    mutationFn: async (identityVerificationId: string): Promise<FoundAccount> => {
      const verified = await verifyIdentity({ identityVerificationId, purpose: 'FIND_LOGIN_ID' });
      const found = await runFindStep(() => findLoginId({ verificationToken: verified.verificationToken }));
      return { ...found, name: verified.name };
    },
    networkMode: 'always',
  });
}

/**
 * F1h 이어서 「비밀번호 변경」(API-USR-18). 성공하면 서버가 그 계정의 모든 세션을 끝내므로
 * 이 기기에 로그인 정보가 남아 있으면 지우고 서버 데이터 캐시도 비운다.
 * - onReset: 화면이 넘긴 정리(재설정 표 지우기). 훅 옵션이라 응답 전에 화면을 떠나도(브라우저 뒤로) 성공하면 꼭 돈다
 * - 로그인 정보 지우기가 실패해도 성공으로 끝낸다(docs/frontend.md 「계정 찾기」 예외). 이 흐름은 보통 로그인 전이라 지울 토큰이 없고,
 *   남은 토큰은 서버가 이미 끝낸 것이라 다음 요청이 401 로 끝난다. 이미 바뀐 비밀번호 요청은 다시 보내지 않는다
 */
export function useResetPassword(options: { onReset?: () => void } = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: resetPassword,
    networkMode: 'always',
    onSuccess: async () => {
      options.onReset?.();
      try {
        await clearTokens();
      } catch {
        // 위 설명대로 성공으로 끝낸다
      }
      queryClient.clear();
    },
  });
}

// ─── 가입 (F1b) ─────────────────────────────────────────

/** 가입 요청 토큰을 싣는다(기기 로그인 토큰 대신). client.ts 의 auth 는 끈다 */
const signupAuth = (signupToken: string) => ({ auth: false, headers: { Authorization: `Bearer ${signupToken}` } });

/** API-USR-01 아이디 쓸 수 있는지. VALIDATION_FAILED(규칙 밖), RATE_LIMITED */
export async function checkLoginId(loginId: string): Promise<LoginIdAvailability> {
  if (USE_MOCK) return mockCall((flags) => mockCheckLoginId(flags, loginId), { auth: false });
  return request<LoginIdAvailability>(`/auth/login-ids/${encodeURIComponent(loginId)}/availability`, { auth: false });
}

/** API-USR-02 가입 시작(201). LOGIN_ID_TAKEN, PASSWORD_POLICY, PASSWORD_CONFIRM_MISMATCH */
export async function startSignup(body: SignupRequest): Promise<SignupResponse> {
  if (USE_MOCK) return mockCall((flags) => mockStartSignup(flags, body), { auth: false });
  return request<SignupResponse>('/auth/signup', { method: 'POST', body, auth: false });
}

/** API-USR-03 가입 약관 목록 */
export async function getSignupTerms(): Promise<TermsList> {
  return getTerms('SIGNUP');
}

/** API-USR-03 약관 목록. SIGNUP(F1b s2 3개), OPENBANKING(F1c 은행 연결 동의 2개) */
export async function getTerms(scope: TermsScope): Promise<TermsList> {
  if (USE_MOCK) return mockCall(() => mockTerms(scope), { auth: false });
  return request<TermsList>('/terms', { query: { scope }, auth: false });
}

/** 약관 목록. 약관은 자주 안 바뀌어 화면에 있는 동안 다시 받지 않는다(버전이 바뀌면 동의 때 TERMS_VERSION_MISMATCH, CONSENT_REQUIRED 로 다시 받음) */
export function useTerms(scope: TermsScope, enabled = true) {
  return useQuery({ queryKey: ['auth', 'terms', scope], queryFn: () => getTerms(scope), enabled, staleTime: Infinity });
}

/** F1b s2 약관 목록 */
export function useSignupTerms(enabled: boolean) {
  return useTerms('SIGNUP', enabled);
}

/** API-USR-04 약관 동의. TERMS_REQUIRED, TERMS_VERSION_MISMATCH, SIGNUP_EXPIRED */
export async function agreeSignupTerms(signupToken: string, body: TermsAgreementRequest): Promise<TermsAgreementResponse> {
  if (USE_MOCK) return mockCall((flags) => mockAgreeTerms(flags, signupToken, body), { auth: false });
  return request<TermsAgreementResponse>('/me/terms-agreements', { method: 'PUT', body, ...signupAuth(signupToken) });
}

/**
 * API-USR-05 본인인증 확인. 실패 코드는 src/domain/signup.ts identityFailure 로 나눈다
 * (IDENTITY_NOT_VERIFIED, UNDERAGE, DUPLICATE_IDENTITY, LOGIN_ID_TAKEN, SIGNUP_EXPIRED, UPSTREAM_UNAVAILABLE, UNAUTHENTICATED)
 */
export async function submitSignupIdentity(signupToken: string, body: SignupIdentityRequest): Promise<SignupIdentityResponse> {
  if (USE_MOCK) return mockCall((flags) => mockSubmitIdentity(flags, signupToken, body), { auth: false });
  return request<SignupIdentityResponse>('/me/identity', { method: 'POST', body, ...signupAuth(signupToken) });
}

/**
 * 본인인증 확인(API-USR-05)이 되면 가입 전용 토큰을 기기에 저장한다(주계좌 선택 F1c 부터 그 토큰으로 이어감).
 * 저장하지 못하면 SESSION_SAVE_FAILED. 이때 서버에는 가입 대기 계정이 생겼으므로 로그인(API-USR-11)으로 이어갈 수 있다.
 * 보낸 뒤 다른 로그인이 먼저 끝났으면(세션 차례 번호가 바뀜) 저장하지 않고 SIGNUP_SUPERSEDED(앱 안 코드, 화면은 토스트)
 */
export function useConfirmSignupIdentity() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ signupToken, identityVerificationId }: { signupToken: string; identityVerificationId: string }) => {
      const sentIn = sessionGeneration();
      const result = await submitSignupIdentity(signupToken, { identityVerificationId });
      // 기다리는 사이 다른 로그인이 끝났으면(뒤로 가서 로그인) 그 세션을 늦게 온 가입 토큰으로 덮지 않는다(PR #36 리뷰).
      // 번호 확인과 저장은 다른 토큰 저장과 겹치지 않게 한 차례에 한다(saveTokensIf, PR #37 코드레빗)
      let saved: boolean;
      try {
        saved = await saveTokensIf(sentIn, result.tokens, result.status);
      } catch {
        throw apiError('SESSION_SAVE_FAILED', '가입 정보를 저장하지 못했어요. 로그인해서 이어 주세요.', 0);
      }
      if (!saved) throw apiError('SIGNUP_SUPERSEDED', '다른 계정으로 로그인해서 가입을 멈췄어요.', 0);
      return result;
    },
    networkMode: 'always',
    onSuccess: () => queryClient.clear(),
  });
}

// ─── 카카오 로그인 (F1a) ────────────────────────────────

/** API-USR-14 카카오 로그인. KAKAO_NOT_LINKED(404, F1a a1), KAKAO_AUTH_FAILED(422) */
export async function kakaoLogin(body: KakaoLoginRequest): Promise<LoginResponse> {
  if (USE_MOCK) return mockCall((flags) => mockKakaoLogin(flags, body), { auth: false });
  return request<LoginResponse>('/auth/kakao/login', { method: 'POST', body, auth: false });
}

/**
 * F1a 「카카오로 로그인」: 카카오 창에서 액세스 토큰을 받아(src/lib/kakao.ts) 로그인하고 토큰을 저장한다.
 * 사용자가 카카오 창을 닫으면 null(아무 일 없음). onLoggedIn 은 useLogin 과 같은 까닭으로 훅 옵션으로 받는다
 */
export function useKakaoLogin(options: { onLoggedIn?: (result: LoginResponse) => void } = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: LOGIN_KEY,
    mutationFn: async (): Promise<LoginResponse | null> => {
      const kakaoAuth = await requestKakaoAuth();
      if (!kakaoAuth) return null;
      const result = await kakaoLogin(kakaoAuth);
      try {
        await saveTokens(result.tokens, result.status);
      } catch {
        throw apiError('SESSION_SAVE_FAILED', '로그인 정보를 저장하지 못했어요. 다시 해 주세요.', 0);
      }
      return result;
    },
    networkMode: 'always',
    onSuccess: (result) => {
      if (!result) return;
      queryClient.clear();
      options.onLoggedIn?.(result);
    },
  });
}

// ─── 가입 완료 (F1d) ────────────────────────────────

/**
 * API-USR-08 가입 완료. 가입 전용 토큰(기기에 저장)으로 부른다. 요청번호(Idempotency-Key)는 쓰지 않는다(명세: 서버가 한 번만 확정).
 * PIN_POLICY, PIN_CONFIRM_MISMATCH, ACCOUNT_NOT_CANDIDATE(본인 계좌가 아닐 때도), CONSENT_REQUIRED, SIGNUP_EXPIRED,
 * UPSTREAM_UNAVAILABLE(503), UNAUTHENTICATED(401, 이미 마친 뒤 다시 보냄)
 */
export async function completeSignup(body: CompleteSignupRequest): Promise<CompleteSignupResponse> {
  // 목업은 보낸 때 로그인한 계정을 적어 두고 그 계정만 마친다(지연 중 다른 계정으로 바뀌어도 그 계정을 마치지 않게, PR #37 코드레빗)
  if (USE_MOCK) {
    const sentBy = mockCurrentLoginId();
    return mockCall((flags) => mockCompleteSignup(flags, body, sentBy));
  }
  // PIN 은 https 로만 보낸다. 주소가 http 면 요청을 만들기 전에 멈춘다. 개발 판(__DEV__)만 내 컴퓨터, 같은 공유기 주소의 http 를 허용한다(PR #37 코드레빗)
  return sendToSecureBase(API_BASE_URL, __DEV__, () => request<CompleteSignupResponse>('/me/pin', { method: 'PUT', body }));
}

/**
 * F1d 가입 마치기: 보내고, 받은 일반 토큰을 저장한다(가입 전용 토큰은 끝남). 저장이 안 되면 SESSION_SAVE_FAILED(로그인해서 이어감).
 * 보낸 뒤 다른 로그인이 먼저 끝났으면 저장하지 않고 SIGNUP_SUPERSEDED(앱 안 코드).
 * 되면 가입 대기 때 불러온 값(내 정보 PENDING 등)을 지운다. 인터넷이 끊겨도 요청을 시작해 오류 안내를 거치게 한다
 */
export function useCompleteSignup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: CompleteSignupRequest) => {
      const sentIn = sessionGeneration();
      const result = await completeSignup(body);
      // 기다리는 사이 다른 계정으로 로그인했으면 그 세션을 늦게 온 가입 토큰으로 덮지 않는다(본인인증 확인과 같음).
      // 번호 확인과 저장은 다른 토큰 저장과 겹치지 않게 한 차례에 한다(saveTokensIf, PR #37 코드레빗)
      let saved: boolean;
      try {
        saved = await saveTokensIf(sentIn, result.tokens, result.status);
      } catch {
        throw apiError('SESSION_SAVE_FAILED', '가입은 마쳤어요. 로그인해 주세요.', 0);
      }
      if (!saved) throw apiError('SIGNUP_SUPERSEDED', '다른 계정으로 로그인해서 가입을 멈췄어요.', 0);
      return result;
    },
    networkMode: 'always',
    // 보낸 값(PIN)을 요청 기록에 남기지 않게 화면이 놓으면 바로 버린다. 화면은 실패 뒤 reset() 도 부른다
    gcTime: 0,
    onSuccess: () => queryClient.clear(),
  });
}

/**
 * API-USR-24 지금 비밀번호 확인. 받은 토큰은 그 용도(purpose)의 다음 요청 한 번에만 쓴다(5분).
 * - CURRENT_PASSWORD_MISMATCH: 지금 비밀번호가 틀림(F10d a1, F10f a2)
 * - RATE_LIMITED: 너무 많이 틀림. 서버 message 를 그대로 보여 준다
 */
export async function checkPassword(body: PasswordCheckRequest): Promise<PasswordCheckResponse> {
  if (USE_MOCK) return mockCall(() => mockCheckPassword(body));
  return request<PasswordCheckResponse>('/me/password/verifications', { method: 'POST', body });
}

/**
 * API-USR-21 비밀번호 바꾸기(F10d). 204.
 * VERIFICATION_TOKEN_INVALID(확인 토큰 만료, 이미 씀), PASSWORD_POLICY, PASSWORD_CONFIRM_MISMATCH, PASSWORD_SAME_AS_BEFORE
 */
export async function changePassword(body: PasswordChangeRequest): Promise<void> {
  if (USE_MOCK) return mockCall(() => mockChangePassword(body));
  await request<void>('/me/password', { method: 'PUT', body });
}

/**
 * API-USR-22 탈퇴(F10f). 204.
 * VERIFICATION_TOKEN_INVALID, CONSENT_REQUIRED(보관 동의 없음), WITHDRAWAL_BLOCKED(진행 중 약속, 409),
 * UPSTREAM_UNAVAILABLE(약속을 확인하지 못해 서버가 막음)
 */
export async function withdraw(body: WithdrawalRequest): Promise<void> {
  if (USE_MOCK) return mockCall((flags) => mockWithdraw(flags, body));
  await request<void>('/me/withdrawal', { method: 'POST', body });
}

/** 지금 비밀번호 확인 훅(F10d, F10f 같이 씀). 오프라인이어도 바로 보내 NETWORK_ERROR 로 끝나게 always */
export function useCheckPassword() {
  return useMutation({ mutationFn: checkPassword, networkMode: 'always' });
}

/**
 * 서버가 모든 세션을 끝낸 뒤(비밀번호 바꾸기, 탈퇴) 이 기기의 로그인 정보와 불러온 값을 지운다.
 * 토큰 지우기가 실패해도 성공으로 둔다. 서버가 이미 끝낸 토큰이라 다음 요청이 401 로 끝나고, 이미 된 요청은 다시 보내지 않는다
 * (useResetPassword 와 같은 예외, docs/frontend.md 「계정 관리」)
 */
async function forgetThisSession(queryClient: ReturnType<typeof useQueryClient>): Promise<void> {
  try {
    await clearTokens();
  } catch {
    // 위 설명대로 성공으로 끝낸다
  }
  queryClient.clear();
}

/**
 * F10d 「비밀번호 바꾸기」(API-USR-21). 성공하면 모든 기기에서 로그아웃되므로 이 기기 로그인 정보도 지운다.
 * 훅 옵션이라 응답 전에 화면을 떠나도 성공하면 지운다
 */
export function useChangePassword() {
  const queryClient = useQueryClient();
  return useMutation({
    // 되면 서버가 이 세션도 끝낸다. 그사이 다른 요청이 받은 401 이 「비밀번호를 바꿨어요」 전에 화면을 옮기지 않게 한다
    mutationFn: (body: PasswordChangeRequest) => whileUserEnds(() => changePassword(body)),
    networkMode: 'always',
    onSuccess: () => forgetThisSession(queryClient),
  });
}

/** F10f 「동의하고 탈퇴하기」(API-USR-22). 성공하면 이 기기 로그인 정보와 불러온 값을 지운다(위와 같음) */
export function useWithdraw() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: WithdrawalRequest) => whileUserEnds(() => withdraw(body)),
    networkMode: 'always',
    onSuccess: () => forgetThisSession(queryClient),
  });
}
