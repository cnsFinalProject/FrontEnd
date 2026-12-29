// 묶음의 새 차용증 원문과 빌린 사람 서명 목업(batchPaper.ts). 주인 탁유진(27번)

import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';

import { sha256Hex } from '../../../lib/sha256.ts';
import type { ContractDetail } from '../../../types/index.ts';
import type { DevFlags } from '../../../store/devState.ts';
import { isBatchPaperContract, mockBatchPaper, mockBatchPaperBytes, mockSignBatchPaper } from './batchPaper.ts';
import { answerMockChange, hasMockMySignature, lastMockChange, mockChangeBatch, mockCreateChange, undoMockAccept, withMockChanges } from './change.ts';
import { CHANGE_ANSWER_CONTRACT_ID, CHANGE_SEND_CONTRACT_ID, mockStoryPaper, setChangeScenario } from './changeStory.ts';
import { type HelperSource, helperStoryContract, helperStoryList, mockHelperNow, resetHelperMock, setMockHelperScenario, settleHelperMock } from './helper.ts';
import { mockHelperPaper, mockHelperPaperBytes, mockHelperSign } from './helperPaper.ts';

const OFF = {} as DevFlags;
const [DOYUN, YUNA] = [1071, 1072];
const NOW = Date.parse('2027-01-01T00:00:00Z');
const source: HelperSource = {
  detail: (id) => {
    const found = helperStoryContract(id);
    assert.ok(found);
    return withMockChanges(found);
  },
  list: (id) => {
    const found = helperStoryList(id);
    assert.ok(found);
    return found;
  },
};
/** 상황마다 새 인증(목업은 이미 쓴 번호를 기억한다) */
let visit = 0;
const at = (scenario: string) => {
  visit += 1;
  setMockHelperScenario(scenario);
  settleHelperMock(source);
  return lastMockChange(DOYUN)?.batchId ?? 0;
};
const body = (contractId: number, identityVerificationId = `mock-${visit}`) => ({ version: 2, docHash: sha256Hex(mockBatchPaperBytes(contractId, 2)), identityVerificationId });
const sign = (contractId: number, id?: string, now = NOW) => mockSignBatchPaper(contractId, body(contractId, id), OFF, now);
const detailOf = (id: number) => source.detail(id) as ContractDetail;
const fails = (code: string, work: () => unknown) => assert.throws(work, (error: { code?: string }) => error.code === code, code);
const batchOf = (id: number) => mockChangeBatch(id, () => '이름');

afterEach(() => resetHelperMock());

test('원문: 장마다 새 번호와 대체하는 번호, 지문은 바이트와 같다. 없는 판은 404', () => {
  at('7k-all');
  const papers = [DOYUN, YUNA].map((id) => mockBatchPaper(id, 2, OFF, NOW));
  assert.match(JSON.stringify(papers[0].content), /L-20261119-0042/);
  assert.match(JSON.stringify(papers[1].content), /-0031/);
  assert.equal(papers[0].docHash, sha256Hex(mockBatchPaperBytes(DOYUN, 2)));
  assert.notEqual(papers[0].docHash, papers[1].docHash);
  fails('DOCUMENT_NOT_FOUND', () => mockBatchPaper(DOYUN, 3, OFF, NOW));
});

test('한 장만 서명하면 아직 안 바뀌고, 모두 서명하면 함께 바뀐다', () => {
  const batchId = at('7k-all');
  const before = detailOf(DOYUN).contractNo;
  sign(DOYUN);
  assert.equal(batchOf(batchId).status, 'OPEN');
  assert.equal(detailOf(DOYUN).myAction, 'WAIT_CHANGE');
  assert.equal(detailOf(YUNA).myAction, 'SIGN_CHANGE');
  assert.equal(batchOf(batchId).items.every((item) => item.signed), true, 'signed 는 상대 서명이라 그대로');
  fails('INVALID_STATE', () => sign(DOYUN));
  sign(YUNA);
  assert.equal(batchOf(batchId).status, 'CONFIRMED');
  assert.equal(detailOf(DOYUN).contractNo, `${before}-2`);
  assert.equal(detailOf(DOYUN).pendingChange, null);
});

test('인증 한 건은 10분 안에만, 지문이 다르거나 상대가 아직이면 안 된다', () => {
  at('7k-all');
  fails('HASH_MISMATCH', () => mockSignBatchPaper(DOYUN, { ...body(DOYUN), docHash: '0'.repeat(64) }, OFF, NOW));
  sign(DOYUN, 'old');
  fails('IDENTITY_MISMATCH', () => sign(YUNA, 'old', NOW + 11 * 60_000));
  sign(YUNA, 'new', NOW + 11 * 60_000);
  resetHelperMock();
  at('7k-wait-sign');
  fails('INVALID_STATE', () => sign(DOYUN));
});

test('수락 취소는 그 약속의 새 차용증과 서명만 없앤다. 묶음의 다른 약속 서명은 남고, 다시 수락하면 그 장만 서명하면 된다', () => {
  const batchId = at('7k-all');
  const changeId = (id: number) => lastMockChange(id)?.changeId ?? 0;
  sign(DOYUN);
  undoMockAccept(changeId(YUNA));
  assert.equal(hasMockMySignature(DOYUN), true);
  assert.equal(detailOf(DOYUN).document?.signatures.length, 2);
  assert.equal(detailOf(YUNA).pendingChange?.status, 'PENDING');
  fails('DOCUMENT_NOT_FOUND', () => mockBatchPaper(YUNA, 2, OFF, NOW));
  answerMockChange(changeId(YUNA), 'ACCEPTED', mockHelperNow());
  sign(YUNA);
  assert.equal(batchOf(batchId).status, 'CONFIRMED');

  resetHelperMock();
  at('7k-all');
  sign(DOYUN);
  undoMockAccept(changeId(DOYUN));
  assert.equal(hasMockMySignature(DOYUN), false, '취소한 그 약속의 서명은 없어진다');
});

test('상황: 둘째 장 실패는 저장 안 됨, 결과 모름은 저장됨, 수락 취소와 기한 지남은 서명을 저장하지 않는다', () => {
  at('7k-sign-fail');
  sign(DOYUN);
  fails('UPSTREAM_UNAVAILABLE', () => sign(YUNA));
  assert.equal(hasMockMySignature(YUNA), false);
  sign(YUNA);

  resetHelperMock();
  const lost = at('7k-sign-lost');
  sign(DOYUN);
  fails('TIMEOUT', () => sign(YUNA));
  assert.equal(batchOf(lost).status, 'CONFIRMED');

  resetHelperMock();
  const undone = at('7k-sign-undo');
  fails('INVALID_STATE', () => sign(DOYUN));
  assert.equal(batchOf(undone).status, 'OPEN');
  assert.equal(lastMockChange(DOYUN)?.status, 'PENDING');

  resetHelperMock();
  const expired = at('7k-sign-expired');
  fails('INVALID_STATE', () => sign(DOYUN));
  assert.equal(batchOf(expired).endReason, 'SIGN_EXPIRED');
  assert.ok(mockHelperNow());
});

test('묶음으로 바뀐 약속에서 하나만 보낸 요청(b8 → 7a)은 도우미 목업이 맡고, 앞 묶음과 판 번호가 이어진다', () => {
  const batchId = at('7k-all');
  assert.equal(isBatchPaperContract(DOYUN), true);
  sign(DOYUN);
  sign(YUNA);
  const list = source.list(DOYUN);
  assert.ok(list);
  const newSchedule = lastMockChange(DOYUN)?.after.map((row, index, rows) => (index === rows.length - 1 ? { ...row, dueDate: '2027-04-05' } : row)) ?? [];
  const { change } = mockCreateChange({ detail: detailOf(DOYUN), list }, { type: 'POSTPONE', newSchedule }, mockHelperNow(), '2027-02-21');
  assert.equal(batchOf(batchId).status, 'CONFIRMED', '새 요청을 보내도 앞 묶음은 읽힌다');
  answerMockChange(change.changeId, 'ACCEPTED', mockHelperNow());
  assert.equal(isBatchPaperContract(DOYUN), false);
  assert.equal(isBatchPaperContract(YUNA), true);
  assert.match(JSON.stringify(mockHelperPaper(DOYUN, 3, OFF).content), /L-20261119-0042-2/, '대체하는 번호는 묶음으로 바뀐 판');
  mockHelperSign(DOYUN, { version: 3, docHash: sha256Hex(mockHelperPaperBytes(DOYUN, 3)), identityVerificationId: 'single' }, OFF);
  assert.match(detailOf(DOYUN).contractNo ?? '', /-3$/);
  assert.equal(detailOf(DOYUN).changeLimits?.changesUsed, 2);
  assert.deepEqual(source.list(DOYUN)?.installments.filter((item) => item.status !== 'PAID').map(({ dueDate, amount }) => ({ dueDate, amount })), newSchedule.map(({ dueDate, amount }) => ({ dueDate, amount })));
});

test('원문의 체결 방식은 요청한 사람과 수락한 사람의 이름을 쓴다(빌려준 사람이 바꿔 준 요청도)', () => {
  const how = (scenario: '7a-sign' | '7p-sign') => {
    setChangeScenario(scenario);
    return mockStoryPaper(scenario === '7p-sign' ? CHANGE_ANSWER_CONTRACT_ID : CHANGE_SEND_CONTRACT_ID, 2, OFF).content?.articles.find(({ no }) => no === 5)?.body ?? '';
  };
  assert.match(how('7a-sign'), /이하린의 변경 요청\(2027년 2월 10일 20:14\)과 박도윤의 수락\(2027년 2월 11일 09:12\)/);
  assert.match(how('7p-sign'), /박도윤의 변경 요청\(2027년 2월 10일 20:14\)과 이하린의 수락\(2027년 2월 11일 09:12\)/);
});
