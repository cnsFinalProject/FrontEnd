// 내 정보(user) API, 주인 진성민(docs/structure.md 6절 12.15 조정. 처음 getMe 만 있었고 12.17 내 정보 묶음에서 탁유진이 나머지를 더함)
// 진성민이 연결(F2a a0 주계좌 확인)에 필요한 getMe 하나만 먼저 만들었다. API-USR-* 는 user.ts 에 두므로 connect.ts 에 넣지 않고 이 파일을 열었다.
// 경로 기준: API 명세 초안 v0.6.15(12-15 사본 v0.6). 앞의 /api/v1 은 client.ts 가 붙인다.
//   API-USR-19 GET /me                         내 정보(실명, 가린 휴대폰, 주계좌, PIN, 카카오 연동, 남은 가입 단계). F10a, F10b, F2a
//   API-USR-06 GET /me/accounts/candidates     주계좌 후보(본인 명의, purpose=CHANGE 면 지금 주계좌는 빠짐). F10b s2
//   API-USR-07 PUT /me/primary-account         주계좌 바꾸기. PIN 은 받지 않는다(명세). F10b a1
//   API-USR-15 POST /me/social/kakao           카카오 연동. 끊기 API 는 없다. F10c a1
// 계좌 등록(API-TR-11)은 src/api/account.ts. 명세 v0.6.35: F10b 는 TR-11(CHANGE) 뒤에 06(CHANGE)을 부른다(새 계좌는 등록 뒤에만 후보에 생김).

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { request, USE_MOCK } from '@/api/client';
import { mockCall } from '@/api/mock';
import { mockAccountCandidates, mockLinkKakao, mockMe, mockSetPrimaryAccount } from '@/api/mock/fixtures/user';
import type { Sealed } from '@/lib/sealOnce';
import { sessionGeneration } from '@/lib/session';
import type {
  AccountCandidatePurpose,
  AccountCandidates,
  KakaoLinkRequest,
  KakaoLinkResponse,
  Me,
  SetPrimaryAccountRequest,
  SetPrimaryAccountResponse,
} from '@/types';

/** API-USR-19 내 정보. 주계좌가 없으면 primaryAccount=null → 차용증 쓰기 전 F2a a0 */
export async function getMe(): Promise<Me> {
  if (USE_MOCK) return mockCall((flags) => mockMe(flags));
  return request<Me>('/me');
}

/** API-USR-06 주계좌 후보. 계좌번호는 가린 값만 온다 */
export async function listAccountCandidates(purpose: AccountCandidatePurpose): Promise<AccountCandidates> {
  if (USE_MOCK) return mockCall((flags) => mockAccountCandidates(flags, purpose));
  return request<AccountCandidates>('/me/accounts/candidates', { query: { purpose } });
}

/**
 * API-USR-07 주계좌 바꾸기. 실패하면 서버는 지금 주계좌를 그대로 둔다.
 * - ACCOUNT_NOT_CANDIDATE(옛 이름 ACCOUNT_OWNER_MISMATCH 도 받음): 후보가 바뀜(목록을 다시 읽는다)
 * - CONSENT_REQUIRED(422): 오픈뱅킹 동의를 다시 받아야 함(동의 화면은 피그마에 없어 안내만, src/api/MISSING.md)
 * - UPSTREAM_UNAVAILABLE(503): 은행이 제때 답하지 않음
 */
export async function setPrimaryAccount(body: SetPrimaryAccountRequest): Promise<SetPrimaryAccountResponse> {
  if (USE_MOCK) return mockCall((flags) => mockSetPrimaryAccount(flags, body));
  return request<SetPrimaryAccountResponse>('/me/primary-account', { method: 'PUT', body });
}

/** API-USR-15 카카오 연동. KAKAO_ALREADY_LINKED(409) = 이 카카오가 이미 다른 아이디에 붙어 있음 */
export async function linkKakao(body: KakaoLinkRequest): Promise<KakaoLinkResponse> {
  if (USE_MOCK) return mockCall((flags) => mockLinkKakao(flags, body));
  return request<KakaoLinkResponse>('/me/social/kakao', { method: 'POST', body });
}

export const userKeys = {
  all: ['user'] as const,
  me: ['user', 'me'] as const,
  candidates: (purpose: AccountCandidatePurpose) => ['user', 'accountCandidates', purpose] as const,
};

export function useMe() {
  return useQuery({ queryKey: userKeys.me, queryFn: getMe });
}

/**
 * 주계좌 후보. enabled 가 true 일 때만 읽는다(F10b 는 「주계좌 바꾸기」를 누른 뒤).
 * 인터넷이 끊겨도 요청을 시작해 오류 안내를 거치게 한다(networkMode always). 기본(online)이면 다시 읽기가 멈춰 F1c 「주계좌 등록」이 잠긴 채 남는다(PR #37 코드레빗)
 * 가입(SIGNUP)은 화면을 열 때마다 새로 읽는다. F1c 가 전에 읽은 빈 목록을 보고 계좌 등록을 또 보내지 않게(4.2.2)
 */
export function useAccountCandidates(purpose: AccountCandidatePurpose, enabled = true) {
  return useQuery({
    queryKey: userKeys.candidates(purpose),
    queryFn: () => listAccountCandidates(purpose),
    enabled,
    networkMode: 'always',
    refetchOnMount: purpose === 'SIGNUP' ? 'always' : true,
  });
}

/**
 * 주계좌 바꾸기. 되면 내 정보의 주계좌를 응답 값으로 바로 바꾸고(F10a 프로필 카드), 내 정보와 후보를 다시 읽는다.
 * 실패해도 후보를 다시 읽는다(후보가 바뀌었을 수 있다).
 * 보낸 뒤 로그아웃이나 다른 계정 로그인이 있었으면(세션 차례 번호가 다름) 늦게 온 응답을 캐시에 넣지 않는다.
 * 인터넷이 끊겨도 요청을 시작해 10초 제한과 오류 안내를 거치게 한다(networkMode always, 로그인 훅과 같음)
 */
export function useSetPrimaryAccount() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: setPrimaryAccount,
    networkMode: 'always',
    onMutate: () => ({ generation: sessionGeneration() }),
    onSuccess: (result, _body, sent) => {
      if (sent?.generation !== sessionGeneration()) return;
      queryClient.setQueryData<Me>(userKeys.me, (me) => (me ? { ...me, primaryAccount: result.primaryAccount } : me));
    },
    // 다시 읽기를 돌려줘서(기다림) 다 읽을 때까지 isPending 이 이어진다. 결과를 모를 때 그 사이 다시 보내지 못하게
    onSettled: (_result, _error, _body, sent) => {
      if (sent?.generation !== sessionGeneration()) return;
      return queryClient.invalidateQueries({ queryKey: userKeys.all });
    },
  });
}

/**
 * 카카오 연동. 되면 내 정보 kakaoLinked 를 바로 true 로 바꾸고 다시 읽는다(세션이 바뀌었으면 응답을 버림, 위와 같음).
 * mutate 에 sealOnce(본문)을 넘긴다: 요청 기록(variables)에 카카오 토큰이 남지 않게(PIN 훅과 같음, src/api/pin.ts)
 */
export function useLinkKakao() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (take: Sealed<KakaoLinkRequest>) => linkKakao(take()),
    networkMode: 'always',
    gcTime: 0,
    onMutate: () => ({ generation: sessionGeneration() }),
    onSuccess: (_result, _body, sent) => {
      if (sent?.generation !== sessionGeneration()) return;
      queryClient.setQueryData<Me>(userKeys.me, (me) => (me ? { ...me, kakaoLinked: true } : me));
      void queryClient.invalidateQueries({ queryKey: userKeys.me });
    },
  });
}
