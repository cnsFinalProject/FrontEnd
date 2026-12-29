// 7d s2 「약속 문서」와 7n 새 차용증 보기의 차용증: 지금 약속의 차용증과 대체된 이전 차용증들. 주인 진성민(4.6.4, 4.6.12)
// 모두 서버 값이다(문서 목록 API-DOC-02, 요청 API-CTR-33). 모르는 줄은 만들지 않는다. 문서확인번호는 차용증 보기(F4n)처럼 보이지 않는다(12.08). 이전 차용증의 금액과 회차 수(피그마 「30만 원, 3회」)는 목록에 없어 그리지 않는다(src/api/MISSING.md).
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import type { ChangeHistory, ChangeRequest, DocumentItem, DocumentList, Installment, PartyRole, SignedDocument } from '../types/index.ts';
import { currentContractDocument, installmentName } from './contractDetail.ts';
import { kstDateOf } from './dates.ts';
import { piecesWord, swapGroups } from './helperBundle.ts';
import { formatDeadline, parseDeadline } from './remaining.ts';
import { signatureText, signedLine } from './signedPaper.ts';

export type ChangedPaper = {
  key: string;
  /** 판 번호. 없으면 PDF 를 열 수 없다 */
  version: number | null;
  /** 지금 약속의 차용증. 아니면 대체됨 */
  live: boolean;
  docNo: string;
  signed: string;
  lines: { label: string; value: string }[];
  status: DocumentItem['status'];
};

const whoWhen = (name: string, at: string | null | undefined): string | null => {
  const time = parseDeadline(at);
  return time === null ? null : `${name}, ${formatDeadline(time)}`;
};

/** 두 사람이 서명한 차용증만: 지금 판이 먼저, 그 뒤 새 판부터 */
export function signedPapers(items: readonly DocumentItem[]): DocumentItem[] {
  const live = currentContractDocument(items);
  return items.filter((item) => item.kind === 'SIGNED' && item.signedAt != null).sort((a, b) => Number(b === live) - Number(a === live) || (b.version ?? 0) - (a.version ?? 0));
}

/** 차용증 카드의 글. change 는 그 판을 만든 요청이고 그 판에만 제안과 수락 줄을 붙인다 */
export function changedPapers(list: DocumentList, change: ChangeRequest, names: Readonly<Record<PartyRole, string>>): ChangedPaper[] {
  const live = currentContractDocument(list.items);
  const acceptor: PartyRole = change.requesterRole === 'LENDER' ? 'BORROWER' : 'LENDER';
  return signedPapers(list.items).map((item) => {
    const mine = item.changeId === change.changeId;
    const lines = [
      ['제안', mine ? whoWhen(names[change.requesterRole], change.createdAt) : null],
      ['수락', mine ? whoWhen(names[acceptor], change.answeredAt) : null],
      ['서명', item === live ? signatureText(list.signatureRecord, item) : null],
    ] as const;
    return {
      key: String(item.documentId),
      version: item.version,
      live: item === live,
      docNo: item.docNo,
      signed: signedLine(item.signedAt),
      lines: lines.flatMap(([label, value]) => (value ? [{ label, value }] : [])),
      status: item.status,
    };
  });
}

// ─── 7n 새 차용증 보기(4.6.12) ───────────────────────────

/** 갚는 중 바꾼 적이 있는 약속인지. 아니면 차용증 보기(F4n) 그대로 */
export const hasChangedPaper = (papers: readonly DocumentItem[]): boolean => papers.length > 1 || papers.some(({ changeId }) => changeId != null);

/** 판 고르기 칩. 둘이면 피그마 그대로, 셋부터는 처음과 몇 번째인지로 나눈다 */
export function paperName(papers: readonly DocumentItem[], item: DocumentItem): string {
  if (item === papers[0]) return '새 차용증';
  if (papers.length === 2) return '이전 차용증';
  return item.changeId == null ? '처음 차용증' : `${item.version}번째 차용증`;
}

/** 이 판을 만든 적용된 요청. 이력을 못 읽었거나 처음 차용증이면 null */
export const changeOf = (history: Pick<ChangeHistory, 'groups'> | undefined, item: Pick<DocumentItem, 'changeId'>): ChangeRequest | null =>
  item.changeId == null ? null : (history?.groups.flatMap(({ requests }) => requests).find(({ changeId }) => changeId === item.changeId) ?? null);

/** 머리 큰 문장 「2회차를 나눈 새 차용증이에요」. 요청을 모르면 문서 목록의 종류로만 말한다 */
export function newPaperTitle(change: Pick<ChangeRequest, 'before' | 'after'> | null, item: Pick<DocumentItem, 'changeType'>): string {
  const [group, another] = change ? swapGroups(change) : [];
  if (group && another) return '일정을 바꾼\n새 차용증이에요';
  if (group) {
    const how = group.rows.length > 1 ? (group.rows.length > 2 ? `${piecesWord(group.rows.length)} 나눈` : '나눈') : group.rows[0]?.dueDate !== group.target.dueDate ? '미룬' : '바꾼';
    return `${installmentName(group.target.label)}를 ${how}\n새 차용증이에요`;
  }
  return `${item.changeType === 'SPLIT' ? '회차를 나눈' : item.changeType === 'POSTPONE' ? '날짜를 미룬' : '일정을 바꾼'}\n새 차용증이에요`;
}

/** 숫자로 끝나는 문서번호 뒤 「은/는」. 이, 사, 오, 구로 읽으면 는 */
const topicOf = (docNo: string): string => (/[2459]$/.test(docNo) ? '는' : '은');

/** 카드의 대체 문구 「2026년 11월 19일 두 사람이 서명한 / L-20261119-0042 는 2월 11일 09:20부터 / 효력이 없어요」. 시각을 모르면 null */
export function replacesText(papers: readonly DocumentItem[], item: DocumentItem): { lead: string; docNo: string; rest: string } | null {
  const old = papers.filter(({ version }) => (version ?? 0) < (item.version ?? 0)).reduce<DocumentItem | null>((last, one) => (last && (last.version ?? 0) > (one.version ?? 0) ? last : one), null);
  const [then, now] = [parseDeadline(old?.signedAt), parseDeadline(item.signedAt)];
  if (!old?.superseded || then === null || now === null) return null;
  const [year, month, day] = kstDateOf(then).split('-').map(Number);
  return { lead: `${year}년 ${month}월 ${day}일 두 사람이 서명한`, docNo: old.docNo, rest: `${topicOf(old.docNo)} ${formatDeadline(now)}부터 효력이 없어요` };
}

/** 대체된 판의 띠 「2월 11일 09:20부터 대체됐어요」. 바로 다음 판의 서명이 끝난 때다 */
export function replacedText(papers: readonly DocumentItem[], item: DocumentItem): string {
  const next = papers.filter(({ version }) => (version ?? 0) > (item.version ?? 0)).reduce<DocumentItem | null>((first, one) => (first && (first.version ?? 0) < (one.version ?? 0) ? first : one), null);
  const at = parseDeadline(next?.signedAt);
  return at === null ? '새 차용증으로 대체됐어요' : `${formatDeadline(at)}부터 대체됐어요`;
}

export type LedgerRow = Pick<Installment, 'label' | 'dueDate' | 'amount' | 'status'>;
/**
 * 지금 판의 「남은 일정」을 바뀐 회차까지 그릴 수 있는지. 새 일정(after)이 이 차용증의 조건(API-DOC-01 terms)과 똑같을 때만이고, 다르거나 회차 목록을 새로 읽지 못했으면 null(조건만 그린다). 그 뒤에 낸 회차가 있는지 모르면 남은 돈을 말할 수 없다.
 * 조건에는 있는데 새 일정에 없는 회차는 바꾸기 전에 끝난 회차다(API-CTR-29 newSchedule 은 안 끝난 회차 전부). 그 뒤에 낸 회차는 회차 목록으로 안다
 */
export function changedLedger(terms: SignedDocument['terms'], change: Pick<ChangeRequest, 'after'> | null, installments: readonly LedgerRow[] | undefined): LedgerRow[] | null {
  if (!change || !installments) return null;
  const same = change.after.every((row) => terms.installments.some(({ label, dueDate, amount }) => label === row.label && dueDate === row.dueDate && amount === row.amount));
  if (!same) return null;
  const mine = new Set(change.after.map(({ label }) => label));
  return [
    ...terms.installments.filter(({ label }) => !mine.has(label)).map(({ label, dueDate, amount }): LedgerRow => ({ label, dueDate, amount, status: 'PAID' })),
    ...installments.filter(({ label, status }) => status === 'PAID' && mine.has(label)),
  ];
}
