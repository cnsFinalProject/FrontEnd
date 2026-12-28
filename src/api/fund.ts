// 대여 송금(F4f)과 송금 전 취소 API, 주인 진성민(4.4.5). 목업/실제 전환은 EXPO_PUBLIC_USE_MOCK.
// 경로 기준: API 명세 초안 v0.6.64. 앞의 /api/v1 은 client.ts 가 붙인다.
//   API-CTR-23 POST /contracts/{contractId}/disburse         대여 송금(헤더 Idempotency-Key, 본문 approvalToken 만, 202 requestNo)
//   API-TR-13  GET  /transfer-requests/{requestNo}           요청 번호로 송금 결과
//   API-TR-06  GET  /contracts/{contractId}/transfers         송금 기록(F4o, 4.4.11). 대여 송금과 갚기가 함께 온다
//   API-CTR-24 POST /contracts/{contractId}/cancel-requests  취소 요청
//   API-CTR-25 POST /cancel-requests/{requestId}/accept      취소에 동의
//   API-CTR-26 POST /cancel-requests/{requestId}/reject      취소 거절
//   API-CTR-27 POST /cancel-requests/{requestId}/withdraw    취소 요청 거두기
// 송금 요청과 결과는 쿼리 저장소에 넣지 않고 화면 훅(useFundFlow)이 바로 부른다. 승인 토큰이 요청 기록에 남지 않게.
// 취소 넷은 요청이 끝나면(성공, 실패 모두) 상세를 다시 읽고, 못 읽었으면 표시(fundKeys.unread)를 남겨 버튼을 잠가 둔다(서명 sign.ts 와 같은 방식).

import { type QueryClient, skipToken, useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { API_BASE_URL, isApiError, request, USE_MOCK } from '@/api/client';
import { refreshAfterConnectChange, unreadSince } from '@/api/connectRefresh';
import { contractKeys, findMockContract, mockInstallmentList } from '@/api/contract';
import { mockCall, mockFail } from '@/api/mock';
import { mockCurrentLoginId } from '@/api/mock/fixtures/auth';
import { isStoryContract } from '@/api/mock/fixtures/contract';
import * as store from '@/api/mock/fixtures/fund';
import { mockTransferLog, setTransferLogScenario } from '@/api/mock/fixtures/transferLog';
import { cannotSeeError } from '@/domain/cannotSee';
import { isWaiting } from '@/domain/transferLog';
import { sendToSecureBase } from '@/lib/secureTransport';
import { sessionGeneration } from '@/lib/session';
import type { CancelAccepted, CancelRequestResult, DisburseAccepted, DisburseRequest, RealtimeSignal, TransferRecordList, TransferStatus } from '@/types';

/**
 * API-CTR-23 대여 송금. PIN 승인 한 번에 한 번만 부른다. 금액과 계좌는 서버가 정해 보내지 않는다.
 * ROLE_NOT_ALLOWED, PIN_APPROVAL_INVALID(403), INVALID_STATE, CANCEL_PENDING(409), INSUFFICIENT_BALANCE, DAILY_LIMIT_EXCEEDED(422),
 * BANK_MAINTENANCE, UPSTREAM_UNAVAILABLE(503). 승인 토큰이 실려 https 로만 보낸다
 */
export async function disburseLoan(contractId: number, body: DisburseRequest, idempotencyKey: string): Promise<DisburseAccepted> {
  if (USE_MOCK) {
    const owner = mockCurrentLoginId();
    return mockCall((flags) => store.disburse(contractId, body, idempotencyKey, flags, undefined, owner));
  }
  return sendToSecureBase(API_BASE_URL, __DEV__, () =>
    request<DisburseAccepted>(`/contracts/${encodeURIComponent(String(contractId))}/disburse`, {
      method: 'POST',
      body,
      headers: { 'Idempotency-Key': idempotencyKey },
    }),
  );
}

/** API-TR-13 송금 결과. TRANSFER_NOT_FOUND(404)는 아직 만들어지기 전이라 처리 중으로 본다(domain/fundFlow) */
export async function getTransferByRequestNo(requestNo: string): Promise<TransferStatus> {
  if (USE_MOCK) return mockCall(() => store.transferByRequestNo(requestNo));
  return request<TransferStatus>(`/transfer-requests/${encodeURIComponent(requestNo)}`);
}

/** API-TR-06 송금 기록. NOT_PARTY(403) */
export async function getContractTransfers(contractId: number): Promise<TransferRecordList> {
  if (USE_MOCK) {
    return mockCall((flags) => {
      if (flags.notParty && isStoryContract(contractId)) return mockFail('NOT_PARTY', '약속을 맺은 두 사람만 볼 수 있어요.', 403);
      const detail = findMockContract(contractId, flags);
      if (!detail) return mockFail('CONTRACT_NOT_FOUND', '약속을 찾을 수 없어요.', 404);
      return mockTransferLog(detail, mockInstallmentList(contractId, flags));
    });
  }
  return request<TransferRecordList>(`/contracts/${encodeURIComponent(String(contractId))}/transfers`);
}

/** 개발 모드 목업에서만: 주소의 ?devState= 로 송금 기록 상황을 고른다. 값이 없으면 약속 목업 그대로 */
export function setTransferLogDevState(value: string | undefined): void {
  if (USE_MOCK && __DEV__) setTransferLogScenario(value);
}

export type CancelAction = { kind: 'request' } | { kind: 'accept' | 'reject' | 'withdraw'; requestId: number };

/** API-CTR-24~27. INVALID_STATE, FUNDING_IN_PROGRESS, CANCEL_ALREADY_OPEN(409), NOT_REQUEST_RECEIVER(403) */
export async function sendCancelAction(contractId: number, action: CancelAction): Promise<CancelRequestResult | CancelAccepted> {
  if (USE_MOCK) {
    return mockCall((flags) => {
      if (action.kind === 'request') return store.requestCancel(contractId, flags);
      if (action.kind === 'accept') return store.acceptCancel(contractId, action.requestId, flags);
      if (action.kind === 'reject') return store.rejectCancel(contractId, action.requestId, flags);
      return store.withdrawCancel(contractId, action.requestId, flags);
    });
  }
  if (action.kind === 'request') return request<CancelRequestResult>(`/contracts/${encodeURIComponent(String(contractId))}/cancel-requests`, { method: 'POST' });
  return request<CancelRequestResult | CancelAccepted>(`/cancel-requests/${encodeURIComponent(String(action.requestId))}/${action.kind}`, { method: 'POST' });
}

export const fundKeys = {
  all: ['fund'] as const,
  transfers: (contractId: number) => ['fund', 'transfers', contractId] as const,
  cancel: (contractId: number) => ['fund', 'cancel', contractId] as const,
  /** 취소 요청 뒤 상세를 다시 읽지 못했으면 그때 남은 상세를 받은 시각, 읽었으면 null */
  unread: (contractId: number) => ['fund', 'unread', contractId] as const,
};

/** 결과를 모르는 송금이 있는 동안 다시 읽는 간격(실시간 연결 4.1.5 전). F4i 와 같은 5초 */
const TRANSFERS_POLL_MS = 5_000;

/** API-TR-06 송금 기록. 들어올 때 꼭 새로 읽고, 확인 중인 송금이 있으면 5초마다 다시 읽는다. 볼 수 없음(403, 404)이 오면 멈춘다 */
export function useContractTransfers(contractId: number | undefined) {
  return useQuery({
    queryKey: fundKeys.transfers(contractId ?? 0),
    queryFn: () => getContractTransfers(contractId as number),
    enabled: contractId !== undefined,
    refetchOnMount: 'always',
    refetchInterval: ({ state }) => (!cannotSeeError(state.error) && state.data?.items.some(isWaiting) ? TRANSFERS_POLL_MS : false),
  });
}

/** 취소 요청, 동의, 거절, 거두기. 다음 화면은 다시 읽은 상세로 고른다. onFailed 는 상세를 다시 읽은 뒤에 불린다 */
export function useCancelAction(contractId: number, onFailed: (error: unknown, action: CancelAction) => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: fundKeys.cancel(contractId),
    mutationFn: (action: CancelAction) => sendCancelAction(contractId, action),
    networkMode: 'always',
    // 거둔 기록(withdrawTried)을 요청이 닫힌 것을 볼 때까지 남긴다. 요청 번호만 들어 있다
    gcTime: Infinity,
    onMutate: () => ({ generation: sessionGeneration() }),
    onSettled: async (_data, error, action, sent) => {
      const same = () => sent?.generation === sessionGeneration();
      if (!same()) return;
      const settledAt = Date.now();
      const detailKey = contractKeys.detail(contractId);
      await refreshAfterConnectChange(queryClient, [detailKey]);
      if (!same()) return;
      void queryClient.invalidateQueries({ queryKey: contractKeys.lists });
      queryClient.setQueryData<number | null>(fundKeys.unread(contractId), unreadSince(queryClient, detailKey, settledAt));
      if (error) onFailed(error, action);
    },
  });
}

/** 서버가 분명히 거절한(4xx) 실패인지. 시간 초과, 연결 끊김, 5xx 는 서버에서 됐을 수도 있다 */
export function cancelRefused(error: unknown): boolean {
  return isApiError(error) && error.status >= 400 && error.status < 500;
}

/**
 * 이 취소 요청을 이 앱에서 거두려 했는지(F4i a5, a6). 상세에는 끝난 요청의 결과가 없어 이 앱이 보낸 거두기로 본다.
 * none 거두지 않음, refused 서버가 모두 거절함, maybe 거뒀거나 답을 잃어 거뒀을 수 있음(상대가 거절했다고 말하지 않는다)
 */
export function withdrawTried(queryClient: QueryClient, contractId: number, requestId: number): 'none' | 'refused' | 'maybe' {
  const tried = queryClient
    .getMutationCache()
    .findAll({ mutationKey: fundKeys.cancel(contractId) })
    .filter(({ state }) => {
      const action = state.variables as CancelAction | undefined;
      return action?.kind === 'withdraw' && action.requestId === requestId;
    });
  if (tried.length === 0) return 'none';
  return tried.every(({ state }) => state.status === 'error' && cancelRefused(state.error)) ? 'refused' : 'maybe';
}

/** 이 약속의 취소 요청이 도는 중인지. 화면을 나갔다 다시 열어도 참 */
export function useCancelSending(contractId: number): boolean {
  return useIsMutating({ mutationKey: fundKeys.cancel(contractId) }) > 0;
}

/** 취소 요청 뒤 다시 읽지 못한 상세가 아직 그대로인지 */
export function useFundUnread(contractId: number, updatedAt: number): boolean {
  const { data } = useQuery<number | null>({ queryKey: fundKeys.unread(contractId), queryFn: skipToken });
  return data != null && updatedAt <= data;
}

const FUND_SIGNAL_TYPES: ReadonlySet<string> = new Set([
  'DISBURSED',
  'DISBURSE_FAILED',
  'UNSENT_24H',
  'CANCEL_REQUESTED',
  'CANCEL_ANSWERED',
  'CONTRACT_CANCELLED',
]);

/**
 * 실시간 신호(RT-10 등)를 받으면 다시 읽을 쿼리 열쇠. UNSENT_24H 를 받으면 상세를 다시 읽어 취소를 보인다.
 * 앱에 아직 실시간 연결이 없어(4.1.5) 지금은 5초마다 다시 읽고, 연결이 생기면 이 함수로 무효화한다
 */
export function fundSignalKeys(signal: RealtimeSignal): readonly (readonly unknown[])[] {
  if (!('contractId' in signal) || !FUND_SIGNAL_TYPES.has(signal.type)) return [];
  return [contractKeys.detail(signal.contractId), contractKeys.installments(signal.contractId), contractKeys.lists];
}
