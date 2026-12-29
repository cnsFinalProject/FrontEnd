// 갚는 중 변경(7a, 7f 보내기, 7b, 7e, 7h 답하기, 7c 거절 결과, 7d 완료)의 셈과 글, 주인 진성민(4.6.1~4.6.7)
// 받는 쪽의 화면 고르기와 답 실패는 묶음 요청(7m)과 규칙이 같아 bundleReceived.ts 를 쓴다. 여기는 고치기, 보내기, 견주기와 묶음이 아닌 변경의 글만 맡는다.
// 새 일정의 합계는 남은 돈 그대로이고, 원래 날짜보다 앞당길 수 없다(F-CTR-26). 서버가 다시 검사한다(API-CTR-29 SCHEDULE_INVALID).
// 새 날짜는 다음 안 끝난 회차보다 앞이어야 한다(SCHEDULE_INVALID 의 날짜 순서). 같은 날과 마지막 회차의 끝은 명세에 없어 같은 날은 막고 마지막 회차는 끝을 두지 않는다(src/api/MISSING.md).
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import type { ChangeHistory, ChangeLimits, ChangeRejectReason, ChangeRequest, ChangeType, Contract, Installment, PartyRole, RejectChangeRequest, ScheduleItem } from '../types/index.ts';
import { readFailure, type DialogCopy, type Failed } from './bundleReceived.ts';
import { installmentName, nextDue } from './contractDetail.ts';
import { daysBetween, longDate } from './dates.ts';
import { NOT_SENT_CODES } from './fundFlow.ts';
import { piecesWord, swapGroups } from './helperBundle.ts';
import { moneyText } from './money.ts';
import { formatDeadline, parseDeadline } from './remaining.ts';
import { addDays, DAILY_LIMIT_WON, evenAmounts, MAX_INSTALLMENTS, sumAmount } from './schedule.ts';

type Plan = Pick<ChangeRequest, 'before' | 'after'>;

// ─── 고치기(7a s1) ───────────────────────────────────────

export type SplitPiece = { dueDate: string; amount: number };
/** 고치는 중인 안. 탭을 오가도 두 쪽 값이 남는다 */
export type ChangeDraft = {
  /** 바꿀 회차 */
  label: string;
  type: ChangeType;
  /** 나누기: 늘 둘(피그마 7a s1). 셋 이상은 7o 직접 고치기(directEdit.ts) */
  pieces: [SplitPiece, SplitPiece];
  /** 미루기: 새 날짜 */
  postponeTo: string;
};

/** 처음에 보일 새 날짜: 원래 날짜에서 한 주 뒤 */
const FIRST_GAP_DAYS = 7;

/** 안 끝난 회차 전부(API-CTR-29 newSchedule 에 담을 회차) */
export const openSchedule = (installments: readonly Installment[]): ScheduleItem[] =>
  installments.filter(({ status }) => status !== 'PAID' && status !== 'SUPERSEDED').map(({ label, dueDate, amount }) => ({ label, dueDate, amount }));

/** 고를 수 있는 첫날: 원래 날짜(앞당길 수 없음). 이미 지났으면 오늘 */
const firstDay = (item: ScheduleItem, today: string): string => (item.dueDate < today ? today : item.dueDate);

/** 미루기의 첫날: 원래 날짜 다음 날. 이미 지났으면 오늘 */
const firstPostpone = (item: ScheduleItem, today: string): string => {
  const next = addDays(item.dueDate, 1);
  return next < today ? today : next;
};

/** 고른 회차 바로 뒤의 안 끝난 회차 날. 새 날짜는 모두 이날보다 앞이어야 한다. 마지막 회차면 null(끝 없음) */
export function nextDueOf(open: readonly ScheduleItem[], label: string | undefined): string | null {
  const index = open.findIndex((item) => item.label === label);
  return index < 0 ? null : (open[index + 1]?.dueDate ?? null);
}

/** 그 방법으로 고를 날이 있는지. 나누기는 다음 회차 앞에 두 날, 미루기는 하루가 있어야 한다 */
export function canChange(item: ScheduleItem, type: ChangeType, today: string, nextDue: string | null): boolean {
  if (nextDue === null) return true;
  return (type === 'SPLIT' ? addDays(firstDay(item, today), 1) : firstPostpone(item, today)) < nextDue;
}

/** 회차를 고른 바로 뒤의 안: 똑같이 둘로, 날짜는 원래 날과 한 주 뒤(다음 회차가 더 가까우면 그 전날). 그 방법으로 고를 날이 없고 다른 방법은 되면 다른 방법으로 */
export function draftFor(item: ScheduleItem, wanted: ChangeType, today: string, nextDue: string | null): ChangeDraft {
  const other = wanted === 'SPLIT' ? 'POSTPONE' : 'SPLIT';
  const type = !canChange(item, wanted, today, nextDue) && canChange(item, other, today, nextDue) ? other : wanted;
  const start = firstDay(item, today);
  const [first, second] = evenAmounts(item.amount, 2);
  const week = addDays(start, FIRST_GAP_DAYS);
  const last = nextDue === null || week < nextDue ? week : addDays(nextDue, -1);
  /** 고를 날이 없으면 첫날을 두고 보내기를 막는다(draftProblem) */
  const later = (min: string) => (last < min ? min : last);
  return {
    label: item.label,
    type,
    pieces: [{ dueDate: start, amount: first ?? item.amount }, { dueDate: later(addDays(start, 1)), amount: second ?? 0 }],
    postponeTo: later(firstPostpone(item, today)),
  };
}

/** 거절된 안을 고치는 처음 모습. 그사이 회차가 바뀌었거나 두 조각, 한 날짜로 볼 수 없는 안이면 null */
export function draftFromPlan(open: readonly ScheduleItem[], change: Pick<ChangeRequest, 'before' | 'after' | 'type'>, today: string): ChangeDraft | null {
  if (!sameSchedule(open, change.before)) return null;
  const [group, another] = swapGroups(change);
  if (!group || another || group.rows.length > 2) return null;
  const base = draftFor(group.target, change.type, today, nextDueOf(open, group.target.label));
  const [first, second] = group.rows;
  if (!first) return null;
  if (!second) return { ...base, type: 'POSTPONE', postponeTo: first.dueDate };
  return { ...base, type: 'SPLIT', pieces: [{ dueDate: first.dueDate, amount: first.amount }, { dueDate: second.dueDate, amount: second.amount }] };
}

/** 금액 고치기. 앞 조각을 고치면 뒤 조각이 나머지가 되고, 뒤 조각은 자기만 바뀐다(합계 줄이 알려 준다) */
export function withAmount(draft: ChangeDraft, index: 0 | 1, amount: number, total: number): ChangeDraft {
  const [first, second] = draft.pieces;
  return { ...draft, pieces: index === 0 ? [{ ...first, amount }, { ...second, amount: Math.max(0, total - amount) }] : [first, { ...second, amount }] };
}

/** 날짜 고치기. 앞 조각이 뒤 조각을 따라잡으면 뒤 조각은 그다음 날로 */
export function withDate(draft: ChangeDraft, index: 0 | 1, dueDate: string): ChangeDraft {
  const [first, second] = draft.pieces;
  if (index === 1) return { ...draft, pieces: [first, { ...second, dueDate }] };
  return { ...draft, pieces: [{ ...first, dueDate }, second.dueDate > dueDate ? second : { ...second, dueDate: addDays(dueDate, 1) }] };
}

/** 그 칸에서 고를 수 있는 첫날. piece null 은 미루기 */
export function minDateOf(draft: ChangeDraft, item: ScheduleItem, piece: 0 | 1 | null, today: string): string {
  if (piece === 0) return firstDay(item, today);
  if (piece === 1) return addDays(draft.pieces[0].dueDate, 1);
  return firstPostpone(item, today);
}

/** 그 칸에서 고를 수 있는 마지막 날: 다음 회차 전날(나누기의 앞 조각은 뒤 조각 자리를 남긴다). 마지막 회차면 끝 없음 */
export const maxDateOf = (piece: 0 | 1 | null, nextDue: string | null): string | undefined => (nextDue === null ? undefined : addDays(nextDue, piece === 0 ? -2 : -1));

/** 새 일정(안 끝난 회차 전부). 고른 회차가 없어졌으면 null */
export function newScheduleOf(open: readonly ScheduleItem[], draft: ChangeDraft): ScheduleItem[] | null {
  const index = open.findIndex(({ label }) => label === draft.label);
  if (index < 0) return null;
  const target = open[index];
  const rows: ScheduleItem[] =
    draft.type === 'POSTPONE' ? [{ ...target, dueDate: draft.postponeTo }] : draft.pieces.map((piece, order) => ({ label: `${target.label}-${order + 1}`, ...piece }));
  return [...open.slice(0, index), ...rows, ...open.slice(index + 1)];
}

/** 보내기 전에 앱이 막는 것: 다음 회차 앞에 고를 날이 없음, 나누면 회차 상한(openCount = 안 끝난 회차 수)을 넘음, 합계가 다름, 0원이거나 한도 넘음, 날짜(앞당김, 지남, 두 조각이나 다음 회차와의 순서, 그대로) */
export type DraftProblem = 'ROOM' | 'COUNT' | 'SUM' | 'AMOUNT' | 'DATE';

export function draftProblem(item: ScheduleItem, draft: ChangeDraft, today: string, nextDue: string | null, openCount = 1): DraftProblem | null {
  if (!canChange(item, draft.type, today, nextDue)) return 'ROOM';
  if (draft.type === 'SPLIT' && openCount >= MAX_INSTALLMENTS) return 'COUNT';
  const inOrder = (last: string) => nextDue === null || last < nextDue;
  if (draft.type === 'POSTPONE') {
    if (item.amount > DAILY_LIMIT_WON) return 'AMOUNT';
    return draft.postponeTo >= firstPostpone(item, today) && inOrder(draft.postponeTo) ? null : 'DATE';
  }
  const [first, second] = draft.pieces;
  if (sumAmount(draft.pieces) !== item.amount) return 'SUM';
  if (draft.pieces.some(({ amount }) => !Number.isSafeInteger(amount) || amount < 1 || amount > DAILY_LIMIT_WON)) return 'AMOUNT';
  return first.dueDate >= firstDay(item, today) && second.dueDate > first.dueDate && inOrder(second.dueDate) ? null : 'DATE';
}

/** 합계 줄의 안 맞는 글 「1만 원 모자라요」 */
export function gapText(draft: ChangeDraft, total: number): string {
  const gap = sumAmount(draft.pieces) - total;
  return gap > 0 ? `${moneyText(gap)} 넘어요` : `${moneyText(-gap)} 모자라요`;
}

/** 버튼이 꺼진 까닭. 합계가 다른 것은 합계 줄이 말하므로 없음 */
export function problemNote(problem: DraftProblem | null): string | null {
  if (problem === 'COUNT') return `회차는 ${MAX_INSTALLMENTS}회까지라 더 나눌 수 없어요`;
  if (problem === 'AMOUNT') return `회차마다 1원부터 ${moneyText(DAILY_LIMIT_WON)}까지예요`;
  return problem === 'DATE' ? '날짜를 다시 골라 주세요' : null;
}

/** 다음 회차와 붙어 있어 못 고르는 방법의 까닭. 둘 다 고를 수 있으면 null */
export function roomNote(item: ScheduleItem, today: string, nextDue: string | null, lender = false): string | null {
  if (nextDue === null || canChange(item, 'SPLIT', today, nextDue)) return null;
  const why = `다음 회차가 ${longDate(nextDue)}이라`;
  return canChange(item, 'POSTPONE', today, nextDue) ? `${why} 나눌 날이 없어요. ${lender ? '날짜 미뤄 주기' : '날짜 미루기'}만 할 수 있어요` : `${why} 나누거나 미룰 날이 없어요. 다른 회차를 골라 주세요`;
}

/** 날짜 고르기 알림창의 안내 */
export const dateNote = (nextDue: string | null): string =>
  nextDue === null ? '원래 날짜보다 앞당길 수는 없어요' : `다음 회차 ${longDate(nextDue)}보다 앞이어야 해요`;

export const sameSchedule = (a: readonly ScheduleItem[], b: readonly ScheduleItem[]): boolean =>
  a.length === b.length && a.every((item, index) => item.dueDate === b[index].dueDate && item.amount === b[index].amount);

// ─── 이력(API-CTR-33) ────────────────────────────────────

/** 내가 보내면 이어질 변경: 아직 끝나지 않았고 내가 보내 온 것. 상대가 보내 온 변경은 내가 보내면 끝나고 새 변경이 된다(API-CTR-29) */
const myOpenChanges = (history: Pick<ChangeHistory, 'groups'> | undefined, myRole: PartyRole) =>
  (history?.groups ?? []).filter(({ status, requests }) => status === 'OPEN' && requests.at(-1)?.requesterRole === myRole);

/** 이번 변경에서 거절된 내 안들. 같은 조건으로는 다시 보낼 수 없다(SAME_AS_REJECTED) */
export function rejectedPlans(history: Pick<ChangeHistory, 'groups'> | undefined, myRole: PartyRole): ScheduleItem[][] {
  return myOpenChanges(history, myRole).flatMap(({ requests }) => requests.filter(({ status }) => status === 'REJECTED').map(({ after }) => after));
}

/** 보내기 버튼 끝의 「 (2/3)」. 이번 변경의 첫 요청이면 빈 글 */
export function sendCount(history: Pick<ChangeHistory, 'groups'> | undefined, myRole: PartyRole, limits: Pick<ChangeLimits, 'requestsInCurrent' | 'requestsMax'> | null): string {
  if (!limits || limits.requestsInCurrent === 0 || myOpenChanges(history, myRole).length === 0) return '';
  return ` (${Math.min(limits.requestsInCurrent + 1, limits.requestsMax)}/${limits.requestsMax})`;
}

/**
 * state 는 이 요청이 들어 있는 변경이 아직 열려 있는지. late 는 다시 제안 기한이 지나 끝남, ended 는 까닭을 모르거나 다른 까닭으로 끝남.
 * 끝난 변경은 reproposeUntil 이 null 이다(API-CTR-33). 그것만으로는 다시 보낼 수 있는지 알 수 없다
 */
export type RejectedResult = { change: ChangeRequest; reproposeUntil: string | null; state: 'open' | 'late' | 'ended' };

/**
 * 끝난 변경의 까닭. 마지막 요청이 거절로 끝난 변경은 3번을 다 썼거나, 다시 제안 기한이 지났거나, 상대가 새로 변경을 보냈을 때 끝난다(ChangeGroup.status).
 * 3번은 요청 번호로 알고, 뒤에 다른 변경이 없으면 기한이다. 그 밖에는 까닭을 말하지 않는다
 */
function endedState(groups: ChangeHistory['groups'], group: ChangeHistory['groups'][number], change: ChangeRequest): 'late' | 'ended' {
  const last = group.requests.at(-1)?.changeId === change.changeId;
  const newer = groups.some((one) => one !== group && one.requests.some(({ createdAt }) => Date.parse(createdAt) > Date.parse(change.createdAt)));
  return group.status === 'ENDED' && last && !newer ? 'late' : 'ended';
}

/**
 * 7c 로 보일 거절 결과. wanted(방금 답 기다림에서 본 요청)가 있으면 그 요청, 없으면 아직 끝나지 않은 변경의 마지막 요청이 거절된 것일 때.
 * 상대가 거절한 내 요청만이고 묶음(7l)은 아니다
 */
export function rejectedResult(history: Pick<ChangeHistory, 'groups'> | undefined, myRole: PartyRole, wanted?: number): RejectedResult | null {
  const groups = history?.groups ?? [];
  for (const group of groups) {
    const { status, reproposeUntil, requests } = group;
    const change = wanted === undefined ? (status === 'OPEN' ? requests.at(-1) : undefined) : requests.find(({ changeId }) => changeId === wanted);
    if (change?.status === 'REJECTED' && change.requesterRole === myRole && change.batchId === null) return { change, reproposeUntil, state: status === 'OPEN' ? 'open' : endedState(groups, group, change) };
  }
  return null;
}

export type ReproposeBlock = 'late' | 'full' | 'ended';
/** 더 제안할 수 없는 까닭. late 다시 제안 기한이 지남(a1), full 요청 3번을 다 씀(a2), ended 다른 까닭으로 끝난 변경 */
export function reproposeBlock({ change, reproposeUntil, state }: RejectedResult, requestsMax: number, today: string): ReproposeBlock | null {
  if (change.requestNo >= requestsMax) return 'full';
  if (state !== 'open') return state;
  return reproposeUntil !== null && today > reproposeUntil ? 'late' : null;
}

/** 답하는 쪽(7b)에서 본, 거절하면 상대가 고쳐서 다시 보낼 수 있는지: 요청이 남았고 바꾸려던 회차 중 가장 이른 원래 상환일 전날까지(F-CTR-27) */
export function canRepropose(change: Pick<ChangeRequest, 'before' | 'after' | 'requestNo'>, requestsMax: number, today: string): boolean {
  const dues = swapGroups(change).map(({ target }) => target.dueDate);
  return change.requestNo < requestsMax && dues.length > 0 && dues.every((due) => today < due);
}

export const REASON_LABEL: Readonly<Record<ChangeRejectReason, string>> = { MORE_INSTALLMENTS: '회차가 늘어나요', DATE: '날짜', AMOUNT: '금액', OTHER: '기타' };

// ─── 보낸 뒤 실패(API-CTR-29) ────────────────────────────

/**
 * sent 저장돼 있음(응답만 잃음), mine 이미 보낸 요청이 있음(a1), theirs 상대 요청이 있음(a1b), limit 3번 다 씀(a6), splits 나누기를 다 씀, requests 이번 변경의 요청을 다 씀,
 * repaying 결과를 기다리는 갚기, schedule 회차가 바뀌었거나 새 일정이 안 맞음, same 거절된 안과 같음, failed 앱이 보내지 못함(a2), unsure 결과를 모르고 약속은 그대로,
 * unread 약속도 다시 못 읽음, moved 갚는 중이 아님, other 서버 글
 */
export type SendFailure = 'sent' | 'mine' | 'theirs' | 'limit' | 'splits' | 'requests' | 'repaying' | 'schedule' | 'same' | 'failed' | 'unsure' | 'unread' | 'moved' | 'other';

/** SPLIT_LIMIT_EXCEEDED 는 옛 이름이다. 명세 v0.6.77 부터는 나누기를 다 써도 CHANGE_LIMIT_EXCEEDED 로 온다(limitFailure 가 가른다) */
const SEND_CODES: Readonly<Record<string, SendFailure>> = {
  SPLIT_LIMIT_EXCEEDED: 'splits',
  REQUEST_LIMIT_EXCEEDED: 'requests',
  REPAYMENT_IN_PROGRESS: 'repaying',
  SCHEDULE_INVALID: 'schedule',
  SAME_AS_REJECTED: 'same',
};

/** 결과를 모르는 실패. 503 도 넣는다: 게이트웨이가 약속 서비스에 닿지 못한 때와 닿았는데 답을 못 받은 때에 같은 코드를 준다(갚기 #112, #119 와 같음) */
const unsureResult = ({ unknown, unavailable }: Failed): boolean => unknown || unavailable;

/** CHANGE_LIMIT_EXCEEDED 가 변경을 다 쓴 것인지 나누기만 다 쓴 것인지. 나누기를 보냈는데 남은 횟수로 알 수 없으면 서버 글로 알린다 */
function limitFailure(limits: Contract['changeLimits'], type: ChangeType): SendFailure {
  if (type !== 'SPLIT' || (limits && limits.changesUsed >= limits.changesMax)) return 'limit';
  return limits && limits.splitsUsed >= limits.splitsMax ? 'splits' : 'other';
}

/** fresh 는 실패 뒤 다시 읽은 약속. unread 면 다시 읽지 못함. type 은 보낸 요청의 방법 */
export function sendFailure(error: unknown, sent: readonly ScheduleItem[], fresh: Pick<Contract, 'status' | 'myRole' | 'pendingChange' | 'changeLimits'> | undefined, unread: boolean, type: ChangeType): SendFailure {
  const failed = readFailure(error);
  if (unread || !fresh) return 'unread';
  const pending = fresh.pendingChange;
  if (pending) {
    if (pending.requesterRole !== fresh.myRole) return 'theirs';
    return unsureResult(failed) && sameSchedule(pending.after, sent) ? 'sent' : 'mine';
  }
  if (fresh.status !== 'REPAYING') return 'moved';
  if (failed.code !== null && NOT_SENT_CODES.has(failed.code)) return 'failed';
  if (unsureResult(failed)) return 'unsure';
  if (failed.code === 'CHANGE_LIMIT_EXCEEDED') return limitFailure(fresh.changeLimits, type);
  return (failed.code !== null && SEND_CODES[failed.code]) || 'other';
}

/** 거두기(API-CTR-30)가 실패한 뒤. unsure 는 요청이 아직 그대로, moved 는 이미 답이 왔거나 끝남(그 화면으로) */
export function withdrawFailure(error: unknown, still: boolean, unread: boolean): 'unread' | 'moved' | 'unsure' | 'other' {
  if (unread) return 'unread';
  if (!still) return 'moved';
  return unsureResult(readFailure(error)) ? 'unsure' : 'other';
}

// ─── 글 ─────────────────────────────────────────────────

const plain = (title: string, ...lines: (string | null | false)[]): DialogCopy => ({
  title,
  lines: lines.filter((text): text is string => Boolean(text)).map((text, index) => ({ text, strong: index === 0 })),
});
const deadlineText = (at: string | null | undefined): string | null => {
  const time = parseDeadline(at);
  return time === null ? null : formatDeadline(time);
};

/** 바꾸는 회차 배지 「둘로 나눠요」, 「미뤄요」 */
export const badgeOf = (target: ScheduleItem, rows: readonly ScheduleItem[]): string =>
  rows.length > 1 ? `${piecesWord(rows.length)} 나눠요` : rows[0] && rows[0].dueDate !== target.dueDate ? '미뤄요' : '바꿔요';

/** 7h s1 머리 「2회차를 둘로 나눠 받겠대요」, 「2회차를 3월 5일로 미뤄 주겠대요」 */
export function offerTitle(plan: Plan): string {
  const [group, another] = swapGroups(plan);
  if (!group || another) return '일정을 바꿔\n주겠대요';
  const name = installmentName(group.target.label);
  if (group.rows.length > 1) return `${name}를 ${piecesWord(group.rows.length)}\n나눠 받겠대요`;
  const [row] = group.rows;
  return row && row.dueDate > group.target.dueDate ? `${name}를 ${longDate(row.dueDate)}로\n미뤄 주겠대요` : '일정을 바꿔\n주겠대요';
}

/** 7b s1 머리 「2회차를 둘로 나눠 받을까요?」 */
export function answerQuestion(plan: Plan): string {
  const [group, another] = swapGroups(plan);
  if (!group || another) return '일정을 이렇게\n바꿀까요?';
  const name = installmentName(group.target.label);
  if (group.rows.length > 1) return `${name}를 ${piecesWord(group.rows.length)}\n나눠 받을까요?`;
  const [row] = group.rows;
  return row ? `${name}를 ${longDate(row.dueDate)}에\n받을까요?` : '일정을 이렇게\n바꿀까요?';
}

/** 7b a1. signer 를 주면(7e, 7h) 내 이름과 서명 기한 24시간을 말한다 */
export function acceptSingleCopy(plan: Plan, signer?: string): DialogCopy {
  const [group, another] = swapGroups(plan);
  const lead = !group || another ? '일정을 이렇게 바꿔요' : `${installmentName(group.target.label)}를 이렇게 ${group.rows.length > 1 ? '나눠요' : '미뤄요'}`;
  return {
    title: '수락할까요?',
    lines: [
      { text: lead },
      ...swapGroups(plan).flatMap(({ rows }) => rows.map((row) => ({ text: `${longDate(row.dueDate)} ${moneyText(row.amount)}`, strong: true }))),
      ...(signer ? [{ text: `새 차용증에 ${signer}이 먼저 서명해요.` }, { text: '수락하고 24시간 안에 서명해요.' }] : [{ text: '새 차용증에 내가 먼저 서명해요.' }]),
    ],
  };
}
/** 7b a3 */
export const signedSingleCopy = (peer: string): DialogCopy => plain('서명했어요', `${peer}이 서명하면 새 일정이에요.`, '서명이 끝나면 알려 드려요.');
/** 7b a4. 실제로 보내는 것만 말한다 */
export function rejectSingleCopy(peer: string, body: RejectChangeRequest): DialogCopy {
  const what = body.reasonCode && body.message ? '거절 이유와 덧붙인 말이' : body.reasonCode ? '거절 이유가' : body.message ? '덧붙인 말이' : null;
  return plain('거절할까요?', '지금 일정 그대로예요.', what && `${peer}께 ${what} 가요.`);
}
/** 7b a7 */
export const withdrawnCopy = (peer: string): DialogCopy => plain(`${peer}이 요청을 거뒀어요`, '지금 일정 그대로예요.', '답하지 않아도 돼요.');
/** 피그마에 없음: 답 기한, 거둠 말고 다른 까닭(서명 기한, 그사이 일정이 바뀜)으로 끝난 요청. 까닭을 아는 것만 말한다 */
export function endedSingleCopy(change: Pick<ChangeRequest, 'endReason'>): DialogCopy {
  const why = change.endReason === 'SIGN_EXPIRED' ? '서명 기한 안에 두 사람 서명이 끝나지 않았어요.' : change.endReason === 'SCHEDULE_CHANGED' ? '그사이 남은 돈이 바뀌었어요.' : null;
  return plain('이번 요청이 끝났어요', '지금 일정 그대로예요.', why);
}

/** 7h a5. 내가 보낸 갚기의 결과를 기다림(7b, 7e 는 bundleReceived 의 repayingCopy) */
export const myRepayingCopy: DialogCopy = plain('결과를 기다리는 갚기가 있어요', '보낸 갚기 결과가 나오면 수락할 수 있어요.', '거절은 지금도 할 수 있어요.');
export const myRepayingSignCopy: DialogCopy = plain('결과를 기다리는 갚기가 있어요', '보낸 갚기 결과가 나오면 서명할 수 있어요.');

export type SendDialog =
  | 'mine' | 'theirs' | 'failed' | 'limit' | 'splits' | 'requests' | 'repaying' | 'schedule' | 'unsure';

/** 7a, 7f 의 알림창 글. 피그마에 있는 것(a1, a1b, a2, a6, 7f a2~a4)은 그대로, 나머지는 피그마에 없어 새로 쓴다. lender 면 빌려준 사람(7f) 글 */
export function sendCopy(dialog: SendDialog, peer: string, limits: { changesMax: number; requestsMax: number }, lender = false): DialogCopy {
  if (lender) {
    if (dialog === 'limit') return plain('더 바꿀 수 없어요', `이 약속은 변경 ${limits.changesMax}번을 다 썼어요.`, '지금 일정대로 받아요.');
    if (dialog === 'splits') return plain('더 나눌 수 없어요', '이 약속은 회차 나누기를 다 썼어요.', '날짜 미뤄 주기로 바꿔 주세요.');
    if (dialog === 'repaying') return plain('결과를 기다리는 갚기가 있어요', `${peer}이 보낸 돈을 확인하는 중이에요.`, '결과가 나오면 보낼 수 있어요.');
    if (dialog === 'schedule') return plain('일정을 보내지 못했어요', '합계나 날짜가 맞지 않아요.', '지금 일정을 보고 다시 고쳐 주세요.');
  }
  switch (dialog) {
    case 'mine':
      return plain('지금은 보낼 수 없어요', '답을 기다리는 요청이 이미 있어요.', '답이 오거나 요청을 거두면 다시 보낼 수 있어요.');
    case 'theirs':
      return plain(`${peer}이 보낸 요청이 있어요`, `${peer}이 먼저 일정 바꾸기를 보냈어요.`, '그 요청에 먼저 답해 주세요.');
    case 'failed':
      return plain('보내지 못했어요', '일정은 그대로예요.', '잠시 뒤 다시 보내 주세요.');
    case 'limit':
      return plain('더 바꿀 수 없어요', `이 약속은 변경 ${limits.changesMax}번을 다 썼어요.`, '지금 일정대로 갚아 주세요.');
    case 'splits':
      return plain('더 나눌 수 없어요', '이 약속은 회차 나누기를 다 썼어요.', '날짜 미루기로 바꿔 주세요.');
    case 'requests':
      return plain('더 보낼 수 없어요', `이번 변경에서 요청 ${limits.requestsMax}번을 다 썼어요.`, '지금 일정 그대로예요.');
    case 'repaying':
      return plain('결과를 기다리는 갚기가 있어요', '갚기 결과가 나오면 보낼 수 있어요.', '지금 일정 그대로예요.');
    case 'schedule':
      return plain('일정을 다시 확인해 주세요', '요청은 가지 않았어요.', '날짜 순서나 금액이 맞지 않거나, 그사이 회차가 바뀌었을 수 있어요.', '지금 일정을 보고 다시 고쳐 주세요.');
    case 'unsure':
      return plain('아직 확인하지 못했어요', '요청이 가지 않았을 수 있어요.', '연결을 확인하고 다시 보내 주세요.');
  }
}

/** 피그마에 없음: 고치는 사이 남은 회차가 모두 끝남 */
export const nothingToChangeCopy = (lender: boolean): DialogCopy => plain('바꿀 회차가 없어요', lender ? '남은 회차를 모두 받았어요.' : '남은 회차를 모두 갚았어요.');

/** 7a a3. 다시 제안할 수 있을 때만 그 날을 말한다 */
export function rejectedCopy(peer: string, reproposeUntil: string | null): DialogCopy {
  return plain(`${peer}이 거절했어요`, '지금 일정대로 갚아요.', reproposeUntil && `${longDate(reproposeUntil)}까지 고쳐서 다시 제안할 수 있어요.`);
}
/** 7a a4 */
export const noAnswerCopy = (lender = false): DialogCopy => plain('답 기한이 지났어요', lender ? '지금 일정대로 받아요.' : '지금 일정대로 갚아요.', '24시간 안에 답이 없어서 요청이 끝났어요.');
/** 7p 서명 기한 지남. 기한을 모르면 시각 없이 말한다 */
export function signExpiredCopy(signDueAt: string | null | undefined): DialogCopy {
  const due = deadlineText(signDueAt);
  return plain('서명 기한이 지났어요', due ? `${due}까지 두 분 서명이 끝나지 않았어요.` : '기한 안에 두 분 서명이 끝나지 않았어요.', '일정은 바뀌지 않았어요.');
}
/** 보낸 쪽이 서명하려는데 결과를 기다리는 갚기가 있음(7a s4, 7p) */
export const sentRepayingCopy = (peer: string, lender: boolean): DialogCopy =>
  lender ? plain('결과를 기다리는 갚기가 있어요', `${peer}이 보낸 돈을 확인하는 중이에요.`, '결과가 나오면 서명할 수 있어요.') : { title: '결과를 기다리는 갚기가 있어요', lines: [{ text: '갚기 결과가 나오면 서명할 수 있어요.' }] };
/** 7a a5 */
export const withdrawCopy: DialogCopy = plain('요청을 거둘까요?', '거두면 지금 일정 그대로예요.', '변경 횟수는 줄지 않고 요청 횟수만 1번 세요.');
/** 피그마에 없음: 거두기 결과를 모르고 요청은 아직 그대로 */
export const withdrawUnsureCopy: DialogCopy = plain('아직 확인하지 못했어요', '요청이 거둬지지 않았을 수 있어요.', '연결을 확인하고 다시 눌러 주세요.');

/** 7c a1, a2. ended 는 피그마에 없음 */
export function reproposeBlockCopy(block: ReproposeBlock, result: RejectedResult, requestsMax: number): DialogCopy {
  if (block === 'full') return plain('더 보낼 수 없어요', `이번 변경에서 요청 ${requestsMax}번을 다 썼어요.`, '지금 일정 그대로예요.', '변경 횟수는 줄지 않았어요.');
  if (block === 'ended') return plain('다시 제안할 수 없어요', '이 요청이 들어 있던 변경은 끝났어요.', '지금 일정은 약속에서 볼 수 있어요.');
  const until = result.reproposeUntil ? `${longDate(result.reproposeUntil)}이` : '다시 제안할 수 있는 날이';
  return plain('다시 제안 기한이 지났어요', '지금 일정 그대로예요.', `${until} 지나 이번 변경이 끝났어요.`, '변경 횟수는 줄지 않았어요.');
}
/** 7p 거절 상태 칸: 다시 보낼 수 없는 까닭 한 줄 */
export const blockedLine = (block: ReproposeBlock, requestsMax: number): string =>
  block === 'full' ? `이번 변경에서 요청 ${requestsMax}번을 다 썼어요` : block === 'late' ? '다시 보낼 수 있는 기한이 지났어요' : '이 요청이 들어 있던 변경은 끝났어요';
/** 7c a3. 변경을 끝내는 API 가 없어 피그마의 「이번 변경을 끝내면 다시 제안을 쓸 수 없어요」 대신 실제로 일어나는 일만 말한다 */
export const keepCopy = (reproposeUntil: string | null): DialogCopy =>
  plain('다시 제안하지 않을까요?', '지금 일정대로 갚아요.', reproposeUntil && `${longDate(reproposeUntil)}까지는 마음이 바뀌면 다시 제안할 수 있어요.`);

/** 7b, 7e, 7h 거절 뒤 토스트 둘째 줄. 서버 이력이 준 날이 있을 때만 날짜를 말한다. last 면 남은 요청이 한 번뿐 */
export const rejectedSub = (peer: string, reproposeUntil: string | null, last = false): string =>
  reproposeUntil ? `${peer}은 ${longDate(reproposeUntil)}까지 ${last ? '마지막으로 한 번 더' : '고쳐서 다시'} 보낼 수 있어요` : '지금 일정 그대로예요';

/** 7a s3 「2월 10일 20:14에 보냈어요」 */
export const sentAtText = (createdAt: string): string | null => {
  const at = deadlineText(createdAt);
  return at && `${at}에 보냈어요`;
};

// ─── 견주기(7e, 7h) ─────────────────────────────────────

/** 같은 변경 안에서 이 요청 바로 앞에 간 요청(지난 안). 첫 요청이거나 이력에 없으면 null */
export function previousRequest(history: Pick<ChangeHistory, 'groups'> | undefined, change: Pick<ChangeRequest, 'changeId'>): ChangeRequest | null {
  const requests = history?.groups.find((group) => group.requests.some(({ changeId }) => changeId === change.changeId))?.requests ?? [];
  const mine = requests.find(({ changeId }) => changeId === change.changeId);
  return requests.filter(({ requestNo }) => mine !== undefined && requestNo < mine.requestNo).sort((a, b) => b.requestNo - a.requestNo)[0] ?? null;
}

/** 견준 한 줄: 앞말, 지운 값, 새 값(형광), 뒷말. next 가 없으면 바뀌지 않았다는 말(tail)만 */
export type PlaceLine = { key: string; label: string; lead: string | null; old: string | null; next: string | null; tail: string | null };

const sameLabels = (a: readonly ScheduleItem[], b: readonly ScheduleItem[]) => a.length === b.length && a.every(({ label }, index) => label === b[index].label);
/** 지난 안에서 이번 안과 견줄 회차. 바꾸지 않은 회차가 이번 요청을 보낼 때 이미 없으면(그사이 냄) 뺀다 */
const comparableRows = (past: Plan, now: Plan): ScheduleItem[] =>
  past.after.filter((item) => now.before.some(({ label }) => label === item.label) || !past.before.some((old) => old.label === item.label && old.dueDate === item.dueDate && old.amount === item.amount));
const waysOf = (plan: Plan): string => swapGroups(plan).map(({ target, rows }) => `${installmentName(target.label)} ${badgeOf(target, rows)}`).join(', ');

/** 7e 「지난 안에서 바뀐 곳」. 회차 모양이 같으면 날짜와 금액을, 다르면(나누기 → 미루기 등) 방법과 지난 안의 새 회차를 말한다 */
export function comparedPlaces(past: Plan, now: Plan): PlaceLine[] {
  const rows = comparableRows(past, now);
  if (!sameLabels(rows, now.after)) {
    const old = swapGroups(past).flatMap(({ rows }) => rows.map((row) => `${longDate(row.dueDate)} ${moneyText(row.amount)}`)).join(', ');
    return [
      { key: 'way', label: '방법', lead: null, old: waysOf(past), next: waysOf(now), tail: null },
      { key: 'past', label: '지난 안', lead: null, old: null, next: null, tail: old },
    ];
  }
  const same = (label: string): PlaceLine => ({ key: label, label, lead: null, old: null, next: null, tail: '지난 안과 같아요' });
  const pairs = now.after.map((item, index) => ({ item, old: rows[index], name: installmentName(item.label) }));
  const dates = pairs.filter(({ item, old }) => item.dueDate !== old.dueDate).map(({ item, old, name }): PlaceLine => ({ key: `날짜${item.label}`, label: '날짜', lead: name, old: longDate(old.dueDate), next: longDate(item.dueDate), tail: null }));
  const amounts = pairs.filter(({ item, old }) => item.amount !== old.amount).map(({ item, old, name }): PlaceLine => ({ key: `금액${item.label}`, label: '금액', lead: name, old: moneyText(old.amount), next: moneyText(item.amount), tail: null }));
  return [...(dates.length > 0 ? dates : [same('날짜')]), ...(amounts.length > 0 ? amounts : [same('금액')])];
}

/** 7h 「바뀐 곳」: 지금 일정과 받은 안 */
export function changedPlaces(plan: Plan): PlaceLine[] {
  return swapGroups(plan).flatMap(({ target, rows }) => {
    const day = longDate(target.dueDate);
    const [only] = rows;
    if (rows.length === 1 && only.dueDate !== target.dueDate) {
      const amount = only.amount === target.amount ? { old: null, next: null, tail: `${moneyText(target.amount)} 그대로예요` } : { old: moneyText(target.amount), next: moneyText(only.amount), tail: null };
      return [
        { key: `날짜${only.label}`, label: '날짜', lead: installmentName(only.label), old: day, next: longDate(only.dueDate), tail: null },
        { key: `금액${only.label}`, label: '금액', lead: null, ...amount },
      ];
    }
    return rows.flatMap((row): PlaceLine[] => {
      if (row.dueDate !== target.dueDate) return [{ key: `날짜${row.label}`, label: '날짜', lead: installmentName(row.label), old: null, next: longDate(row.dueDate), tail: moneyText(row.amount) }];
      return row.amount === target.amount ? [] : [{ key: `금액${row.label}`, label: '금액', lead: day, old: moneyText(target.amount), next: moneyText(row.amount), tail: null }];
    });
  });
}

/** 7e s1 머리 「2-2회차를 당겨서 다시 보냈어요」. 날짜 하나만 바뀐 때만 회차를 말한다. 당김은 지난 안보다 앞이라는 뜻이다(원래 날짜보다 앞은 아님) */
export function resentTitle(past: Plan | null, now: Plan): string {
  const rows = past ? comparableRows(past, now) : [];
  const pairs = sameLabels(rows, now.after) ? now.after.map((item, index) => ({ item, old: rows[index] })) : [];
  const [moved, another] = pairs.filter(({ item, old }) => item.dueDate !== old.dueDate);
  if (!moved || another || pairs.some(({ item, old }) => item.amount !== old.amount)) return '일정을 고쳐서\n다시 보냈어요';
  return `${installmentName(moved.item.label)}를 ${moved.item.dueDate < moved.old.dueDate ? '당겨서' : '미뤄서'}\n다시 보냈어요`;
}

// ─── 바뀐 뒤(7d) ────────────────────────────────────────

/** 7d s1 머리 「2회차 일정이 바뀌었어요」 */
export function changedTitle(plan: Plan): string {
  const [group, another] = swapGroups(plan);
  return `${group && !another ? installmentName(group.target.label) : '약속'} 일정이\n바뀌었어요`;
}

/** 바뀐 뒤 배지 「둘로 나눴어요」, 「미뤘어요」 */
export const doneBadgeOf = (target: ScheduleItem, rows: readonly ScheduleItem[]): string =>
  rows.length > 1 ? `${piecesWord(rows.length)} 나눴어요` : rows[0] && rows[0].dueDate !== target.dueDate ? '미뤘어요' : '바꿨어요';

/** 7d 첫 행 「다음 갚을 날 2월 28일 / 2-1회차 7만 2천 원, 17일 남았어요」. 남은 회차가 없으면 null */
export function nextDayRow(installments: readonly Installment[], role: PartyRole, today: string): { title: string; sub: string } | null {
  const next = nextDue(installments, today);
  if (!next) return null;
  const days = daysBetween(today, next.dueDate);
  const when = days > 0 ? `${days}일 남았어요` : days === 0 ? '오늘이에요' : `${-days}일 지났어요`;
  return { title: `다음 ${role === 'LENDER' ? '받을' : '갚을'} 날 ${longDate(next.dueDate)}`, sub: `${next.name} ${moneyText(next.amountWon)}, ${when}` };
}

/** 7d 안내 「변경 횟수 1번을 썼어요. 2번 남음」 */
export const usedText = ({ changesUsed, changesMax }: { changesUsed: number; changesMax: number }): string => `변경 횟수 ${changesUsed}번을 썼어요. ${Math.max(0, changesMax - changesUsed)}번 남음`;
