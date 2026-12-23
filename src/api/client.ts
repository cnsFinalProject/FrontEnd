// API 호출 공통 층 · 주인: 진성민
// 화면은 이 파일을 직접 부르지 않고 src/api/<도메인>.ts 함수만 부른다.
// 기준: API 명세 초안 v0.6.15 「개요·공통 규칙」(주소, 인증, 기기와 세션, 실패 응답).

import type { ApiError } from '@/types';

/** EXPO_PUBLIC_USE_MOCK=1 일 때만 목업. .env.example 의 기본값이 1 이다. */
export const USE_MOCK = process.env.EXPO_PUBLIC_USE_MOCK === '1';

export const API_BASE_URL = (process.env.EXPO_PUBLIC_API_BASE_URL ?? '').replace(/\/+$/, '');

/** 모든 앱 API 는 gateway 의 /api/v1 아래에 있다(공통 규칙 「주소」). 함수에는 명세의 Path 만 넘긴다 */
export const API_PREFIX = '/api/v1';

export const DEFAULT_TIMEOUT_MS = 10_000;

type TokenProvider = () => string | null | Promise<string | null>;
type DeviceIdProvider = () => string | null | Promise<string | null>;

let tokenProvider: TokenProvider = () => null;
let deviceIdProvider: DeviceIdProvider = () => null;

/**
 * 로그인 토큰을 넣는 곳. 세션(src/lib/session.ts, 유진 담당)이 앱 시작 때 한 번 등록한다.
 * 예: setTokenProvider(() => useSession.getState().accessToken)
 */
export function setTokenProvider(provider: TokenProvider): void {
  tokenProvider = provider;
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

export type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined>;
  headers?: Record<string, string>;
  timeoutMs?: number;
  /** 로그인 전 API(로그인, 가입)는 false */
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

/**
 * fetch 래퍼. 실패하면 언제나 ApiError 를 던진다.
 * - HTTP 오류: 서버 본문 Error 의 code, message(+ fieldErrors, details, traceId)를 쓰고, 없으면 HTTP_<상태>
 * - 타임아웃: TIMEOUT (status 0). 본문을 다 읽을 때까지 타이머가 돈다
 * - 네트워크 끊김·본문 읽기 실패: NETWORK_ERROR (status 0)
 * - 토큰 공급자(setTokenProvider)가 실패: TOKEN_PROVIDER_FAILED (status 0)
 * - 기기 번호 공급자(setDeviceIdProvider)가 실패: DEVICE_ID_FAILED (status 0)
 */
export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, query, headers = {}, timeoutMs = DEFAULT_TIMEOUT_MS, auth = true, rawBody, fetcher = fetch } = options;

  if (!API_BASE_URL) {
    throw apiError('NO_BASE_URL', 'EXPO_PUBLIC_API_BASE_URL 이 비어 있어요.');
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
  if (auth) {
    let token: string | null;
    try {
      token = await tokenProvider();
    } catch {
      // 토큰 저장소(secure-store) 읽기 실패도 화면에는 ApiError 로만 보낸다
      throw apiError('TOKEN_PROVIDER_FAILED', '로그인 정보를 읽지 못했어요. 다시 로그인해 주세요.', 0);
    }
    if (token) finalHeaders.Authorization = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response: Pick<Response, 'ok' | 'status' | 'text'>;
  let text: string;
  try {
    response = await fetcher(buildUrl(path, query), {
      method,
      headers: finalHeaders,
      body: rawBody ? (rawBody.data as BodyInit) : body === undefined ? undefined : JSON.stringify(body),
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
        typeof payload.message === 'string' ? payload.message : '요청을 처리하지 못했어요.',
        response.status,
      ),
      ...pickApiErrorExtras(payload),
    } satisfies ApiError;
  }

  return data as T;
}
