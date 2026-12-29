// 연체 안내(F8b)와 사정 알림 받기(F8d)에 그릴 값과 글, 약속 상세(F5a, F5c)의 연체 타일(overdueTile), 주인 탁유진(12번)
// 근거: 피그마 1208 프론트 12.20 F8b 2342:48(s1~s4, a1~a3, b1~b4), F8d 2349:49(s1~s3, a1~a3, b1~b3), 기능명세 F-TR-08, F-TR-10.
// 밀린 회차, 연체 일수, 금액, 갚을 수 있는지, 변경 횟수는 서버 값이다(API-TR-03, API-CTR-02). 날짜 알림은 API-TR-10 그대로다.
// 날짜 알림과 답은 카카오톡, 알림함, 실시간 신호로 가지 않는다(F-TR-10). 상대는 약속 상세를 열 때 보므로 「알려요」 대신 「도윤님 화면에도 보여요」라고 쓴다(12-27 팀 결정, 임시 문구 src/api/MISSING.md).
// 이 파일은 고르고 글로 바꾸기만 한다. 「도윤님께 가는 말」 미리보기 글(message)만 앱이 만들어 서버로 보낸다(금액은 넣지 않음, 피그마 메모).
// 이 파일은 node --test 로 바로 돌리므로 '@/' 경로 별칭을 쓰지 않는다.

import type { ChangeRequest, CreateOverdueNoteRequest, Installment, InstallmentList, OverdueAnswer, OverdueNote, OverdueNoteInstallment, Role } from '../types/index.ts';
import { changeBlockReason, installmentName, nextDue, overdueDaysOf, peerCall, visibleInstallments, type NextDueView, type StateTileView } from './contractDetail.ts';
import { kstDateOf, shortDate, shortDateWithDay } from './dates.ts';
import { moneyTight } from './money.ts';
import { callName } from './people.ts';

/** 갚을 날을 고를 수 있는 기간(오늘부터 30일). 명세에 없어 가안으로 둔다(src/api/MISSING.md, 12-22 총괄 결정 3) */
export const PAY_DATE_RANGE_DAYS = 30;
/** 사정 글자 수(API-TR-08 reason 50자) */
export const OVERDUE_REASON_MAX = 50;
/** 보낼 말 글자 수(API-TR-08 message 200자) */
export const OVERDUE_MESSAGE_MAX = 200;

const KST_OFFSET = 9 * 60 * 60 * 1000;
const DAY = 86_400_000;

/** 'YYYY-MM-DD' 에 days 일을 더한 날. 잘못된 값이면 빈 글 */
export function addDays(date: string, days: number): string {
  const time = Date.parse(`${date}T00:00:00Z`);
  if (Number.isNaN(time)) return '';
  return new Date(time + days * DAY).toISOString().slice(0, 10);
}

/** s3 달력에서 고를 수 있는 날: 오늘부터 30일 뒤까지(둘 다 포함) */
export function payDateRange(today: string): { min: string; max: string } {
  return { min: today, max: addDays(today, PAY_DATE_RANGE_DAYS) };
}

/** 고른 날이 고를 수 있는 기간 안인지 */
export function payDateAllowed(date: string | null, today: string): boolean {
  if (!date) return false;
  const { min, max } = payDateRange(today);
  return date >= min && date <= max;
}

/** 알림 시각 「3/1 오전 9:00」, 「3/1 오후 8:30」(한국 시간). 잘못된 값은 빈 글 */
export function noticeTime(at: string): string {
  const time = Date.parse(at);
  if (Number.isNaN(time)) return '';
  const kst = new Date(time + KST_OFFSET).toISOString();
  const hour = Number(kst.slice(11, 13));
  const minute = kst.slice(14, 16);
  const half = hour < 12 ? '오전' : '오후';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${shortDate(kst.slice(0, 10))} ${half} ${h12}:${minute}`;
}

/**
 * F8b s1 연체 알림 시각. 서버는 상환일 다음 날 00:05 에 연체로 바꾸고 09:00 에 알린다(명세 RT-13, 14).
 * 연체 알림의 만든 시각은 알림함 목록(API-NTF-01)에만 있고 약속으로 찾는 API 가 없어, 가장 오래된 밀린 회차의 상환일 다음 날 09:00 으로 보인다(src/api/MISSING.md)
 */
export function overdueAlertAt(dueDate: string): string {
  const next = addDays(dueDate, 1);
  return next ? `${next}T00:00:00Z` : '';
}

/** 시각의 한국 날짜 「3/1(월)」 */
export function dayOf(at: string | null | undefined): string {
  if (!at) return '';
  const time = Date.parse(at);
  return Number.isNaN(time) ? '' : shortDateWithDay(kstDateOf(time));
}

/** 회차 이름 묶음 「2회차」, 여럿이면 「2회차, 3회차」 */
function namesOf(items: readonly Pick<Installment, 'label'>[]): string {
  return items.map((item) => installmentName(item.label)).join(', ');
}

/** 밀린 회차(서버 OVERDUE). 대체된 회차는 빼고 회차 순서로 */
export function lateInstallments(list: Pick<InstallmentList, 'installments'>): Installment[] {
  return visibleInstallments(list.installments).filter((item) => item.status === 'OVERDUE');
}

/** 밀린 돈. 연체가 없으면 null(연체가 풀림, F8b b2) */
export type OverdueView = {
  /** 「2회차」 */
  names: string;
  /** 「10만원」(서버 회차 금액 합) */
  amount: string;
  /** 가장 오래된 밀린 회차 상환일 「2/28(일)」 */
  date: string;
  dueDate: string;
  /** 연체 일수(서버 값) */
  days: number;
  /**
   * 갚기 버튼을 누르면 갚기 화면(F6a, domain/repay repayEntry)이 보낼 회차. 같은 nextDue 로 골라 이름과 금액, 갚을 수 있는지(서버 payable)가
   * 갚기 화면과 어긋나지 않는다. 밀린 회차가 여럿이어도 갚기는 한 회차씩이라 names, amount(밀린 회차 전부)와 다를 수 있다
   */
  pay: Pick<NextDueView, 'installmentId' | 'name' | 'amount' | 'payable'>;
};

export function overdueView(list: Pick<InstallmentList, 'installments'>): OverdueView | null {
  const late = lateInstallments(list);
  const first = late[0];
  if (!first) return null;
  // 밀린 회차가 있으면 nextDue 는 늘 밀린 회차를 고른다. 오늘 날짜는 「오늘」 꼬리 글에만 쓰여 여기서는 상환일을 넣어도 같다
  const pay = nextDue(list.installments, first.dueDate);
  if (!pay) return null;
  return {
    names: namesOf(late),
    amount: moneyTight(late.reduce((sum, item) => sum + item.amount, 0)),
    date: shortDateWithDay(first.dueDate),
    dueDate: first.dueDate,
    days: overdueDaysOf(late),
    pay: { installmentId: pay.installmentId, name: pay.name, amount: pay.amount, payable: pay.payable },
  };
}

/** 머리 말풍선 첫 줄의 부름말 「하린님, 」. 내 이름을 모르거나 상대 이름과 같으면(목업 로그인이 다른 사람일 때) 빼고 */
export function greeting(myName: string | null | undefined, peerName: string | null | undefined): string {
  const mine = myName ? callName(myName) : '';
  if (!mine || (peerName && callName(peerName) === mine)) return '';
  return `${mine}님, `;
}

// ─── F8b 빌린 사람 ─────────────────────────────────────

/** s1 머리 말풍선(2342:204) */
export function noticeBubble(view: OverdueView, hello: string): { lead: string; title: string } {
  return { lead: `${hello}${view.names} 갚는 날이 지났어요`, title: '같이 방법을\n찾아봐요' };
}

/** s1 알림 조각 글(2342:167). 알림 글에는 금액을 넣지 않는다 */
export function noticeChipText(view: OverdueView): string {
  return `${view.names} 갚는 날이 지났어요`;
}

/** s2 위 작은 줄 「2회차 10만원, 연체 1일째」(2342:213) */
export function chooseLead(view: OverdueView): string {
  return `${view.names} ${view.amount}, 연체 ${view.days}일째`;
}

/** 갚기 버튼 글 「2회차 10만원 갚기」. 밀린 회차가 여럿이면 갚기 화면이 보낼 한 회차만 */
export function payLabel(view: OverdueView): string {
  return `${view.pay.name} ${view.pay.amount} 갚기`;
}

/** s2 방법 다섯 개 */
export type OptionKey = 'pay' | 'split' | 'postpone' | 'helper' | 'notify';
export type OptionView = { key: OptionKey; title: string; desc: string; mark?: string };

export function optionViews(view: OverdueView, peerName: string | null | undefined): OptionView[] {
  const peer = peerCall(peerName);
  return [
    { key: 'pay', title: '지금 갚기', desc: `${view.pay.name} ${view.pay.amount}을 바로 보내요` },
    { key: 'split', title: '회차 나누기 요청', desc: `${view.names}를 둘로 나눠요.\n${peer}이 수락하고 서명하면 바뀌어요` },
    { key: 'postpone', title: '날짜 미루기 요청', desc: `${view.names} 날짜를 미뤄요.\n${peer}이 수락하고 서명하면 바뀌어요` },
    // 배지는 피그마대로 「AI 도우미」(F5c, F5d 와 같은 글)
    { key: 'helper', title: '상환 일정 도우미', desc: '갚을 일정을 같이 짜 드려요', mark: 'AI 도우미' },
    { key: 'notify', title: '갚을 날 남기기', desc: `조건은 그대로 두고, 갚을 날만 ${peer} 화면에 보여요` },
  ];
}

/** s2 아래 안내(2342:276) */
export function clearNote(view: OverdueView): string {
  return `${view.names}를 다 갚거나 새 일정이 정해지면 연체가 풀려요`;
}

/** 결과를 모르는 갚기(서버 pendingRepayment)가 있는지 */
export function isConfirming(list: Pick<InstallmentList, 'pendingRepayment'>): boolean {
  return Boolean(list.pendingRepayment);
}

/** 갚기 확인 중 이유 한 줄(F8b b3 2342:670, 2342:675) */
export const CONFIRMING_REASON = '확인이 끝나면 알려 드릴게요';

/**
 * 일정 바꾸기(s2 나누기, 미루기, s3 「일정 바꾸기 요청」)를 못 누르는 이유. null 이면 누를 수 있다.
 * 갚기 확인 중(b3) → 답 기다리는 변경 요청(b1) → 변경 3번 다 씀(b4) 순서. 막는 규칙은 명세(F-CTR-26, 기능 259), 글은 피그마.
 * 상대가 보낸 요청이나 서명 중인 변경은 피그마에 글이 없어 약속 상세(F5c)와 같은 글을 쓴다
 */
export function changeBlock(input: {
  peerName: string | null | undefined;
  confirming: boolean;
  change: ChangeRequest | null | undefined;
  limits: { changesUsed: number; changesMax: number } | null | undefined;
}): string | null {
  const { peerName, confirming, change, limits } = input;
  if (confirming) return CONFIRMING_REASON;
  if (change && change.status === 'PENDING' && change.requesterRole === 'BORROWER') return `${peerCall(peerName)} 답을 기다리는 요청이 있어요`;
  if (change && (change.status === 'PENDING' || change.status === 'ACCEPTED')) {
    return changeBlockReason({ role: 'borrower', peerName, confirming, change, limits });
  }
  if (limits && limits.changesUsed >= limits.changesMax) return `이 약속은 일정을 ${limits.changesMax}번 다 바꿔서 더 바꿀 수 없어요`;
  return null;
}

/** 갚기(「지금 갚기」, 아래 갚기 버튼)를 못 누르는 이유. 켜고 끄는 것은 서버 payable 로만 정한다 */
export function payBlock(confirming: boolean): string | null {
  return confirming ? CONFIRMING_REASON : null;
}

/**
 * b3 갚기 확인 중 띠(2342:633, 모양은 약속 상세 「확인 중」 타일). 결과를 모르는 갚기(서버 pendingRepayment)의 회차와 금액.
 * 없으면 null
 */
export function confirmingBand(list: Pick<InstallmentList, 'installments' | 'pendingRepayment'>): StateTileView | null {
  const pending = list.pendingRepayment;
  if (!pending) return null;
  const item = list.installments.find((one) => one.installmentId === pending.installmentId);
  const what = item ? `${installmentName(item.label)} ${moneyTight(pending.amount)}` : moneyTight(pending.amount);
  return { tag: '확인 중', title: `${what}을\n은행이 확인하고 있어요`, body: null, note: '확인이 끝날 때까지 다시 보내지 않아요', link: null };
}

/**
 * b2 에서 「○회차를 갚아서」에 쓸 회차 이름. 그 회차를 실제로 갚았을(서버 PAID) 때만 이름을 주고, 아니면 null(새 일정 적용 등으로 풀림).
 * seenIds: 이 화면에서 본 밀린 회차 번호. 모르면(풀린 뒤 처음 열림) 상환일보다 늦게 갚은 회차 가운데 가장 최근 것
 */
export function clearedNames(list: Pick<InstallmentList, 'installments'>, seenIds: readonly number[] | null): string | null {
  if (seenIds && seenIds.length > 0) {
    const seen = list.installments.filter((item) => seenIds.includes(item.installmentId));
    return seen.length === seenIds.length && seen.every((item) => item.status === 'PAID') ? namesOf(seen) : null;
  }
  const latePaid = visibleInstallments(list.installments)
    .filter((item) => item.status === 'PAID' && item.paidAt && kstDateOf(Date.parse(item.paidAt)) > item.dueDate)
    .sort((a, b) => (a.paidAt ?? '').localeCompare(b.paidAt ?? ''));
  const last = latePaid.at(-1);
  return last ? installmentName(last.label) : null;
}

/** s4, a1 에 쓰는 회차 이름. 보낸 알림이 있으면 그 알림의 밀린 회차, 없으면 지금 밀린 회차 */
function noteNames(installments: readonly OverdueNoteInstallment[]): string {
  return namesOf(installments);
}

/**
 * 「도윤님께 가는 말」 미리보기 글(2342:324). 이 글을 message 로 그대로 보낸다.
 * 「3/5(금)에 2회차를 갚을게요.」 + 사정이 있으면 다음 줄에 사정(끝에 마침표가 없으면 붙임). 금액은 넣지 않는다
 */
export function noteMessage(payDate: string, names: string, reason: string): string {
  const first = `${shortDateWithDay(payDate)}에 ${names}를 갚을게요.`;
  const said = reason.trim();
  if (!said) return first;
  const ended = /[.!?。…~]$/.test(said) ? said : `${said}.`;
  return `${first}\n${ended}`.slice(0, OVERDUE_MESSAGE_MAX);
}

/** s3 아래 주 버튼 「3/5에 갚겠다고 남기기」. 날짜를 고르기 전에는 「갚겠다고 남기기」(잠김) */
export function sendLabel(payDate: string | null): string {
  return payDate ? `${shortDate(payDate)}에 갚겠다고 남기기` : '갚겠다고 남기기';
}

/** a1 확인 창 본문(2342:510 근처) */
export function confirmBody(payDate: string, peerName: string | null | undefined): string {
  return `${shortDateWithDay(payDate)}에 갚겠다는 말이\n${peerCall(peerName)} 화면에도 보여요.\n약속 조건은 그대로예요.`;
}

/** a2 남기기 실패 본문. 결과를 끝내 확인하지 못했을 때도 이 창이다(다시 누르면 내역부터 봐서 두 번 남기지 않음) */
export const SEND_FAIL_BODY = '연결이 잠시 끊겨서\n갚을 날을 남기지 못했어요.\n적은 날짜와 사정은 그대로 있어요.';

/** s4 알린 내용(2342:355) */
export type SentView = {
  bubble: { lead: string; title: string };
  /** 큰 글 「3/5(금)」 */
  payDate: string;
  /** 「3/1(월)」 */
  sentDay: string;
  reason: string | null;
  /** 「2회차 10만원」 */
  owed: string;
  note: string;
};

export function sentView(note: OverdueNote, peerName: string | null | undefined): SentView {
  const names = noteNames(note.installments);
  const amount = moneyTight(note.installments.reduce((sum, item) => sum + item.amount, 0));
  return {
    bubble: { lead: `${names} 갚을 날`, title: `${peerCall(peerName)} 화면에도\n보여요` },
    payDate: shortDateWithDay(note.payDate),
    sentDay: dayOf(note.createdAt),
    reason: note.reason,
    owed: `${names} ${amount}`,
    note: `${shortDate(note.payDate)} 전에 갚아도 돼요.\n날짜를 고쳐도 옛 기록은 남아요.`,
  };
}

/** b2 연체가 풀렸어요 머리 말풍선(2342:693). 풀린 회차는 이 화면에서 본 밀린 회차(없으면 「연체가 풀렸어요」만) */
/** 갚지 않고 연체가 풀렸을 때(새 일정 적용 등) b2 말풍선 제목. 피그마에 없어 같은 말투로 둔다(src/api/MISSING.md) */
export const CLEARED_OTHER_TITLE = '연체가 풀려서\n더 알릴 게 없어요';

export function clearedBubble(peerName: string | null | undefined, names: string | null): { lead: string; title: string } {
  return { lead: `${peerCall(peerName)}과의 약속`, title: names ? `${names}를 갚아서\n연체가 풀렸어요` : CLEARED_OTHER_TITLE };
}

// ─── F8d 빌려준 사람 ───────────────────────────────────

/** 보낸 순서(보낸 시각, 같으면 번호)로 */
export function sortedNotes(items: readonly OverdueNote[]): OverdueNote[] {
  return [...items].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.noteId - b.noteId);
}

/** 가장 최근 알림. F8d 는 이 알림에 답한다(고쳐서 다시 보낸 알림이 최신). 없으면 null */
export function latestNote(items: readonly OverdueNote[]): OverdueNote | null {
  return sortedNotes(items).at(-1) ?? null;
}

/** 최신 알림 앞의 옛 알림(「지난 알림」 줄, 최근 것부터) */
export function olderNotes(items: readonly OverdueNote[]): OverdueNote[] {
  return sortedNotes(items).slice(0, -1).reverse();
}

/**
 * 알림의 밀린 회차를 그 사이 모두 받았는지(F8d b3). 회차 상태는 지금 API-TR-03 값(PAID)으로 본다.
 * 명세에 이 규칙이 없어 피그마 b3 대로 둔다(src/api/MISSING.md, 12-22 총괄 결정 5)
 */
export function noteSettled(note: OverdueNote, list: Pick<InstallmentList, 'installments'>): boolean {
  if (note.installments.length === 0) return false;
  return note.installments.every((owed) => list.installments.some((item) => item.installmentId === owed.installmentId && item.status === 'PAID'));
}

/** s1 머리 말풍선(2349:213) */
export function receivedBubble(note: OverdueNote, hello: string, peerName: string | null | undefined): { lead: string; title: string } {
  return { lead: `${hello}${peerCall(peerName)}이 갚을 날을 알렸어요`, title: `${shortDateWithDay(note.payDate)}에\n갚을 수 있대요` };
}

/** 알림 조각 글. 고쳐서 다시 보낸 알림이면 「다시 알렸어요」(b1 2349:900) */
export function receivedChipText(peerName: string | null | undefined, resent: boolean): string {
  return `${peerCall(peerName)}이 갚을 날을 ${resent ? '다시 ' : ''}알렸어요`;
}

/** 「원래 → 알린 것」 비교(2349:260). 원래 날짜는 지난 날이라 빨강 */
export type CompareView = { before: string; after: string; amount: string };

export function compareView(note: OverdueNote): CompareView {
  const first = [...note.installments].sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
  return {
    before: first ? shortDateWithDay(first.dueDate) : '',
    after: shortDateWithDay(note.payDate),
    amount: moneyTight(note.installments.reduce((sum, item) => sum + item.amount, 0)),
  };
}

/**
 * 날짜 뒤 「로」, 「으로」: 마지막 한글 글자에 받침이 없거나 받침이 ㄹ 이면 「로」, 그 밖은 「으로」.
 * 요일 글자로 보면 (월)(화)(수)(토)(일)은 「로」, (목)(금)은 「으로」
 */
export function withRo(word: string): string {
  const last = [...word].reverse().find((char) => char >= '가' && char <= '힣');
  if (!last) return `${word}로`;
  const final = (last.charCodeAt(0) - 0xac00) % 28;
  return final === 0 || final === 8 ? `${word}로` : `${word}으로`;
}

/** 「지난 알림」 줄 글 「3/5(금)으로 알렸어요, 3/1 오전 10:12」(2349:947), 「3/8(월)로 알렸어요, …」 */
export function olderNoteText(note: OverdueNote): string {
  return `${withRo(shortDateWithDay(note.payDate))} 알렸어요, ${noticeTime(note.createdAt)}`;
}

/** b2 이미 답함 상태 줄 「3/1에 「알겠어요」로 답했어요」(2349:1094) */
export function answeredText(note: Pick<OverdueNote, 'answer' | 'answeredAt'>): string | null {
  if (!note.answer) return null;
  const day = note.answeredAt ? shortDate(kstDateOf(Date.parse(note.answeredAt))) : '';
  const word = note.answer === 'ACK' ? '알겠어요' : '거절하기';
  return day ? `${day}에 「${word}」로 답했어요` : `「${word}」로 답했어요`;
}

/** b3 이미 받음 띠(2349:1213). 갚은 날은 회차의 paidAt(서버 값) 가운데 가장 늦은 날 */
export function settledBand(note: OverdueNote, list: Pick<InstallmentList, 'installments'>, peerName: string | null | undefined): { title: string; sub: string } {
  const names = noteNames(note.installments);
  const amount = moneyTight(note.installments.reduce((sum, item) => sum + item.amount, 0));
  const paidAts = note.installments
    .map((owed) => list.installments.find((item) => item.installmentId === owed.installmentId)?.paidAt)
    .filter((at): at is string => Boolean(at))
    .sort();
  const last = paidAts.at(-1);
  const day = last ? shortDate(kstDateOf(Date.parse(last))) : '';
  return {
    title: `${names} ${amount}을 받았어요\n연체가 풀렸어요`,
    sub: day ? `${peerCall(peerName)}이 ${day}에 ${names}를 갚았어요` : `${peerCall(peerName)}이 ${names}를 갚았어요`,
  };
}

/** b3 답 버튼 아래 이유(2349:1231) */
export const SETTLED_REASON = '이미 받은 회차라 답하지 않아도 돼요';

/** 「2회차 10만원」(알림의 밀린 회차) */
export function owedText(note: OverdueNote): string {
  return `${noteNames(note.installments)} ${moneyTight(note.installments.reduce((sum, item) => sum + item.amount, 0))}`;
}

/** s2 알겠다고 했어요(2349:322) */
export function ackedBubble(note: OverdueNote, peerName: string | null | undefined): { lead: string; title: string } {
  return { lead: `${peerCall(peerName)} 화면에도 보여요`, title: `${shortDate(note.payDate)}까지\n기다릴게요` };
}

/** s3 거절했어요(2349:357) */
export function declinedBubble(note: OverdueNote): { lead: string; title: string } {
  return { lead: `${noteNames(note.installments)} 받을 날`, title: `${shortDate(note.payDate)}는 어렵다고\n답했어요` };
}

/** s3 표의 다음 회차 줄 「3회차 | 3/31(수), 10만원」(2349:373). 밀린 회차 다음 예정 회차, 없으면 null */
export function nextScheduled(list: InstallmentList, today: string): { name: string; value: string } | null {
  const scheduled = visibleInstallments(list.installments).find((item) => item.status === 'SCHEDULED');
  if (!scheduled) return null;
  const next = nextDue([scheduled], today);
  return next ? { name: next.name, value: `${next.date}, ${next.amount}` } : null;
}

/** a1 거절 확인 본문(2349:404) */
export function declineBody(note: OverdueNote, peerName: string | null | undefined): string {
  return `${peerCall(peerName)} 화면에 「${shortDate(note.payDate)}는 어려워요」라고 보여요.\n약속 조건은 그대로고, ${noteNames(note.installments)}는 연체 그대로예요.`;
}

/** a2 답 보내기 실패 본문(2349:658) */
export function answerFailBody(peerName: string | null | undefined): string {
  return `연결이 잠시 끊겨서\n${peerCall(peerName)}께 보내지 못했어요.\n고른 답은 아직 보내지 않았어요.`;
}

/** 답한 알림에서 고를 구역: 알겠어요 s2, 거절하기 s3 */
export function answerStep(answer: OverdueAnswer): 'acked' | 'declined' {
  return answer === 'ACK' ? 'acked' : 'declined';
}

// ─── 약속 상세(F5a, F5c)의 연체 타일 ─────────────────────

/** 날짜 알림을 한 번도 못 읽었을 때 상태 타일 아래 「다시 불러오기」 타일의 글(피그마에 없는 임시 문구, src/api/MISSING.md) */
export const NOTES_READ_FAILED = '갚을 날 알림을\n불러오지 못했어요';

/**
 * 타일이 말할 알림: 가장 최근 알림 하나. 그 알림의 회차가 지금은 밀려 있지 않으면 null
 * (모두 갚았거나 noteSettled, 새 일정으로 바뀌어 대체됨. 그 뒤 다른 회차가 밀렸을 때 옛 약속을 말하지 않게)
 */
function tileNote(items: readonly OverdueNote[], late: readonly Installment[]): OverdueNote | null {
  const note = latestNote(items);
  return note?.installments.some((owed) => late.some((item) => item.installmentId === owed.installmentId)) ? note : null;
}

/**
 * 약속 상세의 갚을 날과 답(F-TR-10 「상대는 약속 상세를 열 때 본다」). 모양은 노란 상태 타일 그대로이고, 피그마에 없는 임시 문구(src/api/MISSING.md).
 * 연체가 아니면 null. 빌려준 사람(F5a)은 받은 알림이 있을 때만 → F8d(재촉하는 버튼은 두지 않음).
 * 차용증 줄에도 「보기 ›」가 있어 배지의 읽기 글(label)은 「하린님이 알린 날 보기」로 가린다.
 * 빌린 사람(F5c)은 연체인 동안 늘 → F8b. items 가 없으면(읽는 중, 못 읽음) 알린 날이 없는 것과 같고, 못 읽은 것은 NOTES_READ_FAILED 타일이 따로 알린다
 */
export function overdueTile(
  items: readonly OverdueNote[] | undefined,
  list: Pick<InstallmentList, 'installments'>,
  myRole: Role,
  peerName: string | null | undefined,
): StateTileView | null {
  const late = lateInstallments(list);
  if (late.length === 0) return null;
  const note = tileNote(items ?? [], late);
  const peer = peerCall(peerName);
  if (myRole === 'lender') {
    if (!note) return null;
    const body = note.answer === 'ACK' ? '알겠다고 답했어요' : note.answer === 'DECLINE' ? '어렵다고 답했어요' : null;
    return { tag: `${peer}이 알렸어요`, title: `${shortDateWithDay(note.payDate)}에 갚겠다고 했어요`, body, note: null, link: { text: '보기 ›', to: 'overdue', label: `${peer}이 알린 날 보기` } };
  }
  const link = { text: '어떻게 할까요? ›', to: 'overdue' } as const;
  if (!note) return { tag: '연체', title: '같이 방법을 찾아봐요', body: null, note: null, link };
  const body =
    note.answer === 'ACK'
      ? `${peer}이 알겠다고 했어요`
      : note.answer === 'DECLINE'
        ? `${peer}이 ${shortDate(note.payDate)}는 어렵다고 했어요`
        : `${peer}은 아직 답하지 않았어요`;
  return { tag: '내가 알린 날', title: `${shortDateWithDay(note.payDate)}에 갚겠다고 알렸어요`, body, note: null, link };
}

// ─── 보내기 결과 ───────────────────────────────────────

/**
 * 알림, 답 보내기 오류를 화면 갈래로. 연결 끊김, 시간 초과(status 0), 429, 5xx 는 서버가 받았는지 모름(unknown):
 * 다시 보내기 전에 내역(API-TR-10)부터 읽는다. 연체가 풀림(TR-08)과 이미 답함(TR-09)은 INVALID_STATE 이고, 새로 읽어 그 모습으로.
 * 새로 읽어도 그대로면 화면이 서버 안내 글(message)로 공통 알림창을 띄운다(안내 없이 같은 버튼이 남지 않게).
 * 옛 이름 NOT_OVERDUE, ALREADY_ANSWERED 는 서버가 다 바뀔 때까지 같이 받는다(최다인님 12-29).
 * 그 밖의 거절은 서버 안내 글로 공통 알림창(blocked)
 */
export type SendOutcome = { kind: 'unknown' } | { kind: 'reload'; message: string } | { kind: 'blocked'; message: string };

export function sendOutcome(error: unknown): SendOutcome {
  const value = error as Partial<{ code: string; message: string; status: number }> | null;
  const code = typeof value?.code === 'string' ? value.code : '';
  const status = typeof value?.status === 'number' ? value.status : 0;
  if (!code || status === 0 || status === 429 || status >= 500 || code === 'NETWORK_ERROR' || code === 'TIMEOUT') return { kind: 'unknown' };
  const message = typeof value?.message === 'string' ? value.message : '';
  if (code === 'INVALID_STATE' || code === 'NOT_OVERDUE' || code === 'ALREADY_ANSWERED') return { kind: 'reload', message };
  return { kind: 'blocked', message };
}

/** 두 알림 보내기의 값(날짜, 사정, 보낼 말)이 같은지. 빈 칸과 null 은 같게 본다 */
export function sameNoteBody(a: CreateOverdueNoteRequest, b: CreateOverdueNoteRequest): boolean {
  return a.payDate === b.payDate && (a.reason || null) === (b.reason || null) && (a.message || null) === (b.message || null);
}

/**
 * 결과를 모르는 알림 보내기 뒤 내역에서 그 알림을 찾는다: 보내기 전에 없던 번호이고 날짜와 보낼 말이 같은 것.
 * 보내기 전 번호를 모르면(before null) 찾지 않는다(옛 알림을 새 알림으로 잘못 볼 수 있어서)
 */
export function findSentNote(
  items: readonly OverdueNote[],
  before: ReadonlySet<number> | null,
  body: { payDate: string; message?: string | null },
): OverdueNote | null {
  if (!before) return null;
  const message = body.message ?? null;
  return sortedNotes(items).reverse().find((note) => !before.has(note.noteId) && note.payDate === body.payDate && (note.message ?? null) === message) ?? null;
}
