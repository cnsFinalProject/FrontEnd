// 약속이 두 개 이상인 상환 일정 조정안의 글과 줄: 7j 보내기, 7k 진행 상황, 7l 취소됨. 주인 탁유진(17번)
// 화면 고르기, 보낼 값, 보낸 것 확인, 오류 표는 약속 하나일 때와 같아 helper.ts 를 쓴다. 여기는 약속마다의 글만 만든다.
// 금액, 회차, 자동 확인, 답과 서명 상태, 기한은 모두 서버 값이다. 모르는 값의 줄은 null 이나 빈 목록으로 두어 화면이 그리지 않는다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import type {
  AssistantContract,
  AssistantDraftItem,
  AssistantDraftOption,
  ChangeBatch,
  ChangeBatchItem,
  ChangeRequest,
  ChangeRequestStatus,
  DocumentList,
  InstallmentList,
  ScheduleItem,
} from '../types/index.ts';
import type { BatchSignStage } from './bundleSign.ts';
import { installmentName, peerCall, visibleInstallments } from './contractDetail.ts';
import { longDate } from './dates.ts';
import { changeTypeOf, checkRows, contractsWord, countWord, optionKey, peopleWord, REJECT_REASON, sameItem, type Bubble, type CheckRow, type HelperDialog } from './helper.ts';
import { moneyTight } from './money.ts';
import { formatDeadline, formatRemaining, parseDeadline } from './remaining.ts';
import { compareInstallmentLabel } from './schedule.ts';

const callsOf = (names: readonly string[]) => names.map((name) => peerCall(name)).join(', ');

// ─── 7j 상환 일정 조정안 보내기 ─────────────────────────────

/** 보낼 말의 글자 수(피그마 7j s2) */
export const BUNDLE_MESSAGE_MAX = 100;

/** 새 일정 한 줄: moved 날은 그대로고 금액이 바뀜, new 새 날짜(노랑), same 안 바뀐 다음 회차(흐리게 「그대로」) */
export type PlanRow = { key: string; name: string; date: string; amount: string; kind: 'moved' | 'new' | 'same' };

type Plan = Pick<AssistantDraftItem, 'before' | 'after'>;

/** 바뀐 회차와, 그 뒤에 오는 안 바뀐 회차 하나(7j 줄기) */
export function planRows({ before, after }: Plan): PlanRow[] {
  const dates = new Set(before.map((item) => item.dueDate));
  const kept = after.map((item) => before.some((old) => sameItem(old, item)));
  const last = kept.lastIndexOf(false);
  return after.flatMap((item, index) => {
    if (kept[index] && index !== last + 1) return [];
    const kind = kept[index] ? 'same' : dates.has(item.dueDate) ? 'moved' : 'new';
    return [{ key: `${item.label}-${item.dueDate}`, name: installmentName(item.label), date: longDate(item.dueDate), amount: moneyTight(item.amount), kind }];
  });
}

/** 바꾸려는 원래 회차들. 서버가 원래와 같은 일정을 주었으면 없음 */
const targetsOf = ({ before, after }: Plan) => before.filter((old) => !after.some((next) => sameItem(old, next)));
const changedOf = ({ before, after }: Plan) => after.filter((next) => !before.some((old) => sameItem(old, next)));

const PIECES = ['', '', '둘로', '셋으로', '넷으로'];
/** 나뉜 수의 말: 2 「둘로」, 3 「셋으로」, 5 「5번으로」 */
export const piecesWord = (count: number): string => PIECES[count] ?? `${count}번으로`;

/** 약속 카드 제목 「2월 28일 10만원을 둘로 나눠요」. 회차 수가 그대로면 「2월 28일 10만원을 3월 5일로 미뤄요」. 바꾸려는 회차가 둘 이상이면 하나만 말하지 않는다 */
export function planTitle(plan: Plan): string {
  const [target, another] = targetsOf(plan);
  if (!target || another) return '일정을 바꿔요';
  const what = `${longDate(target.dueDate)} ${moneyTight(target.amount)}`;
  if (changeTypeOf(plan) === 'SPLIT') {
    const count = plan.after.length - plan.before.length + 1;
    return `${what}을 ${piecesWord(count)} 나눠요`;
  }
  const moved = changedOf(plan).find((item) => item.dueDate !== target.dueDate);
  return moved ? `${what}을 ${longDate(moved.dueDate)}로 미뤄요` : `${what}을 바꿔요`;
}

/**
 * 7j 위 카드 「2월 28일에 모자랄 돈」. 이 안에 든 약속 가운데 가장 먼저 모자라는 날과, 그날 모자랄 돈 전부.
 * 같은 날 갚을 약속이 여럿이면 서버가 lacking 을 약속마다 나눠 주므로 하나만 쓰면 적게 보인다. 그날 갚을 돈(needed)에서 있을 돈(balance)을 빼고,
 * 두 칸이 없으면(옛 서버) 그날의 lacking 을 더한다. 날을 말하는 칸이라 이 안에 없는 약속의 몫도 든다. 모자라지 않거나 이미 지난 날이면 null
 */
export function lackCard(contracts: readonly AssistantContract[], items: readonly AssistantDraftItem[], today: string): { label: string; amount: string } | null {
  const [first] = contracts
    .filter((contract) => items.some((item) => item.contractId === contract.contractId))
    .flatMap(({ shortfall }) => (shortfall && shortfall.date >= today ? [shortfall] : []))
    .sort((a, b) => a.date.localeCompare(b.date));
  if (!first) return null;
  const { date, needed, balance } = first;
  const left = needed != null && balance != null ? needed - balance : 0;
  const lacking = left > 0 ? left : contracts.reduce((sum, { shortfall }) => sum + (shortfall?.date === date ? shortfall.lacking : 0), 0);
  return lacking > 0 ? { label: `${longDate(date)}에 모자랄 돈`, amount: moneyTight(lacking) } : null;
}

export type BundleCopy = {
  bubble: Bubble;
  /** 「바꿀 약속 2개」 */
  section: string;
  /** 「두 분 모두 수락해야 바뀌어요」 */
  accept: string;
  acceptNote: string;
  /** 「답 기한은 두 분 모두 **보낸 때부터 24시간**이에요」의 앞 */
  due: string;
  notes: string;
  send: string;
};

/** 7j 큰 글. 약속 하나짜리 「다른 안」을 고르면 한 분에게 맞춘 글. blocked 보낼 수 없음, refusedCall 거절 뒤 다시 짠 안이면 거절한 사람 */
export function bundleCopy(names: readonly string[], blocked: boolean, refusedCall: string | null): BundleCopy {
  const count = names.length;
  const one = count === 1;
  const call = peerCall(names[0]);
  const people = peopleWord(count);
  const title = one ? '약속 하나를\n바꿔요' : `약속 ${countWord(count)}${count > 4 ? '' : ' '}개를\n함께 바꿔요`;
  return {
    bubble: blocked
      ? { lead: '도우미가 짰어요', title: '이대로는\n보낼 수 없어요' }
      : refusedCall
        ? { lead: `${refusedCall} 이유를 넣었어요`, title: '다시 짠\n요청안이에요' }
        : { lead: '도우미가 짰어요', title },
    section: `바꿀 약속 ${count}개`,
    accept: one ? `${call}이 수락해야 바뀌어요` : `${people} 모두 수락해야 바뀌어요`,
    acceptNote: one ? '거절하거나 기한이 지나면\n원래대로예요' : `한 분이라도 거절하거나 기한이 지나면\n${count === 2 ? '둘 다' : '모두'} 원래대로예요`,
    due: one ? '답 기한은 ' : `답 기한은 ${people} 모두 `,
    notes: one ? '보내기 전까지 아무것도 안 바뀌어요' : `보내기 한 번에 ${people}께 같이 가요\n보내기 전까지 아무것도 안 바뀌어요`,
    send: one ? `이대로 ${call}께 보내기` : `이대로 ${people}께 보내기`,
  };
}

const BUNDLE_OK: Readonly<Record<CheckRow['key'], string>> = { total: '남은 돈 합계는 그대로예요', last: '마지막 상환일은 그대로예요', payable: '바뀐 날짜에 낼 돈이 있어요' };

/** 7j 자동 확인 셋. 안 되거나 확인하지 못한 줄의 글은 약속 하나일 때(s4)와 같다 */
export const bundleChecks = (option: Pick<AssistantDraftOption, 'items' | 'checks'>, incomeUnknown: boolean): CheckRow[] =>
  checkRows(option, incomeUnknown).map((row) => (row.state === 'ok' ? { ...row, text: BUNDLE_OK[row.key] } : row));

/** 고쳐 쓴 말. 안과 약속마다 하나(messageKey) */
export type MessageEdits = Readonly<Record<string, string>>;

export const messageKey = (draftId: string, items: readonly AssistantDraftItem[], contractId: number): string => `${optionKey(draftId, items)}|${contractId}`;

/** 고쳐 쓴 말을 넣은 약속들. 이 말이 그대로 간다 */
export const withMessages = (draftId: string, items: readonly AssistantDraftItem[], edits: MessageEdits): AssistantDraftItem[] =>
  items.map((item) => ({ ...item, message: edits[messageKey(draftId, items, item.contractId)] ?? item.message }));

/** 「도윤님께 보낼 말」 아래 작은 글 */
export function messageNote(original: string, now: string): string {
  if (now.trim() === '') return '말 없이 보내요';
  return now === original ? '도우미가 써 둔 말이 있어요' : '내가 고친 말이 있어요';
}

/** 보낼 말 시트 안내 「도윤님은 유나님 약속을 볼 수 없어요」. 혼자 가는 요청이면 null */
export function privacyNote(name: string, others: readonly string[]): string | null {
  if (others.length === 0) return null;
  return `${peerCall(name)}은 ${others.length === 1 ? `${peerCall(others[0])} 약속` : '다른 약속'}을 볼 수 없어요`;
}

export type OptionView = {
  title: string;
  /** 사람마다 한 줄. 약속 하나짜리 안은 금액까지 */
  lines: string[];
  checks: CheckRow[];
  /** 약속 하나짜리 안 「도윤님께만 가는 요청이에요」 */
  onlyTo: string | null;
};

const OPTION_CHECK: Readonly<Record<CheckRow['key'], readonly [string, string]>> = {
  total: ['합계 그대로', '합계가 달라요'],
  last: ['마지막 상환일 그대로', '마지막 상환일이 바뀌어요'],
  payable: ['낼 수 있어요', '낼 돈이 모자라요'],
};
/** 확인하지 못하는 것은 낼 수 있는지뿐이다 */
const OPTION_UNKNOWN = '낼 수 있는지 확인하지 못했어요';

const moneyDates = (rows: readonly ScheduleItem[]) => rows.map((row) => `${longDate(row.dueDate)} ${moneyTight(row.amount)}`).join(', ');

/** 다른 안 시트(s6)의 안 하나 */
export function optionView(option: Pick<AssistantDraftOption, 'items' | 'checks'>, index: number, nameOf: (contractId: number) => string, incomeUnknown: boolean): OptionView {
  const { items } = option;
  const one = items.length === 1;
  const types = new Set(items.map(changeTypeOf));
  const how = types.size > 1 ? '바꾸기' : types.has('SPLIT') ? '나누기' : '미루기';
  const call = peerCall(nameOf(items[0].contractId));
  return {
    title: `안 ${index + 1} ${one ? `${call} 약속만` : `${contractsWord(items.length)} 함께`} ${how}`,
    lines: items.map((item) => {
      const rows = changedOf(item);
      return `${peerCall(nameOf(item.contractId))} ${one ? moneyDates(rows) : rows.map((row) => longDate(row.dueDate)).join(', ')}`;
    }),
    checks: checkRows(option, incomeUnknown).map(({ key, state }) => ({ key, state, text: state === 'unknown' ? OPTION_UNKNOWN : OPTION_CHECK[key][state === 'ok' ? 0 : 1] })),
    onlyTo: one ? `${call}께만 가는 요청이에요` : null,
  };
}

/** 보낸 뒤 토스트. 답 기한은 응답의 expiresAt, 모르면 둘째 줄 없음 */
export function sentToast(count: number, expiresAt: string | null | undefined): { message: string; sub?: string } {
  const message = `${peopleWord(count)}께 보냈어요`;
  return parseDeadline(expiresAt) === null ? { message } : { message, sub: `${formatDeadline(expiresAt as string)}까지 답을 기다려요` };
}

// ─── 7k 진행 상황 ───────────────────────────────────────

/** 답 상태 칩: wait 노랑, ok 연두(✓), no 빨강(✕), quiet 회색 */
export type AnswerPill = { text: string; tone: 'wait' | 'ok' | 'no' | 'quiet' };

export type AnswerCard = {
  contractId: number;
  name: string;
  pill: AnswerPill;
  /** 「23시간 54분 남음」. 답을 기다릴 때만 */
  left: string | null;
};

const ANSWER_PILL: Readonly<Record<ChangeRequestStatus, AnswerPill>> = {
  PENDING: { text: '답 기다림', tone: 'wait' },
  ACCEPTED: { text: '수락했어요', tone: 'ok' },
  APPLIED: { text: '수락했어요', tone: 'ok' },
  REJECTED: { text: '거절했어요', tone: 'no' },
  EXPIRED: { text: '끝났어요', tone: 'quiet' },
  WITHDRAWN: { text: '끝났어요', tone: 'quiet' },
};

/** 받는 사람 한 분. 새 차용증에 서명까지 했는지는 서버 signed 로만 말한다 */
export function answerCard({ contractId, lenderName, status, signed, expiresAt }: ChangeBatchItem, now: number): AnswerCard {
  const accepted = status === 'ACCEPTED' || status === 'APPLIED';
  const end = parseDeadline(expiresAt);
  return {
    contractId,
    name: lenderName,
    pill: accepted && signed ? { text: '수락하고 서명했어요', tone: 'ok' } : ANSWER_PILL[status],
    left: status === 'PENDING' && end !== null && end > now ? `${formatRemaining(end - now)} 남음` : null,
  };
}

const isAccepted = (item: Pick<ChangeBatchItem, 'status'>) => item.status === 'ACCEPTED' || item.status === 'APPLIED';

/** 묶음이 어디까지 왔는지: wait 모두 기다림, some 일부 수락, all 모두 수락 */
export function batchStage(items: readonly Pick<ChangeBatchItem, 'status'>[]): 'wait' | 'some' | 'all' {
  const count = items.filter(isAccepted).length;
  return count === 0 ? 'wait' : count === items.length ? 'all' : 'some';
}

/** 기다리는 동안의 말풍선 큰 글. 7k 와 묶음 서명의 장 목록이 같은 말을 쓴다(뒤의 둘은 피그마에 없음, src/api/MISSING.md) */
export const WAIT_TITLE = { answer: '답을 기다려요', sign: '서명을\n기다려요', changing: '새 일정으로\n바꾸고 있어요', checking: '최신 내용을\n확인하고 있어요' } as const;

/** 7k 말풍선. stage 는 내가 할 일(bundleSign batchSignStage): 모두 수락한 뒤 sign 내 서명만 남음, signed 나까지 모두 서명함, null 아직 모름 */
export function batchBubble(items: readonly Pick<ChangeBatchItem, 'status' | 'lenderName'>[], signStage: BatchSignStage | null): Bubble {
  const people = peopleWord(items.length);
  const stage = batchStage(items);
  if (stage === 'wait') return { lead: `${people}께 보냈어요`, title: WAIT_TITLE.answer };
  if (stage === 'all') {
    const title = signStage === 'sign' ? '새 차용증에\n서명해 주세요' : signStage === 'signed' ? WAIT_TITLE.changing : signStage === null ? WAIT_TITLE.checking : WAIT_TITLE.sign;
    return { lead: `${people} 모두 수락했어요`, title };
  }
  const accepted = items.filter(isAccepted);
  const waiting = items.filter((item) => !isAccepted(item));
  const who = (list: typeof accepted) => (list.length === 1 ? peerCall(list[0].lenderName) : peopleWord(list.length));
  return { lead: `${who(accepted)}이 수락했어요`, title: `${who(waiting)} 답을\n기다려요` };
}

export type SwapView = {
  key: string;
  /** 「2회차」, 「2월 28일」, 「10만원」 */
  name: string;
  date: string;
  amount: string;
  rows: { key: string; date: string; amount: string }[];
};

/** 바꾸려는 원래 회차 하나와 거기서 나온 새 줄들 */
export type SwapGroup = { target: ScheduleItem; rows: ScheduleItem[] };

/**
 * 바꾸려는 원래 회차마다 하나. 바뀐 것이 없으면 빈 목록.
 * 새 줄은 회차 이름이 같거나(미루기 「2」 → 「2」) 거기서 나온(나누기 「2」 → 「2-1」) 원래 회차 아래에 둔다.
 * 이름으로 짝을 모르는 줄이 하나라도 있으면 어느 회차에서 왔다고 하지 않고, 원래 회차들 뒤에 새 줄을 모두 모은다
 */
export function swapGroups(plan: Plan): SwapGroup[] {
  const targets = targetsOf(plan);
  const rows = changedOf(plan).map((row) => ({
    from: targets.findIndex(({ label }) => row.label === label || row.label.startsWith(`${label}-`)),
    row,
  }));
  const known = rows.every(({ from }) => from >= 0);
  return targets.map((target, index) => ({
    target,
    rows: rows.filter(({ from }) => (known ? from === index : index === targets.length - 1)).map(({ row }) => row),
  }));
}

/** 회차 칸의 글: 바꾸려는 원래 회차마다(금액 줄 긋기) 하나 */
export function swapViews(plan: Plan): SwapView[] {
  return swapGroups(plan).map(({ target, rows }) => ({
    key: `${target.label}-${target.dueDate}`,
    name: installmentName(target.label),
    date: longDate(target.dueDate),
    amount: moneyTight(target.amount),
    rows: rows.map((row) => ({ key: `${row.label}-${row.dueDate}`, date: longDate(row.dueDate), amount: moneyTight(row.amount) })),
  }));
}

/** 7k 아래 안내 세 줄 */
export const waitNote = (count: number): string => `모두 서명하기 전까지 지금 일정 그대로예요\n한 분이라도 거절하거나 기한이 지나면\n${contractsWord(count)} 모두 원래대로예요`;

const PAPER_WORDS = ['', '한', '두', '세', '네'];
/** 「한 장」, 「두 장」, 「5장」 */
export const papersWord = (count: number) => `${PAPER_WORDS[count] ?? count}${count > 4 ? '' : ' '}장`;

/** 7k s3 글. left 는 내가 아직 서명하지 않은 장 수(한 장만 서명되고 끊겼으면 남은 장만 이어서 한다) */
export const signCopy = (count: number, left = count) => ({
  dueNote: `서명하지 않으면 ${contractsWord(count)} 모두 원래대로예요`,
  notes: `인증은 한 번만 하면 돼요\n인증 뒤 10분 안에 ${left === count ? `${papersWord(count)} 모두` : `남은 ${papersWord(left)}이`} 서명돼요\n지금 차용증은 「대체됨」으로 남아요`,
  button: `원문 보고 ${left === count ? '' : '남은 '}${papersWord(left)} 서명하기`,
});

/** 숫자로 끝나는 문서 번호 뒤 「을/를」(이, 사, 오, 구로 읽으면 를) */
const objectOf = (docNo: string) => `${docNo}${/[2459]$/.test(docNo) ? '를' : '을'}`;

/** 이 변경으로 만든 새 차용증 번호와 「L-…를 대체해요」. 문서 목록을 못 읽었거나 아직 없으면 null */
export function newPaper(list: Pick<DocumentList, 'items'> | undefined, changeId: number | undefined): { docNo: string; replaces: string | null } | null {
  const papers = list?.items.filter((one) => one.kind === 'SIGNED') ?? [];
  const paper = papers.find((one) => one.changeId !== null && one.changeId === changeId);
  if (!paper) return null;
  const old = papers.filter((one) => one !== paper && !one.superseded).sort((a, b) => (b.version ?? 0) - (a.version ?? 0))[0];
  return { docNo: paper.docNo, replaces: old ? `${objectOf(old.docNo)} 대체해요` : null };
}

export type BatchNews = { message: string; sub?: string };

/** 보는 동안 새로 온 답을 토스트 하나로. 그사이 한 분은 수락, 한 분은 수락 취소면 큰 글은 수락, 작은 글은 수락 취소. 바뀐 것이 없거나 묶음이 끝났으면 null(끝난 것은 7l 이 말한다) */
export function batchNews(before: Pick<ChangeBatch, 'items'>, after: Pick<ChangeBatch, 'items' | 'status'>): BatchNews | null {
  if (after.status !== 'OPEN') return null;
  const was = (contractId: number) => before.items.find((item) => item.contractId === contractId)?.status;
  const accepted = after.items.filter((item) => item.status === 'ACCEPTED' && was(item.contractId) === 'PENDING');
  const waiting = after.items.filter((item) => item.status === 'PENDING');
  const undone = waiting.filter((item) => was(item.contractId) === 'ACCEPTED');
  const undoneText = `${callsOf(undone.map((item) => item.lenderName))}이 수락을 취소했어요`;
  if (accepted.length > 0) {
    const message = `${callsOf(accepted.map((item) => item.lenderName))}이 수락했어요`;
    if (undone.length > 0) return { message, sub: undoneText };
    return waiting.length > 0 ? { message, sub: `${callsOf(waiting.map((item) => item.lenderName))} 답을 기다려요` } : { message };
  }
  if (undone.length === 0) return null;
  return parseDeadline(undone[0].expiresAt) === null ? { message: undoneText } : { message: undoneText, sub: `${formatDeadline(undone[0].expiresAt)}까지 다시 답할 수 있어요` };
}

/** 묶음을 거둔 뒤 토스트 */
export const cancelledToast = (count: number): BatchNews => ({ message: '요청을 취소했어요', sub: `${contractsWord(count)} 모두 지금 일정 그대로예요` });

// ─── 7l 취소됨 ──────────────────────────────────────────

/** 회차 줄: paid 낸 회차, kept 바꾸려던 원래 회차(「그대로」), next 그다음 회차 */
export type EndedRow = { key: string; date: string; amount: string; kind: 'paid' | 'kept' | 'next' };

export type EndedCard = {
  contractId: number;
  name: string;
  pill: AnswerPill;
  rows: EndedRow[];
  /** 「바꾸려던 일정」 「2월 28일 7만 2천원, 3월 5일 2만 8천원」. 모르면 null */
  wanted: string | null;
  /** 거절한 사람 카드에만. 이유 칩도 덧붙인 말도 없으면 null */
  refusal: { title: string; chip: string | null; text: string | null } | null;
};

export type EndedView = {
  /** 사람 줄(이름 + 뒤 글) 이거나 한 줄 글 */
  lead: { kind: 'person'; name: string; text: string } | { kind: 'note'; text: string };
  title: string;
  /** 「2월 11일 09:30에 끝났어요」. 모르면 null */
  endedAt: string | null;
  cards: EndedCard[];
  /** 안내 둘째 줄 */
  note: string;
};

/** 답하지 않은 채 끝난 사람. 서버가 묶음 전체를 EXPIRED 로 주어도 서명한 분은 수락했던 것이다 */
const noAnswer = (item: ChangeBatchItem) => item.status === 'EXPIRED' && !item.signed;

function endedLead({ items, endReason }: Pick<ChangeBatch, 'items' | 'endReason'>): EndedView['lead'] {
  const rejected = items.find((item) => item.status === 'REJECTED');
  if (endReason === 'REJECTED' && rejected) return { kind: 'person', name: rejected.lenderName, text: '님이 거절했어요' };
  if (endReason === 'EXPIRED') {
    const silent = items.filter(noAnswer);
    return silent.length === 1 ? { kind: 'person', name: silent[0].lenderName, text: '님 답 기한이 지났어요' } : { kind: 'note', text: '답 기한이 지났어요' };
  }
  if (endReason === 'SIGN_EXPIRED') return { kind: 'note', text: '서명 기한이 지났어요' };
  if (endReason === 'SCHEDULE_CHANGED') return { kind: 'note', text: '그사이 남은 돈이 바뀌었어요' };
  return { kind: 'note', text: '요청이 끝났어요' };
}

/**
 * 마지막으로 낸 회차, 바꾸려던 원래 회차 모두, 그다음 회차. 회차를 못 읽었으면 빈 목록.
 * 날짜와 금액은 바꾸기 전 일정(before)의 것이다. 묶음이 끝난 뒤 따로 바꾼 약속일 수 있어, 지금 회차 목록은 냈는지와 before 에 없는 앞서 낸 회차에만 쓴다
 */
function endedRows(plan: Plan, list: Pick<InstallmentList, 'installments'> | undefined): EndedRow[] {
  const before = [...plan.before].sort((a, b) => compareInstallmentLabel(a.label, b.label));
  const targets = targetsOf({ before, after: plan.after });
  if (!list || targets.length === 0) return [];
  const paidItems = visibleInstallments(list.installments).filter((item) => item.status === 'PAID');
  const isPaid = ({ label }: ScheduleItem) => paidItems.some((item) => item.label === label);
  const lastPaid = paidItems.filter((item) => compareInstallmentLabel(item.label, targets[0].label) < 0).at(-1);
  const paid = before.find((item) => item.label === lastPaid?.label) ?? lastPaid;
  const next = before.slice(before.indexOf(targets[targets.length - 1]) + 1).find((item) => !isPaid(item));
  const row = (item: ScheduleItem, kind: EndedRow['kind']): EndedRow => ({
    key: item.label,
    date: longDate(item.dueDate),
    amount: kind === 'paid' ? '냈어요' : moneyTight(item.amount),
    kind,
  });
  const kept = targets.map((item) => row(item, isPaid(item) ? 'paid' : 'kept'));
  return [...(paid ? [row(paid, 'paid')] : []), ...kept, ...(next ? [row(next, 'next')] : [])];
}

/**
 * 끝난 묶음(API-CTR-37). requestOf 는 변경 이력(API-CTR-33)에서 찾은 그 묶음의 요청(바꾸기 전 일정, 거절 이유 칩).
 * 이력을 읽는 중이거나 못 읽었으면 원래 일정을 모르므로 회차 줄과 「바꾸려던 일정」을 비운다. 묶음이 끝난 뒤 따로 바꾼 약속일 수 있어 지금 회차로 대신하지 않는다
 */
export function endedView(
  batch: Pick<ChangeBatch, 'items' | 'endReason' | 'endedAt'>,
  requestOf: (contractId: number) => Pick<ChangeRequest, 'before' | 'rejectReasonCode' | 'rejectMessage'> | undefined,
  listOf: (contractId: number) => Pick<InstallmentList, 'installments'> | undefined,
): EndedView {
  const cards = batch.items.map((item): EndedCard => {
    const request = requestOf(item.contractId);
    const before = request?.before ?? [];
    const plan = { before, after: item.after };
    const rejected = item.status === 'REJECTED';
    const chip = request?.rejectReasonCode ? REJECT_REASON[request.rejectReasonCode] : null;
    const text = (item.rejectReason ?? request?.rejectMessage)?.trim() || null;
    const silent = batch.endReason === 'EXPIRED' && noAnswer(item);
    return {
      contractId: item.contractId,
      name: item.lenderName,
      pill: rejected ? { text: '거절했어요', tone: 'no' } : { text: silent ? '답 없음' : '함께 취소됐어요', tone: 'quiet' },
      rows: endedRows(plan, listOf(item.contractId)),
      wanted: before.length > 0 ? moneyDates(changedOf(plan)) || null : null,
      refusal: rejected && (chip || text) ? { title: `${peerCall(item.lenderName)}이 남긴 거절 이유`, chip, text } : null,
    };
  });
  return {
    lead: endedLead(batch),
    title: `${contractsWord(batch.items.length)} 모두\n원래대로예요`,
    endedAt: batch.endedAt && parseDeadline(batch.endedAt) !== null ? `${formatDeadline(batch.endedAt)}에 끝났어요` : null,
    cards,
    note: cards.some((card) => card.refusal) ? '거절 이유를 넣어 다시 짤 수 있어요' : '도우미에서 다시 짤 수 있어요',
  };
}

// ─── 알림창 ─────────────────────────────────────────────

/** 7j 와 7k 알림창. 고친 말을 지울지 묻는 7j a6 은 보낼 말 시트가 스스로 띄운다 */
export type BundleDialog = '7j-a1' | '7j-a2' | '7j-a3' | '7j-a4' | '7j-a5' | '7j-a7' | '7k-a1' | '7k-a2' | '7k-a3' | '7k-a4' | '7k-a6';

export const isBundleDialog = (dialog: HelperDialog | BundleDialog): dialog is BundleDialog => dialog.startsWith('7');

const BUNDLE_SEND: Partial<Record<HelperDialog, BundleDialog>> = { a8: '7j-a1', a7: '7j-a2', a12: '7j-a4', a11: '7j-a5' };

/**
 * 7j 에서 보낼 때의 알림창: 피그마 7j 에 있는 것만 바꾼다. 나머지(횟수를 다 씀 a6, 남은 돈 바뀜 a9, 같은 안 a10)는 F5d 것 그대로.
 * 보냈는지 모를 때(a11-send)는 「아직 안 갔어요」라고 말하는 a5 로 바꾸지 않는다
 */
export const bundleSendDialog = (dialog: HelperDialog | BundleDialog): HelperDialog | BundleDialog => (isBundleDialog(dialog) ? dialog : (BUNDLE_SEND[dialog] ?? dialog));

/** 「요청 취소하기」 뒤에 묻는 알림창: 아무도 수락 안 함 a1, 일부 수락 a2, 모두 수락 a6 */
export const cancelDialog = (items: readonly Pick<ChangeBatchItem, 'status'>[]): BundleDialog => ({ wait: '7k-a1', some: '7k-a2', all: '7k-a6' } as const)[batchStage(items)];

/** 취소를 물을 때 첫 줄: 이미 받은 답. 아무도 수락하지 않았으면 null. 서명까지 한 분이 없으면 서명은 말하지 않는다 */
export function cancelLead(items: readonly Pick<ChangeBatchItem, 'status' | 'signed' | 'lenderName'>[]): string | null {
  const accepted = items.filter(isAccepted);
  if (accepted.length === 0) return null;
  const what = accepted.some((item) => item.signed) ? '수락과 서명까지' : '수락까지';
  if (accepted.length === items.length) return `${peopleWord(items.length)} ${what} 모두 취소돼요.`;
  return `${callsOf(accepted.map((item) => item.lenderName))} ${what} 취소돼요.`;
}
