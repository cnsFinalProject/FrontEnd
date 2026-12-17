// 받은 제안과 직전 제안 비교(바뀐 칸 줄 긋기), 주인 진성민
// 서버 changedFields 이름 규칙이 정해지지 않아(MISSING.md M3) API-CTR-17 협상 기록의 직전 제안과 앱이 직접 비교한다.
// 화면 칸: 빌릴 돈(amount), 갚을 기한(dueDate), 첫 갚는 날(첫 회차 날짜), 회차 수. 이 파일은 node --test 로도 읽는다.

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

export function hasChanges(changes: TermsChanges): boolean {
  return Object.keys(changes).length > 0;
}
