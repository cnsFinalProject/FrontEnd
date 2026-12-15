// 내 정보(user) API · 주인: 탁유진
// 진성민이 연결(F2a a0 주계좌 확인)에 필요한 getMe 하나만 먼저 만들었다. 구조 확정판(12.12)과 README 의 파일 주인 규칙상
// API-USR-* 는 user.ts(탁유진)에 두므로 connect.ts 에 넣지 않고 이 파일을 열었다. 나머지 user API 와 이 파일은 탁유진이 이어서 맡는다.
// 경로 기준: API 명세 초안 v0.6.15. 앞의 /api/v1 은 client.ts 가 붙인다.
//   API-USR-19 GET /me   내 정보(실명, 가린 휴대폰, 주계좌, PIN, 카카오 연동, 남은 가입 단계). F10a, F10b, F2a

import { useQuery } from '@tanstack/react-query';

import { request, USE_MOCK } from '@/api/client';
import { mockCall } from '@/api/mock';
import { mockMe } from '@/api/mock/fixtures/user';
import type { Me } from '@/types';

/** API-USR-19 내 정보. 주계좌가 없으면 primaryAccount=null → 차용증 쓰기 전 F2a a0 */
export async function getMe(): Promise<Me> {
  if (USE_MOCK) return mockCall((flags) => mockMe(flags));
  return request<Me>('/me');
}

export const userKeys = {
  all: ['user'] as const,
  me: ['user', 'me'] as const,
};

export function useMe() {
  return useQuery({ queryKey: userKeys.me, queryFn: getMe });
}
