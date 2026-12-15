// 로그인, 가입, 계정 찾기(auth) API, 주인 탁유진
// 화면은 이 함수들(또는 아래 훅)만 부른다. 목업/실제 전환은 EXPO_PUBLIC_USE_MOCK.
// 경로 기준: API 명세 초안 v0.6.15 「API 목록」, 「API 상세」. 앞의 /api/v1 은 client.ts 가 붙인다.
//   API-USR-11  POST /auth/login   아이디로 로그인(F1g). 공개 API 라 토큰을 싣지 않는다
// 나머지 auth API(가입 API-USR-01~05, 카카오 API-USR-14, 계정 찾기 API-USR-16~18)는 그 화면을 만들 때 더한다.

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { apiError, request, USE_MOCK } from '@/api/client';
import { mockCall } from '@/api/mock';
import { mockLogin } from '@/api/mock/fixtures/auth';
import { saveTokens } from '@/lib/session';
import type { LoginRequest, LoginResponse } from '@/types';

/**
 * API-USR-11 로그인. 실패는 ApiError 로 던진다.
 * - LOGIN_FAILED: 아이디나 비밀번호가 틀림(어느 쪽인지 구분하지 않음, F-USR-03)
 * - ACCOUNT_WITHDRAWN, RATE_LIMITED, SIGNUP_EXPIRED: 서버 message 를 그대로 보여 준다
 */
export async function login(body: LoginRequest): Promise<LoginResponse> {
  if (USE_MOCK) return mockCall((flags) => mockLogin(flags, body));
  // X-Device-Id(필수) 헤더는 client.ts 가 붙인다(src/lib/session.ts 의 기기 번호)
  return request<LoginResponse>('/auth/login', { method: 'POST', body, auth: false });
}

/** 로그인하고 받은 토큰을 저장한다. 저장하지 못하면 로그인하지 않은 것으로 보고 실패로 던진다 */
async function loginAndSave(body: LoginRequest): Promise<LoginResponse> {
  const result = await login(body);
  try {
    await saveTokens(result.tokens);
  } catch {
    throw apiError('SESSION_SAVE_FAILED', '로그인 정보를 저장하지 못했어요. 다시 해 주세요.', 0);
  }
  return result;
}

/**
 * 로그인 요청 훅. 토큰을 저장한 뒤 앞 사람의 서버 데이터 캐시를 모두 지운다
 * (계정이 바뀌면 이전 응답을 버린다, docs/frontend.md 「실제 API로 바꿀 때」 4번).
 * PENDING 이 받는 가입 전용 토큰도 같은 곳에 저장한다. 주계좌 선택(F1c)부터 그 토큰으로 이어간다.
 */
export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: loginAndSave,
    onSuccess: () => {
      queryClient.clear();
    },
  });
}
