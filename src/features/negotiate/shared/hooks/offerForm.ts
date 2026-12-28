// 조건 쓰기 칸 상태(순수 함수): 빌릴 돈, 갚을 기한, 회차 수, 회차별 금액, 주인 진성민
// F3a s1(첫 제안), s4(고쳐서 다시 보내기), F3b s2(역제안 쓰기)가 같이 쓴다. 화면 훅은 parts/OfferForm.tsx 가 이 함수로 상태를 바꾼다.
// 규칙(사용자 12.17 결정 3): 회차 날짜는 갚을 기한에서 한 달씩 거꾸로(scheduleFromDue), 최대 회차 min(12, 남은 달 수),
// 빌릴 돈, 기한, 회차 수가 바뀌면 똑같이 다시 나누고, 회차별 금액을 고친 것은 그 셋이 바뀔 때까지 둔다(같은 값을 다시 정하는 것은 바뀐 것이 아님).
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import {
  addDays,
  DAILY_LIMIT_WON,
  isBalanced,
  MAX_OFFER_INSTALLMENTS,
  maxInstallmentsUntil,
  offerTermsProblem,
  respread,
  scheduleFromDue,
  type OfferTermsProblem,
} from '../../../../domain/schedule.ts';
import type { Offer, OfferInstallment, OfferTerms, PartyRole } from '../../../../types/index.ts';

export type OfferFormState = {
  /** 아직 안 적었으면 null */
  amount: number | null;
  /** 'YYYY-MM-DD'. 아직 안 골랐으면 null */
  dueDate: string | null;
  count: number;
  /** 빌릴 돈과 기한이 다 있어야 채워진다 */
  installments: OfferInstallment[];
};

/** 피그마 F3a s1 기본 회차 수 */
export const DEFAULT_COUNT = 3;

/**
 * 쓰기 구역(내 차례)을 열 때 칸에 채울 조건. 내가 거둔 제안(WITHDRAWN)과, 다시 협상(API-CTR-21)으로 풀린 합의안(ACCEPTED, 누가 보냈든)만 채운다.
 * 상대가 거둔 제안은 볼 수 없는 것이고(F-CTR-12), 그 밖의 상태는 합의한 조건인지 알 수 없어 빈 칸으로 둔다.
 * 지난 날짜가 있어도 그대로 채운다. 보내기는 formProblem 이 막고, 기한이나 회차 수를 다시 고르면 날짜를 새로 나눈다
 */
export function refillTerms(latest: Pick<Offer, 'proposerRole' | 'status' | 'terms'> | null | undefined, myRole: PartyRole): OfferTerms | null {
  if (!latest) return null;
  const withdrawnByMe = latest.status === 'WITHDRAWN' && latest.proposerRole === myRole;
  return withdrawnByMe || latest.status === 'ACCEPTED' ? latest.terms : null;
}

/** 채운 조건으로 시작(역제안, refillTerms). 없으면 빈 칸(첫 제안) */
export function formFromTerms(terms: OfferTerms | null | undefined): OfferFormState {
  if (!terms) return { amount: null, dueDate: null, count: DEFAULT_COUNT, installments: [] };
  return {
    amount: terms.amount,
    dueDate: terms.dueDate,
    count: terms.installments.length || DEFAULT_COUNT,
    installments: terms.installments.map((item) => ({ ...item })),
  };
}

/** 갚을 기한으로 고를 수 있는 최대 회차. 기한이 없으면 12 */
export function maxCountOf(state: Pick<OfferFormState, 'dueDate'>, today: string): number {
  return state.dueDate ? maxInstallmentsUntil(state.dueDate, today) : MAX_OFFER_INSTALLMENTS;
}

/** 갚을 기한으로 고를 수 있는 첫날(내일) */
export function firstSelectableDue(today: string): string {
  return addDays(today, 1);
}

/** 빌릴 돈, 기한, 회차 수로 다시 똑같이 나눈다. 회차 수는 1 이상 최대 이하, 원금보다 많지 않게 */
function resplit(state: OfferFormState, today: string): OfferFormState {
  const max = Math.max(1, maxCountOf(state, today));
  let count = Math.min(Math.max(1, state.count), max);
  if (state.amount !== null && state.amount > 0) count = Math.min(count, state.amount);
  const installments = state.amount !== null && state.amount > 0 && state.dueDate ? scheduleFromDue(state.amount, state.dueDate, count) : [];
  return { ...state, count, installments };
}

/** 이미 나눈 회차가 있고(지난 날짜 없이) 그 회차 수를 그대로 쓸 수 있는지. 그러면 같은 값을 다시 정해도 고친 회차 금액을 그대로 둔다 */
function hasValidSplit(state: OfferFormState, today: string): boolean {
  const [first] = state.installments;
  return first !== undefined && first.dueDate > today && state.installments.length === state.count && state.count <= maxCountOf(state, today);
}

export function setAmount(state: OfferFormState, amount: number, today: string): OfferFormState {
  if (amount === state.amount && hasValidSplit(state, today)) return state;
  return resplit({ ...state, amount }, today);
}

export function setDueDate(state: OfferFormState, dueDate: string, today: string): OfferFormState {
  if (dueDate === state.dueDate && hasValidSplit(state, today)) return state;
  return resplit({ ...state, dueDate }, today);
}

export function setCount(state: OfferFormState, count: number, today: string): OfferFormState {
  return resplit({ ...state, count }, today);
}

/** 회차 하나의 금액을 고친다. 합계는 맞추지 않는다(합계 줄과 보내기 막기가 알림) */
export function setInstallmentAmount(state: OfferFormState, seq: number, amount: number): OfferFormState {
  return { ...state, installments: state.installments.map((item) => (item.seq === seq ? { ...item, amount } : item)) };
}

/** 「초기화」: 날짜는 두고 금액만 똑같이 */
export function resetAmounts(state: OfferFormState): OfferFormState {
  if (state.amount === null) return state;
  return { ...state, installments: respread(state.installments, state.amount) };
}

/** 보낼 수 있는 조건. 빌릴 돈과 기한이 없으면 null */
export function formTerms(state: OfferFormState): OfferTerms | null {
  if (state.amount === null || !state.dueDate || state.installments.length === 0) return null;
  return { amount: state.amount, dueDate: state.dueDate, installments: state.installments };
}

/**
 * 보내기 전에 막을 것. MISSING_AMOUNT, MISSING_DUE 는 칸이 비었을 때. SUM 은 화면이 알림창(F3a a1, F3b a7)으로.
 * INSTALLMENT_ZERO 는 회차 금액을 0 원으로 고친 것(서버 규칙으로는 INSTALLMENT_AMOUNT 와 같지만 안내 글이 달라 나눈다)
 */
export type FormProblem = 'MISSING_AMOUNT' | 'MISSING_DUE' | 'INSTALLMENT_ZERO' | OfferTermsProblem;

export function formProblem(state: OfferFormState, today: string): FormProblem | null {
  if (state.amount === null || state.amount <= 0) return 'MISSING_AMOUNT';
  if (!state.dueDate) return 'MISSING_DUE';
  const terms = formTerms(state);
  if (!terms) return 'COUNT';
  const problem = offerTermsProblem(terms, today);
  if (problem === 'INSTALLMENT_AMOUNT' && terms.installments.some((item) => item.amount < 1)) return 'INSTALLMENT_ZERO';
  return problem;
}

/** 합계가 빌릴 돈과 같은지(SumRow, a1/a7) */
export function formBalanced(state: OfferFormState): boolean {
  return state.amount !== null && isBalanced(state.installments, state.amount);
}

/** 원금 상한(하루 출금 한도 1,000만 원) 안인지. 빌릴 돈 칸 아래 글 */
export function amountTooLarge(amount: number | null): boolean {
  return amount !== null && amount > DAILY_LIMIT_WON;
}

/** 모든 회차 금액이 같으면 그 금액(알림창 「매달 10만 원」), 다르면 null */
export function evenPart(installments: readonly { amount: number }[]): number | null {
  if (installments.length === 0) return null;
  const first = installments[0].amount;
  return installments.every((item) => item.amount === first) ? first : null;
}
