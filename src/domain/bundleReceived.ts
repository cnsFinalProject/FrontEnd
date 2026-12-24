// 7m 묶음 조정 요청 받기(빌려준 사람)의 화면 고르기, 글, 실패 뒤 할 일. 주인 탁유진(18번)
// 일정을 견주는 규칙은 보내는 쪽(7j, 7k)과 같아 helperBundle.ts 의 swapGroups 를 쓴다. 여기는 받는 쪽 글만 만든다.
// 금액, 회차, 기한, 서명, 남은 횟수는 모두 서버 값이다. 모르는 값의 줄은 null 이나 빈 목록으로 두어 화면이 그리지 않는다.
// 다른 분의 이름, 수, 수락 여부, 끝난 까닭은 만들지 않는다. 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import type {
  ChangeHistory,
  ChangeLimits,
  ChangeRejectReason,
  ChangeRequest,
  ContractDetail,
  DocumentList,
  RejectChangeRequest,
  ScheduleItem,
} from '../types/index.ts';
import { isUnknownResultError } from './accountManage.ts';
import { installmentName } from './contractDetail.ts';
import { longDate } from './dates.ts';
import { newPaper, piecesWord, swapGroups } from './helperBundle.ts';
import { moneyTight } from './money.ts';
import { formatDeadline, formatRemaining, parseDeadline } from './remaining.ts';
import { sumAmount } from './schedule.ts';

// ─── 화면 고르기 ─────────────────────────────────────────

/**
 * respond s1, sign s4, signed s1 변형 「수락하고 서명했어요」, expired a5, ended a8,
 * applied 토스트 뒤 약속 상세, rejected 약속 상세
 */
export type ReceivedView = 'respond' | 'sign' | 'signed' | 'applied' | 'rejected' | 'expired' | 'ended';

/** 서버 상태로만 고른다. accepted = 내가 수락한 적이 있음(수락 취소는 뺌) */
export function receivedView(change: Pick<ChangeRequest, 'status' | 'endReason'>, my: { signed: boolean; accepted: boolean }): ReceivedView {
  switch (change.status) {
    case 'PENDING':
      return 'respond';
    case 'ACCEPTED':
      return my.signed ? 'signed' : 'sign';
    case 'APPLIED':
      return 'applied';
    case 'REJECTED':
      return 'rejected';
    case 'EXPIRED':
      // 까닭을 모르면(null) 답 기한이라고 말하지 않는다
      return change.endReason === 'ANSWER_EXPIRED' && !my.accepted ? 'expired' : 'ended';
    default:
      return 'ended';
  }
}

/** 요청이 끝나 더 답하거나 서명할 수 없는 화면 */
export const isOver = (view: ReceivedView): boolean => view !== 'respond' && view !== 'sign' && view !== 'signed';

/**
 * 내가 새 차용증에 서명했는지. 상세의 document 가 새 판을 가리킬 때만 서명 목록을 믿는다(옛 차용증 서명을 새 서명으로 보지 않게).
 * 새 판을 모르거나 아직 옛 판이면 할 일로 본다: WAIT_CHANGE 면 서명함, 그 밖(SIGN_CHANGE 등)은 아직(src/api/MISSING.md)
 */
export function signedByMe(detail: Pick<ContractDetail, 'myRole' | 'myAction' | 'document'>, paperVersion: number | null): boolean {
  const { document } = detail;
  if (document && paperVersion !== null && document.version === paperVersion) return document.signatures.some((one) => one.role === detail.myRole);
  return detail.myAction === 'WAIT_CHANGE';
}

export type ChangePick = { state: 'ready'; change: ChangeRequest } | { state: 'loading' } | { state: 'none' };

const isOpen = ({ status }: Pick<ChangeRequest, 'status'>) => status === 'PENDING' || status === 'ACCEPTED';

/**
 * 이 화면이 볼 요청. 주소로 온 번호(없으면 이 화면에서 보던 번호)가 열린 요청이면 그것, 아니면 이력(API-CTR-33)에서 찾는다.
 * 이력에는 끝난 것만 믿는다. 상세에 없는데 이력에서는 열려 있으면 이력이 옛 값이라, 다시 읽는 동안 기다린다
 */
export function pickChange(input: {
  pending: ChangeRequest | null | undefined;
  wanted: number | undefined;
  history: Pick<ChangeHistory, 'groups'> | undefined;
  reading: boolean;
}): ChangePick {
  const { pending, wanted, history, reading } = input;
  if (pending && (wanted === undefined || pending.changeId === wanted)) return { state: 'ready', change: pending };
  if (wanted === undefined) return { state: 'none' };
  const found = history?.groups.flatMap((group) => group.requests).find((one) => one.changeId === wanted);
  if (found && !isOpen(found)) return { state: 'ready', change: found };
  return { state: reading ? 'loading' : 'none' };
}

export type NewPaper = { version: number | null; docNo: string; replaces: string | null };

/** 이 요청으로 만든 새 차용증: 문서 목록이 먼저, 아직 없으면 수락 응답의 번호. 둘 다 없으면 null */
export function paperOf(
  list: Pick<DocumentList, 'items'> | undefined,
  changeId: number,
  answered: { contractNo: string; version: number } | undefined,
): NewPaper | null {
  const paper = newPaper(list, changeId);
  if (paper) return { ...paper, version: list?.items.find((one) => one.kind === 'SIGNED' && one.changeId === changeId)?.version ?? answered?.version ?? null };
  return answered ? { version: answered.version, docNo: answered.contractNo, replaces: null } : null;
}

/** 원문을 읽고 서명할 판 번호. 문서 목록도 수락 응답도 없으면, 상세의 document 가 서명이 덜 된 2판 이상일 때만 그 판 */
export function paperVersionOf(paper: NewPaper | null, document: ContractDetail['document']): number | null {
  if (paper?.version != null) return paper.version;
  return document && document.version >= 2 && document.signatures.length < 2 ? document.version : null;
}

// ─── s1, s4 글 ───────────────────────────────────────────

type Plan = Pick<ChangeRequest, 'before' | 'after'>;

/** s1 말풍선 「3월 9일 회차를 둘로 나눠 보내겠대요」. 미루기면 새 날짜를, 바꿀 회차가 여럿이면 하나만 말하지 않는다 */
export function requestBubble(plan: Plan): string {
  const [group, another] = swapGroups(plan);
  if (!group || another) return '일정을 바꿔서\n보내겠대요';
  const what = `${longDate(group.target.dueDate)} 회차를`;
  if (group.rows.length > 1) return `${what}\n${piecesWord(group.rows.length)} 나눠 보내겠대요`;
  const [row] = group.rows;
  return row && row.dueDate !== group.target.dueDate ? `${what}\n${longDate(row.dueDate)}로 미루겠대요` : `${what}\n바꿔서 보내겠대요`;
}

/** 머리 알약 「변경 3번 남음」. 서버 횟수를 못 읽으면 null */
export function quotaPill(limits: Pick<ChangeLimits, 'changesUsed' | 'changesMax'> | null | undefined): string | null {
  return limits ? `변경 ${Math.max(0, limits.changesMax - limits.changesUsed)}번 남음` : null;
}

export type RequestRow = {
  key: string;
  name: string;
  date: string;
  amount: string;
  /** 바뀌는 회차면 배지 글, 그대로면 null */
  badge: string | null;
  /** 바뀌는 회차 아래 새 줄. 전에 없던 날짜면 date 가 「새 날짜」 */
  rows: { key: string; name: string; date: string; amount: string }[];
};

const keyOf = (item: ScheduleItem) => `${item.label}-${item.dueDate}`;

/** 회차 칸: 안 끝난 원래 회차 모두. 이름은 피그마대로 날짜로 부른다(「3월 9일 회차」). 바뀌는 회차는 줄 긋고 새 줄을 매달고, 나머지는 「그대로예요」 */
export function requestRows(plan: Plan): RequestRow[] {
  const groups = swapGroups(plan);
  const known = new Set(plan.before.map((item) => item.dueDate));
  return plan.before.map((item, index) => {
    const group = groups.find(({ target }) => target === item);
    const base = { key: keyOf(item), name: `${longDate(item.dueDate)} 회차`, amount: moneyTight(item.amount) };
    if (!group) {
      const last = plan.before.length > 1 && index === plan.before.length - 1;
      return { ...base, date: last ? '마지막 회차' : installmentName(item.label), badge: null, rows: [] };
    }
    const [first] = group.rows;
    const moved = first !== undefined && first.dueDate !== item.dueDate;
    return {
      ...base,
      date: longDate(item.dueDate),
      badge: group.rows.length > 1 ? `${piecesWord(group.rows.length)} 나눠요` : moved ? '미뤄요' : '바꿔요',
      rows: group.rows.map((row) => ({ key: keyOf(row), name: longDate(row.dueDate), date: known.has(row.dueDate) ? '' : '새 날짜', amount: moneyTight(row.amount) })),
    };
  });
}

/** 「바뀐 곳」 한 줄: 앞말(그대로인 날짜), 지운 값, 새 값(형광), 뒷말(새 날짜의 금액). spoken 은 읽기 도구 글 */
export type ChangedLine = { key: string; label: '금액' | '날짜'; lead: string | null; old: string | null; next: string; tail: string | null; spoken: string };

export function changedLines(plan: Plan): ChangedLine[] {
  return swapGroups(plan).flatMap(({ target, rows }) => {
    const day = longDate(target.dueDate);
    const stays = rows.some((row) => row.dueDate === target.dueDate);
    return rows.flatMap((row, index): ChangedLine[] => {
      const amount = moneyTight(row.amount);
      const date = longDate(row.dueDate);
      if (row.dueDate === target.dueDate) {
        if (row.amount === target.amount) return [];
        const old = moneyTight(target.amount);
        return [{ key: keyOf(row), label: '금액', lead: day, old, next: amount, tail: null, spoken: `금액, ${day} ${old}에서 ${amount}으로 바뀌어요` }];
      }
      // 원래 날짜가 남아 있으면 새 날짜가 더 생긴 것, 없으면 첫 줄이 원래 날짜를 옮긴 것
      const old = !stays && index === 0 ? day : null;
      const tail = old && row.amount === target.amount ? null : amount;
      return [{ key: keyOf(row), label: '날짜', lead: null, old, next: date, tail, spoken: `날짜, ${old ? `${old}에서 ${date}로 바뀌어요` : `${date} 새 날짜`}${tail ? `, ${tail}` : ''}` }];
    });
  });
}

/** 합계 칸: 바뀌는 회차의 합. same 은 바꾸기 전과 뒤의 합이 정말 같을 때만. 바뀌는 회차가 없으면 null */
export function changedTotal(plan: Plan): { amount: string; same: boolean } | null {
  const groups = swapGroups(plan);
  if (groups.length === 0) return null;
  const before = sumAmount(groups.map(({ target }) => target));
  const after = sumAmount(groups.flatMap(({ rows }) => rows));
  return { amount: moneyTight(after), same: before === after };
}

/** 보낸 말. 빈 글이면 null(카드를 그리지 않는다) */
export const messageOf = (change: Pick<ChangeRequest, 'message'>): string | null => change.message?.trim() || null;

/** s1 판 아래 안내. 내 이름을 아직 모르면(null) 「내가」 */
export const answerNote = (myCall: string | null, peer: string): string =>
  `수락하면 새 차용증에 ${myCall ? `${myCall}이` : '내가'} 먼저 서명해요\n${peer}은 모두 수락한 뒤 서명해요`;

/** s4 서명 기한 「2월 12일 09:30까지 서명해요」. 서버가 기한을 주지 않으면 null(행을 그리지 않는다) */
export function signDueTitle(signDueAt: string | null | undefined): string | null {
  const due = deadlineText(signDueAt);
  return due && `${due}까지 서명해요`;
}

/** 서명함 첫 행 아래 글 「2월 11일 09:30 / 새 차용증 L-…-2」. 모르는 줄은 뺀다 */
export function signedSub(signedAt: string | null | undefined, docNo: string | null | undefined): string {
  const at = parseDeadline(signedAt);
  return [at === null ? null : formatDeadline(at), docNo ? `새 차용증 ${docNo}` : null].filter(Boolean).join('\n');
}

// ─── 알림창과 토스트 ─────────────────────────────────────

/** 알림창 글 한 줄. strong 은 짙은 글 */
export type DialogLine = { text: string; strong?: boolean };
export type DialogCopy = { title: string; lines: DialogLine[] };

const line = (text: string): DialogLine => ({ text });
const strong = (text: string): DialogLine => ({ text, strong: true });

/** 기한 글. 읽을 수 없는 시각이면 null */
function deadlineText(at: string | null | undefined): string | null {
  const time = parseDeadline(at);
  return time === null ? null : formatDeadline(time);
}

/** a1 「수락할까요?」 */
export function acceptCopy(plan: Plan, peer: string): DialogCopy {
  const groups = swapGroups(plan);
  const [group, another] = groups;
  const how = group && !another && group.rows.length > 1 ? '나눠요' : '바꿔요';
  const what = group && !another ? `${longDate(group.target.dueDate)} 회차를` : '일정을';
  return {
    title: '수락할까요?',
    lines: [
      line(`${what} 이렇게 ${how}`),
      ...groups.flatMap(({ rows }) => rows.map((row) => strong(`${longDate(row.dueDate)} ${moneyTight(row.amount)}`))),
      strong('수락하고 바로 서명해요.'),
      line(`${peer}은 모두 수락한 뒤 서명해요.`),
    ],
  };
}

/** a2 「서명했어요」 */
export const signedCopy = (peer: string): DialogCopy => ({
  title: '서명했어요',
  lines: [strong(`모두 수락하고 ${peer}이 서명하면 새 일정이에요.`), line('다 바뀌면 알려 드려요.')],
});

/** 거절하며 보낼 것: 고른 이유와 덧붙인 말. 빈칸뿐인 말은 보내지 않는다 */
export function rejectBody(reason: ChangeRejectReason | null, message: string): RejectChangeRequest {
  const text = message.trim();
  return { ...(reason ? { reasonCode: reason } : null), ...(text ? { message: text } : null) };
}

/** a3 「거절할까요?」. 마지막 줄은 실제로 보내는 것만 말하고, 보낼 것이 없으면 뺀다 */
export function rejectCopy(peer: string, body: RejectChangeRequest): DialogCopy {
  const what = body.reasonCode && body.message ? '거절 이유와 덧붙인 말이' : body.reasonCode ? '거절 이유가' : body.message ? '덧붙인 말이' : null;
  return {
    title: '거절할까요?',
    lines: [line('지금 일정 그대로예요.'), line(`${peer}이 함께 바꾸던 약속도 모두 원래대로예요.`), ...(what ? [line(`${peer}께 ${what} 가요.`)] : [])],
  };
}

/** a4 「수락을 취소할까요?」. 답 기한이 지났으면 취소하는 순간 요청이 끝난다(다시 답할 수 없음) */
export function undoCopy(expiresAt: string, now: number): DialogCopy {
  const time = parseDeadline(expiresAt);
  const lead = line('내 서명도 거둬지고 지금 일정 그대로예요.');
  const lines =
    time === null
      ? [lead]
      : time > now
        ? [lead, strong(`${formatRemaining(time - now)} 남았어요.`), line(`${formatDeadline(time)}까지 다시 답할 수 있어요.`), line('지나면 모두 원래대로예요.')]
        : [lead, strong('지금 취소하면 요청이 바로 끝나요.')];
  return { title: '수락을 취소할까요?', lines };
}

/** a5 「답 기한이 지났어요」 */
export function expiredCopy(expiresAt: string): DialogCopy {
  const due = deadlineText(expiresAt);
  return { title: '답 기한이 지났어요', lines: [strong('지금 일정 그대로예요.'), line(due ? `${due}까지 답하지 않아` : '기한 안에 답하지 않아'), line('요청이 끝났어요.')] };
}

/** a6 「결과를 기다리는 갚기가 있어요」. 서명하다 막혔으면 거절 이야기를 하지 않는다 */
export const repayingCopy = (peer: string, doing: 'accept' | 'sign'): DialogCopy => ({
  title: '결과를 기다리는 갚기가 있어요',
  lines: [
    line(`${peer}이 보낸 갚기 결과가 나오면`),
    ...(doing === 'accept' ? [line('수락할 수 있어요.'), line('거절은 지금도 할 수 있어요.')] : [line('서명할 수 있어요.')]),
  ],
});

/** a7 「그사이 남은 돈이 바뀌었어요」 */
export const balanceChangedCopy = (doing: 'accept' | 'sign'): DialogCopy => ({
  title: '그사이 남은 돈이 바뀌었어요',
  lines: [strong(`이 요청으로는 ${doing === 'accept' ? '수락할' : '서명할'} 수 없어요.`), line('지금 일정 그대로예요.')],
});

/** a8 「하린님 요청이 원래대로 끝났어요」. 누구 때문인지, 왜인지는 말하지 않는다 */
export const endedCopy = (peer: string): DialogCopy => ({
  title: `${peer} 요청이 원래대로 끝났어요`,
  lines: [strong('지금 일정 그대로예요.'), line('수락하고 서명했어도 없던 것이 돼요.')],
});

/** 보냈지만 결과를 못 받았고, 다시 읽은 약속은 그대로일 때(피그마에 없음). 저절로 다시 보내지 않는다 */
export const unsureCopy = (kind: AnswerKind): DialogCopy => ({
  title: '아직 확인하지 못했어요',
  lines: [strong(UNSURE[kind]), line('연결을 확인하고 다시 눌러 주세요.')],
});
const UNSURE: Readonly<Record<AnswerKind, string>> = {
  accept: '수락이 되지 않았을 수 있어요.',
  reject: '거절이 가지 않았을 수 있어요.',
  undo: '수락이 취소되지 않았을 수 있어요.',
};

/** a1 accept, a2 signed, a3 reject, a4 undo, a5 expired, a6 repaying, a7 balance, a8 ended. unsure 는 보냈는데 결과를 모름(피그마에 없음) */
export type ReceivedDialog =
  | 'accept' | 'signed' | 'reject' | 'undo' | 'expired' | 'ended'
  | 'repayingAccept' | 'repayingSign' | 'balanceAccept' | 'balanceSign'
  | 'unsureAccept' | 'unsureReject' | 'unsureUndo';

/** 그 알림창이 뜻이 있는 화면. 여기 없는 화면으로 바뀌면 닫는다 */
const DIALOG_ON: Readonly<Record<Exclude<ReceivedDialog, 'balanceAccept' | 'balanceSign' | 'ended'>, readonly ReceivedView[]>> = {
  accept: ['respond'],
  reject: ['respond'],
  expired: ['respond'],
  repayingAccept: ['respond'],
  unsureAccept: ['respond'],
  unsureReject: ['respond'],
  repayingSign: ['sign'],
  undo: ['sign', 'signed'],
  unsureUndo: ['sign', 'signed'],
  // 서명한 바로 뒤 다시 읽은 약속에 내 서명이 아직 안 보여도 a2 를 띄운다
  signed: ['sign', 'signed'],
};

/**
 * 지금 띄울 알림창. opened 는 이 화면에서 연 것, view 는 서버 상태로 고른 화면(모르면 null).
 * 남은 돈이 바뀐 까닭(a7)은 요청이 끝난 뒤에도 먼저 말하고, 그 밖에는 끝난 요청(a5, a8)이 이 화면에서 연 것보다 먼저다
 */
export function shownDialog(opened: ReceivedDialog | null, view: ReceivedView | null): ReceivedDialog | null {
  if (opened === 'balanceAccept' || opened === 'balanceSign') return opened;
  if (view === 'expired' || view === 'ended') return view;
  if (opened === null || opened === 'ended' || view === null) return null;
  return DIALOG_ON[opened].includes(view) ? opened : null;
}

export type ToastCopy = { message: string; sub?: string };

export const rejectedToast: ToastCopy = { message: '거절을 보냈어요', sub: '지금 일정 그대로예요' };
export const appliedToast = (peer: string): ToastCopy => ({ message: '새 일정으로 바뀌었어요', sub: `${peer}까지 서명해서 새 차용증이 됐어요` });
export function undoneToast(expiresAt: string): ToastCopy {
  const due = deadlineText(expiresAt);
  return { message: '수락을 취소했어요', ...(due ? { sub: `${due}까지 다시 답할 수 있어요` } : null) };
}

// ─── 보낸 뒤 실패 ────────────────────────────────────────

export type AnswerKind = 'accept' | 'reject' | 'undo';

/**
 * unread 다시 읽지 못함(버튼을 잠그고 다시 불러오기), moved 다시 읽은 상태가 이미 바뀜(그 화면으로),
 * unsure 결과를 모르는데 상태는 그대로(다시 누를 수 있음), repaying a6, balance a7, expired a5, other 서버 글
 */
export type AnswerFailure = 'unread' | 'moved' | 'unsure' | 'repaying' | 'balance' | 'expired' | 'other';

type Failed = { code: string | null; unknown: boolean; unavailable: boolean; inProgress: boolean };

/** 오류를 나눈다. 503 만 저장 안 함이 확실하고(504 는 아님), 끊김, 시간 초과, 본문 코드 없는 다른 5xx 는 결과 모름(signSubmit.ts 와 같은 기준) */
function readFailure(error: unknown): Failed {
  const { code, status } = (error ?? {}) as { code?: unknown; status?: unknown };
  const unavailable = status !== 504 && (code === 'UPSTREAM_UNAVAILABLE' || (status === 503 && code === 'HTTP_503'));
  const bare = typeof status === 'number' && status >= 500 && typeof code === 'string' && code.startsWith('HTTP_');
  const inProgress = code === 'REQUEST_IN_PROGRESS';
  return { code: typeof code === 'string' ? code : null, unavailable, inProgress, unknown: !unavailable && (isUnknownResultError(error) || bare || inProgress) };
}

/** 수락, 거절, 수락 취소를 보내기 전 화면 */
const FROM: Readonly<Record<AnswerKind, readonly ReceivedView[]>> = { accept: ['respond'], reject: ['respond'], undo: ['sign', 'signed'] };

/** 답이 실패한 뒤 할 일. fresh 는 실패 뒤 다시 읽은 화면(모르면 null) */
export function answerFailure(kind: AnswerKind, error: unknown, fresh: ReceivedView | null, unread: boolean): AnswerFailure {
  const failed = readFailure(error);
  // 남은 돈이 바뀐 요청은 서버가 끝낸다(API-CTR-31). 다시 읽으면 「끝남」이라 까닭을 먼저 말한다
  if (failed.code === 'SCHEDULE_CHANGED') return 'balance';
  if (unread) return 'unread';
  if (fresh !== null && !FROM[kind].includes(fresh)) return 'moved';
  if (failed.code === 'CHANGE_EXPIRED') return 'expired';
  if (failed.code === 'REPAYMENT_IN_PROGRESS') return 'repaying';
  return failed.unknown ? 'unsure' : 'other';
}

/** 서명 실패 뒤 할 일. recheck 잠시 뒤 약속을 한 번 더 읽기, retry 같은 인증으로 다시, identity 새 인증, document 원문 다시 받기 */
export type ChangeSignFailure = 'unread' | 'moved' | 'recheck' | 'retry' | 'identity' | 'document' | 'repaying' | 'balance' | 'other';

/** 결과 모름 뒤 약속을 다시 읽는 횟수. 처리 중(REQUEST_IN_PROGRESS)은 더 기다린다(처음 차용증 서명과 같음) */
const RECHECKS = { unknown: 1, inProgress: 3 } as const;

/** 처음 차용증의 signFailureNext 와 같은 규칙. 다른 점: 약속은 계속 REPAYING 이라 요청 상태로 보고, a6 와 a7 이 있다 */
export function changeSignFailure(error: unknown, fresh: ReceivedView | null, opts: { unread: boolean; rechecks: number }): ChangeSignFailure {
  const failed = readFailure(error);
  if (failed.code === 'SCHEDULE_CHANGED') return 'balance';
  if (opts.unread) return 'unread';
  if (fresh !== null && fresh !== 'sign') return 'moved';
  if (failed.unknown) return opts.rechecks < (failed.inProgress ? RECHECKS.inProgress : RECHECKS.unknown) ? 'recheck' : 'retry';
  if (failed.unavailable) return 'retry';
  if (failed.code === 'REPAYMENT_IN_PROGRESS') return 'repaying';
  if (failed.code === 'IDENTITY_MISMATCH') return 'identity';
  if (failed.code === 'HASH_MISMATCH') return 'document';
  return 'other';
}
