// 회차 계산 · 주인: 진성민
// 프로토타입 domain/schedule.js 에서 지금 규칙만 옮겼다.
// - 균등 분할, 나머지는 마지막 회차에 더해 합계 = 원금
// - 나눈 회차는 '2-1', '2-2' 처럼 하이픈 번호. 나눈 회차를 다시 나누면 '2-1-1', '2-1-2'(F-CTR-27)
// 일부 납부, 앱 밖 송금 같은 없어진 규칙은 옮기지 않았다.
// 이 파일은 node --test 로 바로 돌리므로 '@/' 경로 별칭을 쓰지 않는다.

import type { Installment } from '../types/index.ts';

// TODO(팀결정): 36은 정책이 아니라 기술 상한(임시). 정책은 F-CTR-10 「한 달에 1번까지, 갚을 기한까지 남은 달 수 이하」(정해짐), 화면 최대(12 / 99)는 팀 확인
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

/** 원금을 count 회로 균등하게 나눈 일정. 조건이 틀리면 빈 배열. */
export function makeSchedule(principal: number, firstDueDate: string, count: number): Installment[] {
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
    no: String(i + 1),
    amount: i === count - 1 ? principal - part * i : part,
    dueDate: monthlyDate(firstDueDate, i),
    status: 'upcoming' as const,
  }));
}

export function sumAmount(installments: readonly Pick<Installment, 'amount'>[]): number {
  return installments.reduce((total, item) => total + item.amount, 0);
}

/** 회차 합계가 원금과 같은지 (InstallmentEditor 의 저장 조건) */
export function isBalanced(installments: readonly Pick<Installment, 'amount'>[], principal: number): boolean {
  return sumAmount(installments) === principal;
}

export type SplitPart = { amount: number; dueDate: string };

/**
 * no 회차를 parts 로 나눈다. '2' → '2-1', '2-2'.
 * 나눈 회차도 다시 나눌 수 있다(F-CTR-27). '2-1' → '2-1-1', '2-1-2'.
 * 나눈 조각은 원래 회차 상태를 이어받는다(연체 회차를 나누면 조각도 연체).
 * 나눈 금액의 합은 원래 회차 금액과 같아야 하고, 다 갚은 회차는 나눌 수 없다.
 * 조건이 틀리면 null.
 */
export function splitInstallment(
  installments: readonly Installment[],
  no: string,
  parts: readonly SplitPart[],
): Installment[] | null {
  const index = installments.findIndex((item) => item.no === no);
  if (index < 0 || parts.length < 2) return null;
  const target = installments[index];
  if (target.status === 'paid') return null;
  if (parts.some((part) => !Number.isSafeInteger(part.amount) || part.amount < 1 || !validDate(part.dueDate))) {
    return null;
  }
  if (sumAmount(parts) !== target.amount) return null;

  // TODO(팀결정): 다시 나눈 회차 번호 규칙·나누기 한도. 지금은 하이픈을 한 단계 더 붙이고 깊이 제한이 없다
  const pieces: Installment[] = parts.map((part, i) => ({
    no: `${no}-${i + 1}`,
    amount: part.amount,
    dueDate: part.dueDate,
    status: target.status,
  }));
  return [...installments.slice(0, index), ...pieces, ...installments.slice(index + 1)];
}

/** 회차 번호 정렬용. 하이픈 단계마다 숫자로 비교하고 깊이 제한이 없다: '2' < '2-1' < '2-1-1' < '2-1-2' < '2-2' < '3' */
export function compareInstallmentNo(a: string, b: string): number {
  const aParts = a.split('-').map(Number);
  const bParts = b.split('-').map(Number);
  const length = Math.max(aParts.length, bParts.length);
  for (let i = 0; i < length; i += 1) {
    const diff = (aParts[i] ?? 0) - (bParts[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return aParts.length - bParts.length;
}
