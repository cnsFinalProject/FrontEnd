// 도우미(assistant) API, 주인 탁유진(12.22 조정, docs/structure.md 7-1), 4.5.3 약속 상세(F5c s2, s3)에서 탁유진이 먼저 만듦
// 화면은 이 함수들(또는 아래 훅)만 부른다. 목업/실제 전환은 EXPO_PUBLIC_USE_MOCK.
// 경로 기준: API 명세 v0.6.41 「API 목록」. 앞의 /api/v1 은 client.ts 가 붙인다. 빌린 사람만 쓰고, 빌려준 사람에게는 보이지 않는다.
//   API-AI-01 GET    /assistant/settings              도우미 켜짐 여부와 동의한 버전(처음에는 꺼짐)
//   API-AI-02 PUT    /assistant/settings              켜기(동의 버전 필요), 끄기(기억한 답도 지움)
//   API-AI-09 GET    /assistant/memories              기억한 답 목록(빌려준 사람별)
//   API-AI-11 DELETE /assistant/memories/{memoryId}   기억한 답 하나 지우기. 되살리는 API 는 없다
// 실행, 질문, 추천안(API-AI-03~08)과 고치기(API-AI-10)는 F5d 작업 때 이 파일에 더한다.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { request, USE_MOCK } from '@/api/client';
import { mockCall, mockFail } from '@/api/mock';
import {
  MOCK_CONSENT_VERSION,
  mockAssistantMemories,
  mockAssistantSettings,
  mockDeleteAssistantMemory,
  mockUpdateAssistantSettings,
} from '@/api/mock/fixtures/assistant';
import { sessionGeneration } from '@/lib/session';
import type { AssistantMemory, AssistantSettings, AssistantSettingsUpdate } from '@/types';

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

export const assistantKeys = {
  all: ['assistant'] as const,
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
