// 연체 날짜 알림 목업(fixtures/overdue.ts). 주인 탁유진(12번)

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { DevFlags } from '../../../store/devState.ts';
import { latestNote } from '../../../domain/overdue.ts';
import {
  F8B_CONTRACT_ID,
  F8D_CONTRACT_ID,
  failNextOverdueList,
  mockAnswerOverdueNote,
  mockCreateOverdueNote,
  mockListOverdueNotes,
  mockOverdueNotes,
  overdueScenarioOf,
  overdueStoryContract,
  overdueStoryList,
  resetOverdueMock,
  setMockOverdueScenario,
} from './overdue.ts';
import { F6B_LATE_CONTRACT_ID, repayStoryList } from './repayStory.ts';

const flags = { changePending: false, changeQuotaUsedUp: false, repayConfirming: false } as DevFlags;
const body = { payDate: '2027-03-06', reason: '월급', message: '3/6(토)에 2회차를 갚을게요.\n월급.' };

test.afterEach(() => resetOverdueMock());

test('같은 약속을 두 쪽에서: 1049 빌린 사람(2회차 연체, 갚을 수 있음), 1061 빌려준 사람(갚을 수 있는 회차 없음)', () => {
  const borrower = overdueStoryContract(F8B_CONTRACT_ID, flags);
  const lender = overdueStoryContract(F8D_CONTRACT_ID, flags);
  assert.equal(borrower?.myRole, 'BORROWER');
  assert.equal(lender?.myRole, 'LENDER');
  assert.equal(lender?.peer?.name, '이하린');
  const late = overdueStoryList(F8B_CONTRACT_ID, flags)?.installments.find((item) => item.status === 'OVERDUE');
  assert.equal(late?.label, '2');
  assert.equal(late?.payable, true);
  assert.ok(overdueStoryList(F8D_CONTRACT_ID, flags)?.installments.every((item) => !item.payable));
  assert.equal(overdueStoryContract(42, flags), null, '기본 약속은 contract.ts 가 맡는다');
});

test('주소 값은 쪽마다 다른 상황: b3 은 빌린 쪽 갚기 확인 중, 빌려준 쪽 이미 받음', () => {
  assert.equal(overdueScenarioOf('b3', F8B_CONTRACT_ID), 'confirming');
  assert.equal(overdueScenarioOf('b3', F8D_CONTRACT_ID), 'paid');
  assert.equal(overdueScenarioOf('없는값', F8B_CONTRACT_ID), null);
  setMockOverdueScenario('confirming');
  const list = overdueStoryList(F8B_CONTRACT_ID, flags);
  assert.equal(list?.pendingRepayment?.installmentId, 4902);
  assert.ok(list?.installments.every((item) => !item.payable));
  setMockOverdueScenario('paid');
  assert.ok(overdueStoryList(F8D_CONTRACT_ID, flags)?.installments.every((item) => item.status !== 'OVERDUE'));
});

test('b1 답 기다리는 요청, b4 변경 3번 다 씀, a3 불러오지 못함', () => {
  setMockOverdueScenario('pending');
  assert.equal(overdueStoryContract(F8B_CONTRACT_ID, flags)?.pendingChange?.status, 'PENDING');
  setMockOverdueScenario('quota');
  const limits = overdueStoryContract(F8B_CONTRACT_ID, flags)?.changeLimits;
  assert.equal(limits?.changesUsed, limits?.changesMax);
  setMockOverdueScenario('loadFail');
  assert.throws(() => overdueStoryContract(F8B_CONTRACT_ID, flags), { code: 'NETWORK_ERROR' });
});

test('TR-08: 빌린 사람만, 밀린 회차를 같이 저장, 옛 알림은 남음(두 쪽이 같은 목록)', () => {
  const list = overdueStoryList(F8B_CONTRACT_ID, flags);
  assert.ok(list);
  assert.throws(() => mockCreateOverdueNote(F8D_CONTRACT_ID, 'LENDER', list, body), { code: 'ROLE_NOT_ALLOWED' });
  const note = mockCreateOverdueNote(F8B_CONTRACT_ID, 'BORROWER', list, body);
  assert.deepEqual(note.installments, [{ installmentId: 4902, label: '2', dueDate: '2027-02-28', amount: 100_000 }]);
  assert.equal(note.reason, '월급');
  assert.deepEqual(mockOverdueNotes(F8D_CONTRACT_ID).map((item) => item.noteId), [8101, note.noteId]);
  const cleared = { ...list, installments: list.installments.map((item) => ({ ...item, status: 'PAID' as const })) };
  assert.throws(() => mockCreateOverdueNote(F8B_CONTRACT_ID, 'BORROWER', cleared, body), { code: 'NOT_OVERDUE' });
});

test('a2 보내기 끊김은 처음 한 번만, 다시 보내면 한 줄만 생김', () => {
  setMockOverdueScenario('sendFail');
  const list = overdueStoryList(F8B_CONTRACT_ID, flags);
  assert.ok(list);
  assert.throws(() => mockCreateOverdueNote(F8B_CONTRACT_ID, 'BORROWER', list, body), { code: 'NETWORK_ERROR' });
  assert.equal(mockOverdueNotes(F8B_CONTRACT_ID).length, 1, '끊긴 요청은 서버에 닿지 않았다');
  mockCreateOverdueNote(F8B_CONTRACT_ID, 'BORROWER', list, body);
  assert.equal(mockOverdueNotes(F8B_CONTRACT_ID).length, 2);
});

test('TR-09: 답은 한 번만(ALREADY_ANSWERED), 답 끊김(a2)은 처음 한 번만', () => {
  setMockOverdueScenario('answerFail');
  assert.throws(() => mockAnswerOverdueNote(8101, 'ACK'), { code: 'NETWORK_ERROR' });
  assert.equal(mockOverdueNotes(F8D_CONTRACT_ID)[0].answer, null, '고른 답은 아직 보내지 않음');
  assert.equal(mockAnswerOverdueNote(8101, 'ACK').answer, 'ACK');
  assert.throws(() => mockAnswerOverdueNote(8101, 'DECLINE'), { code: 'ALREADY_ANSWERED' });
});

test('F8d 처음 알림: b1 다시 알림 두 줄, b2 이미 답함, empty 없음', () => {
  setMockOverdueScenario('resent');
  assert.deepEqual(mockOverdueNotes(F8D_CONTRACT_ID).map((item) => item.payDate), ['2027-03-05', '2027-03-08']);
  setMockOverdueScenario('declined');
  assert.equal(mockOverdueNotes(F8D_CONTRACT_ID)[0].answer, 'DECLINE');
  setMockOverdueScenario('empty');
  assert.deepEqual(mockOverdueNotes(F8D_CONTRACT_ID), []);
  assert.deepEqual(mockOverdueNotes(42), [], '기본 약속은 처음 알림이 없다');
  assert.deepEqual(mockOverdueNotes(5001), [], '알림을 쓰지 않는 약속');
});

test('sendLost: 서버는 저장했는데 응답을 잃고, 이어지는 내역 읽기 한 번도 끊김', () => {
  setMockOverdueScenario('sendLost');
  assert.equal(overdueScenarioOf('a2-lost', F8B_CONTRACT_ID), 'sendLost');
  const list = overdueStoryList(F8B_CONTRACT_ID, flags);
  assert.ok(list);
  assert.throws(() => mockCreateOverdueNote(F8B_CONTRACT_ID, 'BORROWER', list, body), { code: 'NETWORK_ERROR' });
  assert.equal(mockOverdueNotes(F8B_CONTRACT_ID).length, 2, '저장은 됨');
  assert.throws(() => mockListOverdueNotes(F8B_CONTRACT_ID), { code: 'NETWORK_ERROR' });
  assert.equal(mockListOverdueNotes(F8B_CONTRACT_ID).length, 2, '다음 읽기는 됨');
  failNextOverdueList();
  assert.throws(() => mockListOverdueNotes(F8D_CONTRACT_ID), { code: 'NETWORK_ERROR' });
});

test('answerLost: 답은 저장됐는데 응답을 잃고, 이어지는 내역 읽기 한 번도 끊김', () => {
  setMockOverdueScenario('answerLost');
  assert.equal(overdueScenarioOf('a2-lost', F8D_CONTRACT_ID), 'answerLost');
  assert.throws(() => mockAnswerOverdueNote(8101, 'ACK'), { code: 'NETWORK_ERROR' });
  assert.throws(() => mockListOverdueNotes(F8D_CONTRACT_ID), { code: 'NETWORK_ERROR' });
  assert.equal(mockListOverdueNotes(F8D_CONTRACT_ID)[0].answer, 'ACK');
  assert.throws(() => mockAnswerOverdueNote(8101, 'ACK'), { code: 'ALREADY_ANSWERED' });
});

test('묶음에 없는 약속(1052)도 보낸 알림을 내역에서 찾고 답할 수 있다. 다른 약속은 빈 목록 그대로', () => {
  const list = repayStoryList(F6B_LATE_CONTRACT_ID);
  assert.ok(list);
  const note = mockCreateOverdueNote(F6B_LATE_CONTRACT_ID, 'BORROWER', list, body);
  assert.deepEqual(mockListOverdueNotes(F6B_LATE_CONTRACT_ID).map((item) => item.noteId), [note.noteId]);
  assert.equal(mockAnswerOverdueNote(note.noteId, 'ACK').noteId, note.noteId);
  assert.equal(mockOverdueNotes(F6B_LATE_CONTRACT_ID)[0].answer, 'ACK');
  assert.deepEqual(mockOverdueNotes(5001), []);
  assert.deepEqual(mockOverdueNotes(42), []);
});

test('resent(8102 가 오후 8:30)에서 새로 보낸 알림이 최신이고 앞 두 알림도 남는다', () => {
  setMockOverdueScenario('resent');
  const list = overdueStoryList(F8B_CONTRACT_ID, flags);
  assert.ok(list);
  const first = mockCreateOverdueNote(F8B_CONTRACT_ID, 'BORROWER', list, body);
  assert.equal(latestNote(mockOverdueNotes(F8D_CONTRACT_ID))?.noteId, first.noteId);
  const second = mockCreateOverdueNote(F8B_CONTRACT_ID, 'BORROWER', list, body);
  assert.equal(latestNote(mockOverdueNotes(F8D_CONTRACT_ID))?.noteId, second.noteId);
  assert.deepEqual(mockOverdueNotes(F8D_CONTRACT_ID).map((item) => item.noteId), [8101, 8102, first.noteId, second.noteId]);
});
