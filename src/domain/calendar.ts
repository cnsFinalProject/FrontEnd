// 상환 캘린더(F5f) 규칙과 글, 주인 탁유진
// 받을 약속과 갚을 약속은 색으로 구분하고(받을 파랑, 갚을 살구, 12.23 결정), 합계는 만들지 않는다(12.07 회의, 12.20 결정). 금액과 상태는 서버 값(API-TR-02)을 그대로 쓴다.
// 이 파일은 node --test 로 바로 돌리므로 '@/' 경로 별칭을 쓰지 않는다.

import type { CalendarDay, CalendarDirection, CalendarItem, CalendarOverdue, MeCalendar, Role } from '../types/index.ts';
import { compareMonth, monthOf, toDateText, type MonthKey } from '../ui/calendarMonth.ts';
import { installmentName } from './contractDetail.ts';
import { longDate, shortDate, weekdayOf } from './dates.ts';
import { moneyTight } from './money.ts';

/** API-TR-02 month 값 'YYYY-MM' */
export function monthParam(key: MonthKey): string {
  return toDateText(key.year, key.month, 1).slice(0, 7);
}

/** 받을지 갚을지 모르는 항목(서버가 새 값을 더함)은 글을 만들 수 없어 거른다 */
const canShow = (item: CalendarItem | null | undefined): item is CalendarItem => item?.direction === 'RECEIVE' || item?.direction === 'REPAY';

/**
 * 약속이 있는 날만 날짜 순서로. 빈 날과 그 달이 아닌 날은 빼고, 같은 날짜가 두 줄로 오면 합친다.
 * 서버가 칸을 비워 보내도(days, items, label, peerName) 화면이 죽지 않게 여기서 채운다
 */
export function promiseDays(calendar: MeCalendar, month: MonthKey): CalendarDay[] {
  const byDate = new Map<string, CalendarItem[]>();
  for (const { date, items: sent } of calendar.days ?? []) {
    const key = monthOf(date);
    const items = (sent ?? []).filter(canShow).map((item) => ({ ...item, label: item.label ?? '', peerName: item.peerName || '상대' }));
    if (items.length === 0 || !key || compareMonth(key, month) !== 0) continue;
    byDate.set(date, [...(byDate.get(date) ?? []), ...items]);
  }
  return [...byDate].map(([date, items]) => ({ date, items })).sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * 처음 고를 날. 이번 달이면 오늘(약속이 있을 때) → 오늘 뒤 첫 약속 날 → 그 달 첫 약속 날, 다른 달이면 그 달 첫 약속 날.
 * 약속이 없는 달은 null(12.20 결정)
 */
export function defaultDay(days: readonly CalendarDay[], month: MonthKey, today: string): string | null {
  const now = monthOf(today);
  const next = now && compareMonth(month, now) === 0 ? days.find((day) => day.date >= today) : undefined;
  return (next ?? days[0])?.date ?? null;
}

/** 지금 고른 날. 누른 날은 보고 있는 달의 날짜일 때만 쓴다(누른 채 자정에 달이 바뀌면 새 달의 처음 고를 날로). 아직 못 읽었으면(days null) 누른 날만 */
export function selectedDay(picked: string | null, days: readonly CalendarDay[] | null, month: MonthKey, today: string): string | null {
  const key = monthOf(picked);
  if (key && compareMonth(key, month) === 0) return picked;
  return days ? defaultDay(days, month, today) : null;
}

/** 말풍선 큰 두 줄. 횟수는 약속이 아니라 약속이 있는 날짜 수(점 개수) */
export function monthLines(month: MonthKey, count: number): readonly [string, string] {
  return [`${month.month}월엔 약속 날이`, count > 0 ? `${count}번 있어요` : '없어요'];
}

/** 그날 제목 「12월 6일(일)」 */
export function dayTitle(date: string): string {
  return `${longDate(date)}(${weekdayOf(date)})`;
}

/** 「12월 10일엔 약속이 없어요」 */
export function noPromiseLine(date: string): string {
  return `${longDate(date)}엔 약속이 없어요`;
}

/** 방향 색(ui/roleColors)의 열쇠. 받을 약속은 내가 빌려준 쪽, 갚을 약속은 빌린 쪽 */
export const DIRECTION_ROLE: Record<CalendarDirection, Role> = { RECEIVE: 'lender', REPAY: 'borrower' };

/** 그날 약속의 방향. 같은 방향이 여러 건이어도 하나씩, 받을 것 먼저(날짜 아래 점의 순서) */
export function dayDirections(day: CalendarDay | undefined): CalendarDirection[] {
  return (['RECEIVE', 'REPAY'] as const).filter((direction) => day?.items.some((item) => item.direction === direction));
}

const DIRECTION_WORD: Record<CalendarDirection, string> = { RECEIVE: '받는 약속', REPAY: '갚는 약속' };

/**
 * 읽기 도구 날짜 이름 「12월 6일 일요일, 오늘, 받는 약속 있음」, 둘 다면 「받는 약속, 갚는 약속 있음」. 점 색을 말로도 알린다.
 * 이미 낸 회차만 있는 날과 밀린 날에도 맞게 「받을 날」이라고 하지 않는다. 아직 못 읽은 달은 약속 이야기를 뺀다(directions undefined)
 */
export function dayLabelOf(date: string, isToday: boolean, directions?: readonly CalendarDirection[]): string {
  const parts = [`${longDate(date)} ${weekdayOf(date)}요일`];
  if (isToday) parts.push('오늘');
  if (directions) parts.push(directions.length > 0 ? `${directions.map((direction) => DIRECTION_WORD[direction]).join(', ')} 있음` : '약속 없음');
  return parts.join(', ');
}

const VERBS: Record<CalendarDirection, { due: string; late: string; done: string; missed: string; together: string }> = {
  RECEIVE: { due: '받을 날', late: '받을 날이 지났어요', done: '받았어요', missed: '못 받은', together: '같이 받아요' },
  REPAY: { due: '갚을 날', late: '갚을 날이 지났어요', done: '갚았어요', missed: '못 갚은', together: '같이 갚아요' },
};

/** 「3회차 3만원」. 회차 이름이 비어 오면 금액만 */
const turnAndMoney = (label: string | null | undefined, amount: number) => (label ? `${installmentName(label)} ${moneyTight(amount)}` : moneyTight(amount));

/**
 * 약속 한 줄 「3회차 3만원 받을 날」. oneShot(회차가 하나뿐인 약속)이면 회차 이름을 뺀 「5만원 갚을 날」.
 * 나눈 회차(2-1)는 하나만 있어도 이름을 남긴다. 모르는 상태는 아직 안 낸 회차로 본다
 */
export function itemLine(item: Pick<CalendarItem, 'label' | 'amount' | 'direction' | 'status'>, oneShot: boolean): string {
  const verbs = VERBS[item.direction];
  const what = turnAndMoney(oneShot && !item.label.includes('-') ? null : item.label, item.amount);
  const tail = item.status === 'PAID' ? verbs.done : item.status === 'OVERDUE' ? verbs.late : verbs.due;
  return `${what} ${tail}`;
}

export type OverdueNote = {
  /** 밀린 회차마다 한 줄. date 만 빨강 「11/18」, rest 「에 못 받은 2회차 3만원도」 */
  lines: { key: number; date: string; rest: string }[];
  /** 마지막 줄 「같이 받아요」 */
  tail: string;
  /** 읽기 도구 한 문장 */
  label: string;
};

/** 밀린 회차 덧줄. 없거나 이미 낸 회차면 null */
export function overdueNote(item: Pick<CalendarItem, 'direction' | 'status' | 'overdue'>): OverdueNote | null {
  // 원래 기한을 못 읽으면 「11/18에」를 쓸 수 없어 그 줄은 뺀다
  const overdue: readonly CalendarOverdue[] = (item.overdue ?? []).filter((late) => shortDate(late.dueDate) !== '');
  if (overdue.length === 0 || item.status === 'PAID') return null;
  const { missed, together } = VERBS[item.direction];
  const lines = overdue.map(({ installmentId, label, dueDate, amount }) => ({
    key: installmentId,
    date: shortDate(dueDate),
    rest: `에 ${missed} ${turnAndMoney(label, amount)}도`,
  }));
  const spoken = overdue.map(({ dueDate }, index) => `${longDate(dueDate)}${lines[index].rest}`).join(', ');
  return { lines, tail: together, label: `${spoken} ${together}` };
}
