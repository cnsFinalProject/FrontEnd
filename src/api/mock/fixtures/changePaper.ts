// 변경 새 차용증(2판부터)의 원문 목업: 받은 요청(7m, bundleReceived.ts), 보낸 묶음(batchPaper.ts), 갚는 중 변경(7a, 7b, 7e, 7h, 7p, changeStory.ts), 도우미가 하나만 보낸 요청(helperPaper.ts)이 같이 쓴다. 주인 탁유진(27번에서 bundleReceived.ts 의 것을 옮김)
// 글은 피그마 F7m s4b 의 종이 글이고 실제 글은 서버 몫이다. 다른 점: 계약일은 날짜 대신 「두 사람 서명이 모두 끝난 날」.
// 진짜 PDF 를 만들지 않고 글을 이은 바이트를 쓴다(original.ts 와 같은 방식). 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { withComma } from '../../../domain/money.ts';
import { swapGroups } from '../../../domain/helperBundle.ts';
import { sha256Hex } from '../../../lib/sha256.ts';
import type { DevFlags } from '../../../store/devState.ts';
import type { ChangeRequest, OriginalContent, OriginalDocument, ScheduleItem } from '../../../types/index.ts';
import { ORIGINAL_COMMON_ARTICLES, ORIGINAL_NOTES, ORIGINAL_PREAMBLE, utf8Bytes } from './original.ts';

const URL_TTL_MS = 5 * 60_000;

type Person = { name: string; birthDate: string; phoneMasked: string };

/** 새 차용증 한 장에 적히는 것 */
export type PaperFacts = {
  contractId: number;
  version: number;
  documentId: number;
  /** 새 번호와 대체하는 번호 */
  contractNo: string;
  oldNo: string;
  /** 앞 차용증에 두 사람이 서명한 날 */
  oldSignedOn: string;
  /** 빌린 날과 처음 빌린 돈 */
  lentOn: string;
  principal: number;
  lender: Person;
  borrower: Person;
  change: Pick<ChangeRequest, 'before' | 'after' | 'requesterRole'>;
  /** 「2027년 2월 10일 20:14」 */
  requestedAt: string;
  acceptedAt: string;
  /** 지금까지 갚은 회차 */
  paid: readonly { label: string; amount: number; date: string }[];
};

const fullDate = (date: string) => date.split('-').map(Number);
const dayWords = (date: string) => ((d) => `${d[0]}년 ${d[1]}월 ${d[2]}일`)(fullDate(date));
const dayDots = (date: string) => `${fullDate(date).join('. ')}.`;
const won = (amount: number) => `${withComma(amount)}원`;
const sum = (items: readonly { amount: number }[]) => items.reduce((total, { amount }) => total + amount, 0);

const KST_MS = 9 * 3_600_000;
/** 「2027년 2월 10일 20:14」(한국 시간) */
export const paperTime = (at: string): string => ((kst) => `${dayWords(kst.slice(0, 10))} ${kst.slice(11, 16)}`)(new Date(Date.parse(at) + KST_MS).toISOString());

function historyLine({ lentOn, principal, paid, change }: PaperFacts): string {
  const left = `남은 돈은 ${won(sum(change.before))}이다.`;
  const lent = `채무자는 ${dayWords(lentOn)} ${won(principal)}을 빌렸다.`;
  if (paid.length === 0) return `${lent} 아직 갚은 돈은 없고 ${left}`;
  return `${lent} ${paid.map(({ label, amount, date }) => `${label}회차 ${won(amount)}은 ${dayWords(date)}`).join(', ')}에 갚았고 ${left}`;
}

function contentOf(facts: PaperFacts): OriginalContent {
  const { lender, borrower, change } = facts;
  const [asked, agreed] = change.requesterRole === 'BORROWER' ? [borrower, lender] : [lender, borrower];
  const kept = change.before.filter((old) => change.after.some((next) => next.label === old.label && next.dueDate === old.dueDate));
  return {
    parties: [
      { role: 'LENDER', name: lender.name, birthDate: lender.birthDate, phoneMasked: lender.phoneMasked, identityVerified: true },
      { role: 'BORROWER', name: borrower.name, birthDate: borrower.birthDate, phoneMasked: borrower.phoneMasked, identityVerified: true },
    ],
    replaces: `이 차용증은 ${dayWords(facts.oldSignedOn)} 두 사람이 서명한 차용증 ${facts.oldNo}${/[2459]$/.test(facts.oldNo) ? '를' : '을'} 대체하며, 이전 차용증은 이 차용증 서명일부터 효력이 없다.`,
    preamble: ORIGINAL_PREAMBLE,
    articles: [
      { no: 1, title: '차용일과 지급', body: `차용일은 ${dayWords(facts.lentOn)}로 하며, 채권자는 채무자에게 위 금액을 이체하여 지급한다. 이체가 확인된 때 대여가 실행된 것으로 본다.` },
      { no: 2, title: '변제 방법', body: `채무자는 남은 돈 ${won(sum(change.before))}을 다음과 같이 ${change.after.length}회에 나누어 채권자에게 변제한다.` },
      ...ORIGINAL_COMMON_ARTICLES,
      {
        no: 5,
        title: '체결 방식',
        body: `이 계약은 ${asked.name}의 변경 요청(${facts.requestedAt})과 ${agreed.name}의 수락(${facts.acceptedAt})을 거쳐 각자의 기기에서 본인인증 후 전자서명하는 방식으로 체결한다.`,
      },
      { no: 6, title: '지금까지 거래', body: historyLine(facts) },
      { no: 7, title: '바뀐 내용', body: '' },
    ],
    changes: {
      article: 7,
      rows: swapGroups(change).flatMap(({ target, rows }) =>
        rows.map((row, index) => {
          const moved = rows.length === 1 && row.dueDate !== target.dueDate;
          return {
            label: row.label,
            before: index > 0 ? null : moved ? dayDots(target.dueDate) : `${target.label}회차 ${won(target.amount)}`,
            after: moved ? dayDots(row.dueDate) : won(row.amount),
          };
        }),
      ),
      note: kept.map((one: ScheduleItem) => `${one.label}회차 ${dayWords(one.dueDate)} ${won(one.amount)}은 그대로다.`).join(' ') || null,
    },
    notes: [...ORIGINAL_NOTES],
    contractDateLine: '계약일 두 사람 서명이 모두 끝난 날',
  };
}

const termsOf = ({ principal, change }: PaperFacts) => ({ amount: principal, installments: change.after });

/** 새 차용증 원문 「PDF」 바이트. 진짜 PDF 가 아니라 글을 이은 것 */
export function changePaperBytes(facts: PaperFacts): Uint8Array {
  return utf8Bytes(`%PDF-1.7 baroborrow mock change paper\n${JSON.stringify({ contractNo: facts.contractNo, terms: termsOf(facts), content: contentOf(facts) })}\n%%EOF`);
}

/** API-DOC-01 type=ORIGINAL&version=n. 원문 스위치(만드는 중, 지문 다름)는 처음 차용증과 같다 */
export function changePaperDocument(facts: PaperFacts, flags: DevFlags, clock: number): OriginalDocument {
  const { contractId, version } = facts;
  const ready = !flags.originalGenerating;
  const hash = ready ? sha256Hex(changePaperBytes(facts)) : null;
  return {
    documentId: facts.documentId,
    contractNo: facts.contractNo,
    docHash: hash && flags.originalHashMismatch ? sha256Hex(utf8Bytes(`${hash}:other`)) : hash,
    url: ready ? `https://example.invalid/mock-original/${contractId}-${version}.pdf` : null,
    urlExpiresAt: ready ? new Date(clock + URL_TTL_MS).toISOString() : null,
    status: ready ? 'READY' : 'GENERATING',
    downloadable: false,
    terms: termsOf(facts),
    content: contentOf(facts),
  };
}
