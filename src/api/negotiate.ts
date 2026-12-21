// 조건 협상(F3a~F3f) API, 주인 진성민
// 화면은 이 함수들(또는 아래 훅)만 부른다. 목업/실제 전환은 EXPO_PUBLIC_USE_MOCK.
// 경로 기준: API 명세 초안 v0.6.30 「API 목록」, 「API 상세」. 앞의 /api/v1 은 client.ts 가 붙인다.
//   API-CTR-15  POST /contracts/{contractId}/offers                    조건 제안, 역제안(F3a s1 a2, s4 a2b, F3b s2 a4)
//   API-CTR-16  POST /contracts/{contractId}/offers/{offerId}/withdraw 보낸 제안 거두기(F3a a3, a3b, F3b a6). body version 은 앱 가정(MISSING.md M1)
//   API-CTR-17  GET  /contracts/{contractId}/offers                    협상 기록(받은 제안의 직전 제안 비교, F3e)
//   API-CTR-18  POST /contracts/{contractId}/agree                     조건 합의(F3a a4, F3b a2). 503 이면 협상 그대로(F3a a7, F3b a10)
//   API-CTR-19  POST /contracts/{contractId}/end                       협상 종료: REJECTED(거절 F3a a5, F3b a3), PEER_DENIED(모르는 사람이에요 F3a a9, F3b a5), QUIT(서명 전, F4)
// 협상 상태(차례, 마지막 제안, 남은 역제안 수, 끝난 이유)는 API-CTR-02 getContract(src/api/contract.ts)로 다시 읽는다.
// 상태를 바꾸는 함수는 아래 use… 훅으로 부르면 성공, 실패 모두(onSettled) 뒤 계약 상세, 목록, 협상 기록을 다시 읽고, 그동안 isPending 이다.
// 응답에 새 version 이 없어서(MISSING.md M2) 다시 읽기가 끝날 때까지 화면이 다음 요청을 잠근다.
// 실시간 알림 RT-06(OFFER_SENT, OFFER_WITHDRAWN), RT-07(AGREED, REOPENED, ENDED)을 받으면 contractKeys 와 negotiateKeys 를 무효화한다(실시간 연결은 아직 없음).

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { request, USE_MOCK } from '@/api/client';
import { refreshAfterConnectChange, unreadSince } from '@/api/connectRefresh';
import { contractKeys } from '@/api/contract';
import { mockCall } from '@/api/mock';
import * as store from '@/api/mock/fixtures/negotiate';
import type {
  AgreeRequest,
  AgreeResult,
  EndNegotiationRequest,
  EndNegotiationResult,
  OfferHistory,
  OfferRequest,
  OfferResult,
  WithdrawOfferResult,
} from '@/types';

const contractPath = (contractId: number, action: string) => `/contracts/${encodeURIComponent(String(contractId))}/${action}`;

/** API-CTR-15 조건 제안. NOT_YOUR_TURN, VERSION_CONFLICT(409), TERMS_INVALID(422), COUNTER_LIMIT_EXCEEDED(409, 계약 파기) */
export async function sendOffer(contractId: number, body: OfferRequest): Promise<OfferResult> {
  if (USE_MOCK) return mockCall((flags) => store.sendOffer(contractId, body, flags));
  return request<OfferResult>(contractPath(contractId, 'offers'), { method: 'POST', body });
}

export type WithdrawOfferInput = { contractId: number; offerId: number; version: number };

/** API-CTR-16 보낸 제안 거두기. 상대가 이미 답했으면 OFFER_NOT_WITHDRAWABLE(409) */
export async function withdrawOffer({ contractId, offerId, version }: WithdrawOfferInput): Promise<WithdrawOfferResult> {
  if (USE_MOCK) return mockCall((flags) => store.withdrawOffer(contractId, offerId, version, flags));
  return request<WithdrawOfferResult>(contractPath(contractId, `offers/${encodeURIComponent(String(offerId))}/withdraw`), {
    method: 'POST',
    body: { version },
  });
}

/** API-CTR-17 협상 기록. 차수 순서, 거둔 제안 포함 */
export async function getOfferHistory(contractId: number): Promise<OfferHistory> {
  if (USE_MOCK) return mockCall((flags) => store.getOfferHistory(contractId, flags));
  return request<OfferHistory>(contractPath(contractId, 'offers'));
}

/** API-CTR-18 조건 합의. 성공하면 SIGNING(서명으로), document 가 답하지 못하면 UPSTREAM_UNAVAILABLE(503, 협상 그대로) */
export async function agreeOffer(contractId: number, body: AgreeRequest): Promise<AgreeResult> {
  if (USE_MOCK) return mockCall((flags) => store.agree(contractId, body, flags));
  return request<AgreeResult>(contractPath(contractId, 'agree'), { method: 'POST', body });
}

/** API-CTR-19 협상 종료. version 은 REJECTED 만 필수(그 밖에는 빼고 보낸다) */
export async function endNegotiation(contractId: number, body: EndNegotiationRequest): Promise<EndNegotiationResult> {
  if (USE_MOCK) return mockCall((flags) => store.endNegotiation(contractId, body, flags));
  return request<EndNegotiationResult>(contractPath(contractId, 'end'), { method: 'POST', body });
}

/** 더 바뀌지 않는 협상 기록: ended = 끝난 협상, agreed = 맺은 약속(송금 전부터 완납, 서명 뒤 취소까지) */
export type OfferRecordKind = 'ended' | 'agreed';

export const negotiateKeys = {
  all: ['negotiate'] as const,
  history: (contractId: number) => ['negotiate', 'history', contractId] as const,
  record: (contractId: number, kind: OfferRecordKind | null) => ['negotiate', 'history', contractId, 'record', kind] as const,
};

/**
 * 협상 기록(API-CTR-17). options.enabled 로 필요할 때만(받은 제안 비교, 보낸 역제안) 부른다.
 * options.latestOfferId 를 주면 쿼리 키에 넣어, 마지막 제안이 바뀔 때만 새로 읽는다(효과로 다시 부르지 않아 들어갈 때 두 번 읽지 않음)
 */
export function useOfferHistory(contractId: number | undefined, options?: { enabled?: boolean; latestOfferId?: number }) {
  return useQuery({
    queryKey: [...negotiateKeys.history(contractId ?? 0), options?.latestOfferId ?? null],
    queryFn: () => getOfferHistory(contractId as number),
    enabled: (options?.enabled ?? true) && contractId !== undefined,
  });
}

/**
 * 다 끝난 협상의 기록(API-CTR-17, F3e). kind = 화면이 읽은 상세로 고른 것. null 이면 부르지 않는다.
 * 협상 중에 읽어 둔 값(useOfferHistory)에는 마지막 답이 빠져 있을 수 있어 쿼리 키를 따로 둔다.
 * 맺은 약속의 기록은 상태(송금, 상환, 완납)가 바뀌어도 그대로라 다시 부르지 않는다.
 * networkMode always: 인터넷이 끊겨도 멈춰 있지 않고 실패로 끝나 「다시 불러오기」를 보인다
 */
export function useOfferRecord(contractId: number | undefined, kind: OfferRecordKind | null) {
  return useQuery({
    queryKey: negotiateKeys.record(contractId ?? 0, kind),
    queryFn: () => getOfferHistory(contractId as number),
    enabled: contractId !== undefined && kind !== null,
    networkMode: 'always',
  });
}

/**
 * 협상 상태를 바꾸는 요청의 공통 훅. 성공, 실패 모두 계약 상세와 목록(contractKeys.all), 협상 기록(negotiateKeys.all)을 다시 읽는다.
 * VERSION_CONFLICT, NOT_YOUR_TURN, INVALID_STATE 는 「GET 다시 하고 화면을 고름」이 명세 규칙이고, 응답에 새 version 이 없어(M2) 성공해도 다시 읽는다.
 * networkMode always: 인터넷이 끊겨도 바로 보내 NETWORK_ERROR 로 끝낸다. 기본값(online)이면 멈춰 있다가 연결될 때 저절로 합의나 제안이 나간다(auth, user, notice 와 같음).
 * 다시 읽기는 onSettled 에서 기다리므로 그동안 isPending 이 true 다(버튼 잠금).
 * 다시 읽기까지 실패하면 요청 전 상세가 화면에 남으므로, 그때 남은 상세의 시각(dataUpdatedAt)을 onUnread 로 알린다(화면이 요청을 막고 다시 읽게 함)
 */
function useNegotiateMutation<TVariables extends { contractId: number }, TResult>(
  mutationFn: (variables: TVariables) => Promise<TResult>,
  onUnread?: OnUnread,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    networkMode: 'always',
    onSettled: async (_data, _error, { contractId }) => {
      const settledAt = Date.now();
      await refreshAfterConnectChange(queryClient, [contractKeys.all, negotiateKeys.all]);
      const unreadAt = unreadSince(queryClient, contractKeys.detail(contractId), settledAt);
      if (unreadAt !== null) onUnread?.(unreadAt);
    },
  });
}

/** 요청 뒤 상세를 다시 읽지 못했을 때. updatedAt = 화면에 남은 상세를 받은 시각 */
export type OnUnread = (updatedAt: number) => void;

/** F3a a2, a2b, F3b a4 */
export const useSendOffer = (onUnread?: OnUnread) =>
  useNegotiateMutation(({ contractId, body }: { contractId: number; body: OfferRequest }) => sendOffer(contractId, body), onUnread);
/** F3a a3, a3b, F3b a6 */
export const useWithdrawOffer = (onUnread?: OnUnread) => useNegotiateMutation(withdrawOffer, onUnread);
/** F3a a4, F3b a2 (a7, a10 「다시 합의」) */
export const useAgreeOffer = (onUnread?: OnUnread) =>
  useNegotiateMutation(({ contractId, body }: { contractId: number; body: AgreeRequest }) => agreeOffer(contractId, body), onUnread);
/** F3a a5, a9, F3b a3, a5 */
export const useEndNegotiation = (onUnread?: OnUnread) =>
  useNegotiateMutation(
    ({ contractId, body }: { contractId: number; body: EndNegotiationRequest }) => endNegotiation(contractId, body),
    onUnread,
  );
