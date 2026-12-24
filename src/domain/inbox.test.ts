// 알림함 글과 묶음 규칙(domain/inbox.ts), 주인 탁유진(16번)

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { InboxPage, Notice, UnreadCount } from '../types/index.ts';
import {
  allRead,
  bellCount,
  bellLabel,
  countAfterRead,
  canReadAll,
  firstTab,
  inboxBubble,
  inboxEmpty,
  inboxSections,
  keepTurnName,
  leftInbox,
  noticeKind,
  noticeLabel,
  noticesOf,
  noticeTime,
  readAllDone,
  unreadIn,
} from './inbox.ts';

const TODAY = '2027-03-02';

const notice = (more: Partial<Notice> = {}): Notice => ({
  notificationId: 1,
  tab: 'BORROW',
  category: 'REPAYMENT',
  type: 'DUE_ALERT',
  title: '2-2회차 갚는 날까지 3일 남았어요',
  body: '도윤님께 3만원, 3/5(금)',
  contractId: 42,
  link: null,
  read: false,
  createdAt: '2027-03-02T00:00:00Z',
  ...more,
});

const count = (lend: number, borrow: number): UnreadCount => ({
  total: lend + borrow,
  byTab: { LEND: { total: lend, todo: 0, repayment: lend, change: 0 }, BORROW: { total: borrow, todo: 0, repayment: borrow, change: 0 } },
});

test('시각: 오늘은 시각만, 올해는 날짜와 요일, 다른 해는 해까지. 한국 날짜로 본다', () => {
  assert.equal(noticeTime('2027-03-02T00:00:00Z', TODAY), '09:00');
  assert.equal(noticeTime('2027-02-28T11:05:42Z', TODAY), '2/28(일) 20:05');
  assert.equal(noticeTime('2026-12-17T10:20:00Z', TODAY), '2026.12.17(목) 19:20');
  // UTC 로는 3월 1일이지만 한국은 3월 2일
  assert.equal(noticeTime('2027-03-01T15:00:00Z', TODAY), '00:00');
});

test('휴대폰 시계가 늦어 만든 날이 내일이어도 오늘로, 잘못된 시각은 비우고 지난 알림으로', () => {
  assert.equal(noticeTime('2027-03-03T00:00:00Z', TODAY), '09:00');
  assert.equal(inboxSections([notice({ createdAt: '2027-03-03T00:00:00Z' })], TODAY)[0].key, 'today');
  const broken = notice({ createdAt: '?' });
  assert.equal(noticeTime('?', TODAY), '');
  assert.equal(inboxSections([broken], TODAY)[0].key, 'past');
  assert.ok(noticeLabel(broken, TODAY).startsWith('안 읽음, 상환, 2-2회차'));
});

test('묶음: 오늘과 지난 알림 순서, 빈 묶음은 뺀다. 자정이 지나면 오늘 알림이 지난 알림으로', () => {
  const today = notice();
  const past = notice({ notificationId: 2, createdAt: '2027-02-28T11:05:42Z' });
  assert.deepEqual(
    inboxSections([today, past], TODAY).map(({ title, items }) => [title, items.length]),
    [
      ['오늘 3월 2일(화)', 1],
      ['지난 알림', 1],
    ],
  );
  assert.deepEqual(inboxSections([today, past], '2027-03-03').map((section) => section.title), ['지난 알림']);
  assert.deepEqual(inboxSections([], TODAY), []);
});

test('여러 쪽을 이을 때 같은 알림은 한 번만, 빈 묶음은 지나간다', () => {
  const page = (ids: number[]): InboxPage => ({ groups: [{ date: '2027-02-28', items: ids.map((notificationId) => notice({ notificationId })) }, { date: '2027-02-27', items: [] }], nextCursor: null });
  assert.deepEqual(noticesOf([page([3, 2]), page([2, 1])]).map((item) => item.notificationId), [3, 2, 1]);
});

test('종류: 상환은 칸마다 색이 다르고, ASSISTANT_ 는 분류와 상관없이 도우미', () => {
  assert.equal(noticeKind(notice()), 'repay');
  assert.equal(noticeKind(notice({ tab: 'LEND' })), 'receive');
  assert.equal(noticeKind(notice({ category: 'CHANGE' })), 'change');
  assert.equal(noticeKind(notice({ category: 'TODO' })), 'todo');
  assert.equal(noticeKind(notice({ type: 'ASSISTANT_SHORTFALL' })), 'helper');
});

test('읽기 도구 글: 안 읽음, 종류, 시각, 제목, 설명을 한 줄로', () => {
  assert.equal(noticeLabel(notice(), TODAY), '안 읽음, 상환, 오늘 09시, 2-2회차 갚는 날까지 3일 남았어요, 도윤님께 3만원, 3/5(금)');
  assert.equal(
    noticeLabel(notice({ read: true, type: 'ASSISTANT_SHORTFALL', createdAt: '2027-02-28T11:05:42Z', title: '제목', body: '첫 줄\n둘째 줄' }), TODAY),
    '도우미, 2월 28일 20시 5분, 제목, 첫 줄 둘째 줄',
  );
  assert.equal(noticeLabel(notice({ read: true, createdAt: '2026-12-17T10:20:00Z', title: '제목', body: '' }), TODAY), '상환, 2026년 12월 17일 19시 20분, 제목');
});

test('설명이 null 이어도 읽는다. 회차 이름은 줄 끝에서 갈리지 않게 붙이고 글자는 그대로', () => {
  assert.equal(noticeLabel(notice({ body: null }), TODAY), '안 읽음, 상환, 오늘 09시, 2-2회차 갚는 날까지 3일 남았어요');
  assert.equal(keepTurnName('하린님이 2-1회차 7만원'), '하린님이 2\u2060-\u20601회차 7만원');
  assert.equal(keepTurnName('2-1-1회차').replace(/\u2060/g, ''), '2-1-1회차');
  assert.equal(keepTurnName('2-1-1회차').match(/\u2060/g)?.length, 4);
  assert.equal(keepTurnName('3/5(금) - 약속'), '3/5(금) - 약속');
});

test('처음 칸: 가장 최근 안 읽은 알림 → 가장 최근 알림 → 갚을 약속', () => {
  const lend = (more: Partial<Notice>) => notice({ tab: 'LEND', ...more });
  const older = '2027-01-01T00:00:00Z';
  assert.equal(firstTab({ LEND: [lend({ createdAt: older })], BORROW: [notice({ read: true })] }), 'LEND', '옛것이라도 안 읽은 칸');
  assert.equal(firstTab({ LEND: [lend({ createdAt: older })], BORROW: [notice()] }), 'BORROW');
  assert.equal(firstTab({ LEND: [lend({ read: true })], BORROW: [notice({ read: true, createdAt: older })] }), 'LEND');
  assert.equal(firstTab({ LEND: [], BORROW: [] }), 'BORROW');
});

test('처음 칸: 안 읽은 알림이 다음 쪽에만 있으면 칸별 안 읽은 수로 고른다', () => {
  const lists = { LEND: [notice({ tab: 'LEND', read: true, createdAt: '2027-01-01T00:00:00Z' })], BORROW: [notice({ read: true })] };
  assert.equal(allRead(lists), true);
  assert.equal(firstTab(lists, count(1, 0)), 'LEND', '더 최근 알림은 갚을 약속이지만 모두 읽음');
  assert.equal(firstTab(lists, count(0, 1)), 'BORROW');
  assert.equal(firstTab(lists, count(1, 1)), 'BORROW', '어느 쪽이 더 최근인지 모름');
  assert.equal(firstTab(lists, count(0, 0)), 'BORROW');
  assert.equal(firstTab({ ...lists, BORROW: [notice()] }, count(5, 1)), 'BORROW', '읽어 둔 안 읽은 알림이 먼저');
  assert.equal(allRead({ ...lists, BORROW: [notice()] }), false);
});

test('말풍선: 두 칸을 합친 수와 가장 최근 안 읽은 알림 제목. 다른 칸에만 있으면 칸 이름을 말한다', () => {
  const lists = { LEND: [], BORROW: [notice({ notificationId: 2, title: '옛 알림', createdAt: '2027-01-01T00:00:00Z' }), notice()] };
  const base = { name: '이하린', lists, count: count(0, 2), more: false };
  assert.deepEqual(inboxBubble({ ...base, tab: 'BORROW' }), { lead: '하린님, 새 알림 2개', title: '2-2회차 갚는 날까지 3일 남았어요', unread: true });
  assert.equal(inboxBubble({ ...base, tab: 'LEND' }).lead, '하린님, 갚을 약속에 새 알림 2개');
  assert.equal(inboxBubble({ ...base, tab: 'BORROW', name: null }).lead, '새 알림 2개', '이름을 못 읽음');
});

test('말풍선: 수를 못 읽었거나 안 읽은 알림이 다음 쪽에 있을 때', () => {
  const read = { LEND: [], BORROW: [notice({ read: true })] };
  const base = { name: '이하린', tab: 'BORROW', count: null, lists: read, more: false } as const;
  const allReadBubble = { lead: '하린님, 새 알림이 없어요', title: '알림을 모두\n읽었어요', unread: false };
  for (const more of [false, true]) assert.equal(inboxBubble({ ...base, more, lists: { LEND: [], BORROW: [notice()] } }).lead, '하린님, 새 알림이 있어요');
  assert.equal(inboxBubble({ ...base, more: true, count: count(0, 1) }).title, '안 읽은 알림이\n있어요');
  assert.deepEqual(inboxBubble(base), allReadBubble);
  assert.deepEqual(inboxBubble({ ...base, more: true }), { lead: '하린님, 반가워요', title: '알림은 여기에\n모여요', unread: false }, '다음 쪽을 몰라 모두 읽었다고 하지 않는다');
  assert.deepEqual(inboxBubble({ ...base, more: true, count: count(0, 0) }), allReadBubble, '수를 읽었으면 다음 쪽이 있어도 안다');
});

test('「모두 읽음」을 누를 수 있는지: 목록에 안 읽은 것이 있거나, 다음 쪽에 있거나 있을 수 있을 때', () => {
  const read = [notice({ read: true })];
  assert.equal(canReadAll([notice()], false, null), true);
  assert.equal(canReadAll([notice()], false, 0), true);
  assert.equal(canReadAll(read, false, null), false);
  assert.equal(canReadAll(read, false, 3), false, '다음 쪽이 없으면 목록이 전부');
  assert.equal(canReadAll(read, true, null), true, '다음 쪽을 모름');
  assert.equal(canReadAll(read, true, 2), true);
  assert.equal(canReadAll(read, true, 0), false);
});

test('말풍선: 알림이 하나도 없으면 칸마다 피그마 b3, b1', () => {
  const none = { name: '이하린', count: count(0, 0), lists: { LEND: [], BORROW: [] }, more: false };
  assert.deepEqual(inboxBubble({ ...none, tab: 'BORROW' }), { lead: '하린님, 반가워요', title: '알림은 여기에\n모여요', unread: false });
  assert.equal(inboxBubble({ ...none, tab: 'LEND' }).lead, '하린님, 새 알림이 없어요');
});

test('빈 상태 글', () => {
  assert.equal(inboxEmpty('LEND', 'ALL', true).title, '받을 약속 알림이 없어요');
  assert.equal(inboxEmpty('LEND', 'ALL', false).title, '아직 받을 약속 알림이 없어요');
  assert.equal(inboxEmpty('BORROW', 'ALL', false).title, '아직 알림이 없어요');
  assert.equal(inboxEmpty('BORROW', 'ALL', true).title, '갚을 약속 알림이 없어요');
  for (const [category, title] of [['TODO', '할 일 알림이 없어요'], ['REPAYMENT', '상환 알림이 없어요'], ['CHANGE', '변경 알림이 없어요']] as const) {
    assert.deepEqual([inboxEmpty('BORROW', category, true).title, inboxEmpty('BORROW', category, true).showAll], [title, true]);
  }
});

test('모두 읽음 토스트와 안 읽은 수', () => {
  assert.deepEqual((['ALL', 'TODO', 'REPAYMENT', 'CHANGE'] as const).map(readAllDone), ['상환, 변경 알림을 읽었어요', '할 일 알림을 읽었어요', '상환 알림을 읽었어요', '변경 알림을 읽었어요']);
  const before: UnreadCount = { total: 5, byTab: { LEND: { total: 1, todo: 1, repayment: 0, change: 0 }, BORROW: { total: 4, todo: 1, repayment: 2, change: 1 } } };
  assert.equal(unreadIn(before, 'BORROW', 'REPAYMENT'), 2);
  assert.equal(unreadIn(undefined, 'BORROW', 'ALL'), null);
  assert.deepEqual(countAfterRead(before, { tab: 'BORROW', category: 'ALL' }), { total: 1, byTab: { ...before.byTab, BORROW: { total: 0, todo: 0, repayment: 0, change: 0 } } });
  assert.deepEqual(countAfterRead(before, { tab: 'BORROW', category: 'REPAYMENT' }).byTab.BORROW, { total: 2, todo: 1, repayment: 0, change: 1 });
  const one = countAfterRead(before, { tab: 'BORROW', category: 'REPAYMENT' }, 1);
  assert.deepEqual([one.total, one.byTab.BORROW.repayment, one.byTab.LEND.total], [4, 1, 1]);
  assert.equal(countAfterRead(before, { tab: 'LEND', category: 'CHANGE' }, 1).total, 5, '0 아래로 내려가지 않는다');
  assert.deepEqual(
    countAfterRead(before, { tab: 'BORROW', category: 'BENEFIT' as 'TODO' }, 1),
    { total: 4, byTab: { ...before.byTab, BORROW: { total: 3, todo: 1, repayment: 2, change: 1 } } },
    '앱이 모르는 분류',
  );
});

test('홈 종 이름과 숫자, 다른 탭으로 옮겼는지', () => {
  assert.equal(bellLabel(2), '알림함, 안 읽은 알림 2개');
  assert.equal(bellLabel(0), '알림함');
  assert.equal(bellLabel(undefined), '알림함');
  assert.equal(bellLabel(120), '알림함, 안 읽은 알림 120개', '읽기 도구는 정확한 수');
  assert.deepEqual([undefined, 0, 1, 99, 100, 1200].map(bellCount), [null, null, '1', '99', '99+', '99+']);
  for (const odd of [-1, 0.5, NaN]) assert.deepEqual([bellCount(odd), bellLabel(odd)], [null, '알림함'], `이상한 수 ${odd}`);
  assert.equal(leftInbox(['(tabs)', 'inbox']), false);
  assert.equal(leftInbox(['(tabs)', 'home']), true);
  assert.equal(leftInbox(['(tabs)', 'helper']), true);
  assert.equal(leftInbox(['contract', '[id]']), false, '알림에서 연 약속');
});
