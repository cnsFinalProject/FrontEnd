// 협상 화면 글 만들기(순수 함수), 주인 진성민
// 알림창 본문(「30만 원, 4월 30일까지 3번. 보내면 고칠 수 없어요.」), 남은 시간 「23:58」, 날짜 글. 금액은 moneyText(「30만 원」).
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { longDate, shortDate } from '../../../../domain/dates.ts';
import { moneyText } from '../../../../domain/money.ts';
import type { OfferTerms } from '../../../../types/index.ts';
import { evenPart } from './offerForm.ts';

/** 남은 시간 「23:58」(시:분, 분 아래 버림). 지났으면 「0:00」 */
export function hourMinuteLeft(ms: number): string {
  const minutes = Math.floor(Math.max(0, ms) / 60_000);
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
}

/** 「30만 원, 4월 30일까지 3번」 */
export function termsLine(terms: OfferTerms): string {
  return `${moneyText(terms.amount)}, ${longDate(terms.dueDate)}까지 ${terms.installments.length}번`;
}

/** 금액이 모두 같으면 「, 매달 10만 원」, 다르면 빈 글 */
function monthlyPart(terms: OfferTerms): string {
  const part = evenPart(terms.installments);
  return part === null ? '' : `, 매달 ${moneyText(part)}`;
}

/** F3a a2 「30만 원, 4월 30일까지 3번. 보내면 고칠 수 없어요.」 */
export function sendFirstBody(terms: OfferTerms): string {
  return `${termsLine(terms)}. 보내면 고칠 수 없어요.`;
}

/**
 * F3a a2b, F3b a4 「30만 원, 4월 15일까지 3번, 매달 10만 원. …」. 피그마의 끝 문장 「협상 3/5를 써요」는 사용자 12.17 결정 1(서버 counterRemaining 그대로)로
 * 「지금 역제안이 N번 남았어요」(12.16 F3f 「역제안 4번 남았어요」 글)로 바꾼다. 보낸 뒤 몇 번이 남을지는 앱이 세지 않는다(첫 제안, 거둔 제안을 셀지는 서버가 정함).
 * 남은 수를 모르면(null) 그 문장을 뺀다
 */
export function sendCounterBody(terms: OfferTerms, counterRemaining: number | null | undefined): string {
  const left = typeof counterRemaining === 'number' ? ` 지금 역제안이 ${counterRemaining}번 남았어요.` : '';
  return `${termsLine(terms)}${monthlyPart(terms)}.${left}`;
}

/** F3a a4 「30만 원, 3번, 매달 10만 원(1/31, 2/28, 3/31). 합의하면 이 조건으로 차용증 원문이 만들어져요.」 */
export function agreeBorrowerBody(terms: OfferTerms): string {
  const dates = terms.installments.map((item) => shortDate(item.dueDate)).join(', ');
  return `${moneyText(terms.amount)}, ${terms.installments.length}번${monthlyPart(terms)}(${dates}). 합의하면 이 조건으로 차용증 원문이 만들어져요.`;
}

/** F3a a1, F3b a7 본문. 「회차 금액을 더하면 25만 원이에요. 빌릴 돈 30만 원과 같아야 보낼 수 있어요.」 */
export function sumMismatchBody(sum: number, amount: number, amountLabel: string): string {
  return `회차 금액을 더하면 ${moneyText(sum)}이에요. ${amountLabel} ${moneyText(amount)}과 같아야 보낼 수 있어요.`;
}

/** 「4월 30일」 */
export const dayText = longDate;
/** 「2/28」 */
export const shortDay = shortDate;
/** 「2027.04.30」 */
export function dotDay(date: string): string {
  return date.replace(/-/g, '.');
}
