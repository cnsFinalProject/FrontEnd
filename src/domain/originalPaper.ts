// 서명 전 원문(F4c s1 요약, s2 원문 종이)의 글 만들기(순수 함수), 주인 진성민
// 피그마 「1208 프론트」 F4c s1 1860:2123, s2 1860:2153. 요약은 원문 조건(API-DOC-01 terms)에서만 뽑는다(F-CTR-16 「요약과 원문이 다를 수 없다」).
// 이 파일은 node --test 로 바로 돌리므로 '@/' 경로 별칭을 쓰지 않는다.

import type { DocumentSignature, OriginalTerms, PartyRole } from '../types/index.ts';
import { longDate } from './dates.ts';
import { koreanWon } from './koreanWon.ts';
import { moneyText, withComma } from './money.ts';

/** 요약 회차 한 줄: 「1회차」, 「1월 31일」, 「10만 원」 */
export type SummaryLine = { key: string; name: string; date: string; amount: string };

export function summaryLines(terms: OriginalTerms): SummaryLine[] {
  return terms.installments.map((item, i) => ({
    key: `${item.label}-${i}`,
    name: `${item.label}회차`,
    date: longDate(item.dueDate),
    amount: moneyText(item.amount),
  }));
}

/** 'YYYY-MM-DD' → 「2027. 1. 31.」(원문 제2조 표). 잘못된 값은 빈 글 */
export function paperDate(date: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return '';
  return `${match[1]}. ${Number(match[2])}. ${Number(match[3])}.`;
}

/** 'YYYY-MM-DD' → 「1999.03.15생」. 잘못된 값은 빈 글 */
export function paperBirth(date: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? `${date.replace(/-/g, '.')}생` : '';
}

/** 「금 삼십만 원정 (₩300,000)」(F-CTR-17 한글과 숫자를 함께). 0 이하면 빈 글 */
export function paperAmount(won: number): string {
  const read = koreanWon(won);
  if (!read) return '';
  return `금 ${read.replace(/ 원$/, ' 원정')} (₩${withComma(won)})`;
}

/** 「100,000원」(원문 표) */
export function paperWon(won: number): string {
  return `${withComma(won)}원`;
}

export const ROLE_TITLE: Record<PartyRole, string> = { LENDER: '채권자', BORROWER: '채무자' };

/** 원문 맨 아래 서명 상태 줄: 「채권자 박도윤 / 내 서명 차례」 */
export type SignerLine = { role: PartyRole; label: string; state: string; mine: boolean };

/**
 * 서명 상태 줄. 서명한 사람은 「서명했어요」, 아직이면 나는 「내 서명 차례」, 상대는 「서명 전」.
 * 서명 시각은 원문에 적지 않는다(체결 화면 s4 에서 서버 시각으로 보임)
 */
export function signerLines(parties: { role: PartyRole; name: string }[], myRole: PartyRole, signatures: DocumentSignature[]): SignerLine[] {
  return parties.map((party) => {
    const mine = party.role === myRole;
    const signed = signatures.some((item) => item.role === party.role);
    return { role: party.role, label: `${ROLE_TITLE[party.role]} ${party.name}`, state: signed ? '서명했어요' : mine ? '내 서명 차례' : '서명 전', mine };
  });
}
