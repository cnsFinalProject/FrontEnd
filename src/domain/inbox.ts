// 알림함(F9a, F9b)에 그릴 값과 글, 주인 탁유진(16번)
// 근거: 피그마 12.20 F9a 2355:10, F9b 2357:10(두 칸이던 것을 12-28 사용자 결정으로 한 목록으로 바꿈), 명세 API-NTF-01~04(v0.6.71). 알림 제목과 설명은 서버 글 그대로 둔다.
// 알림을 누르면 갈 곳은 domain/inboxOpen.ts. 이 파일은 node --test 로 바로 돌리므로 '@/' 경로 별칭을 쓰지 않는다.

import type { InboxCategory, InboxPage, Notice, UnreadCount } from '../types/index.ts';
import { dayTitle } from './calendar.ts';
import { dotDateOf, dotDateTimeOf, longDate, shortDateWithDay, weekdayOf } from './dates.ts';
import { callName } from './people.ts';

/** 알림 종류 칩. 받을 약속과 갚을 약속 모두에 적용한다. 내 계정 알림은 분류가 없어 전체에만 있다 */
export const CATEGORY_CHIPS = [
  { key: 'ALL', label: '전체' },
  { key: 'TODO', label: '할 일' },
  { key: 'REPAYMENT', label: '상환' },
  { key: 'CHANGE', label: '변경' },
] as const satisfies readonly { key: InboxCategory; label: string }[];

// ─── 목록 ───────────────────────────────────────────────

/** 읽어 둔 페이지를 한 줄로 잇는다. 서버 순서 그대로이고, 새 알림이 와서 페이지가 밀리면 같은 알림이 두 번 올 수 있어 한 번만 둔다 */
export function noticesOf(pages: readonly InboxPage[]): Notice[] {
  const seen = new Set<number>();
  return pages
    .flatMap((page) => page.groups.flatMap((group) => group.items))
    .filter((notice) => {
      if (seen.has(notice.notificationId)) return false;
      seen.add(notice.notificationId);
      return true;
    });
}

/** 만든 때의 한국 날짜. 휴대폰 시계가 늦어 오늘보다 뒤면 오늘로 본다. 잘못된 값은 빈 글(지난 알림, 시각 없이) */
function dayOf(createdAt: string, today: string): string {
  const date = dotDateOf(createdAt).replace(/\./g, '-');
  return date > today ? today : date;
}

export type InboxSection = { key: 'today' | 'past'; title: string; items: Notice[] };

/** 「오늘 3월 2일(화)」, 「지난 알림」 두 묶음. 빈 묶음은 뺀다 */
export function inboxSections(notices: readonly Notice[], today: string): InboxSection[] {
  const isToday = (notice: Notice) => dayOf(notice.createdAt, today) === today;
  const sections: InboxSection[] = [
    { key: 'today', title: `오늘 ${dayTitle(today)}`, items: notices.filter(isToday) },
    { key: 'past', title: '지난 알림', items: notices.filter((notice) => !isToday(notice)) },
  ];
  return sections.filter((section) => section.items.length > 0);
}

/** 한국 시각 「09:00」 */
const clockOf = (at: string): string => dotDateTimeOf(at).slice(11);

/** 카드 위 시각: 오늘 「09:00」, 올해 「2/28(일) 20:05」, 다른 해 「2026.12.17(목) 19:20」 */
export function noticeTime(createdAt: string, today: string): string {
  const clock = clockOf(createdAt);
  const date = dayOf(createdAt, today);
  if (!date || date === today) return clock;
  if (date.slice(0, 4) === today.slice(0, 4)) return `${shortDateWithDay(date)} ${clock}`;
  return `${dotDateOf(createdAt)}(${weekdayOf(date)}) ${clock}`;
}

/** 상환 일정 도우미 알림(ASSISTANT_SHORTFALL 등). 빌린 사람만 받아 갚을 약속이고, 분류(category)는 상환으로 오지만(API 명세 v0.6.73) 「도우미」로 보인다 */
export const isHelperNotice = (notice: Pick<Notice, 'type'>): boolean => notice.type.startsWith('ASSISTANT_');

/** 누르면 알림창이 뜨는 내 계정 알림. pin PIN 잠김, session 다른 휴대폰 로그인 */
export type AccountNotice = 'pin' | 'session';

const ACCOUNT_NOTICE = new Map<string, AccountNotice>([
  ['PIN_LOCKED', 'pin'],
  ['SESSION_REPLACED', 'session'],
]);

/** 아는 내 계정 알림. 갈 곳은 type 만 보고 정해, 서버 link.screen 이 무엇이어도 열린다. 그 밖은 null */
export const accountNotice = (notice: Pick<Notice, 'type'>): AccountNotice | null => ACCOUNT_NOTICE.get(notice.type) ?? null;

/** 카드 색과 알약. receive 받을 약속(파랑), repay 갚을 약속(살구), account 내 계정(흰색) */
export type NoticeSide = 'receive' | 'repay' | 'account';

export const SIDE_LABEL: Record<NoticeSide, string> = { receive: '받을 약속', repay: '갚을 약속', account: '내 계정' };

/** tab 이 null 이거나 칸이 아예 없으면 내 계정 */
export function noticeSide({ tab }: Pick<Notice, 'tab'>): NoticeSide {
  if (tab == null) return 'account';
  return tab === 'LEND' ? 'receive' : 'repay';
}

/** 알약 옆 분류 글자. 분류가 없거나(내 계정) 앱이 모르는 분류면 빈 글 */
export function noticeCategory(notice: Pick<Notice, 'type' | 'category'>): string {
  if (isHelperNotice(notice)) return '도우미';
  return CATEGORY_CHIPS.find(({ key }) => key === notice.category)?.label ?? '';
}

/** 읽기 도구 시각: 「오늘 09시」, 「2월 28일 20시 5분」, 「2026년 12월 17일 19시 20분」 */
function spokenTime(createdAt: string, today: string): string {
  const date = dayOf(createdAt, today);
  if (!date) return '';
  const [hour, minute] = clockOf(createdAt).split(':');
  const clock = Number(minute) === 0 ? `${hour}시` : `${hour}시 ${Number(minute)}분`;
  if (date === today) return `오늘 ${clock}`;
  const year = date.slice(0, 4);
  return `${year === today.slice(0, 4) ? '' : `${year}년 `}${longDate(date)} ${clock}`;
}

/** 알림 카드를 버튼 하나로 읽는 글. 색을 못 봐도 어느 쪽인지 알게 알약 글을 먼저 읽는다 */
export function noticeLabel(notice: Notice, today: string): string {
  const { title, body, createdAt } = notice;
  return [notice.read ? '' : '안 읽음', SIDE_LABEL[noticeSide(notice)], noticeCategory(notice), spokenTime(createdAt, today), title, (body ?? '').replace(/\s*\n\s*/g, ' ')]
    .filter(Boolean)
    .join(', ');
}

/** 회차 이름 「2-1회차」가 줄 끝에서 「2-」와 「1회차」로 갈리지 않게 붙임표 둘레에 보이지 않는 붙임 글자(U+2060)를 넣는다. 그릴 때만 쓴다 */
export const keepTurnName = (text: string): string => text.replace(/(\d)-(?=\d)/g, '$1\u2060-\u2060');

// ─── 말풍선, 홈 종 ──────────────────────────────────────

/** unread 면 안경 수달, 아니면 편안한 수달 */
export type InboxBubble = { lead: string; title: string; unread: boolean };

/**
 * 말풍선. 수는 서버의 안 읽은 수(API-NTF-02)이고 큰 글은 보이는 목록(notices, 새것부터)에서 가장 최근 안 읽은 알림의 제목 그대로(말풍선용 짧은 글은 명세에 없다).
 * 수를 못 읽었거나(null), 수는 0 인데 목록에 안 읽은 알림이 있으면 수 없이 말한다.
 * more: 아직 안 읽은 다음 페이지가 있음. 수도 모르면 거기 안 읽은 알림이 있을 수 있어 「모두 읽었어요」라고 하지 않는다
 */
export function inboxBubble({ name, count, notices, more }: { name: string | null; count: UnreadCount | null; notices: readonly Notice[]; more: boolean }): InboxBubble {
  const call = name ? `${callName(name)}님, ` : '';
  const newest = notices.find((notice) => !notice.read);
  if (newest || count?.total) {
    return {
      lead: `${call}${count?.total ? `새 알림 ${count.total}개` : '새 알림이 있어요'}`,
      title: newest?.title ?? '안 읽은 알림이\n있어요',
      unread: true,
    };
  }
  if (notices.length > 0 && (count || !more)) return { lead: `${call}새 알림이 없어요`, title: '알림을 모두\n읽었어요', unread: false };
  return { lead: `${call}반가워요`, title: '알림은 여기에\n모여요', unread: false };
}

/** 홈 종의 읽기 이름. 숫자가 안 보일 때(bellCount)는 이름만 */
export function bellLabel(unread: number | undefined): string {
  return bellCount(unread) ? `알림함, 안 읽은 알림 ${unread}개` : '알림함';
}

/** 홈 종의 빨간 동그라미 숫자(피그마 「알림 alert」 2549:65). 1 보다 작거나 수를 모르면 null(안 보임). 100 부터 「99+」 는 피그마에 없어 앱에서 정함 */
export function bellCount(unread: number | undefined): string | null {
  if (unread === undefined || !(unread >= 1)) return null;
  return unread > 99 ? '99+' : String(unread);
}

// ─── 빈 상태, 모두 읽음 ─────────────────────────────────

export type InboxEmpty = {
  title: string;
  body: string;
  /** 고른 칩만 비었을 때 「전체 보기」 */
  showAll: boolean;
};

const EMPTY_CATEGORY: Record<Exclude<InboxCategory, 'ALL'>, { title: string; body: string }> = {
  TODO: { title: '할 일 알림이 없어요', body: '서명이나 답할 일이 생기면 여기에 보여요' },
  REPAYMENT: { title: '상환 알림이 없어요', body: '돈을 갚거나 받으면 여기에 보여요' },
  CHANGE: { title: '변경 알림이 없어요', body: '회차 나누기처럼 약속이 바뀌면 여기에 보여요' },
};

/** 알림이 없을 때 타일 글(F9a b2, b3) */
export function inboxEmpty(category: InboxCategory): InboxEmpty {
  if (category !== 'ALL') return { ...EMPTY_CATEGORY[category], showAll: true };
  return { title: '아직 알림이 없어요', body: '약속을 맺으면 할 일과 갚을 날을\n여기서 알려 드려요', showAll: false };
}

const READ_ALL_DONE: Record<InboxCategory, string> = {
  ALL: '알림을 모두 읽었어요',
  TODO: '할 일 알림을 읽었어요',
  REPAYMENT: '상환 알림을 읽었어요',
  CHANGE: '변경 알림을 읽었어요',
};

/** 「모두 읽음」 뒤 토스트 */
export const readAllDone = (category: InboxCategory): string => READ_ALL_DONE[category];

const COUNT_KEY = { ALL: 'total', TODO: 'todo', REPAYMENT: 'repayment', CHANGE: 'change' } as const;

/** 고른 칩의 안 읽은 수(받을 약속과 갚을 약속을 합친 수) */
export function unreadIn(count: UnreadCount, category: InboxCategory): number {
  if (category === 'ALL') return count.total;
  return count.byTab.LEND[COUNT_KEY[category]] + count.byTab.BORROW[COUNT_KEY[category]];
}

/** 「모두 읽음」을 누를 수 있는지. unread 는 unreadIn 이고 못 읽었으면 null. 다음 페이지가 더 있는데(more) 수를 모르면 거기 있을 수 있어 누를 수 있게 둔다 */
export function canReadAll(notices: readonly Notice[], more: boolean, unread: number | null): boolean {
  return notices.some((notice) => !notice.read) || (more && unread !== 0);
}

/**
 * 알림 하나를 읽은 직후의 안 읽은 수. 서버 수를 다시 읽을 때까지만 보여, 카드의 점, 홈 종의 숫자, 말풍선이 같이 바뀌게 한다.
 * 내 계정 알림은 전체 수(total)에만 있고, 앱이 모르는 분류의 알림이면 그 쪽 전체에서만 뺀다.
 * 목록은 옛것이고 수는 새것이면 이미 다른 곳에서 읽은 알림일 수 있어, 그 알림 몫이 남아 있을 때만 뺀다(다른 알림의 몫을 빼지 않게)
 */
export function countAfterRead(count: UnreadCount, { tab, category }: Pick<Notice, 'tab' | 'category'>): UnreadCount {
  const total = Math.max(0, count.total - 1);
  if (tab == null) return count.total - count.byTab.LEND.total - count.byTab.BORROW.total < 1 ? count : { ...count, total };
  const row = count.byTab[tab];
  const key: keyof typeof row | undefined = category == null ? undefined : COUNT_KEY[category];
  const left = key ? row[key] : row.total - row.todo - row.repayment - row.change;
  if (left < 1) return count;
  return { total, byTab: { ...count.byTab, [tab]: { ...row, ...(key && { [key]: row[key] - 1 }), total: row.total - 1 } } };
}

/** 「모두 읽음」 직후의 안 읽은 수. 전체면 내 계정 알림까지 0 */
export function countAfterReadAll(count: UnreadCount, category: InboxCategory): UnreadCount {
  const key = COUNT_KEY[category];
  const left = (row: UnreadCount['byTab']['LEND']) => (category === 'ALL' ? { total: 0, todo: 0, repayment: 0, change: 0 } : { ...row, [key]: 0, total: row.total - row[key] });
  return { total: count.total - unreadIn(count, category), byTab: { LEND: left(count.byTab.LEND), BORROW: left(count.byTab.BORROW) } };
}

/**
 * 지금 다른 탭(홈, 도우미 등)을 보고 있는지. segments 는 주소 조각(expo-router useSegments).
 * 알림에서 연 약속 화면은 탭 묶음 밖이라(['contract', …]) 알림함을 떠난 것이 아니다
 */
export function leftInbox(segments: readonly string[]): boolean {
  return segments[0] === '(tabs)' && segments[1] !== 'inbox';
}
