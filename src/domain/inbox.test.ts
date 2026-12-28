// 알림함 글과 묶음 규칙(domain/inbox.ts), 주인 탁유진(16번)

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { InboxPage, Notice, UnreadCount } from '../types/index.ts';
import {
  accountNotice,
  bellCount,
  bellLabel,
  canReadAll,
  countAfterRead,
  countAfterReadAll,
  inboxBubble,
  inboxEmpty,
  inboxSections,
  keepTurnName,
  leftInbox,
  noticeCategory,
  noticeLabel,
  noticeSide,
  noticesOf,
  noticeTime,
  readAllDone,
  SIDE_LABEL,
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

/** 내 계정 알림. tab 과 category 가 null */
const account = (type: string, more: Partial<Notice> = {}) => notice({ tab: null, category: null, type, contractId: null, title: '제목', body: null, ...more });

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
  assert.ok(noticeLabel(broken, TODAY).startsWith('안 읽음, 갚을 약속, 상환, 2-2회차'));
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

test('여러 페이지를 이을 때 같은 알림은 한 번만, 빈 묶음은 지나간다', () => {
  const page = (ids: number[]): InboxPage => ({ groups: [{ date: '2027-02-28', items: ids.map((notificationId) => notice({ notificationId })) }, { date: '2027-02-27', items: [] }], nextCursor: null });
  assert.deepEqual(noticesOf([page([3, 2]), page([2, 1])]).map((item) => item.notificationId), [3, 2, 1]);
});

test('내 계정 알림: 아는 종류는 둘, 쪽이 없으면 내 계정', () => {
  assert.deepEqual(['PIN_LOCKED', 'SESSION_REPLACED', 'PIN_CHANGED', 'constructor'].map((type) => accountNotice({ type })), ['pin', 'session', null, null]);
  assert.equal(noticeSide(account('PIN_LOCKED')), 'account');
  assert.equal(noticeSide(account('NEW_KIND')), 'account', '앱이 모르는 새 계정 알림');
});

test('서버가 tab 과 category 칸을 아예 빼고 보내도 내 계정 알림이고, 읽으면 전체 수에서만 뺀다', () => {
  const { tab: _tab, category: _category, ...rest } = account('PIN_LOCKED');
  const bare = rest as Notice;
  assert.equal(noticeLabel(bare, TODAY), '안 읽음, 내 계정, 오늘 09시, 제목');
  assert.deepEqual(countAfterRead({ ...count(1, 0), total: 2 }, bare), count(1, 0));
  const { category: _none, ...known } = notice();
  const some = count(0, 2);
  assert.deepEqual(countAfterRead({ total: 3, byTab: { ...some.byTab, BORROW: { ...some.byTab.BORROW, total: 3 } } }, known as Notice), some, '분류 칸만 없으면 그 쪽 전체에서만');
});

test('어느 쪽인지와 분류: 받을 약속, 갚을 약속, 내 계정. ASSISTANT_ 는 분류와 상관없이 도우미', () => {
  const words = (item: Notice) => [SIDE_LABEL[noticeSide(item)], noticeCategory(item)];
  assert.deepEqual(words(notice()), ['갚을 약속', '상환']);
  assert.deepEqual(words(notice({ tab: 'LEND' })), ['받을 약속', '상환']);
  assert.deepEqual(words(notice({ category: 'CHANGE' })), ['갚을 약속', '변경']);
  assert.deepEqual(words(notice({ tab: 'LEND', category: 'TODO' })), ['받을 약속', '할 일']);
  for (const category of ['REPAYMENT', 'TODO'] as const) assert.deepEqual(words(notice({ type: 'ASSISTANT_SHORTFALL', category })), ['갚을 약속', '도우미']);
  assert.deepEqual(words(account('SESSION_REPLACED')), ['내 계정', '']);
  assert.deepEqual(words(notice({ category: 'BENEFIT' as 'TODO' })), ['갚을 약속', ''], '모르는 분류는 말하지 않는다');
  assert.deepEqual(words(notice({ category: null })), ['갚을 약속', '']);
});

test('읽기 도구 글: 안 읽음, 어느 쪽, 분류, 시각, 제목, 설명을 한 줄로', () => {
  assert.equal(noticeLabel(notice(), TODAY), '안 읽음, 갚을 약속, 상환, 오늘 09시, 2-2회차 갚는 날까지 3일 남았어요, 도윤님께 3만원, 3/5(금)');
  assert.equal(
    noticeLabel(notice({ read: true, type: 'ASSISTANT_SHORTFALL', createdAt: '2027-02-28T11:05:42Z', title: '제목', body: '첫 줄\n둘째 줄' }), TODAY),
    '갚을 약속, 도우미, 2월 28일 20시 5분, 제목, 첫 줄 둘째 줄',
  );
  assert.equal(noticeLabel(notice({ tab: 'LEND', read: true, createdAt: '2026-12-17T10:20:00Z', title: '제목', body: '' }), TODAY), '받을 약속, 상환, 2026년 12월 17일 19시 20분, 제목');
  assert.equal(noticeLabel(account('PIN_LOCKED', { body: '설명' }), TODAY), '안 읽음, 내 계정, 오늘 09시, 제목, 설명');
});

test('설명이 null 이어도 읽는다. 회차 이름은 줄 끝에서 갈리지 않게 붙이고 글자는 그대로', () => {
  assert.equal(noticeLabel(notice({ body: null }), TODAY), '안 읽음, 갚을 약속, 상환, 오늘 09시, 2-2회차 갚는 날까지 3일 남았어요');
  assert.equal(keepTurnName('하린님이 2-1회차 7만원'), '하린님이 2\u2060-\u20601회차 7만원');
  assert.equal(keepTurnName('2-1-1회차').replace(/\u2060/g, ''), '2-1-1회차');
  assert.equal(keepTurnName('2-1-1회차').match(/\u2060/g)?.length, 4);
  assert.equal(keepTurnName('3/5(금) - 약속'), '3/5(금) - 약속');
});

test('말풍선: 안 읽은 수와 가장 최근 안 읽은 알림 제목. 어느 쪽인지는 말하지 않는다', () => {
  const notices = [notice({ tab: 'LEND', read: true, title: '읽은 알림' }), notice(), notice({ notificationId: 2, title: '옛 알림', createdAt: '2027-01-01T00:00:00Z' })];
  const base = { name: '이하린', notices, count: count(1, 1), more: false };
  assert.deepEqual(inboxBubble(base), { lead: '하린님, 새 알림 2개', title: '2-2회차 갚는 날까지 3일 남았어요', unread: true });
  assert.equal(inboxBubble({ ...base, name: null }).lead, '새 알림 2개', '이름을 못 읽음');
  assert.equal(inboxBubble({ ...base, count: { ...count(0, 0), total: 1 } }).lead, '하린님, 새 알림 1개', '내 계정 알림은 total 에만 있다');
});

test('말풍선: 수를 못 읽었거나 안 읽은 알림이 아직 못 본 곳에 있을 때', () => {
  const base = { name: '이하린', count: null, notices: [notice({ read: true })], more: false };
  const allReadBubble = { lead: '하린님, 새 알림이 없어요', title: '알림을 모두\n읽었어요', unread: false };
  for (const more of [false, true]) assert.equal(inboxBubble({ ...base, more, notices: [notice()] }).lead, '하린님, 새 알림이 있어요');
  assert.equal(inboxBubble({ ...base, notices: [notice()], count: count(0, 0) }).lead, '하린님, 새 알림이 있어요', '수는 0 인데 목록에는 안 읽은 알림이 있다');
  assert.equal(inboxBubble({ ...base, more: true, count: count(0, 1) }).title, '안 읽은 알림이\n있어요');
  assert.deepEqual(inboxBubble(base), allReadBubble);
  assert.deepEqual(inboxBubble({ ...base, more: true }), { lead: '하린님, 반가워요', title: '알림은 여기에\n모여요', unread: false }, '못 본 알림이 있을 수 있어 모두 읽었다고 하지 않는다');
  assert.deepEqual(inboxBubble({ ...base, more: true, count: count(0, 0) }), allReadBubble, '수를 읽었으면 다음 페이지가 있어도 안다');
});

test('「모두 읽음」을 누를 수 있는지: 목록에 안 읽은 것이 있거나, 다음 페이지에 있거나 있을 수 있을 때', () => {
  const read = [notice({ read: true })];
  assert.equal(canReadAll([notice()], false, null), true);
  assert.equal(canReadAll([notice()], false, 0), true);
  assert.equal(canReadAll(read, false, null), false);
  assert.equal(canReadAll(read, false, 3), false, '다음 페이지가 없으면 목록이 전부');
  assert.equal(canReadAll(read, true, null), true, '다음 페이지를 모름');
  assert.equal(canReadAll(read, true, 2), true);
  assert.equal(canReadAll(read, true, 0), false);
});

test('말풍선과 빈 타일: 알림이 하나도 없으면 피그마 b3, 고른 칩만 비면 「전체 보기」', () => {
  assert.deepEqual(inboxBubble({ name: '이하린', count: count(0, 0), notices: [], more: false }), { lead: '하린님, 반가워요', title: '알림은 여기에\n모여요', unread: false });
  assert.deepEqual(inboxEmpty('ALL'), { title: '아직 알림이 없어요', body: '약속을 맺으면 할 일과 갚을 날을\n여기서 알려 드려요', showAll: false });
  assert.deepEqual(inboxEmpty('REPAYMENT'), { title: '상환 알림이 없어요', body: '돈을 갚거나 받으면 여기에 보여요', showAll: true }, '갚는 쪽과 받는 쪽을 다 말한다');
  for (const [category, title] of [['TODO', '할 일 알림이 없어요'], ['CHANGE', '변경 알림이 없어요']] as const) assert.deepEqual([inboxEmpty(category).title, inboxEmpty(category).showAll], [title, true]);
});

test('모두 읽음 토스트와 안 읽은 수', () => {
  assert.deepEqual((['ALL', 'TODO', 'REPAYMENT', 'CHANGE'] as const).map(readAllDone), ['알림을 모두 읽었어요', '할 일 알림을 읽었어요', '상환 알림을 읽었어요', '변경 알림을 읽었어요']);
  // 내 계정 알림 하나는 total 에만 있다
  const before: UnreadCount = { total: 6, byTab: { LEND: { total: 1, todo: 1, repayment: 0, change: 0 }, BORROW: { total: 4, todo: 1, repayment: 2, change: 1 } } };
  const none = { total: 0, todo: 0, repayment: 0, change: 0 };
  assert.deepEqual((['ALL', 'TODO', 'REPAYMENT'] as const).map((category) => unreadIn(before, category)), [6, 2, 2]);
  assert.deepEqual(countAfterReadAll(before, 'ALL'), { total: 0, byTab: { LEND: none, BORROW: none } }, '내 계정 알림까지');
  assert.deepEqual(countAfterReadAll(before, 'TODO'), { total: 4, byTab: { LEND: none, BORROW: { total: 3, todo: 0, repayment: 2, change: 1 } } }, '두 쪽의 그 분류만');
  const one = countAfterRead(before, { tab: 'BORROW', category: 'REPAYMENT' });
  assert.deepEqual([one.total, one.byTab.BORROW.repayment, one.byTab.LEND.total], [5, 1, 1]);
  assert.equal(countAfterRead(before, { tab: 'LEND', category: 'CHANGE' }).total, 6, '0 아래로 내려가지 않는다');
  for (const category of ['BENEFIT' as 'TODO', null]) {
    const more = { total: 7, byTab: { ...before.byTab, BORROW: { ...before.byTab.BORROW, total: 5 } } };
    assert.deepEqual(countAfterRead(more, { tab: 'BORROW', category }), before, '앱이 모르는 분류');
  }
  assert.deepEqual(countAfterRead(before, { tab: null, category: null }), { ...before, total: 5 }, '내 계정 알림은 전체 수에서만');
});

test('목록은 옛것이고 수는 새것이면, 다른 곳에서 이미 읽은 알림을 읽어도 다른 알림의 몫을 빼지 않는다', () => {
  const accountOnly = { tab: null, category: null };
  assert.deepEqual(countAfterRead({ ...count(1, 2), total: 4 }, accountOnly), count(1, 2), '내 계정 알림이 하나 남아 있으면 뺀다');
  assert.deepEqual(countAfterRead(count(1, 2), accountOnly), count(1, 2), '남은 셋은 모두 약속 알림');
  assert.deepEqual(countAfterRead(count(0, 0), accountOnly), count(0, 0));
  for (const category of ['BENEFIT' as 'TODO', null]) assert.deepEqual(countAfterRead(count(1, 2), { tab: 'BORROW', category }), count(1, 2), '모르는 분류: 남은 둘은 모두 상환');
  const withAccount = { ...count(1, 0), total: 2 };
  assert.deepEqual(countAfterRead(withAccount, { tab: 'BORROW', category: 'REPAYMENT' }), withAccount, '약속 알림도 내 계정 몫을 빼지 않는다');
  assert.deepEqual(countAfterReadAll(withAccount, 'TODO'), withAccount, '칩만 모두 읽음');
  assert.equal(countAfterReadAll(withAccount, 'REPAYMENT').total, 1, '내 계정 몫은 남는다');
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
