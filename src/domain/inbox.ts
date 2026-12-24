// 알림함(F9a, F9b)에 그릴 값과 글, 주인 탁유진(16번)
// 근거: 피그마 12.20 F9a 2355:10, F9b 2357:10, 명세 API-NTF-01~04. 알림 제목과 설명은 서버 글 그대로 둔다.
// 알림을 누르면 갈 곳은 domain/inboxOpen.ts. 이 파일은 node --test 로 바로 돌리므로 '@/' 경로 별칭을 쓰지 않는다.

import type { InboxCategory, InboxPage, InboxTab, Notice, UnreadCount } from '../types/index.ts';
import { dayTitle } from './calendar.ts';
import { dotDateOf, dotDateTimeOf, longDate, shortDateWithDay, weekdayOf } from './dates.ts';
import { callName } from './people.ts';

export const TAB_NAME: Record<InboxTab, string> = { LEND: '받을 약속', BORROW: '갚을 약속' };

/** 갚을 약속 칸의 칩(받을 약속 칸에는 없다) */
export const CATEGORY_CHIPS = [
  { key: 'ALL', label: '전체' },
  { key: 'TODO', label: '할 일' },
  { key: 'REPAYMENT', label: '상환' },
  { key: 'CHANGE', label: '변경' },
] as const satisfies readonly { key: InboxCategory; label: string }[];

const otherTab = (tab: InboxTab): InboxTab => (tab === 'LEND' ? 'BORROW' : 'LEND');

// ─── 목록 ───────────────────────────────────────────────

/** 읽어 둔 쪽을 한 줄로 잇는다. 서버 순서 그대로이고, 새 알림이 와서 쪽이 밀리면 같은 알림이 두 번 올 수 있어 한 번만 둔다 */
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

/** 줄 위 시각: 오늘 「09:00」, 올해 「2/28(일) 20:05」, 다른 해 「2026.12.17(목) 19:20」 */
export function noticeTime(createdAt: string, today: string): string {
  const clock = clockOf(createdAt);
  const date = dayOf(createdAt, today);
  if (!date || date === today) return clock;
  if (date.slice(0, 4) === today.slice(0, 4)) return `${shortDateWithDay(date)} ${clock}`;
  return `${dotDateOf(createdAt)}(${weekdayOf(date)}) ${clock}`;
}

/** 종류 알약. 상환은 받을 쪽 파랑, 갚을 쪽 살구라 둘로 나눈다 */
export type NoticeKind = 'receive' | 'repay' | 'change' | 'todo' | 'helper';

export const KIND_LABEL: Record<NoticeKind, string> = { receive: '상환', repay: '상환', change: '변경', todo: '할 일', helper: '도우미' };

/** 상환 일정 도우미 알림(ASSISTANT_SHORTFALL 등). 분류(category)는 상환으로 온다 */
export const isHelperNotice = (notice: Pick<Notice, 'type'>): boolean => notice.type.startsWith('ASSISTANT_');

export function noticeKind(notice: Pick<Notice, 'type' | 'category' | 'tab'>): NoticeKind {
  if (isHelperNotice(notice)) return 'helper';
  if (notice.category === 'CHANGE') return 'change';
  if (notice.category === 'TODO') return 'todo';
  return notice.tab === 'LEND' ? 'receive' : 'repay';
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

/** 알림 한 줄을 버튼 하나로 읽는 글 */
export function noticeLabel(notice: Notice, today: string): string {
  return [notice.read ? '' : '안 읽음', KIND_LABEL[noticeKind(notice)], spokenTime(notice.createdAt, today), notice.title, (notice.body ?? '').replace(/\s*\n\s*/g, ' ')]
    .filter(Boolean)
    .join(', ');
}

/** 회차 이름 「2-1회차」가 줄 끝에서 「2-」와 「1회차」로 갈리지 않게 붙임표 둘레에 보이지 않는 붙임 글자(U+2060)를 넣는다. 그릴 때만 쓴다 */
export const keepTurnName = (text: string): string => text.replace(/(\d)-(?=\d)/g, '$1\u2060-\u2060');

// ─── 처음 칸, 말풍선 ────────────────────────────────────

function latest(notices: readonly Notice[]): Notice | null {
  return notices.reduce<Notice | null>((best, notice) => (!best || Date.parse(notice.createdAt) > Date.parse(best.createdAt) ? notice : best), null);
}

type ByTab = Record<InboxTab, readonly Notice[]>;

const latestUnread = (lists: ByTab): Notice | null => latest([...lists.LEND, ...lists.BORROW].filter((notice) => !notice.read));

/** 읽어 둔 알림에는 안 읽은 것이 없는지. 다음 쪽이 더 있으면 거기 있을 수 있어 서버 수를 본다 */
export const allRead = (lists: ByTab): boolean => latestUnread(lists) === null;

/**
 * 처음 여는 칸: 가장 최근 안 읽은 알림이 있는 칸, 없으면 가장 최근 알림이 있는 칸, 둘 다 비면 갚을 약속.
 * 읽어 둔 첫 쪽 안에서 고른다. 첫 쪽이 모두 읽음이면 칸별 안 읽은 수(count)로 다음 쪽을 짐작하고, 두 칸 다 있으면 가장 최근 알림의 칸.
 * 다음 쪽의 안 읽은 알림이 언제 것인지는 모른다. 찾으려고 여러 쪽을 읽으면 처음 화면이 늦어져 하지 않는다(MISSING.md)
 */
export function firstTab(lists: ByTab, count: UnreadCount | null = null): InboxTab {
  const unread = latestUnread(lists);
  if (unread) return unread.tab;
  const tab = latest([...lists.LEND, ...lists.BORROW])?.tab ?? 'BORROW';
  return !unreadIn(count, tab, 'ALL') && unreadIn(count, otherTab(tab), 'ALL') ? otherTab(tab) : tab;
}

/** unread 면 안경 수달, 아니면 편안한 수달 */
export type InboxBubble = { lead: string; title: string; unread: boolean };

/**
 * 말풍선. 수는 두 칸을 합친 안 읽은 수(API-NTF-02)이고 큰 글은 가장 최근 안 읽은 알림의 제목 그대로(말풍선용 짧은 글은 명세에 없다).
 * 지금 칸에 안 읽은 것이 없으면 어느 칸인지 말해 준다. 수를 못 읽었으면(null) 읽어 둔 목록으로만 말한다.
 * more: 아직 안 읽은 다음 쪽이 있음. 수도 모르면 거기 안 읽은 알림이 있을 수 있어 「모두 읽었어요」라고 하지 않는다
 */
export function inboxBubble({ name, tab, count, lists, more }: { name: string | null; tab: InboxTab; count: UnreadCount | null; lists: ByTab; more: boolean }): InboxBubble {
  const call = name ? `${callName(name)}님, ` : '';
  const newest = latestUnread(lists);
  const total = count ? count.total : newest ? null : 0;
  if (total !== 0) {
    const where = count && count.byTab[tab].total === 0 ? `${TAB_NAME[otherTab(tab)]}에 ` : '';
    return {
      lead: total === null ? `${call}새 알림이 있어요` : `${call}${where}새 알림 ${total}개`,
      title: newest?.title ?? '안 읽은 알림이\n있어요',
      unread: true,
    };
  }
  if (!count && more) return { lead: `${call}반가워요`, title: '알림은 여기에\n모여요', unread: false };
  if (lists.LEND.length + lists.BORROW.length > 0) return { lead: `${call}새 알림이 없어요`, title: '알림을 모두\n읽었어요', unread: false };
  return { lead: `${call}${tab === 'LEND' ? '새 알림이 없어요' : '반가워요'}`, title: '알림은 여기에\n모여요', unread: false };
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
  REPAYMENT: { title: '상환 알림이 없어요', body: '갚을 날이 다가오면 여기에 보여요' },
  CHANGE: { title: '변경 알림이 없어요', body: '회차 나누기처럼 약속이 바뀌면 여기에 보여요' },
};

/** 알림이 없을 때 타일 글(F9a s2, b2, b3, F9b b1). otherHas: 다른 칸에는 알림이 있음 */
export function inboxEmpty(tab: InboxTab, category: InboxCategory, otherHas: boolean): InboxEmpty {
  if (category !== 'ALL') return { ...EMPTY_CATEGORY[category], showAll: true };
  if (tab === 'LEND') {
    return otherHas
      ? { title: '받을 약속 알림이 없어요', body: '돈을 빌려주면 여기에 알림이 보여요', showAll: false }
      : { title: '아직 받을 약속 알림이 없어요', body: '돈을 빌려주면 여기에 알림이 모여요', showAll: false };
  }
  return otherHas
    ? { title: '갚을 약속 알림이 없어요', body: '돈을 빌리면 여기에 알림이 보여요', showAll: false }
    : { title: '아직 알림이 없어요', body: '약속을 맺으면 할 일과 갚을 날을\n여기서 알려 드려요', showAll: false };
}

const READ_ALL_DONE: Record<InboxCategory, string> = {
  ALL: '상환, 변경 알림을 읽었어요',
  TODO: '할 일 알림을 읽었어요',
  REPAYMENT: '상환 알림을 읽었어요',
  CHANGE: '변경 알림을 읽었어요',
};

/** 「모두 읽음」 뒤 토스트 */
export const readAllDone = (category: InboxCategory): string => READ_ALL_DONE[category];

const COUNT_KEY = { ALL: 'total', TODO: 'todo', REPAYMENT: 'repayment', CHANGE: 'change' } as const;

/** 지금 칸과 칩의 안 읽은 수. 수를 못 읽었으면 null(읽어 둔 목록으로 본다) */
export function unreadIn(count: UnreadCount | null | undefined, tab: InboxTab, category: InboxCategory): number | null {
  if (!count) return null;
  return count.byTab[tab][COUNT_KEY[category]];
}

/** 「모두 읽음」을 누를 수 있는지. unread 는 unreadIn. 다음 쪽이 더 있는데 수를 모르면 거기 있을 수 있어 누를 수 있게 둔다 */
export function canReadAll(notices: readonly Notice[], more: boolean, unread: number | null): boolean {
  return notices.some((notice) => !notice.read) || (more && unread !== 0);
}

/**
 * 읽음으로 바꾼 직후의 안 읽은 수: 그 칸과 칩에서 n 개(없으면 모두)를 뺀다.
 * 서버 수를 다시 읽을 때까지만 보여, 알림 줄의 점, 홈 종의 숫자, 말풍선이 같이 바뀌게 한다. 앱이 모르는 분류의 알림이면 칸 전체에서만 뺀다
 */
export function countAfterRead(count: UnreadCount, { tab, category }: { tab: InboxTab; category: InboxCategory }, n = Infinity): UnreadCount {
  const row = count.byTab[tab];
  const key: keyof typeof row | undefined = COUNT_KEY[category];
  const gone = Math.min(n, row[key ?? 'total']);
  const left = category === 'ALL' ? { total: 0, todo: 0, repayment: 0, change: 0 } : { ...row, ...(key && { [key]: row[key] - gone }), total: row.total - gone };
  return { total: count.total - gone, byTab: { ...count.byTab, [tab]: left } };
}

/**
 * 지금 다른 탭(홈, 도우미 등)을 보고 있는지. segments 는 주소 조각(expo-router useSegments).
 * 알림에서 연 약속 화면은 탭 묶음 밖이라(['contract', …]) 알림함을 떠난 것이 아니다
 */
export function leftInbox(segments: readonly string[]): boolean {
  return segments[0] === '(tabs)' && segments[1] !== 'inbox';
}
