// 받은 제안과 직전 제안 비교(바뀐 칸 줄 긋기), 주인 진성민
// 서버 changedFields 이름 규칙이 정해지지 않아(MISSING.md M3) API-CTR-17 협상 기록의 직전 제안과 앱이 직접 비교한다.
// 화면 칸: 빌릴 돈(amount), 갚을 기한(dueDate), 첫 갚는 날(첫 회차 날짜), 회차 수. 회차 줄은 changedLines 가 따로 고른다. 이 파일은 node --test 로도 읽는다.

import type { Offer, OfferTerms } from '../../../../types/index.ts';

export type TermsChange<T> = { before: T; after: T };

export type TermsChanges = {
  amount?: TermsChange<number>;
  dueDate?: TermsChange<string>;
  firstDate?: TermsChange<string>;
  count?: TermsChange<number>;
};

/** 직전 제안 = 기록에서 target 앞에 있는 제안 중 거두지 않은 마지막 것. 없으면 null */
export function previousOffer(items: readonly Offer[], target: Pick<Offer, 'offerId'>): Offer | null {
  const index = items.findIndex((item) => item.offerId === target.offerId);
  const before = index < 0 ? items : items.slice(0, index);
  for (let i = before.length - 1; i >= 0; i -= 1) if (before[i].status !== 'WITHDRAWN') return before[i];
  return null;
}

/** 바뀐 칸만 담는다. previous 가 없으면 빈 객체 */
export function termsChanges(previous: OfferTerms | null | undefined, next: OfferTerms): TermsChanges {
  if (!previous) return {};
  const changes: TermsChanges = {};
  if (previous.amount !== next.amount) changes.amount = { before: previous.amount, after: next.amount };
  if (previous.dueDate !== next.dueDate) changes.dueDate = { before: previous.dueDate, after: next.dueDate };
  const beforeFirst = previous.installments[0]?.dueDate;
  const afterFirst = next.installments[0]?.dueDate;
  if (beforeFirst && afterFirst && beforeFirst !== afterFirst) changes.firstDate = { before: beforeFirst, after: afterFirst };
  if (previous.installments.length !== next.installments.length) {
    changes.count = { before: previous.installments.length, after: next.installments.length };
  }
  return changes;
}

/** 회차 줄에서 바뀐 값의 이전 값. 바뀌지 않은 쪽은 없음 */
export type LineBefore = { amount?: number; dueDate?: string };

/** 똑같이 나눈 금액인지(나머지 원은 마지막 회차) */
export function isEvenSplit(terms: OfferTerms): boolean {
  const part = Math.floor(terms.amount / terms.installments.length);
  return terms.installments.every((item, i) => i === terms.installments.length - 1 || item.amount === part);
}

/**
 * 위 칸(빌릴 돈, 기한, 첫 날, 회차 수)만으로 알 수 없는 회차 줄의 변경. 회차 번호(seq) → 이전 값.
 * - 회차 수가 바뀌면 맞댈 줄이 없어 고르지 않는다(회차 칸이 알림)
 * - 빌릴 돈이 바뀌어 똑같이 나눈 금액만 달라진 것, 기한이나 첫 날이 바뀌어 날짜가 같이 밀린 것은 위 칸이 이미 알린다(피그마 F3a s3 의 회차 줄에 표시 없음)
 */
export function changedLines(previous: OfferTerms | null | undefined, next: OfferTerms): ReadonlyMap<number, LineBefore> {
  const lines = new Map<number, LineBefore>();
  if (!previous || previous.installments.length !== next.installments.length) return lines;
  const changes = termsChanges(previous, next);
  const amountExplained = changes.amount !== undefined && isEvenSplit(previous) && isEvenSplit(next);
  const dateExplained = changes.dueDate !== undefined || changes.firstDate !== undefined;
  next.installments.forEach((item, i) => {
    const before = previous.installments[i];
    const line: LineBefore = {};
    if (!amountExplained && before.amount !== item.amount) line.amount = before.amount;
    if (!dateExplained && before.dueDate !== item.dueDate) line.dueDate = before.dueDate;
    if (line.amount !== undefined || line.dueDate !== undefined) lines.set(item.seq, line);
  });
  return lines;
}

export function hasChanges(changes: TermsChanges): boolean {
  return Object.keys(changes).length > 0;
}
