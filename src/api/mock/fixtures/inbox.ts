// 알림함(notification) 목업 데이터, 주인 탁유진(16번 F9a, F9b)
// 모양: API 명세 v0.6.71 API-NTF-01~04. 글과 약속은 피그마 12.20 F9b s1, s2(로그인한 박도윤)와 F9a s1(이하린, 「이하린 알림함」 스위치)을 옮기고,
// 날짜는 그 약속을 보이는 다른 목업(contract.ts, closedStory.ts, document.ts)의 값에 맞췄다(회차 나누기는 2/1 에 요청하고 수락, 체결은 2026-11-19).
// 글은 알림이 온 때 그대로다. 서버가 저장한 글을 나중에 바꾸지 않아 「끝난 약속이에요」 같은 지금 상태는 적지 않는다(F-NTF-06). 연체 알림은 연체가 생긴 사실만 적는다(F-NTF-03-2).
// 내 계정 알림(PIN 잠김, 다른 휴대폰 로그인)은 tab 과 category 가 null 이라 전체(ALL) 목록에만 있고, 안 읽은 수는 total 에만 든다.
// PIN 잠김 알림을 누르면 내 정보의 pinLocked 를 새로 읽는다. 잠긴 모습은 「PIN 잠김」 스위치(pinLocked)를 켜고 본다.
// 읽음은 앱을 다시 켜기 전까지 목업 안에 남는다. 처음으로는 resetInboxMock.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { kstDateOf } from '../../../domain/dates.ts';
import type { DevFlags } from '../../../store/devState.ts';
import type { InboxCategory, InboxPage, InboxTab, Notice, ReadAllRequest, ReadAllResponse, TransferStatus, UnreadCount } from '../../../types/index.ts';
import { apiError } from '../../client.ts';
import { CLOSED_YUNA_ID } from './closedStory.ts';
import { BORROWER_CONTRACT_ID, LENDER_CONTRACT_ID, MINJAE_CONTRACT_ID, MOCK_TODAY } from './contract.ts';

/** 예외 스위치 가운데 이 목업이 보는 것 */
type InboxFlags = Partial<Pick<DevFlags, 'inboxBorrower' | 'inboxEmpty' | 'inboxReadFail' | 'inboxReadAllFail'>>;

/** 피그마 F9a s1 의 오늘(3월 2일 화). 박도윤 쪽은 다른 화면과 같은 MOCK_TODAY */
const BORROWER_TODAY = '2027-03-02';

export const mockInboxToday = (flags: InboxFlags): string => (flags.inboxBorrower ? BORROWER_TODAY : MOCK_TODAY);

const HARIN_TRANSFER_ID = 7158;
const YUNA_TRANSFER_ID = 7214;

type Seed = Pick<Notice, 'notificationId' | 'category' | 'type' | 'title' | 'body' | 'createdAt'> & { contractId?: number; transferId?: number; link?: Notice['link']; unread?: boolean };

const noticesFrom = (tab: InboxTab | null, seeds: readonly Seed[]): Notice[] =>
  seeds.map(({ unread, transferId, contractId, link, ...seed }) => ({
    ...seed,
    tab,
    contractId: contractId ?? null,
    link: link ?? (transferId ? { screen: 'TRANSFER_RESULT', params: { transferId } } : contractId ? { screen: 'CONTRACT_DETAIL', params: { contractId } } : null),
    read: !unread,
  }));

/** 내 계정 알림의 link. 화면 이름은 API 명세 v0.6.73 에서 정해졌고, 앱은 type 으로 갈 곳을 정해 이 이름을 보지 않는다 */
const ACCOUNT_LINK = { pin: { screen: 'PIN_RESET', params: {} }, password: { screen: 'PASSWORD_CHANGE', params: {} } };

/** 다른 휴대폰 로그인 알림. 설명은 12-28 시안의 글 */
const otherPhone = (notificationId: number, createdAt: string): Seed => ({
  notificationId,
  category: null,
  type: 'SESSION_REPLACED',
  title: '다른 휴대폰에서 로그인했어요',
  body: '내가 아니면 비밀번호를 바꿔 주세요',
  link: ACCOUNT_LINK.password,
  createdAt,
});

const newestFirst = (a: Notice, b: Notice) => Date.parse(b.createdAt) - Date.parse(a.createdAt);

/** 박도윤(F9b): 받을 약속은 안 읽은 알림이 하나 있고(s1), 갚을 약속은 다 갚아 끝난 정유나 약속의 지난 알림(s2). 오늘 아침 PIN 잠김(안 읽음), 지난 다른 휴대폰 로그인 */
const DOYUN_NOTICES: readonly Notice[] = [
  ...noticesFrom(null, [
    {
      notificationId: 9402,
      category: null,
      type: 'PIN_LOCKED',
      title: '5회 오류로 PIN이 잠겼어요',
      body: '누르면 PIN을 다시 정할 수 있어요',
      link: ACCOUNT_LINK.pin,
      createdAt: '2027-03-01T00:12:00Z',
      unread: true,
    },
    otherPhone(9401, '2027-02-10T12:40:00Z'),
  ]),
  ...noticesFrom('LEND', [
    {
      notificationId: 9105,
      category: 'REPAYMENT',
      type: 'REPAID',
      title: '하린님이 2-1회차 7만원을 보냈어요',
      body: '영수증이 나왔어요',
      contractId: LENDER_CONTRACT_ID,
      createdAt: '2027-02-28T11:05:42Z',
      unread: true,
    },
    {
      notificationId: 9104,
      category: 'REPAYMENT',
      type: 'OVERDUE',
      title: '받을 돈의 상환일이 지났어요',
      body: '앱에서 약속을 확인해 주세요.',
      contractId: MINJAE_CONTRACT_ID,
      createdAt: '2027-02-18T00:00:00Z',
    },
    {
      notificationId: 9103,
      category: 'CHANGE',
      type: 'CHANGE_PROPOSED',
      title: '하린님이 2회차를 나눠 갚고 싶대요',
      body: '2-1회차 7만원 2/28, 2-2회차 3만원 3/5',
      contractId: LENDER_CONTRACT_ID,
      createdAt: '2027-02-01T00:00:00Z',
    },
    {
      notificationId: 9102,
      category: 'REPAYMENT',
      type: 'REPAID',
      title: '하린님이 1회차 10만원을 보냈어요',
      body: '영수증이 나왔어요',
      contractId: LENDER_CONTRACT_ID,
      createdAt: '2027-01-31T05:07:24Z',
    },
    {
      notificationId: 9101,
      category: 'TODO',
      type: 'CONCLUDED',
      title: '하린님과 약속을 맺었어요',
      body: '눌러서 약속 보기',
      contractId: LENDER_CONTRACT_ID,
      createdAt: '2026-11-19T09:40:00Z',
    },
  ]),
  ...noticesFrom('BORROW', [
    {
      notificationId: 9203,
      category: 'REPAYMENT',
      type: 'FULLY_PAID', // 마지막 회차는 REPAID 없이 이것만 오고(RT-16), 송금 번호가 없어 끝난 약속 주소로 간다(한 번에 갚은 약속이라 F9e)
      title: '유나님께 5만원을 다 갚았어요',
      body: '약속이 끝났어요. 영수증이 나왔어요',
      contractId: CLOSED_YUNA_ID,
      createdAt: '2026-12-17T10:20:00Z',
    },
    {
      notificationId: 9202,
      category: 'REPAYMENT',
      type: 'DUE_ALERT',
      title: '갚는 날까지 3일 남았어요',
      body: '유나님께 5만원, 12/17(목)',
      contractId: CLOSED_YUNA_ID,
      createdAt: '2026-12-14T00:00:00Z',
    },
    {
      notificationId: 9201,
      category: 'TODO',
      type: 'CONCLUDED',
      title: '유나님과 약속을 맺었어요',
      body: '눌러서 약속 보기',
      contractId: CLOSED_YUNA_ID,
      createdAt: '2026-12-03T05:00:00Z',
    },
  ]),
].sort(newestFirst);

/** 이하린(F9a s1): 갚을 약속만 있고 받을 약속은 없다. 지난 다른 휴대폰 로그인 하나 */
const HARIN_NOTICES: readonly Notice[] = [
  ...noticesFrom(null, [otherPhone(9403, '2027-02-14T01:30:00Z')]),
  ...noticesFrom('BORROW', [
    {
      notificationId: 9306,
      category: 'REPAYMENT',
      type: 'DUE_ALERT',
      title: '2-2회차 갚는 날까지 3일 남았어요',
      body: '도윤님께 3만원, 3/5(금)',
      contractId: BORROWER_CONTRACT_ID,
      createdAt: '2027-03-02T00:00:00Z',
      unread: true,
    },
    {
      notificationId: 9305,
      category: 'REPAYMENT',
      type: 'REPAID',
      title: '2-1회차 7만원을 다 갚았어요',
      body: '영수증이 나왔어요',
      contractId: BORROWER_CONTRACT_ID,
      transferId: HARIN_TRANSFER_ID,
      createdAt: '2027-02-28T11:05:42Z',
      unread: true,
    },
    {
      notificationId: 9308, // 모자람 알림을 보고 도우미에게 부탁한 뒤 온 물음(F-NTF-08-7, RT-18). 글은 기능명세 그대로
      category: 'REPAYMENT',
      type: 'ASSISTANT_QUESTION',
      title: '물어볼 게 생겼어요',
      body: '도우미에서 답해 주세요.',
      link: { screen: 'ASSISTANT', params: {} },
      createdAt: '2027-02-21T00:20:00Z',
    },
    {
      notificationId: 9304,
      category: 'REPAYMENT',
      type: 'ASSISTANT_SHORTFALL',
      title: '2/28 갚을 돈이 모자라요',
      body: '나만 보는 알림이에요.\n누르면 상환 일정 도우미가 열려요',
      link: { screen: 'ASSISTANT', params: {} },
      createdAt: '2027-02-21T00:00:00Z',
    },
    {
      notificationId: 9303,
      category: 'CHANGE',
      type: 'CHANGE_ACCEPTED',
      title: '도윤님이 회차 나누기를 수락했어요',
      body: '2-1회차 7만원 2/28, 2-2회차 3만원 3/5',
      contractId: BORROWER_CONTRACT_ID,
      createdAt: '2027-02-01T03:00:00Z',
    },
    {
      notificationId: 9302,
      category: 'TODO',
      type: 'PEER_SIGNED',
      title: '도윤님이 서명했어요. 하린님 차례예요',
      body: '눌러서 약속 보기',
      contractId: BORROWER_CONTRACT_ID,
      createdAt: '2026-11-19T09:35:00Z',
    },
    {
      notificationId: 9301,
      category: 'TODO',
      type: 'CONNECT_INVITED',
      title: '도윤님이 약속 초대를 보냈어요',
      body: '눌러서 약속 보기',
      contractId: BORROWER_CONTRACT_ID,
      createdAt: '2026-11-18T10:20:00Z',
    },
  ]),
].sort(newestFirst);

/** 지난 갚기 송금(API-TR-05). 금액과 시각은 그 회차 영수증과 같다. 이하린의 것은 위 갚기 완료 알림이 가리키고, 유나님 것은 완납이라 알림이 가리키지 않는다 */
const pastTransfer = (transferId: number, transferNo: string, contractId: number, installmentId: number, amount: number, requestedAt: string, depositedAt: string): TransferStatus => ({
  transferId,
  transferNo,
  kind: 'REPAY',
  contractId,
  installmentId,
  amount,
  status: 'COMPLETED',
  failureCode: null,
  failureMessage: null,
  nextAction: 'NONE',
  requestedAt,
  withdrawnAt: requestedAt,
  depositedAt,
});

const PAST_TRANSFERS: readonly TransferStatus[] = [
  pastTransfer(HARIN_TRANSFER_ID, 'T-20270228-0158', BORROWER_CONTRACT_ID, 4204, 70_000, '2027-02-28T11:05:38Z', '2027-02-28T11:05:40Z'),
  pastTransfer(YUNA_TRANSFER_ID, 'T-20261217-0214', CLOSED_YUNA_ID, 13031, 50_000, '2026-12-17T10:20:00Z', '2026-12-17T10:20:00Z'),
];

/** 지난 알림의 송금 상태. 그 밖의 번호면 null(갚기 목업 mockTransfer 가 답한다) */
export function mockPastTransfer(transferId: number): TransferStatus | null {
  return PAST_TRANSFERS.find((transfer) => transfer.transferId === transferId) ?? null;
}

const readIds = new Set<number>();

export function resetInboxMock(): void {
  readIds.clear();
}

function currentNotices(flags: InboxFlags): Notice[] {
  if (flags.inboxEmpty) return [];
  return (flags.inboxBorrower ? HARIN_NOTICES : DOYUN_NOTICES).map((notice) => ({ ...notice, read: notice.read || readIds.has(notice.notificationId) }));
}

const inView = (category: InboxCategory) => (notice: Notice) => category === 'ALL' || notice.category === category;

function failRead(flags: InboxFlags): void {
  if (flags.inboxReadFail) throw apiError('UPSTREAM_UNAVAILABLE', '알림을 불러오지 못했어요.', 503);
}

export type InboxQuery = { category?: InboxCategory; cursor?: string; size?: number };

/** API-NTF-01. tab 을 안 보내면 전체. cursor 는 앞 페이지 마지막 알림 번호. 한국 날짜로 묶고 새것부터 */
export function mockInbox({ category = 'ALL', cursor, size = 20 }: InboxQuery, flags: InboxFlags = {}): InboxPage {
  failRead(flags);
  const all = currentNotices(flags).filter(inView(category));
  const start = cursor === undefined ? 0 : all.findIndex((notice) => String(notice.notificationId) === cursor) + 1;
  const items = all.slice(start, start + size);
  const groups: InboxPage['groups'] = [];
  for (const notice of items) {
    const date = kstDateOf(Date.parse(notice.createdAt));
    const last = groups.at(-1);
    if (last?.date === date) last.items.push(notice);
    else groups.push({ date, items: [notice] });
  }
  return { groups, nextCursor: start + size < all.length ? String(items.at(-1)?.notificationId) : null };
}

/** API-NTF-02 */
export function mockUnreadCount(flags: InboxFlags = {}): UnreadCount {
  failRead(flags);
  const unread = currentNotices(flags).filter((notice) => !notice.read);
  const countOf = (tab: InboxTab, category: InboxCategory) => unread.filter((notice) => notice.tab === tab && inView(category)(notice)).length;
  const row = (tab: InboxTab) => ({ total: countOf(tab, 'ALL'), todo: countOf(tab, 'TODO'), repayment: countOf(tab, 'REPAYMENT'), change: countOf(tab, 'CHANGE') });
  return { total: unread.length, byTab: { LEND: row('LEND'), BORROW: row('BORROW') } };
}

/** API-NTF-03. 이미 읽은 알림도 성공 */
export function mockReadNotice(notificationId: number, flags: InboxFlags = {}): void {
  if (!currentNotices(flags).some((notice) => notice.notificationId === notificationId)) {
    throw apiError('NOTIFICATION_NOT_FOUND', '알림을 찾을 수 없어요.', 404);
  }
  readIds.add(notificationId);
}

/** API-NTF-04. tab 을 안 보내면 전체 */
export function mockReadAll({ category }: ReadAllRequest, flags: InboxFlags = {}): ReadAllResponse {
  if (flags.inboxReadAllFail) throw apiError('UPSTREAM_UNAVAILABLE', '읽음으로 바꾸지 못했어요.', 503);
  const unread = currentNotices(flags).filter((notice) => !notice.read && inView(category)(notice));
  for (const notice of unread) readIds.add(notice.notificationId);
  return { updated: unread.length };
}
