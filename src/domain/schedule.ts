// 회차 계산 · 주인: 진성민
// 프로토타입 domain/schedule.js 에서 지금 규칙만 옮겼다.
// - 균등 분할, 나머지는 마지막 회차에 더해 합계 = 원금
// - 협상 제안(F3a, F3b) 회차는 갚을 기한에서 한 달씩 거꾸로 채운다(scheduleFromDue, 12.17 결정 3). makeSchedule(첫 날짜부터 앞으로)은 지금 화면에서 쓰지 않고 테스트만 쓴다
// - 나눈 회차는 '2-1', '2-2' 처럼 하이픈 번호(label). 나눈 회차를 다시 나누면 '2-1-1', '2-1-2'(F-CTR-26)
// - 모양은 API 명세 v0.6.15: 제안 회차 OfferInstallment{seq}(API-CTR-15), 변경 일정 ScheduleItem{label}(API-CTR-29)
// 일부 납부, 앱 밖 송금 같은 없어진 규칙은 옮기지 않았다. 회차 상태(연체 등)는 서버가 정한다.
// 이 파일은 node --test 로 바로 돌리므로 '@/' 경로 별칭을 쓰지 않는다.

import type { InstallmentStatus, OfferInstallment, ScheduleItem } from '../types/index.ts';

// 36은 정책이 아니라 기술 상한. 정책은 F-CTR-10 「한 달에 1번까지, 갚을 기한까지 남은 달 수 이하」, 협상 화면 최대는 12(12.17 결정 3, MAX_OFFER_INSTALLMENTS)
export const MAX_INSTALLMENTS = 36;

const isoDay = (date: Date) => date.toISOString().slice(0, 10);

/** 'YYYY-MM-DD' 이고 실제 있는 날짜인지 */
export function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && isoDay(parsed) === value;
}

/**
 * first 에서 offset 달 뒤 같은 날. 그 달에 없는 날이면 말일.
 * first 가 말일이면 계속 말일(1/31 → 2/28 → 3/31).
 */
export function monthlyDate(first: string, offset: number): string {
  const date = new Date(`${first}T00:00:00Z`);
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  const day = date.getUTCDate();
  const target = new Date(Date.UTC(year, month + offset + 1, 0));
  const sourceLast = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  if (day !== sourceLast) target.setUTCDate(Math.min(day, target.getUTCDate()));
  return isoDay(target);
}

/** 원금을 count 회로 균등하게 나눈 제안 회차(API-CTR-15 terms.installments). 조건이 틀리면 빈 배열. */
export function makeSchedule(principal: number, firstDueDate: string, count: number): OfferInstallment[] {
  if (
    !Number.isSafeInteger(principal) ||
    !Number.isInteger(count) ||
    count < 1 ||
    count > MAX_INSTALLMENTS ||
    principal < count ||
    !validDate(firstDueDate)
  ) {
    return [];
  }
  const part = Math.floor(principal / count);
  return Array.from({ length: count }, (_, i) => ({
    seq: i + 1,
    dueDate: monthlyDate(firstDueDate, i),
    amount: i === count - 1 ? principal - part * i : part,
  }));
}

/** 협상(F3a, F3b) 회차 수 상한. 피그마 F3a s1 「처음엔 똑같이 나눠요, 최대 12회까지」. 기술 상한 MAX_INSTALLMENTS 와 따로 둔다 */
export const MAX_OFFER_INSTALLMENTS = 12;

/** 'YYYY-MM-DD' 에서 days 날 뒤(음수면 앞). 잘못된 날짜면 빈 글 */
export function addDays(date: string, days: number): string {
  if (!validDate(date)) return '';
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return isoDay(value);
}

/** principal 을 count 로 똑같이 나눈 금액. 나머지 원은 마지막 회차에 더한다(합계 = 원금) */
export function evenAmounts(principal: number, count: number): number[] {
  if (!Number.isSafeInteger(principal) || !Number.isInteger(count) || count < 1 || principal < count) return [];
  const part = Math.floor(principal / count);
  return Array.from({ length: count }, (_, i) => (i === count - 1 ? principal - part * i : part));
}

/**
 * 갚을 기한(dueDate)에서 거꾸로 채운 제안 회차(API-CTR-15 terms.installments). 사용자 12.17 결정 3:
 * 마지막 회차 = 갚을 기한, 앞 회차는 한 달씩 앞(기한이 말일이면 말일 유지: 4/30 → 3/31 → 2/28, 4/15 → 3/15 → 2/15).
 * 금액은 똑같이 나누고 나머지 원은 마지막 회차. 조건이 틀리면 빈 배열
 */
export function scheduleFromDue(principal: number, dueDate: string, count: number): OfferInstallment[] {
  if (!validDate(dueDate) || count > MAX_INSTALLMENTS) return [];
  const amounts = evenAmounts(principal, count);
  return amounts.map((amount, i) => ({ seq: i + 1, dueDate: monthlyDate(dueDate, i - (count - 1)), amount }));
}

/**
 * 갚을 기한까지 고를 수 있는 최대 회차 수 = min(12, 기한에서 한 달씩 거꾸로 센 날짜 중 오늘 뒤인 것의 수).
 * 기능명세 F-CTR-10 「한 달에 1번까지, 남은 달 수 이하」와 피그마 「최대 12회까지」를 같이 지킨다. 기한이 오늘 이전이거나 잘못된 값이면 0
 */
export function maxInstallmentsUntil(dueDate: string, today: string): number {
  if (!validDate(dueDate) || !validDate(today)) return 0;
  let count = 0;
  while (count < MAX_OFFER_INSTALLMENTS && monthlyDate(dueDate, -count) > today) count += 1;
  return count;
}

/** 날짜는 그대로 두고 금액만 다시 똑같이 나눈다(「초기화」, 토스트 「10만 원씩 똑같이 나눴어요」) */
export function respread<T extends { amount: number }>(items: readonly T[], principal: number): T[] {
  const amounts = evenAmounts(principal, items.length);
  if (amounts.length !== items.length) return [...items];
  return items.map((item, i) => ({ ...item, amount: amounts[i] }));
}

/** 하루 출금 한도(1,000만 원, 설정값). 원금과 회차 금액 상한(API-CTR-15 TERMS_INVALID, 화면 경계 #14) */
export const DAILY_LIMIT_WON = 10_000_000;

/** 제안 조건에서 막을 것. 서버(TERMS_INVALID)가 다시 검사하고, 앱과 목업은 보내기 전에 먼저 본다 */
export type OfferTermsProblem = 'AMOUNT' | 'DUE_DATE' | 'COUNT' | 'SUM' | 'DATE_ORDER' | 'PAST_DATE' | 'INSTALLMENT_AMOUNT';

/**
 * API-CTR-15 규칙으로 조건을 본다: 원금 1 이상 한도 이하, 기한은 오늘 뒤, 회차 1~12, 합계 = 원금,
 * 날짜는 위에서 아래로 늘어나고 한 달에 1번까지, 첫 회차는 오늘 뒤, 마지막 회차는 기한 이하, 회차 금액 1 이상 한도 이하. 문제가 없으면 null
 */
export function offerTermsProblem(
  terms: { amount: number; dueDate: string; installments: readonly { dueDate: string; amount: number }[] },
  today: string,
): OfferTermsProblem | null {
  const { amount, dueDate, installments } = terms;
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > DAILY_LIMIT_WON) return 'AMOUNT';
  if (!validDate(dueDate) || dueDate <= today) return 'DUE_DATE';
  if (installments.length < 1 || installments.length > MAX_OFFER_INSTALLMENTS) return 'COUNT';
  if (installments.some((item) => !Number.isSafeInteger(item.amount) || item.amount < 1 || item.amount > DAILY_LIMIT_WON)) {
    return 'INSTALLMENT_AMOUNT';
  }
  if (sumAmount(installments) !== amount) return 'SUM';
  for (let i = 0; i < installments.length; i += 1) {
    const date = installments[i].dueDate;
    if (!validDate(date)) return 'DATE_ORDER';
    if (i > 0 && date.slice(0, 7) <= installments[i - 1].dueDate.slice(0, 7)) return 'DATE_ORDER';
  }
  if (installments[0].dueDate <= today) return 'PAST_DATE';
  if (installments[installments.length - 1].dueDate > dueDate) return 'DATE_ORDER';
  return null;
}

export function sumAmount(installments: readonly { amount: number }[]): number {
  return installments.reduce((total, item) => total + item.amount, 0);
}

/** 회차 합계 - 원금. 0 이면 맞음, 양수면 넘침, 음수면 모자람 (SumRow 「맞아요」 / 「1만 원 모자라요」) */
export function balanceGap(installments: readonly { amount: number }[], principal: number): number {
  return sumAmount(installments) - principal;
}

/** 회차 합계가 원금과 같은지 (InstallmentEditor 의 저장 조건) */
export function isBalanced(installments: readonly { amount: number }[], principal: number): boolean {
  return sumAmount(installments) === principal;
}

export type SplitPart = { amount: number; dueDate: string };

/** 나눌 수 있는지 볼 때 쓰는 한 줄. 서버 회차(Installment)를 그대로 넘겨도 된다 */
export type SplitSource = ScheduleItem & { status?: InstallmentStatus };

/**
 * label 회차를 parts 로 나눈 새 일정. '2' → '2-1', '2-2'.
 * 나눈 회차도 다시 나눌 수 있다(F-CTR-26). '2-1' → '2-1-1', '2-1-2'.
 * 나눈 금액의 합은 원래 회차 금액과 같아야 하고, 다 갚은 회차와 대체된 회차는 나눌 수 없다.
 * 안 바꾼 회차는 받은 줄을 그대로(상태 포함) 두어, 결과로 다시 나눌 때도 다 갚은 회차와 대체된 회차가 막힌다.
 * 나눈 조각의 상태(연체 등)는 서버가 다시 판정하므로 새 조각에는 상태가 없다.
 * 조건이 틀리면 null.
 */
export function splitInstallment(
  items: readonly SplitSource[],
  label: string,
  parts: readonly SplitPart[],
): SplitSource[] | null {
  const index = items.findIndex((item) => item.label === label);
  if (index < 0 || parts.length < 2) return null;
  const target = items[index];
  if (target.status === 'PAID' || target.status === 'SUPERSEDED') return null;
  if (parts.some((part) => !Number.isSafeInteger(part.amount) || part.amount < 1 || !validDate(part.dueDate))) {
    return null;
  }
  if (sumAmount(parts) !== target.amount) return null;

  // TODO(팀결정): 다시 나눈 회차 번호 규칙. 지금은 하이픈을 한 단계 더 붙이고 깊이 제한이 없다
  // TODO(진성민): API-CTR-29 newSchedule 은 「안 끝난 회차 전부」라 변경 요청 PR 에서 다 갚은 줄을 빼고 ScheduleItem 으로 바꾸는 함수를 더한다
  const pieces: ScheduleItem[] = parts.map((part, i) => ({
    label: `${label}-${i + 1}`,
    dueDate: part.dueDate,
    amount: part.amount,
  }));
  return [...items.slice(0, index), ...pieces, ...items.slice(index + 1)];
}

/** 회차 label 정렬용. 하이픈 단계마다 숫자로 비교하고 깊이 제한이 없다: '2' < '2-1' < '2-1-1' < '2-1-2' < '2-2' < '3' */
export function compareInstallmentLabel(a: string, b: string): number {
  const aParts = a.split('-').map(Number);
  const bParts = b.split('-').map(Number);
  const length = Math.max(aParts.length, bParts.length);
  for (let i = 0; i < length; i += 1) {
    const diff = (aParts[i] ?? 0) - (bParts[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return aParts.length - bParts.length;
}
