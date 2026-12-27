// API 호출 공통 층 · 주인: 진성민
// 화면은 이 파일을 직접 부르지 않고 src/api/<도메인>.ts 함수만 부른다.
// 기준: API 명세 초안 v0.6.15 「개요·공통 규칙」(주소, 인증, 기기와 세션, 실패 응답).
// 토큰이 만료되면(TOKEN_EXPIRED) 재발급을 받아 그 요청을 한 번만 다시 보낸다(4.1.4, 탁유진, 명세 v0.6.60).
// 재발급과 세션 셈은 여기서 하지 않고, 앱 시작 때 등록받은 것(setAuthSource, src/lib/tokenRefresh.ts)을 부르기만 한다.

import type { ApiError } from '@/types';

import { INSECURE_API_BASE, isSafeApiBase } from '../lib/secureTransport.ts';

/** EXPO_PUBLIC_USE_MOCK=1 일 때만 목업. .env.example 의 기본값이 1 이다. */
export const USE_MOCK = process.env.EXPO_PUBLIC_USE_MOCK === '1';

export const API_BASE_URL = (process.env.EXPO_PUBLIC_API_BASE_URL ?? '').replace(/\/+$/, '');

/** 모든 앱 API 는 gateway 의 /api/v1 아래에 있다(공통 규칙 「주소」). 함수에는 명세의 Path 만 넘긴다 */
export const API_PREFIX = '/api/v1';

export const DEFAULT_TIMEOUT_MS = 10_000;

/** 요청 하나에 쓰는 로그인: 액세스 토큰과, 그 토큰을 읽은 때의 세션 차례 번호(src/lib/session.ts) */
export type RequestAuth = { accessToken: string; generation: number };

/** 로그인 정보를 주는 곳. 실제 구현은 src/lib/tokenRefresh.ts createAuthSource */
export type AuthSource = {
  /** 요청을 보내기 전에 한 번 읽는다. 로그인 전이면 null */
  read: () => RequestAuth | null | Promise<RequestAuth | null>;
  /** 이 로그인으로 보낸 요청이 TOKEN_EXPIRED 로 막혔을 때. 다시 보낼 때 쓸 로그인을 주고, 다시 보내면 안 되면 화면에 줄 ApiError 를 던진다 */
  renew: (used: RequestAuth) => Promise<RequestAuth>;
  /** 다시 보내기 직전에 부른다. 새 토큰을 기다리는 사이 로그아웃하거나 다른 계정으로 로그인했으면 ApiError 를 던져 보내지 않게 한다 */
  assertCurrent: (auth: RequestAuth) => void;
  /** 이 로그인으로 보낸 요청을 서버가 끝난 세션이라고 거절했을 때(SESSION_ENDED_CODES) */
  onSessionEnded: (used: RequestAuth, code: string) => void;
  /** 이 로그인으로 보낸 요청을 서버가 가입을 덜 마친 계정이라고 거절했을 때(403 ONBOARDING_INCOMPLETE) */
  onSignupIncomplete: (used: RequestAuth) => void;
};

type DeviceIdProvider = () => string | null | Promise<string | null>;

const NO_AUTH: AuthSource = {
  read: () => null,
  renew: () => Promise.reject(notRenewed()),
  assertCurrent: () => undefined,
  onSessionEnded: () => undefined,
  onSignupIncomplete: () => undefined,
};

let authSource: AuthSource = NO_AUTH;
let deviceIdProvider: DeviceIdProvider = () => null;

/** 로그인 정보를 주는 곳을 앱 시작 때 한 번 등록한다(src/lib/sessionSetup.ts installSession, 유진 담당). null 이면 로그인 전으로 되돌린다(테스트) */
export function setAuthSource(source: AuthSource | null): void {
  authSource = source ?? NO_AUTH;
}

/**
 * 기기 번호를 넣는 곳. 세션(src/lib/sessionSetup.ts installSession, 유진 담당)이 앱 시작 때 한 번 등록한다.
 * v0.6.15 공통 규칙 「기기와 세션」: 앱은 로그인 전 API 를 포함한 모든 요청에 X-Device-Id 를 보낸다.
 */
export function setDeviceIdProvider(provider: DeviceIdProvider): void {
  deviceIdProvider = provider;
}

export function apiError(code: string, message: string, status = 0): ApiError {
  return { code, message, status };
}

export function isApiError(value: unknown): value is ApiError {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as ApiError).code === 'string' &&
    typeof (value as ApiError).message === 'string' &&
    typeof (value as ApiError).status === 'number'
  );
}

/** gateway: 액세스 토큰이 만료됨(15분). 재발급하면 이어 갈 수 있는 것은 이 코드 하나다. 401 이라고 모두 재발급하지 않는다 */
const TOKEN_EXPIRED = 'TOKEN_EXPIRED';
/** gateway: 이 세션은 끝났다. 재발급하지 않는다. 본문 코드가 없는 401(HTTP_401)은 우리 gateway 의 답이 아닐 수 있어 넣지 않는다 */
const SESSION_ENDED_CODES: ReadonlySet<string> = new Set(['UNAUTHENTICATED', 'SESSION_REPLACED']);

const REQUEST_FAILED_TEXT = '요청을 처리하지 못했어요.';

/** 토큰을 새로 받지 못해 요청이 서버에서 처리되지 않음(앱 안 코드). TOKEN_EXPIRED 의 서버 글은 「다시 로그인해 주세요」라 화면에 넘기지 않는다 */
export function notRenewed(): ApiError {
  return apiError('TOKEN_REFRESH_FAILED', REQUEST_FAILED_TEXT, 0);
}

export type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined>;
  headers?: Record<string, string>;
  timeoutMs?: number;
  /** 로그인 전 API(로그인, 가입, 토큰 재발급)는 false. 토큰을 싣지 않고, 401 이어도 재발급하거나 세션을 끝내지 않는다 */
  auth?: boolean;
  /**
   * JSON 대신 그대로 보낼 본문(서명 그림 multipart, API-CTR-22). body 와 같이 주지 않는다.
   * 바이트는 src/lib/multipart.ts 가 만든다(RN FormData 의 파일 칸은 기기마다 data: 주소를 받는지가 달라서)
   */
  rawBody?: { data: Uint8Array; contentType: string };
  /** 보내는 fetch. 기본은 전역 fetch. 바이트 본문은 expo/fetch(앱에서 Uint8Array 본문을 그대로 보냄)를 넘긴다 */
  fetcher?: (input: string, init: RequestInit) => Promise<Pick<Response, 'ok' | 'status' | 'text'>>;
};

function buildUrl(path: string, query?: RequestOptions['query']): string {
  const url = `${API_BASE_URL}${API_PREFIX}${path.startsWith('/') ? path : `/${path}`}`;
  if (!query) return url;
  const params = Object.entries(query)
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&');
  return params ? `${url}?${params}` : url;
}

function pickApiErrorExtras(payload: Record<string, unknown>): Partial<ApiError> {
  const extras: Partial<ApiError> = {};
  if (Array.isArray(payload.fieldErrors)) extras.fieldErrors = payload.fieldErrors as ApiError['fieldErrors'];
  if (typeof payload.details === 'object' && payload.details !== null) {
    extras.details = payload.details as Record<string, unknown>;
  }
  if (typeof payload.traceId === 'string') extras.traceId = payload.traceId;
  return extras;
}

/** 한 번 만들어 두고 처음과 다시 보낼 때 똑같이 쓰는 요청. 토큰만 보낼 때 싣는다 */
type PreparedRequest = {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: BodyInit | undefined;
  timeoutMs: number;
  fetcher: NonNullable<RequestOptions['fetcher']>;
};

/**
 * fetch 래퍼. 실패하면 언제나 ApiError 를 던진다.
 * - HTTP 오류: 서버 본문 Error 의 code, message(+ fieldErrors, details, traceId)를 쓰고, 없으면 HTTP_<상태>
 * - 타임아웃: TIMEOUT (status 0). 본문을 다 읽을 때까지 타이머가 돈다
 * - 네트워크 끊김·본문 읽기 실패: NETWORK_ERROR (status 0)
 * - 주소가 안전하지 않음(허용하지 않는 http): 보내지 않고 INSECURE_API_BASE (status 0, src/lib/secureTransport.ts)
 * - 로그인 정보 읽기(AuthSource.read)가 실패: TOKEN_PROVIDER_FAILED (status 0)
 * - 기기 번호 공급자(setDeviceIdProvider)가 실패: DEVICE_ID_FAILED (status 0)
 * - 토큰 만료: 재발급 뒤 한 번 다시 보낸다. 그래도 안 되면 재발급이 던진 오류(src/lib/tokenRefresh.ts) 또는 TOKEN_REFRESH_FAILED (status 0)
 *
 * 다시 보내는 것은 TOKEN_EXPIRED 뿐이다. gateway 가 토큰을 보고 뒤 서비스에 넘기기 전에 끊은 것이라 돈, 서명 요청도 두 번 처리되지 않는다.
 * TIMEOUT, 연결 끊김, 5xx 는 서버가 이미 처리했을 수 있어 다시 보내지 않는다(결과를 모르면 화면이 조회부터, AGENTS.md 4).
 */
export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, query, headers = {}, timeoutMs = DEFAULT_TIMEOUT_MS, auth = true, rawBody, fetcher = fetch } = options;

  if (!API_BASE_URL) {
    throw apiError('NO_BASE_URL', 'EXPO_PUBLIC_API_BASE_URL 이 비어 있어요.');
  }
  // 비밀번호와 토큰이 평문으로 나가지 않게, 기기 번호와 토큰을 읽기 전에 멈춘다(PR #114 코드래빗). __DEV__ 는 node 시험에 없을 수 있다
  if (!isSafeApiBase(API_BASE_URL, typeof __DEV__ !== 'undefined' && __DEV__)) {
    throw apiError(INSECURE_API_BASE, '요청은 https 주소로만 보낼 수 있어요. EXPO_PUBLIC_API_BASE_URL 을 확인해 주세요.');
  }

  const finalHeaders: Record<string, string> = { Accept: 'application/json', ...headers };
  if (rawBody) finalHeaders['Content-Type'] = rawBody.contentType;
  else if (body !== undefined) finalHeaders['Content-Type'] = 'application/json';
  // v0.6.15 공통 규칙 「기기와 세션」: 로그인 전 API 를 포함한 모든 요청에 X-Device-Id 헤더(src/lib/session.ts 가 만든 값)
  let deviceId: string | null;
  try {
    deviceId = await deviceIdProvider();
  } catch {
    throw apiError('DEVICE_ID_FAILED', '기기 정보를 읽지 못했어요. 앱을 다시 열어 주세요.', 0);
  }
  if (deviceId) finalHeaders['X-Device-Id'] = deviceId;

  const prepared: PreparedRequest = {
    url: buildUrl(path, query),
    method,
    headers: finalHeaders,
    body: rawBody ? (rawBody.data as BodyInit) : body === undefined ? undefined : JSON.stringify(body),
    timeoutMs,
    fetcher,
  };

  const used = auth ? await readAuth() : null;
  if (!used) return send<T>(prepared);
  try {
    return await sendAs<T>(prepared, used);
  } catch (error) {
    if (!isTokenExpired(error)) throw error;
  }
  const renewed = await authSource.renew(used);
  authSource.assertCurrent(renewed);
  try {
    return await sendAs<T>(prepared, renewed);
  } catch (error) {
    // 새 토큰도 만료라고 하면 멈춘다(재발급을 되풀이하지 않게)
    throw isTokenExpired(error) ? notRenewed() : error;
  }
}

async function readAuth(): Promise<RequestAuth | null> {
  try {
    return await authSource.read();
  } catch {
    // 토큰 저장소(secure-store) 읽기 실패도 화면에는 ApiError 로만 보낸다
    throw apiError('TOKEN_PROVIDER_FAILED', '로그인 정보를 읽지 못했어요. 다시 로그인해 주세요.', 0);
  }
}

function isTokenExpired(error: unknown): boolean {
  return isApiError(error) && error.status === 401 && error.code === TOKEN_EXPIRED;
}

/** 서버가 끝난 세션이라고 한 401. 로그인으로 보내는 일은 공통 처리가 하므로 화면은 이 오류의 글을 띄우지 않는다 */
export function isSessionEndedError(error: unknown): error is ApiError {
  return isApiError(error) && error.status === 401 && SESSION_ENDED_CODES.has(error.code);
}

/** 로그인을 실어 보낸다. 서버가 끝난 세션이나 가입을 덜 마친 계정이라고 하면 알리고, 오류는 그대로 화면에 던진다 */
async function sendAs<T>(prepared: PreparedRequest, auth: RequestAuth): Promise<T> {
  try {
    return await send<T>(prepared, auth.accessToken);
  } catch (error) {
    if (isSessionEndedError(error)) authSource.onSessionEnded(auth, error.code);
    else if (isApiError(error) && error.status === 403 && error.code === 'ONBOARDING_INCOMPLETE') authSource.onSignupIncomplete(auth);
    throw error;
  }
}

async function send<T>(prepared: PreparedRequest, accessToken?: string): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), prepared.timeoutMs);

  let response: Pick<Response, 'ok' | 'status' | 'text'>;
  let text: string;
  try {
    // prepared.fetcher(...) 로 부르면 브라우저의 fetch 가 「Illegal invocation」으로 실패한다(this 가 window 가 아님)
    const { fetcher } = prepared;
    response = await fetcher(prepared.url, {
      method: prepared.method,
      headers: accessToken ? { ...prepared.headers, Authorization: `Bearer ${accessToken}` } : prepared.headers,
      body: prepared.body,
      signal: controller.signal,
    });
    text = await response.text();
  } catch {
    if (controller.signal.aborted) {
      throw apiError('TIMEOUT', '응답이 늦어요. 잠시 뒤 다시 시도해 주세요.');
    }
    throw apiError('NETWORK_ERROR', '인터넷 연결을 확인해 주세요.', 0);
  } finally {
    clearTimeout(timer);
  }

  let data: unknown = undefined;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!response.ok) {
    const payload = (typeof data === 'object' && data !== null ? data : {}) as Record<string, unknown>;
    throw {
      ...apiError(
        typeof payload.code === 'string' ? payload.code : `HTTP_${response.status}`,
        typeof payload.message === 'string' ? payload.message : REQUEST_FAILED_TEXT,
        response.status,
      ),
      ...pickApiErrorExtras(payload),
    } satisfies ApiError;
  }

  return data as T;
}
