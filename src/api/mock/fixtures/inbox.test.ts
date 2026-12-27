// 알림함 목업(API-NTF-01~04), 주인 탁유진(16번)

import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';

import type { InboxTab, Notice } from '../../../types/index.ts';
import { noticesOf } from '../../../domain/inbox.ts';
import { closedStoryInstallments } from './closedStory.ts';
import { baseInstallmentList } from './contract.ts';
import { mockInbox, mockInboxToday, mockPastTransfer, mockReadAll, mockReadNotice, mockUnreadCount, resetInboxMock } from './inbox.ts';

afterEach(resetInboxMock);

const titles = (tab: InboxTab, flags = {}) => noticesOf([mockInbox({ tab }, flags)]).map((notice) => notice.title);
const code = (value: string) => (error: unknown) => (error as { code?: string }).code === value;

test('박도윤: 받을 약속에 안 읽은 알림 하나, 갚을 약속은 모두 읽은 유나님 약속', () => {
  assert.equal(titles('LEND').length, 5);
  assert.deepEqual(titles('BORROW'), ['유나님께 5만원을 다 갚았어요', '갚는 날까지 3일 남았어요', '유나님과 약속을 맺었어요']);
  const count = mockUnreadCount();
  assert.deepEqual([count.total, count.byTab.LEND.repayment, count.byTab.BORROW.total], [1, 1, 0]);
});

test('이하린 스위치: 갚을 약속만 있고 안 읽은 상환 알림 둘, 오늘은 3월 2일', () => {
  const flags = { inboxBorrower: true };
  assert.equal(titles('BORROW', flags).length, 6);
  assert.deepEqual(titles('LEND', flags), []);
  assert.equal(mockUnreadCount(flags).byTab.BORROW.repayment, 2);
  assert.equal(mockInboxToday(flags), '2027-03-02');
  assert.equal(mockInboxToday({}), '2027-03-01');
});

test('목록은 새것부터, 한국 날짜로 묶고 빈 묶음이 없다', () => {
  for (const [tab, flags] of [['LEND', {}], ['BORROW', {}], ['BORROW', { inboxBorrower: true }]] as const) {
    const page = mockInbox({ tab }, flags);
    const times = noticesOf([page]).map((notice) => Date.parse(notice.createdAt));
    assert.deepEqual(times, [...times].sort((a, b) => b - a));
    assert.ok(page.groups.every((group) => group.items.length > 0));
    assert.equal(new Set(page.groups.map((group) => group.date)).size, page.groups.length);
  }
  // 한국 1/31 14:07, 2/28 20:05
  assert.equal(mockInbox({ tab: 'LEND' }).groups[0].date, '2027-02-28');
});

test('다음 쪽: 겹치거나 빠지지 않고 마지막은 null', () => {
  const got: Notice[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < 10; page += 1) {
    const next = mockInbox({ tab: 'LEND', cursor, size: 2 });
    got.push(...noticesOf([next]));
    if (next.nextCursor === null) break;
    cursor = next.nextCursor;
  }
  assert.deepEqual(got.map((notice) => notice.notificationId), [9105, 9104, 9103, 9102, 9101]);
});

test('하나 읽음과 모두 읽음은 고른 칸과 칩만 바꾼다. 없는 알림은 404', () => {
  const flags = { inboxBorrower: true };
  mockReadNotice(9306, flags);
  mockReadNotice(9306, flags);
  assert.equal(mockUnreadCount(flags).total, 1);
  assert.deepEqual(mockReadAll({ tab: 'BORROW', category: 'CHANGE' }, flags), { updated: 0 });
  assert.deepEqual(mockReadAll({ tab: 'LEND', category: 'ALL' }, flags), { updated: 0 });
  assert.equal(mockUnreadCount(flags).total, 1);
  assert.deepEqual(mockReadAll({ tab: 'BORROW', category: 'REPAYMENT' }, flags), { updated: 1 });
  assert.equal(mockUnreadCount(flags).total, 0);
  assert.throws(() => mockReadNotice(1, flags), code('NOTIFICATION_NOT_FOUND'));
});

test('예외 스위치', () => {
  assert.deepEqual(mockInbox({ tab: 'LEND' }, { inboxEmpty: true }), { groups: [], nextCursor: null });
  assert.equal(mockUnreadCount({ inboxEmpty: true }).total, 0);
  assert.throws(() => mockInbox({ tab: 'LEND' }, { inboxReadFail: true }), code('UPSTREAM_UNAVAILABLE'));
  assert.throws(() => mockUnreadCount({ inboxReadFail: true }), code('UPSTREAM_UNAVAILABLE'));
  assert.throws(() => mockReadAll({ tab: 'LEND', category: 'ALL' }, { inboxReadAllFail: true }), code('UPSTREAM_UNAVAILABLE'));
  assert.equal(mockUnreadCount().total, 1, '못 한 모두 읽음은 아무것도 바꾸지 않는다');
});

test('갚은 알림의 송금은 그 약속의 회차 목업과 같은 회차, 금액', () => {
  const [harin, yuna] = [mockPastTransfer(7158), mockPastTransfer(7214)];
  const turn = baseInstallmentList.installments.find((item) => item.installmentId === harin?.installmentId);
  assert.deepEqual([turn?.label, turn?.amount, turn?.paidAt], ['2-1', harin?.amount, harin?.depositedAt]);
  const yunaTurn = closedStoryInstallments(1303)?.installments.find((item) => item.installmentId === yuna?.installmentId);
  assert.deepEqual([yunaTurn?.amount, yunaTurn?.paidAt], [yuna?.amount, yuna?.depositedAt]);
  assert.equal(mockPastTransfer(7300), null);
});
