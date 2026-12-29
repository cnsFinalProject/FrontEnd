// 상환 중 변경 요청(change) API, 주인 진성민(docs/structure.md 7-1). 이번에 쓰는 함수만 탁유진이 먼저 만든다(15번 F5d 상환 일정 도우미)
// 화면은 이 함수들(또는 아래 훅)만 부른다. 목업/실제 전환은 EXPO_PUBLIC_USE_MOCK.
// 경로 기준: API 명세 v0.6.57 「API 목록」. 앞의 /api/v1 은 client.ts 가 붙인다.
//   API-CTR-29 POST /contracts/{contractId}/changes      변경 요청 보내기(새 일정은 안 끝난 회차 전부)
//   API-CTR-30 POST /changes/{changeId}/withdraw         요청 거두기
//   API-CTR-31 POST /changes/{changeId}/accept           받은 요청 수락(새 차용증이 생김), 7m(18번)
//   API-CTR-32 POST /changes/{changeId}/reject           받은 요청 거절(이유와 말은 골라서), 7m
//   API-CTR-33 GET  /contracts/{contractId}/changes      변경 이력(거절 이유, 다시 요청할 수 있는 날)
//   API-CTR-34 POST /change-batches                      도우미 요청안을 여러 사람에게 한 번에
//   API-CTR-35 POST /change-batches/{batchId}/cancel     묶음 거두기
//   API-CTR-36 POST /changes/{changeId}/accept-cancel    수락 취소(내 서명도 거둠), 7m
//   API-CTR-37 GET  /change-batches/{batchId}            묶음 상태(사람마다)
//   API-DOC-01 GET  /contracts/{contractId}/document?type=ORIGINAL&version=n  변경 새 차용증의 서명 전 원문, 7m
// 보내기(CTR-29, 34)와 답(CTR-31, 32, 36)에는 명세에 요청번호가 없다. 결과를 모르면 다시 보내지 않고 먼저 읽어서 확인한다(src/api/MISSING.md).
// 목업은 fixtures/change.ts(요청 저장), fixtures/helper.ts(도우미 상황), fixtures/bundleReceived.ts(받은 요청 1081), fixtures/changeStory.ts(7a, 7b, 7c 1091과 1092). 보내기 응답을 받은 뒤 다시 읽기는 부른 화면이 한다.

import { type QueryClient, skipToken, useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { mockHelperSource } from '@/api/assistant';
import { request, USE_MOCK } from '@/api/client';
import { unreadSince } from '@/api/connectRefresh';
import { contractKeys } from '@/api/contract';
import { documentKeys, fetchOriginalBytes, throwIfAborted } from '@/api/document';
import { mockCall, mockFail } from '@/api/mock';
import { isBatchPaperContract, mockBatchPaper, mockBatchPaperBytes } from '@/api/mock/fixtures/batchPaper';
import {
  isReceivedScenario,
  mockAcceptChange,
  mockCancelAcceptChange,
  mockChangePaper,
  mockChangePaperBytes,
  mockRejectChange,
  receivedScenario,
  receivedStoryNow,
  setReceivedScenario,
} from '@/api/mock/fixtures/bundleReceived';
import {
  changeScenarioOf,
  changeStoryNow,
  changeStoryOfRequest,
  isChangeScenario,
  isChangeStory,
  mockStoryAccept,
  mockStoryPaper,
  mockStoryPaperBytes,
  mockStoryReject,
  mockStorySend,
  mockStoryWithdraw,
  setChangeScenario,
} from '@/api/mock/fixtures/changeStory';
import { mockCancelBatch, mockChangeBatch, mockChangeHistory, mockWithdrawChange } from '@/api/mock/fixtures/change';
import { beforeWithdraw, helperStoryNow, mockHelperNow, mockSendBatch, mockSendChange } from '@/api/mock/fixtures/helper';
import { isHelperPaper, mockHelperPaper, mockHelperPaperBytes } from '@/api/mock/fixtures/helperPaper';
import { refreshDetailAfterSign } from '@/api/sign';
import type { Sealed } from '@/lib/sealOnce';
import { sessionGeneration } from '@/lib/session';
import type {
  AcceptChangeResponse,
  ChangeBatch,
  ChangeHistory,
  ChangeRequest,
  CreateChangeBatchRequest,
  CreateChangeBatchResponse,
  CreateChangeRequest,
  CreateChangeResponse,
  NewContractDocument,
  OriginalDocument,
  RejectChangeRequest,
} from '@/types';

const idOf = (id: number) => encodeURIComponent(String(id));

/**
 * API-CTR-29 변경 요청 보내기. 오류: CHANGE_ALREADY_OPEN, REPAYMENT_IN_PROGRESS(details.transferId), CHANGE_LIMIT_EXCEEDED(나누기를 다 써도 같다),
 * REQUEST_LIMIT_EXCEEDED(409), SCHEDULE_INVALID, SAME_AS_REJECTED(422). 그사이 남은 돈이 바뀐 것도 SCHEDULE_INVALID 로 온다
 * (SCHEDULE_CHANGED 는 수락 API-CTR-31 과 서명 API-CTR-22 의 오류). 회차를 다시 읽어야 까닭을 안다
 */
export async function createChange(contractId: number, body: CreateChangeRequest): Promise<CreateChangeResponse> {
  if (USE_MOCK) return mockCall((flags) => (isChangeStory(contractId) ? mockStorySend(contractId, body) : mockSendChange(contractId, body, mockHelperSource(flags))));
  return request<CreateChangeResponse>(`/contracts/${idOf(contractId)}/changes`, { method: 'POST', body });
}

/** API-CTR-30 요청 거두기. 상대가 먼저 답했으면 INVALID_STATE. 거둬도 이번 변경의 요청 횟수는 1번 쓴 것으로 센다 */
export async function withdrawChange(changeId: number): Promise<ChangeRequest> {
  if (USE_MOCK) {
    return mockCall(() => {
      const story = changeStoryOfRequest(changeId);
      if (story) return mockStoryWithdraw(story, changeId);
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

/** history, batch 는 contracts 아래라 약속 무효화(contractKeys.all)로 같이 새로 읽는다. 나머지(받은 요청 7m)는 약속을 다시 읽어도 그대로 둔다 */
export const changeKeys = {
  history: (contractId: number) => [...contractKeys.all, 'changes', contractId] as const,
  batch: (batchId: number) => [...contractKeys.all, 'changeBatch', batchId] as const,
  /** 받은 요청에 보내는 답(수락, 거절, 수락 취소)의 mutationKey */
  answer: (contractId: number) => ['changeAnswer', 'request', contractId] as const,
  /** 답을 보낸 뒤 상세를 다시 읽지 못했으면 남은 상세를 받은 시각, 읽었으면 null */
  answerUnread: (contractId: number) => ['changeAnswer', 'unread', contractId] as const,
  /** 수락 응답의 새 차용증 번호와 판. 문서 목록을 읽기 전에 쓴다 */
  newDocumentAll: ['changeAnswer', 'newDocument'] as const,
  newDocument: (changeId: number) => ['changeAnswer', 'newDocument', changeId] as const,
  /** 새 차용증의 서명 전 원문. 약속 번호 + 판 번호마다 따로 */
  papers: (contractId: number) => ['changePaper', contractId] as const,
  paper: (contractId: number, version: number) => ['changePaper', contractId, version] as const,
  /** 원문 PDF 로 앱이 계산한 지문. 서버 지문마다 한 번 */
  paperHash: (contractId: number, version: number, docHash: string) => ['changePaper', contractId, version, 'hash', docHash] as const,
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

/** API-CTR-37. refetchInterval 로 두 분의 답을 다시 읽는다(실시간 소식이 끊길 때 대비) */
export function useChangeBatch(batchId: number | undefined, refetchInterval: number | false = false) {
  return useQuery({
    queryKey: changeKeys.batch(batchId ?? 0),
    queryFn: () => getChangeBatch(batchId as number),
    enabled: batchId !== undefined,
    refetchInterval,
    networkMode: 'always',
  });
}

// ─── 받은 요청에 답하기 (7m, 탁유진 18번) ───────────────────
// 7b(진성민)도 같은 요청을 쓴다. 셋 다 요청번호가 없어, 결과를 모르면 다시 보내지 않고 상세부터 읽는다(useChangeAnswer).

/** API-CTR-31 수락. 오류: INVALID_STATE, CHANGE_EXPIRED, REPAYMENT_IN_PROGRESS(details.transferId), SCHEDULE_CHANGED(그 요청은 끝남), UPSTREAM_UNAVAILABLE */
export async function acceptChange(changeId: number): Promise<AcceptChangeResponse> {
  if (USE_MOCK) {
    return mockCall(() => {
      const story = changeStoryOfRequest(changeId);
      return story ? mockStoryAccept(story) : mockAcceptChange(changeId);
    });
  }
  return request<AcceptChangeResponse>(`/changes/${idOf(changeId)}/accept`, { method: 'POST' });
}

/** API-CTR-32 거절. 이유와 말은 없으면 칸을 뺀다. 오류: INVALID_STATE, CHANGE_EXPIRED */
export async function rejectChange(changeId: number, body: RejectChangeRequest): Promise<ChangeRequest> {
  if (USE_MOCK) {
    return mockCall(() => {
      const story = changeStoryOfRequest(changeId);
      return story ? mockStoryReject(story, body) : mockRejectChange(changeId, body);
    });
  }
  const { change } = await request<{ change: ChangeRequest }>(`/changes/${idOf(changeId)}/reject`, { method: 'POST', body });
  return change;
}

/** API-CTR-36 수락 취소. 내 서명도 거둔다. 답 기한은 늘지 않는다. 오류: INVALID_STATE, UPSTREAM_UNAVAILABLE(수락 그대로) */
export async function cancelAcceptChange(changeId: number): Promise<ChangeRequest> {
  if (USE_MOCK) return mockCall(() => mockCancelAcceptChange(changeId));
  const { change } = await request<{ change: ChangeRequest }>(`/changes/${idOf(changeId)}/accept-cancel`, { method: 'POST' });
  return change;
}

/** API-DOC-01 변경 새 차용증(version 2 이상)의 서명 전 원문. 만드는 중이면 GENERATING(옛 409 DOCUMENT_GENERATING 도 받음) */
export async function getChangePaper(contractId: number, version: number): Promise<OriginalDocument> {
  if (USE_MOCK) return mockCall((flags) => {
    if (isChangeStory(contractId)) return mockStoryPaper(contractId, version, flags);
    if (isBatchPaperContract(contractId)) return mockBatchPaper(contractId, version, flags);
    return isHelperPaper(contractId) ? mockHelperPaper(contractId, version, flags) : mockChangePaper(contractId, version, flags);
  });
  return request<OriginalDocument>(`/contracts/${idOf(contractId)}/document`, { query: { type: 'ORIGINAL', version } });
}

function mockPaperBytes(contractId: number, version: number): Uint8Array {
  if (isChangeStory(contractId)) return mockStoryPaperBytes(contractId, version);
  if (isBatchPaperContract(contractId)) return mockBatchPaperBytes(contractId, version);
  return isHelperPaper(contractId) ? mockHelperPaperBytes(contractId, version) : mockChangePaperBytes(contractId, version);
}

/** 새 차용증 원문 PDF 바이트(지문 계산용). 실제 받기는 처음 차용증과 같은 함수를 쓴다. 목업만 이 판의 바이트를 준다 */
export async function fetchChangePaperBytes(contractId: number, version: number, url: string, signal?: AbortSignal): Promise<Uint8Array<ArrayBuffer>> {
  throwIfAborted(signal);
  if (!USE_MOCK) return fetchOriginalBytes(contractId, url, signal);
  const bytes = await mockCall((flags) => (flags.originalFetchFail ? mockFail('NETWORK_ERROR', '원문을 받지 못했어요.', 0) : Array.from(mockPaperBytes(contractId, version))));
  return Uint8Array.from(bytes);
}

/** 보낼 답. 거절 이유와 말은 sealOnce 로 감싸 요청 기록(variables)에 남지 않게 한다 */
export type ChangeAnswer = { kind: 'accept' | 'undo'; changeId: number } | { kind: 'reject'; changeId: number; body: Sealed<RejectChangeRequest> };

type ChangeAnswerOptions = {
  /** 성공하고 상세를 다시 읽은(또는 읽지 못한) 뒤. change 는 응답의 요청 */
  onDone: (kind: ChangeAnswer['kind'], change: ChangeRequest) => void;
  /** 실패하고 상세를 다시 읽은(또는 읽지 못한) 뒤 */
  onFailed: (kind: ChangeAnswer['kind'], error: unknown) => void;
};

async function sendAnswer(client: QueryClient, answer: ChangeAnswer): Promise<ChangeRequest> {
  if (answer.kind === 'reject') return rejectChange(answer.changeId, answer.body());
  if (answer.kind === 'undo') return cancelAcceptChange(answer.changeId);
  const generation = sessionGeneration();
  const { change, newDocument } = await acceptChange(answer.changeId);
  if (generation === sessionGeneration()) client.setQueryData<NewContractDocument>(changeKeys.newDocument(answer.changeId), newDocument);
  return change;
}

/** 받은 요청에 답하기(7b, 7m) */
export const useChangeAnswer = (contractId: number, options: ChangeAnswerOptions) => useChangeRequest<ChangeAnswer>(contractId, sendAnswer, options);

/** 내가 보내는 것(7a): 변경 요청(API-CTR-29)과 요청 거두기(30). 보낼 말이 있어 본문은 sealOnce 로 감싼다. 요청번호가 없어 결과를 모르면 상세부터 읽는다 */
export type ChangeSend = { kind: 'send'; body: Sealed<CreateChangeRequest> } | { kind: 'withdraw'; changeId: number };

export const useChangeSend = (contractId: number, options: RequestOptions<ChangeSend['kind']>) =>
  useChangeRequest<ChangeSend>(contractId, async (_client, value) => (value.kind === 'send' ? (await createChange(contractId, value.body())).change : withdrawChange(value.changeId)), options);

type RequestOptions<K> = { onDone: (kind: K, change: ChangeRequest) => void; onFailed: (kind: K, error: unknown) => void };

/**
 * 변경 요청에 관한 보내기 하나. 요청 중인지와 다시 못 읽었다는 표시는 쿼리 저장소에 있어 화면을 나갔다 와도 버튼이 잠겨 있다(sign.ts 와 같은 방식).
 * 끝나면(성공, 실패 모두) 상세를 다시 읽은 뒤 알린다. 보낸 뒤 로그아웃이나 계정 전환이 있었으면 늦은 응답을 버린다. 저절로 다시 보내지 않는다
 */
function useChangeRequest<V extends { kind: string }>(contractId: number, send: (client: QueryClient, value: V) => Promise<ChangeRequest>, { onDone, onFailed }: RequestOptions<V['kind']>) {
  const client = useQueryClient();
  return useMutation({
    mutationKey: changeKeys.answer(contractId),
    mutationFn: (value: V) => send(client, value),
    networkMode: 'always',
    retry: false,
    onMutate: () => ({ generation: sessionGeneration() }),
    onSettled: async (change, error, { kind }, sent) => {
      if (sent?.generation !== sessionGeneration()) return;
      const settledAt = Date.now();
      void client.invalidateQueries({ queryKey: documentKeys.list(contractId) });
      await refreshDetailAfterSign(client, contractId);
      if (sent.generation !== sessionGeneration()) return;
      client.setQueryData<number | null>(changeKeys.answerUnread(contractId), unreadSince(client, contractKeys.detail(contractId), settledAt));
      if (error) onFailed(kind, error);
      else if (change) onDone(kind, change);
    },
  });
}

/**
 * 요청이 끝났거나 새 일정으로 바뀐 것을 알았을 때: 회차, 홈, 캘린더(모두 contracts 아래)와 이 약속의 문서 목록을 새로 읽는다.
 * 상세(API-CTR-02)만 새로 읽으면 열린 요청은 사라졌는데 회차(API-TR-03)는 옛 일정으로 남는다
 */
export function refreshAfterChange(client: QueryClient, contractId: number): void {
  void client.invalidateQueries({ queryKey: contractKeys.all });
  void client.invalidateQueries({ queryKey: documentKeys.list(contractId) });
}

/** 이 약속에 보낸 답이 도는 중인지(상세를 다시 읽을 때까지) */
export function useAnswerSending(contractId: number): boolean {
  return useIsMutating({ mutationKey: changeKeys.answer(contractId) }) > 0;
}

/** 답을 보낸 뒤 상세를 아직 다시 읽지 못했는지. 새 상세를 받으면(updatedAt 이 커지면) 풀린다 */
export function useAnswerUnread(contractId: number, updatedAt: number): boolean {
  const { data } = useQuery<number | null>({ queryKey: changeKeys.answerUnread(contractId), queryFn: skipToken });
  return data != null && updatedAt <= data;
}

/** 이 기기에서 받은 수락 응답의 새 차용증. 없으면 undefined */
export function useNewDocument(changeId: number): NewContractDocument | undefined {
  return useQuery<NewContractDocument>({ queryKey: changeKeys.newDocument(changeId), queryFn: skipToken, staleTime: Infinity }).data;
}

/** 화면의 「지금」. 목업의 받은 요청 약속(1081)과 변경 이야기 약속(1091, 1092), 도우미 이야기 약속(1071, 1072)은 이야기 시각에 멈춰 있다 */
export function receivedNow(contractId: number, now: number): number {
  return USE_MOCK ? (receivedStoryNow(contractId) ?? changeStoryNow(contractId) ?? helperStoryNow(contractId) ?? now) : now;
}

/** 개발 모드 목업에서만: 주소의 ?devState= 로 변경 요청 상황(7a, 7b, 7c, 7m)을 고른다. 상황이 바뀌면 true(부르는 쪽이 그 약속의 캐시를 비운다) */
export function setReceivedDevState(value: string | undefined): boolean {
  if (!USE_MOCK || !__DEV__ || value === undefined) return false;
  if (isChangeScenario(value)) {
    if (value === changeScenarioOf(value)) return false;
    setChangeScenario(value);
    return true;
  }
  if (!isReceivedScenario(value) || value === receivedScenario()) return false;
  setReceivedScenario(value);
  return true;
}
