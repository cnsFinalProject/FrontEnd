// 도우미(assistant) 설정과 기억한 답 목업 데이터, 주인 탁유진(12.22 조정), 4.5.3 약속 상세(F5c s2, s3)에서 탁유진이 먼저 만듦
// 모양: API 명세 v0.6.41 API-AI-01, 02, 09, 10, 11.
// 기본 이야기(이하린 쪽)는 도우미를 켜 두었고 답 하나를 기억한다(피그마 F5c s3 「매달 5일 월급」). 돈이 들어오는 날은 나 자신에 대한 답이라 서버처럼 lenderName 이 null 이다.
// 바꾼 값은 앱을 다시 켜기 전까지 목업 안에 남는다. 처음으로는 resetAssistantMock.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { ASSISTANT_CONSENT_VERSION } from '../../../domain/helper.ts';
import type { AssistantMemory, AssistantMemoryUpdated, AssistantSettings, AssistantSettingsUpdate } from '../../../types/index.ts';

const initialMemories: readonly AssistantMemory[] = [
  { memoryId: 501, lenderName: null, question: '돈이 들어오는 날', value: '매달 5일 월급', updatedAt: '2027-02-01T00:10:00Z' },
];

let settings: AssistantSettings = { enabled: true, consentVersion: ASSISTANT_CONSENT_VERSION };
let memories: AssistantMemory[] = [...initialMemories];

export function resetAssistantMock(): void {
  settings = { enabled: true, consentVersion: ASSISTANT_CONSENT_VERSION };
  memories = [...initialMemories];
}

/** API-AI-01. 「도우미 꺼짐」 스위치면 꺼짐으로 */
export function mockAssistantSettings(forceOff: boolean): AssistantSettings {
  return forceOff ? { enabled: false, consentVersion: null } : { ...settings };
}

/** API-AI-02. 켤 때 동의 버전이 없으면 CONSENT_REQUIRED, 끄면 기억한 답도 지운다. 저장한 값을 돌려준다 */
export function mockUpdateAssistantSettings(body: AssistantSettingsUpdate): AssistantSettings | 'CONSENT_REQUIRED' {
  if (body.enabled) {
    if (!body.consentVersion) return 'CONSENT_REQUIRED';
    settings = { enabled: true, consentVersion: body.consentVersion };
  } else {
    settings = { enabled: false, consentVersion: null };
    memories = [];
  }
  return { ...settings };
}

/** API-AI-09. 꺼져 있으면 빈 목록 */
export function mockAssistantMemories(forceOff: boolean): AssistantMemory[] {
  return forceOff || !settings.enabled ? [] : memories.map((memory) => ({ ...memory }));
}

/** API-AI-10. 서버처럼 앞뒤 빈칸을 떼어 적는다. 없는 번호면 null(MEMORY_NOT_FOUND) */
export function mockUpdateAssistantMemory(memoryId: number, value: string, updatedAt: string): AssistantMemoryUpdated | null {
  if (!memories.some((memory) => memory.memoryId === memoryId)) return null;
  const saved = { memoryId, value: value.trim(), updatedAt };
  memories = memories.map((memory) => (memory.memoryId === memoryId ? { ...memory, ...saved } : memory));
  return saved;
}

/** API-AI-11. 없는 번호면 false(MEMORY_NOT_FOUND) */
export function mockDeleteAssistantMemory(memoryId: number): boolean {
  const before = memories.length;
  memories = memories.filter((memory) => memory.memoryId !== memoryId);
  return memories.length < before;
}

/** 「이 답 기억하기」(API-AI-05 remember). 같은 사람, 같은 질문이면 고쳐 적는다 */
export function mockRememberAnswer(lenderName: string | null, question: string, value: string, updatedAt: string): void {
  const same = memories.find((memory) => memory.lenderName === lenderName && memory.question === question);
  if (same) memories = memories.map((memory) => (memory === same ? { ...memory, value, updatedAt } : memory));
  else memories = [...memories, { memoryId: 500 + memories.reduce((max, memory) => Math.max(max, memory.memoryId - 500), 0) + 1, lenderName, question, value, updatedAt }];
}
