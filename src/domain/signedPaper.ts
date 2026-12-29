// 차용증 보기(F4n)와 PDF 뷰어의 글과 상태(순수 함수), 피그마 1208 프론트 F4n 1258:15446(12.16 A1), 주인 진성민
// 서명과 연결 시각은 서버 값만 쓴다(F-CTR-19). 문서 지문, 문서확인번호, 기기는 화면에 보이지 않는다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import type { ContractDetail, ContractStatus, DocumentItem, DocumentList, Offer, PartyRole, SignedDocument } from '../types/index.ts';
import { contractDocumentNote } from './contractDetail.ts';
import { longDate, kstDateOf } from './dates.ts';
import { moneyText } from './money.ts';
import { formatDeadline, formatTimeOfDay, parseDeadline } from './remaining.ts';

/** 「2026년 11월 19일 18:47 두 사람 서명」. 시각이 없거나 잘못되면 「두 사람 서명」 */
export function signedLine(signedAt: string | null | undefined): string {
  const time = parseDeadline(signedAt);
  if (time === null) return '두 사람 서명';
  return `${kstDateOf(time).slice(0, 4)}년 ${formatDeadline(time)} 두 사람 서명`;
}

/** 지금 지켜지는 약속인지(「지금 약속」 알약). 다 갚았거나 취소된 약속에는 그리지 않는다 */
export function isLiveContract(status: ContractStatus): boolean {
  return status === 'CONCLUDED' || status === 'DISBURSING' || status === 'REPAYING';
}

/** 연결 줄 「만나서 QR, 11월 19일 18:40」. 비대면 글은 피그마에 없어 가안 */
export function connectText(contract: Pick<ContractDetail, 'method' | 'connectedAt'>): string {
  const how = contract.method === 'QR' ? '만나서 QR' : '아이디 초대';
  const time = parseDeadline(contract.connectedAt);
  return time === null ? how : `${how}, ${formatDeadline(time)}`;
}

/**
 * 서명 줄 「박도윤 18:42, 이하린 18:47」(빌려준 사람 먼저). 날이 서로 다르거나 위의 서명 끝난 날과 다르면 날짜까지.
 * 서명 기록(API-DOC-02 signatureRecord)이 이 차용증 것일 때만. 아니면 null(줄을 그리지 않음)
 */
export function signatureText(record: DocumentList['signatureRecord'], item: Pick<DocumentItem, 'docNo' | 'signedAt'>): string | null {
  if (!record || record.contractNo !== item.docNo) return null;
  const order: PartyRole[] = ['LENDER', 'BORROWER'];
  const signed = [...record.signatures].sort((a, b) => order.indexOf(a.role) - order.indexOf(b.role));
  const times = signed.map((one) => parseDeadline(one.signedAt));
  const days = new Set([...times, parseDeadline(item.signedAt)].filter((time) => time !== null).map((time) => kstDateOf(time)));
  if (signed.length === 0) return null;
  return signed
    .map((one, i) => {
      const time = times[i];
      if (time === null) return one.name;
      return `${one.name} ${days.size > 1 ? formatDeadline(time) : formatTimeOfDay(time)}`;
    })
    .join(', ');
}

/** 협상 기록 줄 아래 「1~3차 제안」. 상대가 거둔 제안은 빼고 센다(F3e 와 같음, F-CTR-12). 없으면 null */
export function offersText(items: readonly Pick<Offer, 'round' | 'status' | 'proposerRole'>[] | undefined, myRole: PartyRole): string | null {
  const rounds = (items ?? []).filter((item) => item.status !== 'WITHDRAWN' || item.proposerRole === myRole).map((item) => item.round);
  if (rounds.length === 0) return null;
  const [first, last] = [Math.min(...rounds), Math.max(...rounds)];
  return first === last ? `${first}차 제안` : `${first}~${last}차 제안`;
}

/** 이 차용증의 일정 한 줄(API-DOC-01 terms) */
export function scheduleItems(terms: SignedDocument['terms']) {
  return terms.installments.map((item, i) => ({
    key: `${item.label}-${i}`,
    name: `${item.label}회차`,
    date: longDate(item.dueDate),
    amount: moneyText(item.amount),
  }));
}

/** PDF 를 아직 만드는 중인지. null = 옛 409 DOCUMENT_GENERATING. READY 인데 주소가 없어도 아직으로 본다(F4c 원문과 같음) */
export function isMaking(doc: SignedDocument | null | undefined): boolean {
  return doc === null || (doc !== undefined && (doc.status === 'GENERATING' || !doc.url));
}

/** 약속은 볼 수 있지만 이 판만 보여 줄 수 없는 까닭. gone 그 판이 없음, broken 보관한 PDF 가 서명한 원문과 다름 */
export type PaperStop = 'gone' | 'broken';

/**
 * 차용증 읽기(API-DOC-01 SIGNED)의 오류가 그 판만의 문제인지. 약속을 볼 수 없는 것(NOT_PARTY, CONTRACT_NOT_FOUND)과는 다르다.
 * DOCUMENT_NOT_FOUND(404, 명세 v0.6.77 전 이름은 VERSION_NOT_FOUND)는 없는 판이거나 아직 두 사람이 서명하지 않은 판이다. 문서 목록을 다시 읽어 지금 판을 찾는다.
 * DOCUMENT_INTEGRITY_FAILED(500)는 보관한 PDF 의 지문이 저장한 지문과 다르다는 뜻이다(명세 v0.6.82). 다시 읽어도 같으므로 다시 불러오기를 두지 않는다
 */
export function paperStop(error: unknown): PaperStop | null {
  const code = (error as { code?: unknown } | null | undefined)?.code;
  if (code === 'DOCUMENT_NOT_FOUND' || code === 'VERSION_NOT_FOUND') return 'gone';
  return code === 'DOCUMENT_INTEGRITY_FAILED' ? 'broken' : null;
}

/** broken 일 때 PDF 자리의 글(가안). 다시 불러오라고 하지 않는다 */
export const BROKEN_PAPER = '보관된 PDF가 서명한 원문과 달라서 열지 않았어요';

/** 내려받기 잠김 글. 켜고 끄는 것은 서버 downloadable 로만 정한다 */
export type LockText = { line: string; strong: string; rest: string };

/** 말풍선 아래 한 줄(가안). 변경을 수락해 새 차용증이 생겼지만 아직 두 사람이 서명하지 않았을 때, 보이는 것이 원래 차용증임을 알린다 */
export const NEW_PAPER_WAITS = '지금 약속의 차용증이에요.\n새 차용증은 두 사람이 서명하면 바뀌어요';

/** 서명 전이고 대체되지 않은 차용증이 문서 목록에 있는지 */
export function hasUnsignedPaper(items: readonly DocumentItem[]): boolean {
  return items.some((item) => item.kind === 'SIGNED' && !item.superseded && item.signedAt == null);
}

/** showsPdf false(휴대폰 웹, 그리는 부품이 없는 안드로이드 앱)면 원문 PDF 를 볼 수 없으므로 원문이라고 말하지 않는다(가안) */
export function lockText(status: ContractStatus, amount: number, showsPdf = true): LockText {
  const rest = showsPdf ? '원문과 서명 기록은 지금도 볼 수 있어요.' : '조건과 서명 기록은 지금도 볼 수 있어요.';
  if (status === 'CANCELLED') {
    // F9e 취소된 약속과 같은 뜻(domain/closed VIEW_ONLY_DESC)
    return { line: '돈을 보내기 전에 취소돼서 내려받을 수 없어요', strong: '돈을 보내기 전에 취소된 약속이에요.', rest };
  }
  const line = `${moneyText(amount)} 송금이 끝나면 열려요`;
  return { line, strong: `${line}.`, rest };
}

/**
 * 송금이 끝나 내려받기가 열리기를 기다리는 중인지. 취소된 약속은 열리지 않으므로 아니다.
 * 약속을 아직 못 읽었으면 기다린다
 */
export function awaitsMoney(status: ContractStatus | undefined, doc: SignedDocument | null | undefined): boolean {
  return Boolean(doc && !doc.downloadable) && status !== 'CANCELLED';
}

/** 뷰어 둘째 줄 「처음 차용증, 두 사람 서명」, 「회차를 나눈 새 차용증, 두 사람 서명」. 목록을 아직 못 읽었으면 「두 사람 서명」 */
export function paperNote(item: Pick<DocumentItem, 'changeType'> | null | undefined): string {
  if (!item) return '두 사람 서명';
  return `${item.changeType ? contractDocumentNote(item) : '처음 차용증'}, 두 사람 서명`;
}

/** 주소 값 pdf(판 번호) → 1 이상 정수. 아니면 null(차용증 보기를 그린다) */
export function paperVersion(value: string | string[] | undefined): number | null {
  return typeof value === 'string' && /^[1-9]\d{0,5}$/.test(value) ? Number(value) : null;
}
