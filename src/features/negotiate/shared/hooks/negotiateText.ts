// 협상 화면 글 만들기(순수 함수), 주인 진성민
// 알림창 본문(「30만 원, 4월 30일까지 3번. 보내면 고칠 수 없어요.」), 남은 시간 「23:58」, 날짜 글. 금액은 moneyText(「30만 원」).
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { kstDateOf, longDate, shortDate } from '../../../../domain/dates.ts';
import { moneyText } from '../../../../domain/money.ts';
import type { Offer, OfferTerms } from '../../../../types/index.ts';
import { evenPart } from './offerForm.ts';

/** 남은 시간 「23:58」(시:분, 분 아래 버림). 지났으면 「0:00」 */
export function hourMinuteLeft(ms: number): string {
  const minutes = Math.floor(Math.max(0, ms) / 60_000);
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
}

/** 같은 날의 1년 뒤('YYYY-MM-DD' 글자 비교용) */
const yearAfter = (date: string) => `${Number(date.slice(0, 4)) + 1}${date.slice(4)}`;

/**
 * 「4월 30일」만으로 헷갈리는 날인지. base(제안을 보낸 날, 쓰는 중이면 오늘)부터 1년 안이면 다가오는 그날 하나뿐이라 아니고,
 * 그보다 멀거나 지난 날이면 해를 붙인다. 갚을 기한은 명세에 끝이 없다(F-CTR-10 「오늘 이후」)
 */
export function needsYear(date: string, base: string): boolean {
  // 기준 날을 모르면 헷갈릴 수 있으니 해를 붙인다
  if (!base) return true;
  return date < base || date >= yearAfter(base);
}

/** 「4월 30일」, 헷갈리면 「2028년 4월 30일」 */
export function dayText(date: string, base: string): string {
  return needsYear(date, base) ? `${date.slice(0, 4)}년 ${longDate(date)}` : longDate(date);
}

/** 회차 줄 「2/28」, 헷갈리면 「2028.02.28」 */
export function shortDay(date: string, base: string): string {
  return needsYear(date, base) ? dotDay(date) : shortDate(date);
}

/** 바뀐 날짜의 이전 글과 새 글. 해가 서로 다르면 둘 다 「2027.04.30 → 2028.04.30」(같은 글로 보이지 않게. 「2028년 4월 30일」은 360 폭 한 줄에 들어가지 않아 쓰기 칸과 같은 점 표기) */
export function changedDays(before: string, after: string, base: string): { before: string; after: string } {
  const full = before.slice(0, 4) !== after.slice(0, 4) || needsYear(before, base) || needsYear(after, base);
  return full ? { before: dotDay(before), after: dotDay(after) } : { before: longDate(before), after: longDate(after) };
}

/** 「30만 원, 4월 30일까지 3번」. today = 쓰는 날 */
export function termsLine(terms: OfferTerms, today: string): string {
  return `${moneyText(terms.amount)}, ${dayText(terms.dueDate, today)}까지 ${terms.installments.length}번`;
}

/** 금액이 모두 같으면 「, 매달 10만 원」, 다르거나 한 번에 갚으면 빈 글 */
function monthlyPart(terms: OfferTerms): string {
  if (terms.installments.length < 2) return '';
  const part = evenPart(terms.installments);
  return part === null ? '' : `, 매달 ${moneyText(part)}`;
}

/** F3a a2 「30만 원, 4월 30일까지 3번. 보내면 고칠 수 없어요.」 */
export function sendFirstBody(terms: OfferTerms, today: string): string {
  return `${termsLine(terms, today)}. 보내면 고칠 수 없어요.`;
}

/**
 * F3a a2b, F3b a4 「30만 원, 4월 15일까지 3번, 매달 10만 원. …」. 피그마의 끝 문장 「협상 3/5를 써요」는 사용자 12.17 결정 1(서버 counterRemaining 그대로)로
 * 「지금 역제안이 N번 남았어요」(12.16 F3f 「역제안 4번 남았어요」 글)로 바꾼다. 보낸 뒤 몇 번이 남을지는 앱이 세지 않는다(첫 제안, 거둔 제안을 셀지는 서버가 정함).
 * 남은 수를 모르면(null) 그 문장을 뺀다
 */
export function sendCounterBody(terms: OfferTerms, counterRemaining: number | null | undefined, today: string): string {
  const left = typeof counterRemaining === 'number' ? ` 지금 역제안이 ${counterRemaining}번 남았어요.` : '';
  return `${termsLine(terms, today)}${monthlyPart(terms)}.${left}`;
}

/** F3a a4 「30만 원, 3번, 매달 10만 원(1/31, 2/28, 3/31). 합의하면 이 조건으로 차용증 원문이 만들어져요.」. offeredOn = 제안을 보낸 날(판의 날짜 글과 같게) */
export function agreeBorrowerBody(terms: OfferTerms, offeredOn: string): string {
  const dates = terms.installments.map((item) => shortDay(item.dueDate, offeredOn)).join(', ');
  return `${moneyText(terms.amount)}, ${terms.installments.length}번${monthlyPart(terms)}(${dates}). 합의하면 이 조건으로 차용증 원문이 만들어져요.`;
}

/** F3a a1, F3b a7 본문. 「회차 금액을 더하면 25만 원이에요. 빌릴 돈 30만 원과 같아야 보낼 수 있어요.」 */
export function sumMismatchBody(sum: number, amount: number, amountLabel: string): string {
  return `회차 금액을 더하면 ${moneyText(sum)}이에요. ${amountLabel} ${moneyText(amount)}과 같아야 보낼 수 있어요.`;
}

/** 「2027.04.30」 */
export function dotDay(date: string): string {
  return date.replace(/-/g, '.');
}

/** 제안을 보낸 날(한국 날짜). 그 제안의 날짜 글에 해를 붙일지의 기준. 시각이 없거나 읽을 수 없으면 빈 글(해를 붙임) */
export function offeredOn(offer: { createdAt?: Offer['createdAt'] | null }): string {
  const time = offer.createdAt ? Date.parse(offer.createdAt) : NaN;
  return Number.isNaN(time) ? '' : kstDateOf(time);
}
