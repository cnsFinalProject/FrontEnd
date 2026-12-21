// 서명(F4) API, 주인 진성민. 화면은 이 함수(또는 아래 훅)만 부른다. 목업/실제 전환은 EXPO_PUBLIC_USE_MOCK.
// 경로 기준: API 명세 초안 v0.6.49 「API 목록」, 「API 상세」. 앞의 /api/v1 은 client.ts 가 붙인다.
//   API-CTR-20  POST /contracts/{contractId}/safety-check   서명 전 안전 확인(F4a)
//   API-CTR-19  POST /contracts/{contractId}/end            서명 전 그만두기 QUIT(F4a a2). 함수는 negotiate.ts endNegotiation
// 둘 다 되돌릴 수 없다. 결과를 모르면 다시 보내지 않고 상세(API-CTR-02)부터 다시 읽는다. 그래서 요청이 끝나면(성공, 실패 모두) 상세를 다시 읽고,
// 못 읽었으면 표시(signKeys.unread)를 남긴다. 요청 중인지와 이 표시는 화면이 아니라 쿼리 저장소에 있어, 화면을 나갔다 와도 버튼이 잠겨 있다.
// 보낸 뒤 로그아웃이나 다른 계정 로그인이 있었으면(세션 차례 번호가 다름) 늦게 온 응답을 버린다. 안전 확인에서 멈춘 것이 다음 사람에게 보이면 안 된다(F-CTR-15).

import { skipToken, useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { request, USE_MOCK } from '@/api/client';
import { refreshAfterConnectChange, unreadSince } from '@/api/connectRefresh';
import { contractKeys } from '@/api/contract';
import { mockCall } from '@/api/mock';
import * as store from '@/api/mock/fixtures/sign';
import { endNegotiation, negotiateKeys } from '@/api/negotiate';
import { sessionGeneration } from '@/lib/session';
import type { SafetyAnswer, SafetyCheckRequest, SafetyCheckResult } from '@/types';

/** API-CTR-20 안전 확인. SAFETY_ALREADY_ANSWERED(409), INVALID_STATE(409) */
export async function submitSafetyCheck(contractId: number, body: SafetyCheckRequest): Promise<SafetyCheckResult> {
  if (USE_MOCK) return mockCall((flags) => store.safetyCheck(contractId, body, flags));
  return request<SafetyCheckResult>(`/contracts/${encodeURIComponent(String(contractId))}/safety-check`, { method: 'POST', body });
}

export const signKeys = {
  all: ['sign'] as const,
  /** 서명 단계에서 보내는 요청(안전 확인, 그만두기)의 mutationKey */
  request: (contractId: number) => ['sign', 'request', contractId] as const,
  /** 요청 뒤 상세를 다시 읽지 못했으면 그때 남은 상세를 받은 시각, 읽었으면 null */
  unread: (contractId: number) => ['sign', 'unread', contractId] as const,
  /** STOPPED 응답. 상세에는 도움받을 곳이 없어 F4b 가 이 값을 쓴다 */
  stopped: (contractId: number) => ['sign', 'stopped', contractId] as const,
};

function useSignMutation<TVariables, TResult>(contractId: number, mutationFn: (variables: TVariables) => Promise<TResult>, onResult?: (result: TResult) => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: signKeys.request(contractId),
    mutationFn,
    networkMode: 'always',
    onMutate: () => ({ generation: sessionGeneration() }),
    onSuccess: (result, _variables, sent) => {
      if (sent.generation === sessionGeneration()) onResult?.(result);
    },
    onSettled: async (_data, _error, _variables, sent) => {
      if (sent?.generation !== sessionGeneration()) return;
      const settledAt = Date.now();
      const detailKey = contractKeys.detail(contractId);
      await refreshAfterConnectChange(queryClient, [contractKeys.all, negotiateKeys.all]);
      if (sent.generation !== sessionGeneration()) return;
      queryClient.setQueryData<number | null>(signKeys.unread(contractId), unreadSince(queryClient, detailKey, settledAt));
    },
  });
}

/** F4a 「서명하기」(answers 는 처음 맺는 약속만), a1 「멈추기」 */
export function useSafetyCheck(contractId: number) {
  const queryClient = useQueryClient();
  return useSignMutation(
    contractId,
    (answers: SafetyAnswer[] | null) => submitSafetyCheck(contractId, answers ? { answers } : {}),
    (result) => {
      if (result.result === 'STOPPED') queryClient.setQueryData<SafetyCheckResult>(signKeys.stopped(contractId), result);
    },
  );
}

/** F4a a2 「약속 취소」: 서명 전 그만두기. version 은 REJECTED 에만 싣는다 */
export const useQuitSigning = (contractId: number) => useSignMutation(contractId, () => endNegotiation(contractId, { reason: 'QUIT' }));

/** 이 약속의 서명 단계 요청이 도는 중인지(끝나고 상세를 다시 읽을 때까지). 보낸 화면을 나갔다 다시 열어도 참 */
export function useSignSending(contractId: number): boolean {
  return useIsMutating({ mutationKey: signKeys.request(contractId) }) > 0;
}

/** 요청 뒤 다시 읽지 못한 상세가 아직 그대로인지. 새 상세를 받으면(updatedAt 이 커지면) 풀린다 */
export function useSignUnread(contractId: number, updatedAt: number): boolean {
  const { data } = useQuery<number | null>({ queryKey: signKeys.unread(contractId), queryFn: skipToken });
  return data != null && updatedAt <= data;
}

/** 이 기기에서 받은 STOPPED 응답. 없으면 undefined */
export function useStoppedResult(contractId: number): SafetyCheckResult | undefined {
  return useQuery<SafetyCheckResult>({ queryKey: signKeys.stopped(contractId), queryFn: skipToken, staleTime: Infinity }).data;
}
