// 갚는 중 변경(7a 보내기, 7b 답하기, 7c 거절 결과)의 셈과 글, 주인 진성민(4.6.1~4.6.3)
// 받는 쪽의 화면 고르기와 답 실패는 묶음 요청(7m)과 규칙이 같아 bundleReceived.ts 를 쓴다. 여기는 고치기, 보내기, 7a 와 7b 의 글만 맡는다.
// 새 일정의 합계는 남은 돈 그대로이고, 원래 날짜보다 앞당길 수 없다(F-CTR-26). 서버가 다시 검사한다(API-CTR-29 SCHEDULE_INVALID).
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import type { ChangeHistory, ChangeRejectReason, ChangeRequest, ChangeType, Contract, Installment, PartyRole, RejectChangeRequest, ScheduleItem } from '../types/index.ts';
import { readFailure, type DialogCopy, type Failed } from './bundleReceived.ts';
import { installmentName } from './contractDetail.ts';
import { longDate } from './dates.ts';
import { NOT_SENT_CODES } from './fundFlow.ts';
import { piecesWord, swapGroups } from './helperBundle.ts';
import { moneyText } from './money.ts';
import { formatDeadline, parseDeadline } from './remaining.ts';
import { addDays, DAILY_LIMIT_WON, evenAmounts, sumAmount } from './schedule.ts';

type Plan = Pick<ChangeRequest, 'before' | 'after'>;

// ─── 고치기(7a s1) ───────────────────────────────────────

export type SplitPiece = { dueDate: string; amount: number };
/** 고치는 중인 안. 탭을 오가도 두 쪽 값이 남는다 */
export type ChangeDraft = {
  /** 바꿀 회차 */
  label: string;
  type: ChangeType;
  /** 나누기: 늘 둘(피그마 7a s1). 셋 이상은 7o(4.6.13) */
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

/** 회차를 고른 바로 뒤의 안: 똑같이 둘로, 날짜는 원래 날과 한 주 뒤 */
export function draftFor(item: ScheduleItem, type: ChangeType, today: string): ChangeDraft {
  const start = firstDay(item, today);
  const [first, second] = evenAmounts(item.amount, 2);
  const later = addDays(start, FIRST_GAP_DAYS);
  return { label: item.label, type, pieces: [{ dueDate: start, amount: first ?? item.amount }, { dueDate: later, amount: second ?? 0 }], postponeTo: later };
}

/** 거절된 안을 고치는 처음 모습. 그사이 회차가 바뀌었거나 두 조각, 한 날짜로 볼 수 없는 안이면 null */
export function draftFromPlan(open: readonly ScheduleItem[], change: Pick<ChangeRequest, 'before' | 'after' | 'type'>, today: string): ChangeDraft | null {
  if (!sameSchedule(open, change.before)) return null;
  const [group, another] = swapGroups(change);
  if (!group || another || group.rows.length > 2) return null;
  const base = draftFor(group.target, change.type, today);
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
  const next = addDays(item.dueDate, 1);
  return next < today ? today : next;
}

/** 새 일정(안 끝난 회차 전부). 고른 회차가 없어졌으면 null */
export function newScheduleOf(open: readonly ScheduleItem[], draft: ChangeDraft): ScheduleItem[] | null {
  const index = open.findIndex(({ label }) => label === draft.label);
  if (index < 0) return null;
  const target = open[index];
  const rows: ScheduleItem[] =
    draft.type === 'POSTPONE' ? [{ ...target, dueDate: draft.postponeTo }] : draft.pieces.map((piece, order) => ({ label: `${target.label}-${order + 1}`, ...piece }));
  return [...open.slice(0, index), ...rows, ...open.slice(index + 1)];
}

/** 보내기 전에 앱이 막는 것: 합계가 다름, 0원이거나 한도 넘음, 날짜(앞당김, 지남, 순서, 그대로) */
export type DraftProblem = 'SUM' | 'AMOUNT' | 'DATE';

export function draftProblem(item: ScheduleItem, draft: ChangeDraft, today: string): DraftProblem | null {
  if (draft.type === 'POSTPONE') {
    if (item.amount > DAILY_LIMIT_WON) return 'AMOUNT';
    return draft.postponeTo >= minDateOf(draft, item, null, today) ? null : 'DATE';
  }
  const [first, second] = draft.pieces;
  if (sumAmount(draft.pieces) !== item.amount) return 'SUM';
  if (draft.pieces.some(({ amount }) => !Number.isSafeInteger(amount) || amount < 1 || amount > DAILY_LIMIT_WON)) return 'AMOUNT';
  return first.dueDate >= firstDay(item, today) && second.dueDate > first.dueDate ? null : 'DATE';
}

/** 합계 줄의 안 맞는 글 「1만 원 모자라요」 */
export function gapText(draft: ChangeDraft, total: number): string {
  const gap = sumAmount(draft.pieces) - total;
  return gap > 0 ? `${moneyText(gap)} 넘어요` : `${moneyText(-gap)} 모자라요`;
}

/** 버튼이 꺼진 까닭. 합계가 다른 것은 합계 줄이 말하므로 없음 */
export function problemNote(problem: DraftProblem | null): string | null {
  if (problem === 'AMOUNT') return `회차마다 1원부터 ${moneyText(DAILY_LIMIT_WON)}까지예요`;
  return problem === 'DATE' ? '날짜를 다시 골라 주세요' : null;
}

export const sameSchedule = (a: readonly ScheduleItem[], b: readonly ScheduleItem[]): boolean =>
  a.length === b.length && a.every((item, index) => item.dueDate === b[index].dueDate && item.amount === b[index].amount);

// ─── 이력(API-CTR-33) ────────────────────────────────────

/** 아직 끝나지 않은 변경에서 거절된 안들. 같은 조건으로는 다시 보낼 수 없다(SAME_AS_REJECTED) */
export function rejectedPlans(history: Pick<ChangeHistory, 'groups'> | undefined): ScheduleItem[][] {
  return (history?.groups ?? []).filter(({ status }) => status === 'OPEN').flatMap(({ requests }) => requests.filter(({ status }) => status === 'REJECTED').map(({ after }) => after));
}

export type RejectedResult = { change: ChangeRequest; reproposeUntil: string | null };

/**
 * 7c 로 보일 거절 결과. wanted(방금 답 기다림에서 본 요청)가 있으면 그 요청, 없으면 아직 끝나지 않은 변경의 마지막 요청이 거절된 것일 때.
 * 상대가 거절한 내 요청만이고 묶음(7l)은 아니다
 */
export function rejectedResult(history: Pick<ChangeHistory, 'groups'> | undefined, myRole: PartyRole, wanted?: number): RejectedResult | null {
  for (const { status, reproposeUntil, requests } of history?.groups ?? []) {
    const change = wanted === undefined ? (status === 'OPEN' ? requests.at(-1) : undefined) : requests.find(({ changeId }) => changeId === wanted);
    if (change?.status === 'REJECTED' && change.requesterRole === myRole && change.batchId === null) return { change, reproposeUntil };
  }
  return null;
}

/** 더 제안할 수 없는 까닭. late 다시 제안 기한이 지남(a1), full 요청 3번을 다 씀(a2) */
export function reproposeBlock({ change, reproposeUntil }: RejectedResult, requestsMax: number, today: string): 'late' | 'full' | null {
  if (change.requestNo >= requestsMax) return 'full';
  return reproposeUntil !== null && today > reproposeUntil ? 'late' : null;
}

export const REASON_LABEL: Readonly<Record<ChangeRejectReason, string>> = { MORE_INSTALLMENTS: '회차가 늘어나요', DATE: '날짜', AMOUNT: '금액', OTHER: '기타' };

// ─── 보낸 뒤 실패(API-CTR-29) ────────────────────────────

/**
 * sent 저장돼 있음(응답만 잃음), mine 이미 보낸 요청이 있음(a1), theirs 상대 요청이 있음(a1b), limit 3번 다 씀(a6), splits 나누기를 다 씀, requests 이번 변경의 요청을 다 씀,
 * repaying 결과를 기다리는 갚기, schedule 회차가 바뀌었거나 새 일정이 안 맞음, same 거절된 안과 같음, failed 앱이 보내지 못함(a2), unsure 결과를 모르고 약속은 그대로,
 * unread 약속도 다시 못 읽음, moved 갚는 중이 아님, other 서버 글
 */
export type SendFailure = 'sent' | 'mine' | 'theirs' | 'limit' | 'splits' | 'requests' | 'repaying' | 'schedule' | 'same' | 'failed' | 'unsure' | 'unread' | 'moved' | 'other';

const SEND_CODES: Readonly<Record<string, SendFailure>> = {
  CHANGE_LIMIT_EXCEEDED: 'limit',
  SPLIT_LIMIT_EXCEEDED: 'splits',
  REQUEST_LIMIT_EXCEEDED: 'requests',
  REPAYMENT_IN_PROGRESS: 'repaying',
  SCHEDULE_INVALID: 'schedule',
  SAME_AS_REJECTED: 'same',
};

/** 결과를 모르는 실패. 503 도 넣는다: 게이트웨이가 약속 서비스에 닿지 못한 때와 닿았는데 답을 못 받은 때에 같은 코드를 준다(갚기 #112, #119 와 같음) */
const unsureResult = ({ unknown, unavailable }: Failed): boolean => unknown || unavailable;

/** fresh 는 실패 뒤 다시 읽은 약속. unread 면 다시 읽지 못함 */
export function sendFailure(error: unknown, sent: readonly ScheduleItem[], fresh: Pick<Contract, 'status' | 'myRole' | 'pendingChange'> | undefined, unread: boolean): SendFailure {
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

/** 7b s1 머리 「2회차를 둘로 나눠 받을까요?」 */
export function answerQuestion(plan: Plan): string {
  const [group, another] = swapGroups(plan);
  if (!group || another) return '일정을 이렇게\n바꿀까요?';
  const name = installmentName(group.target.label);
  if (group.rows.length > 1) return `${name}를 ${piecesWord(group.rows.length)}\n나눠 받을까요?`;
  const [row] = group.rows;
  return row ? `${name}를 ${longDate(row.dueDate)}에\n받을까요?` : '일정을 이렇게\n바꿀까요?';
}

/** 7b a1 */
export function acceptSingleCopy(plan: Plan): DialogCopy {
  const [group, another] = swapGroups(plan);
  const lead = !group || another ? '일정을 이렇게 바꿔요' : `${installmentName(group.target.label)}를 이렇게 ${group.rows.length > 1 ? '나눠요' : '미뤄요'}`;
  return {
    title: '수락할까요?',
    lines: [
      { text: lead },
      ...swapGroups(plan).flatMap(({ rows }) => rows.map((row) => ({ text: `${longDate(row.dueDate)} ${moneyText(row.amount)}`, strong: true }))),
      { text: '새 차용증에 내가 먼저 서명해요.' },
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

export type SendDialog =
  | 'mine' | 'theirs' | 'failed' | 'limit' | 'splits' | 'requests' | 'repaying' | 'schedule' | 'unsure';

/** 7a s1, s2 의 알림창 글. a1, a1b, a2, a6 은 피그마, 나머지는 피그마에 없어 새로 쓴다 */
export function sendCopy(dialog: SendDialog, peer: string, limits: { changesMax: number; requestsMax: number }): DialogCopy {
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
      return plain('일정을 다시 확인해 주세요', '요청은 가지 않았어요.', '그사이 회차나 남은 돈이 바뀌었을 수 있어요.', '지금 일정으로 다시 고쳐 주세요.');
    case 'unsure':
      return plain('아직 확인하지 못했어요', '요청이 가지 않았을 수 있어요.', '연결을 확인하고 다시 보내 주세요.');
  }
}

/** 7a a3. 다시 제안할 수 있을 때만 그 날을 말한다 */
export function rejectedCopy(peer: string, reproposeUntil: string | null): DialogCopy {
  return plain(`${peer}이 거절했어요`, '지금 일정대로 갚아요.', reproposeUntil && `${longDate(reproposeUntil)}까지 고쳐서 다시 제안할 수 있어요.`);
}
/** 7a a4 */
export const noAnswerCopy: DialogCopy = plain('답 기한이 지났어요', '지금 일정대로 갚아요.', '24시간 안에 답이 없어서 요청이 끝났어요.');
/** 7a a5 */
export const withdrawCopy: DialogCopy = plain('요청을 거둘까요?', '거두면 지금 일정 그대로예요.', '변경 횟수는 줄지 않고 요청 횟수만 1번 세요.');
/** 피그마에 없음: 거두기 결과를 모르고 요청은 아직 그대로 */
export const withdrawUnsureCopy: DialogCopy = plain('아직 확인하지 못했어요', '요청이 거둬지지 않았을 수 있어요.', '연결을 확인하고 다시 눌러 주세요.');

/** 7c a1, a2 */
export function reproposeBlockCopy(block: 'late' | 'full', result: RejectedResult, requestsMax: number): DialogCopy {
  if (block === 'full') return plain('더 보낼 수 없어요', `이번 변경에서 요청 ${requestsMax}번을 다 썼어요.`, '지금 일정 그대로예요.', '변경 횟수는 줄지 않았어요.');
  return plain('다시 제안 기한이 지났어요', '지금 일정 그대로예요.', `${longDate(result.reproposeUntil ?? '')}이 지나 이번 변경이 끝났어요.`, '변경 횟수는 줄지 않았어요.');
}
/** 7c a3. 변경을 끝내는 API 가 없어 피그마의 「이번 변경을 끝내면 다시 제안을 쓸 수 없어요」 대신 실제로 일어나는 일만 말한다 */
export const keepCopy = (reproposeUntil: string | null): DialogCopy =>
  plain('다시 제안하지 않을까요?', '지금 일정대로 갚아요.', reproposeUntil && `${longDate(reproposeUntil)}까지는 마음이 바뀌면 다시 제안할 수 있어요.`);

/** 7b 거절 뒤 토스트(a6) 둘째 줄. 서버 이력이 준 날이 있을 때만 날짜를 말한다 */
export const rejectedSub = (peer: string, reproposeUntil: string | null): string =>
  reproposeUntil ? `${peer}은 ${longDate(reproposeUntil)}까지 고쳐서 다시 보낼 수 있어요` : '지금 일정 그대로예요';

/** 7a s3 「2월 10일 20:14에 보냈어요」 */
export const sentAtText = (createdAt: string): string | null => {
  const at = deadlineText(createdAt);
  return at && `${at}에 보냈어요`;
};
