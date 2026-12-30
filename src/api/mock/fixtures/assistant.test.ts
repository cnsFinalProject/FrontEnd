import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { ASSISTANT_CONSENT_VERSION } from '../../../domain/helper.ts';
import {
  mockAssistantMemories,
  mockAssistantSettings,
  mockDeleteAssistantMemory,
  mockRememberAnswer,
  mockUpdateAssistantMemory,
  mockUpdateAssistantSettings,
  resetAssistantMock,
} from './assistant.ts';

beforeEach(() => resetAssistantMock());

test('처음 목업: 켜져 있고 기억한 답 하나(피그마 F5c s3 「매달 5일 월급」), 「도우미 꺼짐」 스위치면 꺼짐과 빈 목록', () => {
  assert.deepEqual(mockAssistantSettings(false), { enabled: true, consentVersion: ASSISTANT_CONSENT_VERSION });
  assert.equal(mockAssistantMemories(false)[0]?.value, '매달 5일 월급');
  assert.deepEqual(mockAssistantSettings(true), { enabled: false, consentVersion: null });
  assert.deepEqual(mockAssistantMemories(true), []);
});

test('끄면 기억한 답도 지우고, 다시 켜도 돌아오지 않는다', () => {
  mockUpdateAssistantSettings({ enabled: false });
  assert.deepEqual(mockAssistantMemories(false), []);
  mockUpdateAssistantSettings({ enabled: true, consentVersion: ASSISTANT_CONSENT_VERSION });
  assert.deepEqual(mockAssistantSettings(false), { enabled: true, consentVersion: 'v1' });
  assert.deepEqual(mockAssistantMemories(false), []);
});

test('켤 때 동의 버전이 비면 CONSENT_REQUIRED', () => {
  mockUpdateAssistantSettings({ enabled: false });
  assert.equal(mockUpdateAssistantSettings({ enabled: true, consentVersion: '' }), 'CONSENT_REQUIRED');
  assert.equal(mockAssistantSettings(false).enabled, false);
});

test('기억한 답 고치기: 그 답만 빈칸을 떼어 바뀌고, 없는 번호는 null(MEMORY_NOT_FOUND)', () => {
  mockRememberAnswer('박도윤', '다른 약속도 같이 바꿀까요?', '네', '2027-02-02T00:00:00Z');
  const [mine, other] = mockAssistantMemories(false);
  const updatedAt = '2027-02-03T00:00:00Z';
  assert.deepEqual(mockUpdateAssistantMemory(mine.memoryId, ' 매달 10일 ', updatedAt), { memoryId: mine.memoryId, value: '매달 10일', updatedAt });
  assert.deepEqual(mockAssistantMemories(false), [{ ...mine, value: '매달 10일', updatedAt }, other]);
  mockDeleteAssistantMemory(mine.memoryId);
  assert.equal(mockUpdateAssistantMemory(mine.memoryId, '매달 10일', updatedAt), null);
  assert.deepEqual(mockAssistantMemories(false), [other]);
});

test('기억한 답 지우기: 한 번 지우면 없고, 없는 번호는 false(MEMORY_NOT_FOUND)', () => {
  const [memory] = mockAssistantMemories(false);
  assert.ok(memory);
  assert.equal(mockDeleteAssistantMemory(memory.memoryId), true);
  assert.equal(mockDeleteAssistantMemory(memory.memoryId), false);
  assert.deepEqual(mockAssistantMemories(false), []);
});
