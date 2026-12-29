// 알림함 목업(API-NTF-01~04), 주인 탁유진(16번)

import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';

import type { InboxCategory, Notice } from '../../../types/index.ts';
import { noticesOf } from '../../../domain/inbox.ts';
import { closedStoryInstallments } from './closedStory.ts';
import { baseInstallmentList } from './contract.ts';
import { mockInbox, mockInboxToday, mockPastTransfer, mockReadAll, mockReadNotice, mockUnreadCount, resetInboxMock } from './inbox.ts';

afterEach(resetInboxMock);

const listed = (flags = {}, category?: InboxCategory) => noticesOf([mockInbox({ category }, flags)]);
const HARIN = { inboxBorrower: true };
const code = (value: string) => (error: unknown) => (error as { code?: string }).code === value;

test('박도윤: 받을 약속, 갚을 약속, 내 계정이 한 목록. 안 읽은 것은 PIN 잠김과 들어온 돈 하나씩', () => {
  const sides = listed().map((notice) => notice.tab);
  assert.deepEqual([sides.filter((tab) => tab === 'LEND').length, sides.filter((tab) => tab === 'BORROW').length, sides.filter((tab) => tab === null).length], [5, 3, 2]);
  const count = mockUnreadCount();
  assert.deepEqual([count.total, count.byTab.LEND.repayment, count.byTab.LEND.total, count.byTab.BORROW.total], [2, 1, 1, 0], '내 계정 알림은 total 에만');
});

test('내 계정 알림: 전체 목록에만 있고 분류를 고르면 없다. 전체를 읽으면 같이 읽음', () => {
  assert.deepEqual(
    listed().flatMap(({ tab, category, type, contractId, link }) => (tab === null ? [{ category, type, contractId, link }] : [])),
    [
      { category: null, type: 'PIN_LOCKED', contractId: null, link: { screen: 'PIN_RESET', params: {} } },
      { category: null, type: 'SESSION_REPLACED', contractId: null, link: { screen: 'PASSWORD_CHANGE', params: {} } },
    ],
  );
  const chips = (['TODO', 'REPAYMENT', 'CHANGE'] as const).map((category) => listed({}, category));
  assert.deepEqual(chips.map((notices) => notices.length), [2, 5, 1]);
  assert.ok(chips.flat().every((notice) => notice.tab !== null));
  assert.deepEqual(mockReadAll({ category: 'REPAYMENT' }), { updated: 1 });
  assert.equal(mockUnreadCount().total, 1);
  assert.deepEqual(mockReadAll({ category: 'ALL' }), { updated: 1 });
  assert.equal(mockUnreadCount().total, 0);
});

test('명세 모양: 도우미 알림은 갚을 약속, 상환이고 약속 번호 없이 ASSISTANT. 연체 알림에는 회차, 날짜, 금액이 없다', () => {
  const helpers = listed(HARIN).filter((notice) => notice.type.startsWith('ASSISTANT_'));
  assert.deepEqual(helpers.map((notice) => notice.type), ['ASSISTANT_QUESTION', 'ASSISTANT_SHORTFALL']);
  for (const helper of helpers) assert.deepEqual([helper.tab, helper.category, helper.contractId, helper.link], ['BORROW', 'REPAYMENT', null, { screen: 'ASSISTANT', params: {} }]);
  assert.deepEqual([helpers[0].title, helpers[0].body], ['물어볼 게 생겼어요', '도우미에서 답해 주세요.'], '도우미의 물음(F-NTF-08-7)');
  const overdue = listed().find((notice) => notice.type === 'OVERDUE');
  assert.doesNotMatch(`${overdue?.title} ${overdue?.body}`, /\d/);
});

test('알림 글은 온 때 그대로: 지금 상태를 적은 문장이 없다(F-NTF-06)', () => {
  for (const { title, body } of [...listed(), ...listed(HARIN)]) assert.doesNotMatch(`${title}\n${body}`, /약속이에요|지금은|\d에 (수락|거절)했어요/);
});

test('이하린 스위치: 갚을 약속 일곱과 내 계정 하나, 안 읽은 상환 알림 둘, 오늘은 3월 2일', () => {
  assert.deepEqual(listed(HARIN).map((notice) => notice.tab).sort(), ['BORROW', 'BORROW', 'BORROW', 'BORROW', 'BORROW', 'BORROW', 'BORROW', null]);
  assert.equal(mockUnreadCount(HARIN).total, 2);
  assert.equal(mockUnreadCount(HARIN).byTab.BORROW.repayment, 2);
  assert.equal(mockInboxToday(HARIN), '2027-03-02');
  assert.equal(mockInboxToday({}), '2027-03-01');
});

test('목록은 새것부터, 한국 날짜로 묶고 빈 묶음이 없다', () => {
  for (const flags of [{}, HARIN]) {
    const page = mockInbox({}, flags);
    const times = noticesOf([page]).map((notice) => Date.parse(notice.createdAt));
    assert.deepEqual(times, [...times].sort((a, b) => b - a));
    assert.ok(page.groups.every((group) => group.items.length > 0));
    assert.equal(new Set(page.groups.map((group) => group.date)).size, page.groups.length);
  }
  // 한국 3/1 09:12, 2/28 20:05
  assert.deepEqual(mockInbox({}).groups.slice(0, 2).map((group) => group.date), ['2027-03-01', '2027-02-28']);
});

test('다음 페이지: 겹치거나 빠지지 않고 마지막은 null', () => {
  const got: Notice[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < 10; page += 1) {
    const next = mockInbox({ cursor, size: 3 });
    got.push(...noticesOf([next]));
    if (next.nextCursor === null) break;
    cursor = next.nextCursor;
  }
  assert.deepEqual(got.map((notice) => notice.notificationId), [9402, 9105, 9104, 9401, 9103, 9102, 9203, 9202, 9201, 9101]);
});

test('하나 읽음과 모두 읽음은 고른 칩만 바꾼다. 없는 알림은 404', () => {
  const flags = HARIN;
  mockReadNotice(9306, flags);
  mockReadNotice(9306, flags);
  assert.equal(mockUnreadCount(flags).total, 1);
  assert.deepEqual(mockReadAll({ category: 'CHANGE' }, flags), { updated: 0 });
  assert.equal(mockUnreadCount(flags).total, 1);
  assert.deepEqual(mockReadAll({ category: 'REPAYMENT' }, flags), { updated: 1 });
  assert.equal(mockUnreadCount(flags).total, 0);
  assert.throws(() => mockReadNotice(1, flags), code('NOTIFICATION_NOT_FOUND'));
});

test('예외 스위치', () => {
  assert.deepEqual(mockInbox({}, { inboxEmpty: true }), { groups: [], nextCursor: null });
  assert.equal(mockUnreadCount({ inboxEmpty: true }).total, 0);
  assert.throws(() => mockInbox({}, { inboxReadFail: true }), code('UPSTREAM_UNAVAILABLE'));
  assert.throws(() => mockUnreadCount({ inboxReadFail: true }), code('UPSTREAM_UNAVAILABLE'));
  assert.throws(() => mockReadAll({ category: 'ALL' }, { inboxReadAllFail: true }), code('UPSTREAM_UNAVAILABLE'));
  assert.equal(mockUnreadCount().total, 2, '못 한 모두 읽음은 아무것도 바꾸지 않는다');
});

test('마지막 회차를 갚은 알림은 REPAID 가 아니라 FULLY_PAID 이고, 송금이 아니라 약속을 가리킨다(RT-16)', () => {
  const last = noticesOf([mockInbox({})]).filter((notice) => notice.contractId === 1303 && notice.category === 'REPAYMENT' && notice.type !== 'DUE_ALERT');
  assert.deepEqual(last.map(({ type, link }) => ({ type, link })), [{ type: 'FULLY_PAID', link: { screen: 'CONTRACT_DETAIL', params: { contractId: 1303 } } }]);
});

test('갚은 알림의 송금은 그 약속의 회차 목업과 같은 회차, 금액', () => {
  const [harin, yuna] = [mockPastTransfer(7158), mockPastTransfer(7214)];
  const turn = baseInstallmentList.installments.find((item) => item.installmentId === harin?.installmentId);
  assert.deepEqual([turn?.label, turn?.amount, turn?.paidAt], ['2-1', harin?.amount, harin?.depositedAt]);
  const yunaTurn = closedStoryInstallments(1303)?.installments.find((item) => item.installmentId === yuna?.installmentId);
  assert.deepEqual([yunaTurn?.amount, yunaTurn?.paidAt], [yuna?.amount, yuna?.depositedAt]);
  assert.equal(mockPastTransfer(7300), null);
});
