// 7m 묶음 조정 요청 받기 목업 시험: 답과 서명이 실제로 이어지는지, 다른 약속에 번지지 않는지. 주인 탁유진(18번)

import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { sha256Hex } from '../../../lib/sha256.ts';
import type { DevFlags } from '../../../store/devState.ts';
import {
  mockAcceptChange,
  mockCancelAcceptChange,
  mockChangePaper,
  mockChangePaperBytes,
  mockRejectChange,
  mockSignChangePaper,
  receivedScenario,
  RECEIVED_CHANGE_ID as CHANGE,
  RECEIVED_CONTRACT_ID as CONTRACT,
  RECEIVED_SCENARIOS,
  receivedStoryContract,
  receivedStoryDocuments,
  receivedStoryList,
  setReceivedScenario,
} from './bundleReceived.ts';
import { lastMockChange, mockChangeHistory, resetChangeMock, withMockChangeDocuments, withMockChanges } from './change.ts';

const flags = {} as DevFlags;
const detail = (clock?: number) => withMockChanges(receivedStoryContract(CONTRACT, clock) ?? assert.fail());
const paper = () => withMockChangeDocuments(CONTRACT, receivedStoryDocuments(CONTRACT))?.items.at(-1);
const throwsCode = (run: () => unknown, code: string) => assert.throws(run, (error) => (error as { code?: string }).code === code);
const sign = (id: string, use: Partial<DevFlags> = {}) =>
  mockSignChangePaper(CONTRACT, { version: 2, docHash: sha256Hex(mockChangePaperBytes(CONTRACT, 2)), identityVerificationId: id }, { ...flags, ...use });

beforeEach(() => setReceivedScenario('7m'));

test('수락하면 바로 내 서명 차례, 서명하면 기다림, 취소하면 다시 답 기다림, 다시 수락해도 같은 번호', () => {
  assert.deepEqual([detail().myAction, detail().pendingChange?.status, detail().document?.version], ['RESPOND_CHANGE', 'PENDING', 1]);
  const { change, newDocument } = mockAcceptChange(CHANGE);
  assert.deepEqual([change.status, change.signDueAt], ['ACCEPTED', '2027-02-12T00:30:00Z']);
  assert.deepEqual(newDocument, { contractNo: 'L-20261205-0017-2', version: 2, signOrder: ['LENDER', 'BORROWER'] });
  assert.deepEqual([detail().myAction, detail().document?.version, detail().document?.signatures.length], ['SIGN_CHANGE', 2, 0]);
  assert.deepEqual([paper()?.docNo, paper()?.version, paper()?.changeId], ['L-20261205-0017-2', 2, CHANGE]);

  assert.equal(sign('id-1').status, 'REPAYING');
  assert.deepEqual([detail().myAction, detail().document?.signatures], ['WAIT_CHANGE', [{ role: 'LENDER', signedAt: '2027-02-11T00:30:00Z' }]]);
  throwsCode(() => sign('id-2'), 'INVALID_STATE');

  assert.equal(mockCancelAcceptChange(CHANGE).status, 'PENDING');
  assert.deepEqual([detail().myAction, detail().document?.version, paper()?.docNo], ['RESPOND_CHANGE', 1, 'L-20261205-0017']);
  assert.equal(mockAcceptChange(CHANGE).newDocument.contractNo, 'L-20261205-0017-2');
  assert.equal(detail().document?.signatures.length, 0);
  // 한 번 쓴 인증은 다시 쓰지 못한다
  throwsCode(() => sign('id-1'), 'IDENTITY_MISMATCH');
});

test('거절은 고른 것만 남고, 상세에서 빠져 이력에만 있다', () => {
  mockRejectChange(CHANGE, { reasonCode: 'DATE' });
  assert.equal(detail().pendingChange, null);
  const [found] = mockChangeHistory(detail()).groups[0].requests;
  assert.deepEqual([found.status, found.rejectReasonCode, found.rejectMessage], ['REJECTED', 'DATE', null]);
  throwsCode(() => mockAcceptChange(CHANGE), 'INVALID_STATE');
});

test('답 기한이 지난 뒤 수락을 취소하면 바로 끝난다', () => {
  setReceivedScenario('7m-late');
  const change = mockCancelAcceptChange(CHANGE);
  assert.deepEqual([change.status, change.endReason], ['EXPIRED', 'ANSWER_EXPIRED']);
  assert.equal(detail().pendingChange, null);
});

test('막히는 상황: a5, a6, a7', () => {
  setReceivedScenario('7m-a5');
  throwsCode(() => mockAcceptChange(CHANGE), 'CHANGE_EXPIRED');
  assert.equal(lastMockChange(CONTRACT)?.endReason, 'ANSWER_EXPIRED');
  setReceivedScenario('7m-a6');
  throwsCode(() => mockAcceptChange(CHANGE), 'REPAYMENT_IN_PROGRESS');
  assert.equal(mockRejectChange(CHANGE, {}).status, 'REJECTED');
  setReceivedScenario('7m-a7');
  throwsCode(() => mockAcceptChange(CHANGE), 'SCHEDULE_CHANGED');
  assert.equal(lastMockChange(CONTRACT)?.endReason, 'SCHEDULE_CHANGED');
  setReceivedScenario('7m-sign-a6');
  throwsCode(() => sign('id-3'), 'REPAYMENT_IN_PROGRESS');
  setReceivedScenario('7m-sign-a7');
  throwsCode(() => sign('id-3'), 'SCHEDULE_CHANGED');
});

test('결과를 못 받는 두 상황: 저장됨, 닿지 않음(두 번째는 됨)', () => {
  setReceivedScenario('7m-lost');
  throwsCode(() => mockAcceptChange(CHANGE), 'TIMEOUT');
  assert.equal(detail().pendingChange?.status, 'ACCEPTED');
  setReceivedScenario('7m-lost-none');
  throwsCode(() => mockAcceptChange(CHANGE), 'TIMEOUT');
  assert.equal(detail().pendingChange?.status, 'PENDING');
  assert.equal(mockAcceptChange(CHANGE).change.status, 'ACCEPTED');
});

test('서명 스위치와 지문', () => {
  setReceivedScenario('7m-sign');
  throwsCode(() => sign('id-4', { signUnavailable: true }), 'UPSTREAM_UNAVAILABLE');
  throwsCode(() => sign('id-4', { signHashMismatch: true }), 'HASH_MISMATCH');
  throwsCode(() => sign('id-4', { signIdentityMismatch: true }), 'IDENTITY_MISMATCH');
  throwsCode(() => sign('id-4', { signRequestLost: true }), 'TIMEOUT');
  assert.equal(detail().document?.signatures.length, 0);
  throwsCode(() => sign('id-4', { signReplyLost: true }), 'TIMEOUT');
  assert.equal(detail().document?.signatures.length, 1);
});

test('원문: 지문은 바이트의 SHA-256, 수락한 동안 새 판만 준다', () => {
  throwsCode(() => mockChangePaper(CONTRACT, 2, flags), 'DOCUMENT_NOT_FOUND');
  setReceivedScenario('7m-sign');
  const original = mockChangePaper(CONTRACT, 2, flags);
  assert.equal(original.docHash, sha256Hex(mockChangePaperBytes(CONTRACT, 2)));
  assert.deepEqual(original.content?.changes, {
    article: 7,
    rows: [
      { label: '2-1', before: '2회차 40,000원', after: '22,000원' },
      { label: '2-2', before: null, after: '18,000원' },
    ],
    note: '3회차 2027년 5월 9일 40,000원은 그대로다.',
  });
  assert.equal(original.content?.contractDateLine, '계약일 두 사람 서명이 모두 끝난 날');
  throwsCode(() => mockChangePaper(CONTRACT, 1, flags), 'DOCUMENT_NOT_FOUND');
  throwsCode(() => mockChangePaper(1042, 2, flags), 'DOCUMENT_NOT_FOUND');
  const { url, docHash, status } = mockChangePaper(CONTRACT, 2, { ...flags, originalGenerating: true });
  assert.deepEqual([url, docHash, status], [null, null, 'GENERATING']);
});

test('보는 동안 바뀌는 두 상황', () => {
  setReceivedScenario('7m-live-applied', 1_000);
  assert.equal(detail(1_500).pendingChange?.status, 'ACCEPTED');
  const applied = detail(20_000);
  assert.deepEqual([applied.pendingChange, applied.contractNo, applied.changeLimits?.changesUsed], [null, 'L-20261205-0017-2', 1]);
  assert.deepEqual(receivedStoryList(CONTRACT)?.installments.map((row) => row.label), ['1', '2-1', '2-2', '3']);
  const papers = withMockChangeDocuments(CONTRACT, receivedStoryDocuments(CONTRACT))?.items.map((one) => [one.docNo, one.superseded]);
  assert.deepEqual(papers, [['L-20261205-0017', true], ['L-20261205-0017-2', false]]);
  setReceivedScenario('7m-live-ended', 1_000);
  assert.equal(detail(20_000).pendingChange, null);
  assert.equal(lastMockChange(CONTRACT)?.status, 'WITHDRAWN');
});

test('모든 상황의 합계는 남은 돈과 같고, 다른 목업이 요청을 지우면 지금 상황을 다시 둔다', () => {
  for (const scenario of RECEIVED_SCENARIOS) {
    setReceivedScenario(scenario);
    const change = lastMockChange(CONTRACT) ?? assert.fail(scenario);
    for (const list of [change.before, change.after]) assert.equal(list.reduce((sum, one) => sum + one.amount, 0), 80_000, scenario);
  }
  setReceivedScenario('7m-signed');
  resetChangeMock();
  assert.equal(receivedScenario(), null);
  assert.equal(detail().document?.signatures.length, 1);
  assert.equal(receivedStoryContract(1042), null);
  assert.equal(receivedStoryDocuments(1042), undefined);
});
