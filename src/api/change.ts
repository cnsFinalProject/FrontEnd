// 상환 중 변경 요청(change) API, 주인 진성민(docs/structure.md 7-1). 이번에 쓰는 함수만 탁유진이 먼저 만든다(15번 F5d 상환 일정 도우미)
// 화면은 이 함수들(또는 아래 훅)만 부른다. 목업/실제 전환은 EXPO_PUBLIC_USE_MOCK.
// 경로 기준: API 명세 v0.6.57 「API 목록」. 앞의 /api/v1 은 client.ts 가 붙인다.
//   API-CTR-29 POST /contracts/{contractId}/changes      변경 요청 보내기(새 일정은 안 끝난 회차 전부)
//   API-CTR-30 POST /changes/{changeId}/withdraw         요청 거두기
//   API-CTR-33 GET  /contracts/{contractId}/changes      변경 이력(거절 이유, 다시 요청할 수 있는 날)
//   API-CTR-34 POST /change-batches                      도우미 요청안을 여러 사람에게 한 번에
//   API-CTR-35 POST /change-batches/{batchId}/cancel     묶음 거두기
//   API-CTR-37 GET  /change-batches/{batchId}            묶음 상태(사람마다)
// 보내기(CTR-29, 34)에는 명세에 요청번호가 없다. 결과를 모르면 다시 보내지 않고 먼저 읽어서 확인한다(src/api/MISSING.md).
// 목업은 fixtures/change.ts(요청 저장)와 fixtures/helper.ts(도우미 상황). 응답을 받은 뒤 다시 읽기는 부른 화면이 한다.

import { useQuery } from '@tanstack/react-query';

import { mockHelperSource } from '@/api/assistant';
import { request, USE_MOCK } from '@/api/client';
import { contractKeys } from '@/api/contract';
import { mockCall, mockFail } from '@/api/mock';
import { mockCancelBatch, mockChangeBatch, mockChangeHistory, mockWithdrawChange } from '@/api/mock/fixtures/change';
import { beforeWithdraw, mockHelperNow, mockSendBatch, mockSendChange } from '@/api/mock/fixtures/helper';
import type { ChangeBatch, ChangeHistory, ChangeRequest, CreateChangeBatchRequest, CreateChangeBatchResponse, CreateChangeRequest, CreateChangeResponse } from '@/types';

const idOf = (id: number) => encodeURIComponent(String(id));

/**
 * API-CTR-29 변경 요청 보내기. 오류: CHANGE_ALREADY_OPEN, REPAYMENT_IN_PROGRESS(details.transferId), CHANGE_LIMIT_EXCEEDED, SPLIT_LIMIT_EXCEEDED,
 * REQUEST_LIMIT_EXCEEDED(409), SCHEDULE_INVALID, SAME_AS_REJECTED(422). 그사이 남은 돈이 바뀐 것도 SCHEDULE_INVALID 로 온다
 * (SCHEDULE_CHANGED 는 수락 API-CTR-31 과 서명 API-CTR-22 의 오류). 회차를 다시 읽어야 까닭을 안다
 */
export async function createChange(contractId: number, body: CreateChangeRequest): Promise<CreateChangeResponse> {
  if (USE_MOCK) return mockCall((flags) => mockSendChange(contractId, body, mockHelperSource(flags)));
  return request<CreateChangeResponse>(`/contracts/${idOf(contractId)}/changes`, { method: 'POST', body });
}

/** API-CTR-30 요청 거두기. 상대가 먼저 답했으면 INVALID_STATE. 거둬도 이번 변경의 요청 횟수는 1번 쓴 것으로 센다 */
export async function withdrawChange(changeId: number): Promise<ChangeRequest> {
  if (USE_MOCK) {
    return mockCall(() => {
      beforeWithdraw(changeId);
      return mockWithdrawChange(changeId, mockHelperNow());
    });
  }
  const { change } = await request<{ change: ChangeRequest }>(`/changes/${idOf(changeId)}/withdraw`, { method: 'POST' });
  return change;
}

/** API-CTR-33 변경 이력 */
export async function getChangeHistory(contractId: number): Promise<ChangeHistory> {
  if (USE_MOCK) {
    return mockCall((flags) => {
      const detail = mockHelperSource(flags).detail(contractId);
      return detail ? mockChangeHistory(detail) : mockFail('CONTRACT_NOT_FOUND', '약속을 찾을 수 없어요.', 404);
    });
  }
  return request<ChangeHistory>(`/contracts/${idOf(contractId)}/changes`);
}

/** API-CTR-34 여러 사람에게 한 번에. 한 약속이라도 안 되면 하나도 보내지 않는다(오류 details.contractId). 응답 changes 에는 약속 번호가 없다(src/api/MISSING.md) */
export async function createChangeBatch(body: CreateChangeBatchRequest): Promise<CreateChangeBatchResponse> {
  if (USE_MOCK) return mockCall((flags) => mockSendBatch(body.items, body.assistantDraftId, mockHelperSource(flags)));
  return request<CreateChangeBatchResponse>('/change-batches', { method: 'POST', body });
}

/** API-CTR-35 묶음 거두기. 확정 전이면 언제든 묶음 전체를 거둔다. 이미 확정됐거나 끝났으면 INVALID_STATE */
export async function cancelChangeBatch(batchId: number): Promise<void> {
  if (USE_MOCK) {
    return mockCall(() => {
      mockCancelBatch(batchId, mockHelperNow());
      return undefined;
    });
  }
  await request<unknown>(`/change-batches/${idOf(batchId)}/cancel`, { method: 'POST' });
}

/** API-CTR-37 묶음 상태 */
export async function getChangeBatch(batchId: number): Promise<ChangeBatch> {
  if (USE_MOCK) return mockCall((flags) => mockChangeBatch(batchId, (contractId) => mockHelperSource(flags).detail(contractId)?.peer?.name ?? ''));
  return request<ChangeBatch>(`/change-batches/${idOf(batchId)}`);
}

/** contracts 아래라 약속 무효화(contractKeys.all)로 같이 새로 읽는다 */
export const changeKeys = {
  history: (contractId: number) => [...contractKeys.all, 'changes', contractId] as const,
  batch: (batchId: number) => [...contractKeys.all, 'changeBatch', batchId] as const,
};

/** API-CTR-33. 도우미 거절 칸(F5d b7)만 부른다. 인터넷이 끊겨도 읽기를 시작해 끝까지 간다(networkMode always) */
export function useChangeHistory(contractId: number | undefined) {
  return useQuery({
    queryKey: changeKeys.history(contractId ?? 0),
    queryFn: () => getChangeHistory(contractId as number),
    enabled: contractId !== undefined,
    // 거절이나 기한 지남을 안 때 읽는 값이라 앞 변경에서 읽은 것을 그대로 쓰지 않는다
    staleTime: 0,
    networkMode: 'always',
  });
}

/** API-CTR-37. refetchInterval 로 두 분의 답을 다시 읽는다(실시간 연결 전) */
export function useChangeBatch(batchId: number | undefined, refetchInterval: number | false = false) {
  return useQuery({
    queryKey: changeKeys.batch(batchId ?? 0),
    queryFn: () => getChangeBatch(batchId as number),
    enabled: batchId !== undefined,
    refetchInterval,
    networkMode: 'always',
  });
}
