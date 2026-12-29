// 도우미(assistant) API, 주인 탁유진(12.22 조정, docs/structure.md 7-1), 4.5.3 약속 상세(F5c s2, s3)에서 탁유진이 먼저 만듦
// 화면은 이 함수들(또는 아래 훅)만 부른다. 목업/실제 전환은 EXPO_PUBLIC_USE_MOCK.
// 경로 기준: API 명세 v0.6.41 「API 목록」. 앞의 /api/v1 은 client.ts 가 붙인다. 빌린 사람만 쓰고, 빌려준 사람에게는 보이지 않는다.
//   API-AI-01 GET    /assistant/settings              도우미 켜짐 여부와 동의한 버전(처음에는 꺼짐)
//   API-AI-02 PUT    /assistant/settings              켜기(동의 버전 필요), 끄기(기억한 답도 지움)
//   API-AI-09 GET    /assistant/memories              기억한 답 목록(빌려준 사람별)
//   API-AI-11 DELETE /assistant/memories/{memoryId}   기억한 답 하나 지우기. 되살리는 API 는 없다
//   API-AI-03 GET    /assistant/runs/latest           마지막 실행, 질문, 요청안, 고를 약속(도우미 탭 F5d 가 이 값으로 화면을 고른다)
//   API-AI-04 POST   /assistant/runs                  요청안 만들기(헤더 Idempotency-Key, 202)
//   API-AI-05 POST   /assistant/runs/{runId}/answer   질문에 답하기
//   API-AI-06 POST   /assistant/drafts/{draftId}/discard  이 안 버리기
//   API-AI-07 POST   /assistant/runs/{runId}/stop     그만두기(errorCode STOPPED_BY_USER)
//   API-AI-08 POST   /assistant/drafts/{draftId}/revise   글로 다시 부탁하기(헤더 Idempotency-Key, 202)
// API-AI-10(기억한 답 고치기)은 쓰는 화면이 없어 만들지 않았다. 경로 기준은 F5d 부터 v0.6.57. 요청안 보내기는 src/api/change.ts.
// 답과 부탁 글, 거래 날짜, 금액은 로그와 저장소에 남기지 않는다.

import { type UseQueryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { request, USE_MOCK } from '@/api/client';
import { contractKeys, findMockContract, mockInstallmentList } from '@/api/contract';
import { mockCall, mockFail } from '@/api/mock';
import {
  MOCK_CONSENT_VERSION,
  mockAssistantMemories,
  mockAssistantSettings,
  mockDeleteAssistantMemory,
  mockUpdateAssistantSettings,
} from '@/api/mock/fixtures/assistant';
import {
  helperScenario,
  isHelperScenario,
  mockAnswerRun,
  mockAssistantLatest,
  mockDiscardDraft,
  mockHelperNow,
  mockHelperToday,
  mockReviseDraft,
  mockStartRun,
  mockStopRun,
  setMockHelperEntry,
  setMockHelperScenario,
  settleHelperMock,
  type HelperSource,
} from '@/api/mock/fixtures/helper';
import { withMockRepays } from '@/api/mock/fixtures/repayStory';
import { kstDateOf } from '@/domain/dates';
import { sessionGeneration } from '@/lib/session';
import { getDevFlags, type DevFlags } from '@/store/devState';
import type {
  AssistantAnswer,
  AssistantLatest,
  AssistantMemory,
  AssistantRunAccepted,
  AssistantRunStatus,
  AssistantSettings,
  AssistantSettingsUpdate,
  RealtimeSignal,
} from '@/types';

/**
 * 켤 때 보내는 동의 문구 버전. 화면(F5c s2)이 보여 준 문구의 버전이어야 한다.
 * TODO(결정필요): 버전 값을 서버에서 받는지, 앱이 문구와 함께 들고 있는지 명세에 없다(src/api/MISSING.md).
 * 목업에서만 목업 값을 쓰고, 실서버에서는 null 이라 화면이 켜기를 보내지 않는다(지어낸 버전으로 동의 기록이 서버에 남지 않게)
 */
export const ASSISTANT_CONSENT_VERSION: string | null = USE_MOCK ? MOCK_CONSENT_VERSION : null;

/** API-AI-01 도우미 설정 */
export async function getAssistantSettings(): Promise<AssistantSettings> {
  if (USE_MOCK) return mockCall((flags) => mockAssistantSettings(flags.helperOff));
  return request<AssistantSettings>('/assistant/settings');
}

/**
 * API-AI-02 도우미 켜기, 끄기. 명세에 응답 모양이 없어(200 만) 화면은 돌려받은 값을 쓰지 않고 설정을 다시 읽는다(src/api/MISSING.md)
 */
export async function updateAssistantSettings(body: AssistantSettingsUpdate): Promise<void> {
  if (USE_MOCK) {
    return mockCall(() => {
      if (mockUpdateAssistantSettings(body) === 'CONSENT_REQUIRED') return mockFail('CONSENT_REQUIRED', '도우미를 켜려면 동의가 필요해요.', 422);
      return undefined;
    });
  }
  await request<unknown>('/assistant/settings', { method: 'PUT', body });
}

/** API-AI-09 기억한 답 목록 */
export async function getAssistantMemories(): Promise<AssistantMemory[]> {
  if (USE_MOCK) return mockCall((flags) => mockAssistantMemories(flags.helperOff));
  const { memories } = await request<{ memories: AssistantMemory[] }>('/assistant/memories');
  return memories;
}

/** API-AI-11 기억한 답 하나 지우기(204) */
export async function deleteAssistantMemory(memoryId: number): Promise<void> {
  if (USE_MOCK) {
    return mockCall(() => {
      if (!mockDeleteAssistantMemory(memoryId)) return mockFail('MEMORY_NOT_FOUND', '기억한 답을 찾을 수 없어요.', 404);
      return undefined;
    });
  }
  await request<unknown>(`/assistant/memories/${encodeURIComponent(String(memoryId))}`, { method: 'DELETE' });
}

// ─── 도우미 실행 (API-AI-03~08) ──────────────────────────

/** 목업이 약속 상세와 회차를 읽는 함수(스위치, 이번 세션의 갚기와 변경 요청 반영) */
export const mockHelperSource = (flags: DevFlags): HelperSource => ({
  detail: (contractId) => findMockContract(contractId, flags),
  list: (contractId) => withMockRepays(contractId, mockInstallmentList(contractId, flags)),
});

const pathOf = (id: string) => encodeURIComponent(id);

/** API-AI-03 마지막 실행 */
export async function getAssistantLatest(): Promise<AssistantLatest> {
  if (USE_MOCK) return mockCall((flags) => mockAssistantLatest(flags.helperOff, mockHelperSource(flags)));
  return request<AssistantLatest>('/assistant/runs/latest');
}

/**
 * API-AI-04 요청안 만들기. idempotencyKey 는 이 시도의 요청번호(src/lib/requestKey.ts). 결과를 모르면 같은 번호, 같은 본문으로만 다시 보낸다.
 * 오류: CONSENT_REQUIRED(422, 도우미가 꺼짐), CONTRACT_NOT_SELECTABLE, RUN_IN_PROGRESS(409)
 */
export async function startAssistantRun(contractIds: readonly number[], idempotencyKey: string): Promise<AssistantRunAccepted> {
  if (USE_MOCK) return mockCall((flags) => mockStartRun(flags.helperOff, contractIds, idempotencyKey, mockHelperSource(flags)));
  return request<AssistantRunAccepted>('/assistant/runs', { method: 'POST', body: { contractIds }, headers: { 'Idempotency-Key': idempotencyKey } });
}

/** API-AI-05 질문에 답하기. 오류: INVALID_STATE(이미 답한 질문), RUN_NOT_FOUND */
export async function answerAssistantRun(runId: string, body: AssistantAnswer): Promise<{ status: AssistantRunStatus }> {
  if (USE_MOCK) return mockCall((flags) => mockAnswerRun(runId, body, mockHelperSource(flags)));
  return request<{ status: AssistantRunStatus }>(`/assistant/runs/${pathOf(runId)}/answer`, { method: 'POST', body });
}

/** API-AI-06 이 안 버리기. 오류: DRAFT_NOT_FOUND, INVALID_STATE */
export async function discardAssistantDraft(draftId: string): Promise<void> {
  if (USE_MOCK) return mockCall((flags) => mockDiscardDraft(draftId, mockHelperSource(flags)));
  await request<unknown>(`/assistant/drafts/${pathOf(draftId)}/discard`, { method: 'POST' });
}

/** API-AI-07 그만두기. 오류: RUN_NOT_FOUND, INVALID_STATE(이미 끝남) */
export async function stopAssistantRun(runId: string): Promise<void> {
  if (USE_MOCK) return mockCall((flags) => mockStopRun(runId, mockHelperSource(flags)));
  await request<unknown>(`/assistant/runs/${pathOf(runId)}/stop`, { method: 'POST' });
}

/** API-AI-08 글로 다시 부탁하기(200자까지). 요청번호 규칙은 만들기와 같다 */
export async function reviseAssistantDraft(draftId: string, text: string, idempotencyKey: string): Promise<AssistantRunAccepted> {
  if (USE_MOCK) return mockCall((flags) => mockReviseDraft(draftId, text, idempotencyKey, mockHelperSource(flags)));
  return request<AssistantRunAccepted>(`/assistant/drafts/${pathOf(draftId)}/revise`, { method: 'POST', body: { text }, headers: { 'Idempotency-Key': idempotencyKey } });
}

/** 도우미 화면의 「오늘」(한국 날짜). 목업은 들어온 약속 이야기의 오늘 */
export function helperToday(now = Date.now()): string {
  return USE_MOCK ? mockHelperToday() : kstDateOf(now);
}

/** 도우미 화면의 지금(남은 시간 셈). 목업은 이야기 날짜 한국 12:01 에 멈춰 있다 */
export function helperNow(now = Date.now()): number {
  return USE_MOCK ? Date.parse(mockHelperNow()) : now;
}

/**
 * 개발 모드 목업에서만: 도우미 주소의 ?devState= 값으로 목업 상황을 고른다(fixtures/helper.ts HELPER_SCENARIOS, docs/frontend.md 목록).
 * 값이 없으면 하던 이야기를 그대로 잇는다. 실제 서버나 실제 빌드면 아무것도 하지 않는다
 */
export function setHelperDevState(value: string | undefined): void {
  if (!USE_MOCK || !__DEV__ || value === undefined) return;
  setMockHelperScenario(value);
}

/** 개발 모드 목업에서만: 약속 상세나 연체 화면에서 들어온 약속을 고르기 목록의 첫 약속으로 맞춘다. 실제 서버의 목록은 서버가 정한다 */
export function setHelperMockEntry(contractId: number | undefined): void {
  if (!USE_MOCK || !__DEV__ || contractId === undefined) return;
  setMockHelperEntry(contractId, mockHelperSource(getDevFlags()));
}

/** 개발 모드 목업에서만: 묶음 서명 주소로 바로 열 때 상황의 묶음을 만들어 둔다(도우미 화면을 거치지 않아 아직 없다). 상황이 바뀌면 true */
export function setBatchSignDevState(value: string | undefined): boolean {
  if (!USE_MOCK || !__DEV__ || value === undefined || !isHelperScenario(value) || value === helperScenario()) return false;
  setMockHelperScenario(value);
  settleHelperMock(mockHelperSource(getDevFlags()));
  return true;
}

export const assistantKeys = {
  all: ['assistant'] as const,
  latest: ['assistant', 'latest'] as const,
  settings: ['assistant', 'settings'] as const,
  memories: ['assistant', 'memories'] as const,
};

/**
 * API-AI-01. 빌린 사람 화면(F5c)만 부른다(enabled 로 막는다).
 * 인터넷이 끊겨도 읽기를 시작해 실패(「도우미를 불러오지 못했어요」)까지 간다(다른 읽기와 같이 networkMode always, 멈춰 기다리지 않음)
 */
export function useAssistantSettings(enabled = true) {
  return useQuery({ queryKey: assistantKeys.settings, queryFn: getAssistantSettings, enabled, networkMode: 'always' });
}

export type UseAssistantLatestOptions = Pick<UseQueryOptions<AssistantLatest, Error, AssistantLatest, typeof assistantKeys.latest>, 'refetchInterval' | 'enabled'>;

/** API-AI-03. refetchInterval 로 만드는 동안(RUNNING)과 답을 기다리는 동안 다시 읽는다. 인터넷이 끊겨도 실패 안내까지 간다 */
export function useAssistantLatest(options: UseAssistantLatestOptions = {}) {
  return useQuery({
    queryKey: assistantKeys.latest,
    queryFn: getAssistantLatest,
    enabled: options.enabled,
    refetchInterval: options.refetchInterval,
    networkMode: 'always',
  });
}

/** RT-18 도우미 신호(가안): 모자람 미리 알림, 요청안 다 됨, 만들지 못함 */
const HELPER_SIGNAL_TYPES: ReadonlySet<string> = new Set(['ASSISTANT_SHORTFALL', 'ASSISTANT_DRAFT_READY', 'ASSISTANT_DRAFT_FAILED']);
/** 도우미 화면이 같이 다시 읽을 변경 요청 신호(RT-15, 이름은 가안): 답, 기한 지남, 확정, 서명 때 끝남, 수락 취소, 묶음 끝남 */
const HELPER_CHANGE_SIGNAL_TYPES: ReadonlySet<string> = new Set([
  'CHANGE_PROPOSED',
  'CHANGE_WITHDRAWN',
  'CHANGE_REJECTED',
  'CHANGE_EXPIRED',
  'CHANGE_ACCEPTED',
  'CHANGE_APPLIED',
  'CHANGE_SIGN_EXPIRED',
  'CHANGE_VOIDED',
  'CHANGE_ACCEPT_CANCELLED',
  'CHANGE_BATCH_ENDED',
]);

/** 실시간 신호를 받으면 새로 읽을 쿼리 열쇠(도우미 탭). 앱에 아직 실시간 연결이 없어 지금은 다시 읽기로만 새로 본다 */
export function helperSignalKeys(signal: RealtimeSignal): readonly (readonly unknown[])[] {
  if (!('contractId' in signal)) return [];
  if (HELPER_SIGNAL_TYPES.has(signal.type)) return [assistantKeys.latest];
  if (HELPER_CHANGE_SIGNAL_TYPES.has(signal.type)) return [assistantKeys.latest, contractKeys.detail(signal.contractId)];
  return [];
}

/** API-AI-09. 인터넷이 끊겨도 읽기를 시작해 실패 안내까지 간다(networkMode always) */
export function useAssistantMemories(enabled = true) {
  return useQuery({ queryKey: assistantKeys.memories, queryFn: getAssistantMemories, enabled, networkMode: 'always' });
}

/** 켜기, 끄기가 된 뒤 캐시에 둘 설정. 서버 응답 본문이 없어(API-AI-02) 보낸 값으로 만든다 */
export function settingsAfter(body: AssistantSettingsUpdate): AssistantSettings {
  return body.enabled ? { enabled: true, consentVersion: body.consentVersion } : { enabled: false, consentVersion: null };
}

/**
 * 도우미 켜기, 끄기. 되면 보낸 설정을 캐시에 바로 적고(다시 읽기 전에 누른 「열기 ›」가 옛 값으로 가지 않게),
 * 끄면 기억한 답 캐시도 바로 비운다(서버가 지운다). 성공, 실패 모두 뒤 설정과 기억한 답을 다시 읽는다.
 * 보낸 뒤 로그아웃이나 다른 계정 로그인이 있었으면 캐시를 고치지도, 다시 읽지도 않는다. 인터넷이 끊겨도 요청을 시작해 오류 안내를 거친다
 */
export function useUpdateAssistantSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateAssistantSettings,
    networkMode: 'always',
    onMutate: () => ({ generation: sessionGeneration() }),
    onSuccess: (_saved, body, sent) => {
      if (sent?.generation !== sessionGeneration()) return;
      queryClient.setQueryData<AssistantSettings>(assistantKeys.settings, settingsAfter(body));
      if (!body.enabled) queryClient.setQueryData<AssistantMemory[]>(assistantKeys.memories, []);
    },
    onSettled: (_saved, _error, _body, sent) => {
      if (sent?.generation !== sessionGeneration()) return;
      void queryClient.invalidateQueries({ queryKey: assistantKeys.all });
    },
  });
}

/** 기억한 답 지우기. 끝나면(성공, 실패 모두) 목록을 다시 읽는다 */
export function useDeleteAssistantMemory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteAssistantMemory,
    networkMode: 'always',
    onMutate: () => ({ generation: sessionGeneration() }),
    onSettled: (_done, _error, _memoryId, sent) => {
      if (sent?.generation !== sessionGeneration()) return;
      void queryClient.invalidateQueries({ queryKey: assistantKeys.memories });
    },
  });
}
