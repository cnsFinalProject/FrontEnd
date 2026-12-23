// 상환 캘린더(F5f) 규칙과 글, 주인 탁유진
// 받을 돈과 갚을 돈을 나누지 않고, 합계도 만들지 않는다(12.07 회의, 12.20 결정). 금액과 상태는 서버 값(API-TR-02)을 그대로 쓴다.
// 이 파일은 node --test 로 바로 돌리므로 '@/' 경로 별칭을 쓰지 않는다.

import type { CalendarDay, CalendarDirection, CalendarItem, CalendarOverdue, MeCalendar } from '../types/index.ts';
import { compareMonth, monthOf, toDateText, type MonthKey } from '../ui/calendarMonth.ts';
import { installmentName } from './contractDetail.ts';
import { longDate, shortDate, weekdayOf } from './dates.ts';
import { moneyTight } from './money.ts';

/** API-TR-02 month 값 'YYYY-MM' */
export function monthParam(key: MonthKey): string {
  return toDateText(key.year, key.month, 1).slice(0, 7);
}

/** 약속이 있는 날만 날짜 순서로. 빈 날과 그 달이 아닌 날은 빼고, 같은 날짜가 두 줄로 오면 합친다 */
export function promiseDays(calendar: MeCalendar, month: MonthKey): CalendarDay[] {
  const byDate = new Map<string, CalendarItem[]>();
  for (const { date, items } of calendar.days) {
    const key = monthOf(date);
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

/** 읽기 도구 날짜 이름 「12월 6일 일요일, 오늘, 약속 있음」. 아직 못 읽은 달은 약속 이야기를 뺀다(hasPromise undefined) */
export function dayLabelOf(date: string, isToday: boolean, hasPromise?: boolean): string {
  const parts = [`${longDate(date)} ${weekdayOf(date)}요일`];
  if (isToday) parts.push('오늘');
  if (hasPromise !== undefined) parts.push(hasPromise ? '약속 있음' : '약속 없음');
  return parts.join(', ');
}

const VERBS: Record<CalendarDirection, { due: string; late: string; done: string; missed: string; together: string }> = {
  RECEIVE: { due: '받을 날', late: '받을 날이 지났어요', done: '받았어요', missed: '못 받은', together: '같이 받아요' },
  REPAY: { due: '갚을 날', late: '갚을 날이 지났어요', done: '갚았어요', missed: '못 갚은', together: '같이 갚아요' },
};

/**
 * 약속 한 줄 「3회차 3만원 받을 날」. oneShot(회차가 하나뿐인 약속)이면 회차 이름을 뺀 「5만원 갚을 날」.
 * 나눈 회차(2-1)는 하나만 있어도 이름을 남긴다
 */
export function itemLine(item: Pick<CalendarItem, 'label' | 'amount' | 'direction' | 'status'>, oneShot: boolean): string {
  const verbs = VERBS[item.direction];
  const what = oneShot && !item.label.includes('-') ? moneyTight(item.amount) : `${installmentName(item.label)} ${moneyTight(item.amount)}`;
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
  const overdue: readonly CalendarOverdue[] = item.overdue ?? [];
  if (overdue.length === 0 || item.status === 'PAID') return null;
  const { missed, together } = VERBS[item.direction];
  const lines = overdue.map(({ installmentId, label, dueDate, amount }) => ({
    key: installmentId,
    date: shortDate(dueDate),
    rest: `에 ${missed} ${installmentName(label)} ${moneyTight(amount)}도`,
  }));
  const spoken = overdue.map(({ dueDate }, index) => `${longDate(dueDate)}${lines[index].rest}`).join(', ');
  return { lines, tail: together, label: `${spoken} ${together}` };
}
