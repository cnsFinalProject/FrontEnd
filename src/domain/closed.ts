// 끝난 약속(F9c 완납, F9d 끝난 약속 보기, F9e 끝난 약속 상세)에 그릴 값과 글, 주인 탁유진(13번)
// 근거: 피그마 12.20 F9c 2362:51, F9d 2366:52, F9e 2370:52, 작업기록 13번 명세 확인과 결정(결정 번호는 아래 주석).
// 금액, 회차, 문서 번호, 끝난 날, 다 갚은 날은 서버 값이다. 이 파일은 고르고 글로 바꾸기만 하고, 서버에 보낼 값을 만들지 않는다.
// 기간 칩의 날짜 계산(오늘에서 N개월)은 서버에 보낼 검색 조건(from, to)일 뿐 돈이나 문서를 정하지 않는다.
// 이 파일은 node --test 로 바로 돌리므로 '@/' 경로 별칭을 쓰지 않는다.

import type {
  CertificateContent,
  ClosedType,
  Contract,
  ContractCard,
  ContractListResponse,
  ContractStatus,
  DocumentItem,
  EndReason,
  Installment,
  InstallmentList,
  PayoffContent,
  Role,
} from '../types/index.ts';
import { detailBars, installmentName, isOneShot, visibleInstallments, type LedgerRow } from './contractDetail.ts';
import { dotDateOf, dotDateTimeOf, kstDateOf, shortDateWithDay } from './dates.ts';
import type { BarView } from './homeCards.ts';
import { moneyTight, withComma } from './money.ts';
import { installmentBarNotes } from './moneyIn.ts';
import { callName } from './people.ts';

// ─── 어느 화면을 그릴지 ─────────────────────────────────

/** 끝난 약속 목록(CTR-01 CLOSED)에 들어가는 취소 이유. 연결 단계에서 끊긴 것(CONNECT_*, INVITE_*)은 끝난 약속이 아니다(결정 18) */
const CLOSED_CANCEL_REASONS: readonly (EndReason | null)[] = ['CANCEL_AGREED', 'UNSENT_24H'];

/**
 * done 주소에서 무엇을 그릴지(결정 1, 18).
 * paid = F9c 완납(?view=paid 이고 완납, 살아 있는 회차 2개 이상), detail = F9e 끝난 약속 상세,
 * home = 연결 단계에서 끊긴 약속(끝난 약속이 아님), active = 아직 진행 중인 약속(약속 상세로)
 */
export type DoneScreen = 'paid' | 'detail' | 'home' | 'active';

export function doneScreen(view: string | undefined, status: ContractStatus, endReason: EndReason | null, installments: readonly Pick<Installment, 'label' | 'status'>[] | undefined): DoneScreen {
  if (status === 'CANCELLED') return CLOSED_CANCEL_REASONS.includes(endReason) ? 'detail' : 'home';
  if (status === 'ENDED') return 'detail';
  if (status !== 'COMPLETED') return 'active';
  return view === 'paid' && showsPaidOff(status, installments) ? 'paid' : 'detail';
}

/** 완납 화면(F9c)을 거치는 약속: 완납(COMPLETED, 서버 값)이고 살아 있는 회차가 2개 이상(한 번에 갚은 약속은 F9e 로, 결정 1, 2) */
export function showsPaidOff(status: ContractStatus | undefined, installments: readonly Pick<Installment, 'label' | 'status'>[] | undefined): boolean {
  return status === 'COMPLETED' && installments !== undefined && visibleInstallments(installments).length >= 2;
}

/**
 * 나눈 약속(살아 있는 회차 2개 이상)의 회차가 모두 다 받음(PAID)인데 완납(COMPLETED)을 아직 기다리는 중인지(갚기 s4, 들어옴 F5b 의 주 버튼).
 * waiting 은 그 화면의 완납 다시 읽기가 켜져 있는지(domain/moneyIn completePollOn). 다시 읽기가 한도에 닿거나 실패하면 false 라
 * 주 버튼은 지금 글로 돌아간다(끝없이 「처리 중」으로 두지 않음). 완납인지는 앱이 정하지 않고 약속 상태 그대로 쓴다
 */
export function awaitsPaidOff(waiting: boolean, installments: readonly Pick<Installment, 'label' | 'status'>[] | undefined): boolean {
  if (!waiting || !installments) return false;
  const live = visibleInstallments(installments);
  return live.length >= 2 && live.every((item) => item.status === 'PAID');
}

/** 다 낸(PAID) 살아 있는 회차 중 영수증 번호(receiptDocumentId)가 아직 없는 것이 있다(서버가 영수증을 늦게 만듦, F9c F9e 회차 다시 읽기) */
export function receiptsPending(installments: readonly Pick<Installment, 'label' | 'status' | 'receiptDocumentId'>[] | undefined): boolean {
  return (installments ? visibleInstallments(installments) : []).some((item) => item.status === 'PAID' && item.receiptDocumentId == null);
}

/**
 * 완납(COMPLETED)인 약속의 회차 목록에 아직 안 낸 살아 있는 회차가 있다: 마지막 회차를 갚기 전에 읽어 둔 옛 목록이거나, 서버의 회차가 약속보다
 * 늦은 것이다(F9c, F9e 는 옛 목록으로 그리지 않고 다시 읽음). 회차를 냈는지는 앱이 정하지 않는다
 */
export function unpaidLeft(installments: readonly Pick<Installment, 'label' | 'status'>[] | undefined): boolean {
  return (installments ? visibleInstallments(installments) : []).some((item) => item.status !== 'PAID');
}

// ─── 완납 확인서, 증명서 기다리기 ────────────────────────────

/** 확인서와 증명서, 늦은 영수증을 기다리며 3초마다 다시 읽는 횟수 한도(약 30초, 들어옴 RECEIPT_POLL_LIMIT 와 같은 한도) */
export const CLOSED_POLL_LIMIT = 10;

/** 기다림 타일 상태: waiting = 다시 읽는 중, stopped = 한도에 닿아 멈춤, failed = 다시 읽기가 실패해 멈춤 */
export type DocWaitState = 'waiting' | 'stopped' | 'failed';

/**
 * 아직 목록에 없는 확인서(payoff), 증명서(certificate) 자리의 글. sub 가 null 이면 글 아래에 「다시 불러오기」(멈춤, 실패).
 * waiting 확인서와 둘 다 없을 때 증명서는 피그마 F9c b2(2362:1013) 글, 증명서만 없을 때와 멈춤 글은 가안(MISSING.md).
 * otherMissing: 다른 문서도 아직 없다(증명서 글이 「…도」)
 */
export function docWaitText(which: 'payoff' | 'certificate', otherMissing: boolean, state: DocWaitState): { title: string; sub: string | null } {
  if (state === 'failed') return { title: '문서를 불러오지 못했어요', sub: null };
  if (which === 'payoff') return state === 'waiting' ? { title: '확인서를 만들고 있어요', sub: '잠시 뒤 여기에 보여요' } : { title: '확인서가 아직 안 나왔어요', sub: null };
  if (state === 'stopped') return { title: otherMissing ? '증명서도 아직 안 나왔어요' : '증명서가 아직 안 나왔어요', sub: null };
  return otherMissing ? { title: '증명서도 만들고 있어요', sub: '확인서와 같이 보여요' } : { title: '증명서를 만들고 있어요', sub: '잠시 뒤 여기에 보여요' };
}

// ─── F9d 기간 ──────────────────────────────────────────

export type PeriodChip = '1m' | '3m' | '6m' | '1y' | 'all';

/** 기간 칩(피그마 2366:173). 1년 = 12개월(결정 10) */
export const PERIOD_CHIPS: readonly { value: PeriodChip; label: string; months: number | null }[] = [
  { value: '1m', label: '1개월', months: 1 },
  { value: '3m', label: '3개월', months: 3 },
  { value: '6m', label: '6개월', months: 6 },
  { value: '1y', label: '1년', months: 12 },
  { value: 'all', label: '전체', months: null },
];

/** 'YYYY-MM-DD' 에서 n 개월 앞 날. 그 달에 없는 날이면 그 달 마지막 날(3/31 에서 1개월 → 2/28) */
function monthsBefore(date: string, months: number): string {
  const [year, month, day] = date.split('-').map(Number);
  const total = year * 12 + (month - 1) - months;
  const y = Math.floor(total / 12);
  const m = total - y * 12;
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(day, last))).toISOString().slice(0, 10);
}

const nextDay = (date: string) => new Date(Date.parse(`${date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

/**
 * 칩을 고르면 채울 날짜(오늘을 끝 날짜로, 결정 10). 시작은 「오늘에서 N개월 앞 날」의 다음 날(3/31 에서 3개월 → 1/1).
 * 「전체」는 null(날짜 칸을 비움)
 */
export function periodOfChip(chip: PeriodChip, today: string): { from: string; to: string } | null {
  const months = PERIOD_CHIPS.find((item) => item.value === chip)?.months ?? null;
  if (months === null) return null;
  return { from: nextDay(monthsBefore(today, months)), to: today };
}

/** 'YYYY-MM-DD' → 「2027.01.01」 */
export const dotDay = (date: string) => date.replace(/-/g, '.');

/** 날짜 칸 「2027.01.01」 → 'YYYY-MM-DD'. 다 치지 않았거나 달력에 없는 날이면 null */
export function dayOfField(value: string): string | null {
  const match = /^(\d{4})\.(\d{2})\.(\d{2})$/.exec(value);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const time = Date.UTC(year, month - 1, day);
  const check = new Date(time);
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day || year < 2000) return null;
  return `${match[1]}-${match[2]}-${match[3]}`;
}

/** 기간 고르기(s2) 칸 검사 결과 */
export type PeriodCheck =
  /** 두 칸 다 비었음 = 전체 */
  | { kind: 'all' }
  | { kind: 'range'; from: string; to: string }
  /** 시작이 끝보다 늦음(b4, 시작 칸 빨강 + 「시작 날짜가 끝 날짜보다 늦어요」) */
  | { kind: 'order' }
  /** 덜 쳤거나 없는 날짜(피그마에 없는 상태: 빨간 글 없이 버튼만 흐림) */
  | { kind: 'incomplete' };

export function checkPeriod(fromField: string, toField: string): PeriodCheck {
  if (fromField === '' && toField === '') return { kind: 'all' };
  const from = dayOfField(fromField);
  const to = dayOfField(toField);
  if (!from || !to) return { kind: 'incomplete' };
  return from > to ? { kind: 'order' } : { kind: 'range', from, to };
}

/** 기간 줄 값(피그마 s1 「전체」, b1 「2027.01.01 ~ 2027.03.31」) */
export function periodRowText(range: { from: string; to: string } | null): string {
  return range ? `${dotDay(range.from)} ~ ${dotDay(range.to)}` : '전체';
}

/** b4 빨간 글과 버튼 위 이유(피그마 2366 b4) */
export const PERIOD_ORDER_ERROR = '시작 날짜가 끝 날짜보다 늦어요';
export const PERIOD_FIX_REASON = '날짜를 고치면 볼 수 있어요';

// ─── F9d 목록 ──────────────────────────────────────────

/** 상태 칩(결정 9): 전체 / 완납 / 취소와 협상 종료 */
export type StatusChip = 'all' | 'paid' | 'cancelled';

export const STATUS_CHIPS: readonly { value: StatusChip; label: string }[] = [
  { value: 'all', label: '전체' },
  { value: 'paid', label: '완납' },
  { value: 'cancelled', label: '취소와 협상 종료' },
];

export function closedTypeOf(chip: StatusChip): ClosedType | undefined {
  return chip === 'paid' ? 'PAID_OFF' : chip === 'cancelled' ? 'CANCELLED_OR_ENDED' : undefined;
}

/** 목록 줄 상태 알약. done = 완납(연올리브), quiet = 취소와 협상 종료(회색, 결정 9) */
export type ClosedPill = { text: string; tone: 'done' | 'quiet' };

export function closedPill(status: ContractStatus): ClosedPill {
  if (status === 'COMPLETED') return { text: '완납', tone: 'done' };
  if (status === 'ENDED') return { text: '협상 종료', tone: 'quiet' };
  return { text: '취소', tone: 'quiet' };
}

/** 목록 줄 오른쪽 금액 타일: 받은 돈(파랑), 갚은 돈(살구), 돈이 오가지 않음(파인 회색) */
export type AmountTile = { kind: 'lend' | 'repay' | 'none'; label: string; amount: string };

export type ClosedRowView = {
  contractId: number;
  name: string;
  /** 상대 아이디. 서버가 주지 않으면 null(줄에 그리지 않음) */
  loginId: string | null;
  pill: ClosedPill;
  /** 끝난 날 「2027.03.31」 */
  endDate: string;
  /** 서버가 금액을 주지 않으면 null(타일을 그리지 않음, MISSING.md) */
  tile: AmountTile | null;
  accessibilityLabel: string;
};

export function closedRow(card: ContractCard): ClosedRowView {
  const pill = closedPill(card.status);
  const lender = card.myRole === 'LENDER';
  const completed = card.status === 'COMPLETED';
  const won = completed ? (card.paidTotal ?? card.amount) : card.amount;
  const amount = won == null ? null : moneyTight(won);
  const tile: AmountTile | null =
    amount === null
      ? null
      : completed
        ? { kind: lender ? 'lend' : 'repay', label: lender ? '받은 돈' : '갚은 돈', amount }
        : { kind: 'none', label: card.status === 'ENDED' ? '안 맺음' : '안 보냄', amount };
  const name = card.peerName ?? '';
  const loginId = card.peerLoginId ?? null;
  const endDate = card.closedAt ? dotDateOf(card.closedAt) : '';
  return {
    contractId: card.contractId,
    name,
    loginId,
    pill,
    endDate,
    tile,
    accessibilityLabel: [name, loginId, pill.text, endDate ? `${endDate} 끝남` : null, tile ? `${tile.label} ${tile.amount}` : null].filter(Boolean).join(', '),
  };
}

/** 읽어 둔 쪽을 한 줄로 잇는다. 서버 순서 그대로이고, 읽는 사이 약속이 끝나 쪽이 밀리면 같은 약속이 두 번 올 수 있어 한 번만 둔다 */
export function closedCardsOf(pages: readonly ContractListResponse[]): ContractCard[] {
  return [...new Map(pages.flatMap((page) => page.items).map((card) => [card.contractId, card])).values()];
}

/** 해마다 묶음(끝난 날 한국 해, 서버 순서 그대로 최신부터). 피그마 「2027년」, 「2026년」 */
export function groupByYear(cards: readonly ContractCard[]): { year: string; rows: ClosedRowView[] }[] {
  const groups: { year: string; rows: ClosedRowView[] }[] = [];
  for (const card of cards) {
    const year = card.closedAt ? `${kstDateOf(Date.parse(card.closedAt)).slice(0, 4)}년` : '';
    const last = groups[groups.length - 1];
    if (last && last.year === year) last.rows.push(closedRow(card));
    else groups.push({ year, rows: [closedRow(card)] });
  }
  return groups;
}

/** 말풍선 「도윤님, 끝난 약속 5건」. 이름을 모르면 「끝난 약속 5건」 */
export function closedCountLead(myName: string | null | undefined, count: number): string {
  return myName ? `${callName(myName)}님, 끝난 약속 ${count}건` : `끝난 약속 ${count}건`;
}

// ─── 약속 카드(F9c s1, F9e s1, b1) ───────────────────────

export type ClosedCardView = {
  /** 「2026.11.19 ~ 2027.03.31」 (빌려준 날 ~ 끝난 날) */
  period: string;
  /** 「30만원」 */
  amount: string;
  /** F9c 「모두 받았어요」 / 「모두 갚았어요」, F9e 「다 받았어요」 / 「다 갚았어요」 */
  doneText: string;
  bars: BarView[];
  notes: Record<string, string>;
};

/**
 * 끝난 약속 카드. 금액은 서버 원금(회차 목록 principal), 시작은 대여 송금이 도착한 날(disbursedAt), 없으면 두 사람 서명이 끝난 날.
 * 막대 아래 글은 들어옴과 같은 「1회 10만원」이고, 한 번에 갚은 약속은 피그마 F9e b1(2370:604)대로 「한 번 5만원」
 */
export function closedCard(contract: Pick<Contract, 'me' | 'closedAt' | 'concludedAt'>, list: Pick<InstallmentList, 'principal' | 'installments' | 'disbursedAt'>, screen: 'paid' | 'detail'): ClosedCardView {
  const start = list.disbursedAt ?? contract.concludedAt ?? null;
  const period = [start ? dotDateOf(start) : '', contract.closedAt ? dotDateOf(contract.closedAt) : ''].filter(Boolean).join(' ~ ');
  const lender = contract.me === 'lender';
  const doneText = `${screen === 'paid' ? '모두' : '다'} ${lender ? '받았어요' : '갚았어요'}`;
  const items = visibleInstallments(list.installments);
  const bars = detailBars(items);
  const notes = isOneShot(items) ? Object.fromEntries(items.map((item) => [String(item.installmentId), `한 번 ${moneyTight(item.amount)}`])) : installmentBarNotes(items);
  return { period, amount: moneyTight(list.principal), doneText, bars, notes };
}

/** 말풍선(F9c): 빌려준 사람 「도윤님, 하린님이 모두 갚았어요 / 30만원 약속이⏎끝났어요」, 빌린 사람 「하린님, 도윤님께 모두 갚았어요 / 30만원 약속을⏎끝냈어요」 */
export function paidOffBubble(role: Role, myName: string | null, peerName: string | null, principal: number): { lead: string; title: string } {
  const me = myName ? `${callName(myName)}님, ` : '';
  const peer = peerName ? `${callName(peerName)}님` : '상대방';
  const amount = moneyTight(principal);
  return role === 'lender'
    ? { lead: `${me}${peer}이 모두 갚았어요`, title: `${amount} 약속이\n끝났어요` }
    : { lead: `${me}${peer}께 모두 갚았어요`, title: `${amount} 약속을\n끝냈어요` };
}

/** 말풍선(F9e): 「하린님과의 약속」 + 완납 「30만원⏎모두 받았어요」 / 「5만원⏎모두 갚았어요」, 취소 「보내기 전에⏎취소됐어요」, 협상 종료 「서명 전에⏎끝났어요」 */
export function closedBubble(status: ContractStatus, role: Role, peerName: string | null, amount: number | null): { lead: string; title: string } {
  const lead = `${peerName ? `${callName(peerName)}님` : '상대방'}과의 약속`;
  if (status === 'CANCELLED') return { lead, title: '보내기 전에\n취소됐어요' };
  if (status === 'ENDED') return { lead, title: '서명 전에\n끝났어요' };
  return { lead, title: `${amount === null ? '' : moneyTight(amount)}\n모두 ${role === 'lender' ? '받았어요' : '갚았어요'}` };
}

// ─── 회차별 영수증 ──────────────────────────────────────

/** 영수증 타일 제목: 나눈 약속 「회차별 영수증」, 한 번에 갚은 약속 「영수증」(F9e b1 2370:614) */
export function receiptTileTitle(items: readonly Pick<Installment, 'label' | 'status'>[]): string {
  return isOneShot(items) ? '영수증' : '회차별 영수증';
}

/**
 * 영수증 줄(피그마 F9c 2362:144, F9e b1 2370:615): 「1회차」 / 「1/31(일)에 받음」(빌린 사람 「에 갚음」), 금액, 「영수증 ›」.
 * 다 낸 날은 낸 시각(paidAt)의 한국 날짜. 빌린 사람의 한 번에 갚은 약속은 이름이 「한 번에 갚음」.
 * 영수증이 아직 없는 회차(서버가 늦게 만듦)는 배지 없이 줄만. 낸 시각을 아직 모르면 날짜 줄을 비운다(상환일을 받은 날처럼 적지 않음)
 */
export function closedReceiptRows(items: readonly Installment[], role: Role): LedgerRow[] {
  const live = visibleInstallments(items);
  const oneShot = role === 'borrower' && isOneShot(live);
  const tail = role === 'lender' ? '에 받음' : '에 갚음';
  return live.map((item) => {
    const date = item.paidAt ? shortDateWithDay(kstDateOf(Date.parse(item.paidAt))) : '';
    const when = date ? `${date}${tail}` : '';
    const name = oneShot ? '한 번에 갚음' : installmentName(item.label);
    const amount = moneyTight(item.amount);
    const receiptDocumentId = item.receiptDocumentId ?? null;
    return {
      installmentId: item.installmentId,
      label: item.label,
      name,
      amount,
      state: 'paid',
      date,
      tail: date ? tail : '',
      late: false,
      badge: receiptDocumentId !== null ? 'receipt' : null,
      receiptDocumentId,
      accessibilityLabel: when ? `${name} ${amount}, ${when}` : `${name} ${amount}`,
    };
  });
}

// ─── 완납 확인서, 거래 내역 증명서 ───────────────────────

/** 확인서와 증명서 표 한 줄(ReceiptRows 모양) */
export type CertRow = { label: string; value: string };

/** 「두 사람」 칸에 쓰는 사람(이름은 문서 내용, 아이디는 상세의 상대와 내 정보, 결정 12). 아이디를 모르면 이름만 */
export type CertPerson = { name: string; loginId: string | null };

const personText = (person: CertPerson) => (person.loginId ? `${person.name} (${person.loginId})` : person.name);

/** 「박도윤 (doyun99)⏎이하린 (harin_lee)」 (빌려준 사람 먼저) */
export function twoPeopleText(lender: CertPerson, borrower: CertPerson): string {
  return `${personText(lender)}\n${personText(borrower)}`;
}

/** 완납 확인서 미리보기(피그마 F9c 2362:188) */
export type PayoffView = {
  docNo: string;
  /** 「30만원」, 「300,000원」 */
  total: string;
  totalFull: string;
  rows: CertRow[];
  table: { label: string; date: string; amount: string; receiptNo: string }[];
  /** 「0원」 */
  remaining: string;
};

/** 완납 확인서 확인 문구(명세 F-TR-11 원문, 결정 13 앱 고정 글) */
export const PAYOFF_STATEMENT = '바로바로의 이체 기록상, 이 약속의 차용증(대체된 차용증 포함)에 적힌 빌린 돈 전액이 채권자에게 입금되었음을 확인합니다.';
/** 거래 내역 증명서 확인 문구(명세 F-TR-24 원문) */
export const CERTIFICATE_STATEMENT =
  '바로바로의 이체 기록상 위와 같이 송금되었음을 확인합니다. 송금은 바로바로를 거쳐 두 사람의 본인 명의 주계좌 사이에서 이루어졌습니다. 은행 거래내역에는 상대방이 바로바로로 표시됩니다.';
/** 두 문서 머리 아래 한 줄 */
export const ISSUED_LINE = '바로바로가 이체를 확인하고 발급했어요';

/**
 * 두 사람 아이디: 문서 내용에 아이디가 있으면 그것(가안 칸, MISSING.md), 없으면 화면이 아는 아이디(상대 peer.loginId, 내 정보).
 * 확인서 내용을 읽었으면 증명서도 같은 두 사람을 쓴다
 */
export function payoffPeople(content: Pick<PayoffContent, 'lender' | 'borrower'> | null | undefined, people: { lender: CertPerson; borrower: CertPerson }) {
  if (!content) return people;
  const pick = (person: CertPerson, from: { name: string; loginId?: string | null }): CertPerson => ({ name: person.name || from.name, loginId: from.loginId || person.loginId });
  return { lender: pick(people.lender, content.lender), borrower: pick(people.borrower, content.borrower) };
}

export function payoffView(content: PayoffContent, docNo: string, people: { lender: CertPerson; borrower: CertPerson }): PayoffView {
  const two = payoffPeople(content, people);
  return {
    docNo,
    total: moneyTight(content.paidTotal),
    totalFull: `${withComma(content.paidTotal)}원`,
    rows: [
      { label: '약속 번호', value: content.baseContractNo },
      { label: '마지막 차용증', value: content.lastContractNo },
      { label: '두 사람', value: twoPeopleText(two.lender, two.borrower) },
      { label: '빌려준 날', value: dotDateTimeOf(content.disbursedAt) },
      { label: '다 갚은 날', value: dotDateTimeOf(content.paidOffAt) },
      { label: '빌린 돈', value: moneyTight(content.principal) },
    ],
    table: content.installments.map((item) => ({
      label: installmentName(item.label),
      date: dotDateOf(item.paidAt),
      amount: moneyTight(item.amount),
      receiptNo: item.receiptDocNo,
    })),
    remaining: moneyTight(content.remaining),
  };
}

/** 거래 내역 증명서의 송금 한 칸(피그마 2362:278) */
export type TransferBlock = {
  title: string;
  amount: string;
  route: string;
  withdrawnAt: string;
  depositedAt: string;
  withdrawTranId: string;
  depositTranId: string;
};

export type CertificateView = {
  docNo: string;
  /** 「5건」 */
  count: string;
  rows: CertRow[];
  blocks: TransferBlock[];
  /** 합계 띠: 빌려준 돈, 갚은 돈 합계, 남은 돈, 수수료 없음 */
  totals: CertRow[];
};

export function certificateView(content: CertificateContent, docNo: string, people: { lender: CertPerson; borrower: CertPerson }): CertificateView {
  return {
    docNo,
    count: `${content.items.length}건`,
    rows: [
      { label: '약속 번호', value: content.baseContractNo },
      { label: '마지막 차용증', value: content.lastContractNo },
      { label: '두 사람', value: twoPeopleText(people.lender, people.borrower) },
    ],
    // 서버가 오래된 것부터 준다(성공한 송금만). 순서는 바꾸지 않는다
    blocks: content.items.map((item) => ({
      title: item.kind === 'DISBURSE' ? '빌려준 돈' : installmentName(item.installmentLabel ?? ''),
      amount: moneyTight(item.amount),
      route: `${item.fromName} → ${item.toName}`,
      withdrawnAt: dotDateTimeOf(item.withdrawnAt),
      depositedAt: dotDateTimeOf(item.depositedAt),
      withdrawTranId: item.withdrawTranId,
      depositTranId: item.depositTranId,
    })),
    totals: [
      { label: '빌려준 돈', value: moneyTight(content.disbursedTotal) },
      { label: '갚은 돈 합계', value: moneyTight(content.repaidTotal) },
      { label: '남은 돈', value: moneyTight(content.remaining) },
      // 1차는 수수료가 없다(피그마 2362:346)
      { label: '수수료', value: '없음' },
    ],
  };
}

/** 그 약속의 완납 확인서, 거래 내역 증명서 문서(문서 목록 API-DOC-02). 아직 없으면 null(F9c b2) */
export function closedDocsOf(items: readonly DocumentItem[] | undefined): { payoff: DocumentItem | null; certificate: DocumentItem | null } {
  const list = items ?? [];
  return {
    payoff: list.find((item) => item.kind === 'PAYOFF_CONFIRMATION') ?? null,
    certificate: list.find((item) => item.kind === 'TRANSACTION_CERTIFICATE') ?? null,
  };
}

// ─── F9e 문서 줄 ────────────────────────────────────────

export type DocRowView = {
  key: string;
  kind: 'signed' | 'payoff' | 'certificate';
  title: string;
  docNo: string | null;
  /** 제목 옆 작은 알약 「지금 판」(연올리브) / 「대체됨」(회색) */
  pill: { text: string; tone: 'done' | 'quiet' } | null;
  /** 번호 아래 설명(「2회차를 나누기 전 약속」, 취소된 약속 「보기만 돼요.…」) */
  desc: string | null;
  /** 서명한 차용증 판 번호(API-DOC-01 version) */
  version: number | null;
  documentId: number;
};

/** 송금 전에 취소된 약속의 차용증 설명(피그마 2370:509). 내려받을 수 없음은 서버 downloadable 로도 막는다(결정 6) */
export const VIEW_ONLY_DESC = '보기만 돼요.\n돈을 보내기 전에 취소돼서\n내려받을 수 없어요';

/**
 * 대체된 예전 차용증 설명. 다음 판을 만든 변경이 회차 나누기(SPLIT)이고 나눈 회차가 하나면 피그마 「2회차를 나누기 전 약속」(2370:385).
 * 그 밖(미루기, 나눈 회차가 여럿)은 피그마에 없어 「바꾸기 전 약속」(앱 가안)
 */
export function supersededDesc(next: Pick<DocumentItem, 'changeType'> | undefined, installments: readonly Pick<Installment, 'label' | 'status'>[]): string {
  if (next?.changeType === 'SPLIT') {
    const parents = [...new Set(visibleInstallments(installments).flatMap((item) => (item.label.includes('-') ? [item.label.slice(0, item.label.lastIndexOf('-'))] : [])))];
    if (parents.length === 1) return `${installmentName(parents[0])}를 나누기 전 약속`;
  }
  return '바꾸기 전 약속';
}

/**
 * F9e 문서 줄(피그마 2370:338): 지금 차용증(「차용증 원문」 + 「지금 판」), 예전 차용증(「대체됨」, 최신 판부터), 완납 확인서, 거래 내역 증명서.
 * 대체된 판이 없으면 지금 판 알약을 그리지 않는다(F9e b1 2370:650). 취소된 약속은 차용증 원문 한 줄과 보기만 설명(s2)
 */
export function closedDocRows(items: readonly DocumentItem[] | undefined, status: ContractStatus, installments: readonly Pick<Installment, 'label' | 'status'>[]): DocRowView[] {
  const list = items ?? [];
  const signed = list.filter((item) => item.kind === 'SIGNED').sort((a, b) => (b.version ?? 0) - (a.version ?? 0));
  const hasOld = signed.some((item) => item.superseded);
  const rows: DocRowView[] = signed.map((item) => {
    const current = !item.superseded;
    const next = signed.find((doc) => (doc.version ?? 0) === (item.version ?? 0) + 1);
    return {
      key: `signed-${item.documentId}`,
      kind: 'signed',
      title: current ? '차용증 원문' : '예전 차용증',
      docNo: status === 'CANCELLED' ? null : item.docNo,
      pill: !hasOld ? null : current ? { text: '지금 판', tone: 'done' } : { text: '대체됨', tone: 'quiet' },
      desc: status === 'CANCELLED' ? VIEW_ONLY_DESC : current ? null : supersededDesc(next, installments),
      version: item.version,
      documentId: item.documentId,
    };
  });
  const { payoff, certificate } = closedDocsOf(list);
  if (payoff) rows.push({ key: 'payoff', kind: 'payoff', title: '완납 확인서', docNo: payoff.docNo, pill: null, desc: null, version: null, documentId: payoff.documentId });
  if (certificate) {
    rows.push({ key: 'certificate', kind: 'certificate', title: '거래 내역 증명서', docNo: certificate.docNo, pill: null, desc: null, version: null, documentId: certificate.documentId });
  }
  return rows;
}

/** 서명한 차용증 보관 끝날(마지막 살아 있는 회차 상환일 + 10년, 결정 14 가안). 회차가 없으면 null */
export function keepUntil(installments: readonly Pick<Installment, 'label' | 'status' | 'dueDate'>[]): string | null {
  const live = visibleInstallments(installments);
  const last = live.map((item) => item.dueDate).sort().pop();
  if (!last) return null;
  const year = Number(last.slice(0, 4)) + 10;
  const month = Number(last.slice(5, 7));
  // 2월 29일이 10년 뒤에 없으면 그 달 마지막 날(2028.02.29 → 2038.02.28)
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const day = Math.min(Number(last.slice(8, 10)), lastDay);
  return `${year}.${String(month).padStart(2, '0')}.${String(day).padStart(2, '0')}`;
}

/** F9e 완납 아래 안내 두 줄(피그마 2370:392). 보관 날을 모르면 첫 줄만 */
export function paidNote(installments: readonly Pick<Installment, 'label' | 'status' | 'dueDate'>[]): string {
  const until = keepUntil(installments);
  return until ? `약속한 두 사람만 볼 수 있어요\n서명한 차용증은 ${until}까지 보관해요` : '약속한 두 사람만 볼 수 있어요';
}

/** 취소된 약속 아래 안내(피그마 2370:555) */
export const CANCELLED_NOTE = '돈이 오가지 않아 영수증과 확인서는 없어요\n취소된 약속의 차용증도 지우지 않아요';
/** 협상 종료 아래 한 줄(피그마 2370 b2) */
export const ENDED_NOTE = '돈이 오가지 않아 영수증과 확인서도 없어요';

/**
 * 협상 종료 띠(결정 17): 원문을 지우는 날(offersPurgeAt)이 오늘 뒤면 「서명 전에 끝난 약속이라⏎원문은 30일 뒤 지워요」(가안),
 * 지났거나 오늘이면 피그마 「…원문은 30일 뒤 지웠어요」. 날짜 비교는 글을 고르는 데만 쓴다
 */
export function endedBand(offersPurgeAt: string | null | undefined, today: string): string {
  const purged = !offersPurgeAt || kstDateOf(Date.parse(offersPurgeAt)) <= today;
  return `서명 전에 끝난 약속이라\n원문은 30일 뒤 ${purged ? '지웠어요' : '지워요'}`;
}

/**
 * 취소와 협상 종료 기록 칸(피그마 2370 s2 「상대, 약속 금액, 취소된 날, 상태」, b2 「끝난 날」).
 * 서버가 약속 금액(latestOffer)을 주지 않거나 상대가 거둔 제안이면(agreedAmount) amount 가 null 이다(「약속 금액」 줄과 카드 금액을 그리지 않음, MISSING.md)
 */
export function endedRecord(status: ContractStatus, closedAt: string | null | undefined, amount: number | null): { amount: string | null; dateLabel: string; date: string; pill: ClosedPill } {
  const day = closedAt ? kstDateOf(Date.parse(closedAt)) : null;
  return {
    amount: amount == null ? null : moneyTight(amount),
    dateLabel: status === 'CANCELLED' ? '취소된 날' : '끝난 날',
    date: day ? `${dotDay(day)}(${weekday(day)})` : '',
    pill: closedPill(status),
  };
}

/**
 * 취소, 협상 종료 약속의 「약속 금액」: 마지막 제안(latestOffer)의 금액. 상대가 거둔 제안의 내용은 보이지 않으므로(F-CTR-12,
 * negotiate/shared/hooks/historyView 의 visibleOffers 와 같은 규칙) null. 내가 거둔 제안은 그대로 쓴다. 제안이 없어도 null
 */
export function agreedAmount(contract: Pick<Contract, 'latestOffer' | 'myRole'>): number | null {
  const offer = contract.latestOffer;
  if (!offer || (offer.status === 'WITHDRAWN' && offer.proposerRole !== contract.myRole)) return null;
  return offer.terms.amount;
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'] as const;
const weekday = (day: string) => WEEKDAYS[new Date(`${day}T00:00:00Z`).getUTCDay()];

/** 취소된 약속 카드 위 글 「2026.10.03(토) 취소」(피그마 2370 s2) */
export function cancelledCardDate(closedAt: string | null | undefined): string {
  if (!closedAt) return '취소';
  const day = kstDateOf(Date.parse(closedAt));
  return `${dotDay(day)}(${weekday(day)}) 취소`;
}

/** 처음 차용증 번호(가장 낮은 판의 문서 번호, 피그마 F9e 카드 「약속 번호 L-20261119-0042」). 문서 목록에 없으면 약속 번호 */
export function baseContractNo(items: readonly DocumentItem[] | undefined, fallback: string | null): string | null {
  const signed = (items ?? []).filter((item) => item.kind === 'SIGNED').sort((a, b) => (a.version ?? 0) - (b.version ?? 0));
  return signed[0]?.docNo ?? fallback;
}
