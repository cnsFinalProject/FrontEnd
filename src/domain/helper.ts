// 상환 일정 도우미(F5d) 화면 고르기, 글, 오류 → 알림창 표. 주인 탁유진(15번)
// 약속이 두 개 이상인 안의 글과 줄(7j, 7k, 7l)은 helperBundle.ts, 화면 고르기와 보내기 확인은 여기서 함께 한다(17번).
// 순수 함수만 둔다. 화면은 GET /assistant/runs/latest(API-AI-03)와 약속 상세, 회차를 그대로 넣고 돌려받은 값만 그린다.
// 금액, 회차, 남은 횟수, 자동 확인은 모두 서버 값이다. 앱은 글로 바꾸고 바뀐 줄을 가려낼 뿐 새로 셈해 서버로 보내지 않는다.
// 서버가 주지 않은 값의 줄은 null 로 두어 화면이 그리지 않는다(지어내지 않음, src/api/MISSING.md).
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import type {
  ApiError,
  AssistantContract,
  AssistantDraft,
  AssistantDraftItem,
  AssistantDraftOption,
  AssistantLatest,
  AssistantQuestion,
  AssistantWarning,
  ChangeBatch,
  ChangeHistory,
  ChangeLimits,
  ChangeRejectReason,
  ChangeRequest,
  ChangeType,
  CreateChangeRequest,
  Installment,
  InstallmentList,
  ScheduleItem,
} from '../types/index.ts';
import { detailBars, installmentName, overdueDaysOf, peerCall, visibleInstallments } from './contractDetail.ts';
import { daysBetween, kstDateOf, shortDate, shortDateWithDay } from './dates.ts';
import { barViewsOf, type BarView } from './homeCards.ts';
import { moneyTight } from './money.ts';
import { callName } from './people.ts';
import { parseDeadline } from './remaining.ts';

/**
 * 도우미를 켤 때 보내는 동의 문구 버전(API-AI-02 consentVersion, 12-30 서버 답). 어떤 문구를 보고 동의했는지 서버에 남는다.
 * 동의 화면 문구(features/contract/borrower/parts/HelperConsent, F5dHelper/B1Consent)를 바꾸면 v2 로 올린다. 서버는 20자까지만 받는다
 */
export const ASSISTANT_CONSENT_VERSION = 'v1';

/** 글로 보내는 답과 다시 부탁의 글자 수(명세 200자) */
export const HELPER_TEXT_MAX = 200;
/** 「이 답은 내가 쓸게요」 칩. 누르면 입력칸을 연다(피그마 s3). 이 글 자체는 답으로 보내지 않는다 */
export const WRITE_CHIP = '직접 쓸게요';

/** 질문의 칩. 직접 써서 답할 수 있어야 하므로(명세 F-AI-03) 서버가 주지 않아도 「직접 쓸게요」를 맨 끝에 하나 둔다(띄어쓰기만 다른 것도 같은 칩) */
export function answerChips(chips: readonly string[]): string[] {
  const plain = (text: string) => text.replace(/\s/g, '');
  return [...chips.filter((text) => plain(text) !== plain(WRITE_CHIP)), WRITE_CHIP];
}

/**
 * 약속 하나의 새 차용증 서명 화면(F5d b8 → 7a `/contract/[id]/change`, 진성민, WBS 4.6.1)이 있는지. 137번으로 생겨 켜 두었다. false 면 서명 버튼을 흐리게 잠그고 SIGN_NOT_READY 를 보인다.
 * 묶음(7k s3)은 `/change-batch/[batchId]/sign`(27번)이 있어 잠그지 않는다
 */
export const signScreens: Record<'paper', boolean> = { paper: true };
/** 잠긴 서명 버튼 위 까닭 한 줄. 피그마에 없는 임시 문구(src/api/MISSING.md) */
export const SIGN_NOT_READY = '새 차용증 서명은 아직 준비 중이에요';

// ─── 화면 고르기 ───────────────────────────────────────

/**
 * b1 켜기 동의 consent, b3 빌린 약속 없음 empty, s2 running, s3 와 b12 question, s4, b5, b6, b11 draft, s5 sent, b8 sign,
 * 약속 두 개 이상: 7j bundle, 7k batch, 7l batchEnded. b2 fine, 나머지 pick(s1, b4, b7, b13 과 a1 이 뜨는 바탕)
 */
export type HelperView =
  | { kind: 'consent' | 'empty' | 'running' | 'question' | 'sent' | 'batch' | 'batchEnded' | 'sign' | 'fine' }
  /** failedRunId 는 다시 부탁이나 다시 만들기가 안 된 실행(a1 을 한 번 띄운다). 앞의 요청안은 그대로 있다 */
  | { kind: 'draft' | 'bundle'; failedRunId: string | null }
  | { kind: 'pick'; rejected: boolean; failedRunId: string | null };

export type HelperViewInput = {
  latest: AssistantLatest;
  /** 요청안 약속의 열린 변경 요청(API-CTR-02 pendingChange). 아직 모르면 null */
  changeOf: (contractId: number) => ChangeRequest | null;
  /** 이 요청안을 보낸 묶음 번호. 묶음이 아니거나 아직 모르면 null */
  batchId: number | null;
  /** 거절되거나 기한이 지나 끝난 묶음을 읽었고 아직 7l 에서 「다시 짜기」를 누르지 않음 */
  batchEnded: boolean;
  /** 보냄(SENT)인데 묶음이 거절이나 기한 때문에 끝났거나, 확정됐거나, 새로 읽어도 이 요청안의 열린 요청이 없음. 끝난 묶음을 찾았으면 7l, 확정됐거나 못 찾았거나 이미 봤으면 처음 화면(s1) */
  sentGone: boolean;
  /** 연체 회차가 있는 약속(API-TR-03) */
  isLate: (contractId: number) => boolean;
  /** 주소로 고른 약속이 있으면 true(모자라지 않아도 고르기를 보인다) */
  hasEntry: boolean;
  /** 거절된 약속의 다시 요청 기한 'YYYY-MM-DD'. 모르거나 없으면 null */
  reproposeUntil: string | null;
  today: string;
};

/** 총괄 결정의 화면 고르기 표. 위에서부터 먼저 맞는 줄 */
export function helperView({ latest, changeOf, batchId, batchEnded, sentGone, isLate, hasEntry, reproposeUntil, today }: HelperViewInput): HelperView {
  const { run, question, draft, contracts } = latest;
  if (!latest.assistantEnabled) return { kind: 'consent' };
  if (contracts.length === 0) return { kind: 'empty' };
  if (run?.status === 'RUNNING') return { kind: 'running' };
  if (run?.status === 'NEEDS_USER' && question) return { kind: 'question' };
  // 마지막 실행이 실패했으면 그 앞의 요청안(READY, REJECTED)은 그대로 있고, 그 화면 위에 a1 을 띄운다
  const failedRunId = run?.status === 'FAILED' && run.errorCode !== 'STOPPED_BY_USER' ? run.runId : null;
  if (draft?.status === 'READY' && draft.items.length > 0) return { kind: isBundle(draft) ? 'bundle' : 'draft', failedRunId };
  if (draft?.status === 'SENT' && draft.items.length > 0) {
    if (sentGone) return batchEnded ? { kind: 'batchEnded' } : { kind: 'pick', rejected: false, failedRunId };
    const items = onlySent(draft, changeOf, undefined);
    if (batchId !== null || items.length > 1) return { kind: 'batch' };
    return { kind: changeOf(items[0].contractId)?.status === 'ACCEPTED' ? 'sign' : 'sent' };
  }
  if (draft?.status === 'REJECTED') {
    if (batchEnded && failedRunId === null) return { kind: 'batchEnded' };
    const passed = reproposeUntil !== null && reproposeUntil < today;
    return { kind: 'pick', rejected: !passed && latest.lastRejection !== null, failedRunId };
  }
  if (failedRunId) return { kind: 'pick', rejected: false, failedRunId };
  const needsHelp = contracts.some((item) => item.shortfall !== null || isLate(item.contractId));
  if (run?.status === 'SUCCEEDED' && run.noShortfall && !needsHelp && !hasEntry) return { kind: 'fine' };
  return { kind: 'pick', rejected: false, failedRunId: null };
}

/** 약속이 두 개 이상인 안이 하나라도 있는 요청안(7j) */
export const isBundle = (draft: Pick<AssistantDraft, 'items' | 'options'>): boolean => [draft, ...draft.options].some((option) => option.items.length > 1);

/** 내가 도우미로 보낸 요청 */
const fromHelper = (change: Pick<ChangeRequest, 'requesterRole' | 'source'>) => change.requesterRole === 'BORROWER' && change.source === 'AI';

/**
 * 보냄(SENT)인 묶음 요청안인데 약속 상세를 모두 읽어도 도우미로 보낸 열린 요청이 하나도 없음.
 * 방금 보내서 아직 안 보이는 것일 수 있으니 이것만으로 정하지 않고 한 번 더 새로 읽는다(useHelperData). 못 읽은 약속(undefined)이 있으면 모름
 */
export function sentMissing(draft: Pick<AssistantDraft, 'status' | 'items' | 'options'>, changeOf: (contractId: number) => ChangeRequest | null | undefined): boolean {
  if (draft.status !== 'SENT' || !isBundle(draft)) return false;
  return draftItems(draft).every(({ contractId }) => {
    const change = changeOf(contractId);
    return change === null || (change !== undefined && !fromHelper(change));
  });
}

/** 약속마다의 변경 이력에서 이 요청안을 보냈다가 끝난 마지막 묶음 번호. 이력에는 요청안 번호가 없어 새 일정이 같은지로 본다. 없으면 undefined */
export function endedBatchOf(draft: Pick<AssistantDraft, 'items' | 'options'>, historyOf: (contractId: number) => Pick<ChangeHistory, 'groups'> | undefined): number | undefined {
  const found = [draft, ...draft.options].flatMap((option) =>
    option.items.flatMap((item) =>
      (historyOf(item.contractId)?.groups.flatMap((group) => group.requests) ?? []).filter(
        (request) => fromHelper(request) && request.batchId !== null && request.status !== 'PENDING' && request.status !== 'ACCEPTED' && sameSchedule(request.after, item.after),
      ),
    ),
  );
  return found.sort((a, b) => a.createdAt.localeCompare(b.createdAt)).at(-1)?.batchId ?? undefined;
}

/** 요청안과 「다른 안」에 나오는 약속 모두. 약속마다 하나씩, 요청안 것이 먼저 */
export function draftItems(draft: Pick<AssistantDraft, 'items' | 'options'>): AssistantDraftItem[] {
  const all = [draft, ...draft.options].flatMap((option) => option.items);
  return all.filter((item, index) => all.findIndex((one) => one.contractId === item.contractId) === index);
}

/** 다시 읽는 간격: 만드는 동안 2초(s2). 보낸 뒤 답을 기다리는 동안은 다른 기다림 화면과 같은 간격(waitMs). 그 밖은 읽지 않는다 */
export function helperPollMs(latest: AssistantLatest | undefined, waitMs: number): number | false {
  if (latest?.run?.status === 'RUNNING') return 2_000;
  return latest?.draft?.status === 'SENT' && latest.run?.status !== 'NEEDS_USER' ? waitMs : false;
}

/** 요청안에서 내가 고른 약속(checked). 도우미가 같이 바꾼 약속은 뺀다. 하나도 없으면 실행에 고른 약속 */
export function myPicks(latest: Pick<AssistantLatest, 'run' | 'draft'>): number[] {
  const mine = latest.draft?.items.filter((item) => item.checked).map((item) => item.contractId) ?? [];
  return mine.length > 0 ? mine : (latest.run?.contractIds ?? []);
}

/** 고르기 화면에 처음 체크할 약속: 주소로 온 약속 > 만들지 못한 실행의 약속 > 거절된 요청안에서 내가 고른 약속. 고를 수 없는 약속은 뺀다 */
export function firstPicked(latest: AssistantLatest, entryId: number | null, view: HelperView): number[] {
  const can = (id: number) => latest.contracts.some((item) => item.contractId === id && item.selectable);
  if (entryId !== null) return [entryId].filter(can);
  if (view.kind !== 'pick') return [];
  if (view.failedRunId) return (latest.run?.contractIds ?? []).filter(can);
  if (!view.rejected || !latest.lastRejection) return [];
  const mine = latest.draft ? myPicks({ run: null, draft: latest.draft }) : [];
  return (mine.length > 0 ? mine : [latest.lastRejection.contractId]).filter(can);
}

// ─── 약속 고르기(s1, b2, b4, b7, b13) ─────────────────────

type DueSource = Pick<Installment, 'installmentId' | 'label' | 'dueDate' | 'amount' | 'status' | 'overdueDays'>;

/** 다음에 낼 회차(밀린 회차가 먼저) */
export function dueItem<T extends Pick<Installment, 'label' | 'status'>>(items: readonly T[]): T | null {
  const sorted = visibleInstallments(items);
  return sorted.find((item) => item.status === 'OVERDUE') ?? sorted.find((item) => item.status === 'SCHEDULED') ?? null;
}

/**
 * 화면이 말하는 회차. 밀린 회차가 있으면 그것, 모자라는 날(shortfall.date)이 있으면 그날 낼 회차, 아니면 다음에 낼 회차.
 * 서버는 뒤 회차 날을 줄 수도 있어, 그날의 회차를 하나로 못 찾으면 다른 회차 이름을 붙이지 않고 null
 */
function turnOf<T extends Pick<Installment, 'label' | 'dueDate' | 'status'>>(items: readonly T[], lackDate: string | undefined): T | null {
  const next = dueItem(items);
  if (!lackDate || next?.status === 'OVERDUE') return next;
  const same = items.filter((item) => item.status === 'SCHEDULED' && item.dueDate.slice(0, 10) === lackDate);
  return same.length === 1 ? same[0] : null;
}

const dueText = (item: Pick<ScheduleItem, 'label' | 'dueDate' | 'amount'>) => `${installmentName(item.label)} ${shortDateWithDay(item.dueDate)} ${moneyTight(item.amount)}`;

/** 알약 모양: 살구 lack, 연두 fine, 연체 late, 노랑 wait, 회색 quiet */
export type PickPill = { text: string; tone: 'lack' | 'fine' | 'late' | 'wait' | 'quiet'; lateDays: number };

export type PickRow = {
  contractId: number;
  name: string;
  /** 「2/28(일) 10만원」. 모자란 약속이면 모자라는 날의 회차(못 찾으면 날짜만). 회차를 못 읽었으면 null */
  due: string | null;
  pill: PickPill;
  selectable: boolean;
  /** 고를 수 없는 이유(b4). 모르면 null */
  reason: string | null;
};

type BlockSource = { pendingChange: Pick<ChangeRequest, 'status'> | null; changeLimits?: ChangeLimits | null } | undefined;

/**
 * 고를 수 없는 까닭의 알약과 이유 글(b4). 고를 수 있거나 까닭을 모르면 null.
 * 열린 요청은 서버가 준 pendingChangeStatus 로 본다. null 로 왔으면 약속 상세에 요청이 남아 있어도 없는 것이다:
 * selectable 과 같은 응답에서 함께 정해진 값이고, 상세는 따로 읽어 옛 캐시일 수 있다. 칸이 없을 때(옛 서버)만 상세로 본다.
 * null 인데 고를 수 없으면 남은 까닭은 변경을 다 쓴 것뿐이다(ai-service can_select). 몇 번인지는 상세로만 알아, 못 읽었으면 숫자 없이 말한다
 */
function blockOf({ selectable, pendingChangeStatus }: AssistantContract, detail: BlockSource): { text: string; tone: 'wait' | 'quiet'; reason: string } | null {
  if (selectable) return null;
  const open = pendingChangeStatus === undefined ? detail?.pendingChange?.status : pendingChangeStatus;
  if (open === 'ACCEPTED') return { text: '서명 기다림', tone: 'wait', reason: '서명을 기다리는 요청이 있어요' };
  if (open) return { text: '답 기다림', tone: 'wait', reason: '답을 기다리는 요청이 있어요' };
  const limits = detail?.changeLimits;
  if (pendingChangeStatus === undefined && !(limits && limits.changesUsed >= limits.changesMax)) return null;
  return limits ? { text: `${limits.changesMax}번 바꿈`, tone: 'quiet', reason: `일정을 ${limits.changesMax}번 다 바꿨어요` } : { text: '다 바꿈', tone: 'quiet', reason: '변경 횟수를 다 썼어요' };
}

/**
 * 돈 형편 알약. 연체가 모자람보다 먼저고 글은 서버 그대로. 모자람 글은 서버가 「28,000원 모자람」처럼 주기도 해 앱이 lacking 으로 「2만 8천원 모자람」을 만든다.
 * 서버 글이 없으면 모양에 맞는 글로 채운다
 */
function moneyPill({ statusLine, shortfall }: AssistantContract, list: Pick<InstallmentList, 'installments'> | undefined): PickPill {
  const lateDays = Number(/^연체 (\d+)일$/.exec(statusLine ?? '')?.[1] ?? 0) || (list ? overdueDaysOf(list.installments) : 0);
  if (lateDays > 0) return { text: `연체 ${lateDays}일`, tone: 'late', lateDays };
  if (shortfall) return { text: !statusLine || statusLine.endsWith('모자람') ? `${moneyTight(shortfall.lacking)} 모자람` : statusLine, tone: 'lack', lateDays };
  return { text: statusLine ?? '괜찮아요', tone: 'fine', lateDays };
}

/** 고르기 목록 줄. 고를 수 없는 까닭을 알면 알약도 그것을 말한다(서버가 「2만원 모자람」을 줘도, 피그마 b4) */
export function pickRow(contract: AssistantContract, list: Pick<InstallmentList, 'installments'> | undefined, detail: BlockSource): PickRow {
  const block = blockOf(contract, detail);
  const pill: PickPill = block ? { text: block.text, tone: block.tone, lateDays: 0 } : moneyPill(contract, list);
  const lackDate = pill.tone === 'lack' ? contract.shortfall?.date : undefined;
  const turn = list ? turnOf(list.installments, lackDate) : null;
  return {
    contractId: contract.contractId,
    name: contract.lenderName,
    due: turn ? `${shortDateWithDay(turn.dueDate)} ${moneyTight(turn.amount)}` : list && lackDate ? shortDateWithDay(lackDate) : null,
    pill,
    selectable: contract.selectable,
    reason: block?.reason ?? null,
  };
}

/** 고른 약속 가운데 카드로 보일 하나: 밀린 약속 > 모자란 약속 > 처음 고른 약속 */
export function focusContract(contracts: readonly AssistantContract[], picked: readonly number[], isLate: (contractId: number) => boolean): AssistantContract | null {
  const chosen = contracts.filter((item) => picked.includes(item.contractId));
  return chosen.find((item) => isLate(item.contractId)) ?? chosen.find((item) => item.shortfall) ?? chosen[0] ?? null;
}

export type Bubble = { lead: string; title: string };

/** b1 말풍선 작은 줄 「하린님, 안녕하세요」. 이름을 모르거나 빌려준 사람과 같으면(목업 로그인이 다른 사람일 때) 「안녕하세요」 */
export function helloLead(name: string | null | undefined, lenderNames: readonly string[]): string {
  const call = name && !lenderNames.includes(name) ? callName(name) : '';
  return call ? `${call}님, 안녕하세요` : '안녕하세요';
}

export type FocusView = {
  kind: 'late' | 'lack' | 'fine';
  bubble: Bubble;
  /** 살구 카드. 모자라지 않으면 null */
  card: { label: string; amount: string; unit: string; bars: BarView[] } | null;
  /** 낼 돈 타일. 회차를 못 읽었거나 모자라는 날의 회차를 못 찾았으면 null */
  tile: { title: string; sub: string; amount: string } | null;
  /** 타일 아래 파인 줄 「2/28에 있을 돈 | 7만 2천원」(balanceRow). 서버가 금액을 주지 않으면 null */
  balance: { label: string; amount: string } | null;
};

const lateDaysText = (days: number) => (days === 1 ? '하루' : `${days}일`);

function leftText(from: string, to: string): string {
  const days = daysBetween(from, to);
  return days > 0 ? `${days}일 남았어요` : '오늘이에요';
}

/**
 * 모자라는 날(shortfall.date)에 있을 돈. 서버의 balance 는 지금 잔액이 아니라 다음 달부터 들어올 돈(최근 3달 평균)을 더하고 앞 회차를 뺀 그날의 계산값이라,
 * 그날이 오늘보다 뒤면 「2/28에 있을 돈」, 오늘이거나 지났으면 「지금 있는 돈」이다(12-30 결정). 연체 카드도 낼 돈 타일의 날이 아니라 이 날로 정한다
 */
function balanceRow(shortfall: AssistantContract['shortfall'], today: string): FocusView['balance'] {
  if (shortfall?.balance == null) return null;
  const later = daysBetween(today, shortfall.date) > 0;
  return { label: later ? `${shortDate(shortfall.date)}에 있을 돈` : '지금 있는 돈', amount: moneyTight(shortfall.balance) };
}

export function focusView(contract: AssistantContract, items: readonly DueSource[] | undefined, today: string): FocusView {
  const { shortfall } = contract;
  const next = items ? turnOf(items, shortfall?.date) : null;
  const bars = items ? detailBars(items) : [];
  const balance = balanceRow(shortfall, today);
  if (next?.status === 'OVERDUE') {
    const day = shortDateWithDay(next.dueDate);
    const amount = moneyTight(next.amount);
    const name = installmentName(next.label);
    return {
      kind: 'late',
      bubble: { lead: `${name} ${amount}`, title: `갚을 날이\n${lateDaysText(next.overdueDays)} 지났어요` },
      card: { label: `${day}에 못 낸 돈`, amount, unit: '연체', bars },
      tile: { title: `${name}를 못 갚았어요`, sub: `${day}이 지났어요`, amount },
      balance,
    };
  }
  const tile = next
    ? { title: `${shortDateWithDay(next.dueDate)}에 낼 돈`, sub: `${installmentName(next.label)}, ${leftText(today, next.dueDate)}`, amount: moneyTight(next.amount) }
    : null;
  if (shortfall) {
    const day = shortDateWithDay(shortfall.date);
    const amount = moneyTight(shortfall.lacking);
    return {
      kind: 'lack',
      bubble: { lead: next ? `${day} ${installmentName(next.label)}` : day, title: `${amount}이\n모자라요` },
      card: { label: `${day}에 모자란 돈`, amount, unit: '모자람', bars },
      tile,
      balance,
    };
  }
  return {
    kind: 'fine',
    bubble: { lead: next ? `${shortDateWithDay(next.dueDate)} ${installmentName(next.label)}` : `${peerCall(contract.lenderName)} 약속`, title: '지금 일정으로\n갚을 수 있어요' },
    card: null,
    tile,
    balance,
  };
}

/** b2 말풍선 작은 줄 「다음 갚는 날 2/28(일)」. 회차를 못 읽었으면 화면 이름 */
export function nextPayLead(dates: readonly (string | undefined)[]): string {
  const first = dates.filter((date): date is string => Boolean(date)).sort()[0];
  return first ? `다음 갚는 날 ${shortDateWithDay(first)}` : '상환 일정 도우미';
}

export type RejectionView = { title: string; reason: string | null; note: string };

/**
 * 변경 이력(API-CTR-33)에서 b7 이 말하는 요청: 내가 도우미로 보낸 것 가운데 거절되거나 기한이 지나 끝난 것.
 * 그 뒤에 상대가 새로 보낸 요청이나 내가 직접 보낸 요청은 아니다. 거절 날짜와 끝난 날이 같은 것 가운데 마지막.
 * 서버가 answer 를 주면 결과까지 같아야 한다.
 * 맞는 것이 없으면 undefined 다(앞서 끝난 다른 요청의 이유와 기한을 지금 것으로 보이지 않게)
 */
export function endedRequest(history: Pick<ChangeHistory, 'groups'> | undefined, rejection: Pick<NonNullable<AssistantLatest['lastRejection']>, 'date' | 'answer'> | null | undefined): { request: ChangeRequest; reproposeUntil: string | null } | undefined {
  const mine = (history?.groups ?? []).flatMap((group) =>
    group.requests
      .filter((request) => request.requesterRole === 'BORROWER' && request.source === 'AI' && (request.status === 'REJECTED' || request.status === 'EXPIRED'))
      .map((request) => ({ request, reproposeUntil: group.reproposeUntil })),
  );
  return mine.filter(({ request }) => kstDateOf(Date.parse(request.answeredAt ?? request.expiresAt)) === rejection?.date && (!rejection.answer || request.status === rejection.answer)).at(-1);
}

/** 거절 이유 칩 글(피그마 7l 「날짜」, 나머지는 앱의 거절 이유 고르기와 같은 글). b7 과 7l 이 함께 쓴다 */
export const REJECT_REASON: Readonly<Record<ChangeRejectReason, string>> = { MORE_INSTALLMENTS: '회차가 늘어나요', DATE: '날짜', AMOUNT: '금액', OTHER: '기타' };

/** 거절인지. 서버 answer 가 먼저, 없으면(옛 서버) 변경 이력, 그것도 없으면 이유 글이 있을 때만 거절로 본다 */
function wasRejected({ answer, reason }: NonNullable<AssistantLatest['lastRejection']>, ended: Pick<ChangeRequest, 'status'> | undefined): boolean {
  if (answer) return answer === 'REJECTED';
  return ended ? ended.status === 'REJECTED' : Boolean(reason?.trim());
}

/**
 * b7 거절 칸. ended 는 변경 이력에서 찾은 그 요청(endedRequest). 거절이 아니라 기한 지남(EXPIRED)이면 끝난 이유(endReason)마다 글이 다르고 다시 요청 기한 줄이 없다.
 * 거절인지 기한 지남인지 모르면 상대 탓으로 말하지 않는다. 이유 글이 없으면 이력의 글, 그것도 없으면 고른 칩의 글
 */
export function rejectionView(
  rejection: NonNullable<AssistantLatest['lastRejection']>,
  lenderName: string | undefined,
  ended: Pick<ChangeRequest, 'status' | 'endReason' | 'rejectReasonCode' | 'rejectMessage'> | undefined,
  reproposeUntil: string | null,
): RejectionView {
  const day = shortDateWithDay(rejection.date);
  const who = `${day} ${peerCall(lenderName)}이`;
  const kept = '원래 약속은 그대로예요';
  if (!wasRejected(rejection, ended)) {
    const endReason = ended?.endReason;
    if (endReason === 'ANSWER_EXPIRED') return { title: `${who}\n24시간 안에 답하지 않았어요`, reason: null, note: kept };
    if (endReason === 'SIGN_EXPIRED') return { title: `${day} 서명할 시간이 지났어요`, reason: null, note: `${kept}\n변경 횟수도 돌아왔어요` };
    if (endReason === 'SCHEDULE_CHANGED') return { title: '그사이 남은 돈이 바뀌었어요', reason: null, note: kept };
    return { title: '요청 기한이 지났어요', reason: null, note: kept };
  }
  const chip = ended?.rejectReasonCode ? REJECT_REASON[ended.rejectReasonCode] : null;
  return {
    title: `${who} 거절했어요`,
    reason: rejection.reason?.trim() || ended?.rejectMessage?.trim() || chip,
    note: reproposeUntil ? `${kept}\n다시 요청은 ${shortDateWithDay(reproposeUntil)}까지 보낼 수 있어요` : kept,
  };
}

// ─── 살펴보는 중(s2) ───────────────────────────────────

export type StepView = { title: string; sub: string | null; state: 'done' | 'current' | 'todo' };

const STEP_NAMES = ['약속 읽기', '남은 회차와 변경 요청 횟수 보기', '최근 3달 들어온 돈 보기', '일정 다시 계산', '요청안 정리'];

/** 만들고 있는 약속 하나(이름, 회차, 모자라는 날, 남은 횟수). 못 읽은 값은 undefined. 회차는 고르기 카드와 같은 것을 말한다(turnOf) */
export type RunContract = { name: string; items?: readonly DueSource[]; lackDate?: string; limits?: ChangeLimits | null };

/**
 * 단계 다섯. 이름은 피그마 글을 순서로 쓰고(명세 이름에는 가운데 점이 있음), 개수가 다르면 서버 이름에서 가운데 점만 쉼표로 바꾼다.
 * 지금 하는 일은 아직 안 끝난 첫 단계 하나. 둘째 줄은 그 단계에 들어간 뒤에만 보인다(뒤 단계에는 없음)
 */
export function stepViews(steps: readonly { name: string; done: boolean }[], contracts: readonly RunContract[]): StepView[] {
  const current = steps.findIndex((step) => !step.done);
  const same = steps.length === STEP_NAMES.length;
  const subs = same ? stepSubs(contracts) : [];
  return steps.map((step, index) => ({
    title: same ? STEP_NAMES[index] : step.name.replace(/\s*[·ㆍ・]\s*/g, ', '),
    sub: step.done || index === current ? (subs[index] ?? null) : null,
    state: step.done ? 'done' : index === current ? 'current' : 'todo',
  }));
}

function stepSubs(contracts: readonly RunContract[]): (string | null)[] {
  if (contracts.length === 0) return [null, null, '날짜와 금액만 읽어요'];
  const names = contracts.map((item) => peerCall(item.name)).join(', ');
  const only = contracts.length === 1 ? contracts[0] : null;
  const next = only?.items ? turnOf(only.items, only.lackDate) : null;
  const left = only?.items ? visibleInstallments(only.items).filter((item) => item.status !== 'PAID').length : null;
  const changes = only?.limits ? changesLeftText(only.limits) : null;
  const second = [left === null ? null : `남은 회차 ${left}개`, changes].filter(Boolean).join(', ');
  return [next ? `${names} 약속, ${dueText(next)}` : `${names} 약속`, second || null, '날짜와 금액만 읽어요'];
}

/** 만드는 중 말풍선 작은 줄 「도윤님 2회차」, 여러 약속이면 「도윤님, 유나님 약속」 */
export function runLead(contracts: readonly RunContract[]): string {
  if (contracts.length === 0) return '상환 일정 도우미';
  const names = contracts.map((item) => peerCall(item.name)).join(', ');
  const next = contracts.length === 1 && contracts[0].items ? turnOf(contracts[0].items, contracts[0].lackDate) : null;
  return next ? `${names} ${installmentName(next.label)}` : `${names} 약속`;
}

// ─── 질문(s3, b12) ─────────────────────────────────────

/** 큰 글을 두 줄로: 긴 줄이 가장 짧아지는 빈칸에서 나눈다(같으면 앞쪽). 짧으면 한 줄 */
export function twoLines(text: string): string {
  const flat = text.trim().replace(/\s+/g, ' ');
  if (flat.length <= 9 || !flat.includes(' ')) return flat;
  let best = -1;
  let longest = Infinity;
  for (let at = flat.indexOf(' '); at !== -1; at = flat.indexOf(' ', at + 1)) {
    const wide = Math.max(at, flat.length - at - 1);
    if (wide < longest) {
      best = at;
      longest = wide;
    }
  }
  return `${flat.slice(0, best)}\n${flat.slice(best + 1)}`;
}

export type IncomeView = { title: string | null; dates: string };

/** 「최근 3달 들어온 돈」 칸. 금액은 보이지 않고 날짜만(피그마 s3). 들어온 돈이 없으면 null */
export function incomeView(question: Pick<AssistantQuestion, 'recentIncome' | 'incomeNote'>): IncomeView | null {
  const dates = [...new Set(question.recentIncome.map((item) => item.date))].sort().map(shortDate).filter(Boolean);
  if (dates.length === 0) return null;
  return { title: question.incomeNote?.trim() || null, dates: `${dates.join(', ')}에 들어왔어요` };
}

/** 앞 질문에 한 답을 문장으로: 「3/5 월급」 → 「3/5에 월급이 들어와요」. 다른 답은 쓴 그대로 */
export function answerSentence(value: string): string {
  const match = /^(\d{1,2}\/\d{1,2}) 월급$/.exec(value.trim());
  return match ? `${match[1]}에 월급이 들어와요` : value.trim();
}

/** 질문 화면의 글. sharing 이면 다른 약속도 같이 바꿀지 묻는 모양(b12: 다른 약속 줄이 있고 들어온 돈 칸과 「이 답 기억하기」가 없음) */
export type QuestionView = { lead: string; sharing: boolean; answer: string | null; income: IncomeView | null };

/** 무엇을 묻는지는 서버 topic 으로 본다. 없으면(옛 서버) 앞 답이 있을 때 둘째 질문으로 본다. 「첫 번째 답」과 「하나 더」는 앞 답을 알 때만 */
export function questionView(question: AssistantQuestion): QuestionView {
  const previous = question.previousAnswer?.trim() || null;
  const sharing = question.topic ? question.topic === 'SHARE_DELAY' : previous !== null;
  return { lead: previous ? '하나 더 물어볼게요' : '하나만 물어볼게요', sharing, answer: previous && answerSentence(previous), income: sharing ? null : incomeView(question) };
}

/**
 * 「다른 약속도 같이 바꿀까요?」가 말하는 약속. 서버는 번호를 주지 않는다(src/api/MISSING.md).
 * SHARE_DELAY 는 고르지 않은 약속을 묻는 것이라, 그런 약속이 하나일 때만 안다(둘 이상이면 다른 사람 이름을 댈 수 있어 undefined)
 */
export function otherContractId(topic: AssistantQuestion['topic'], picked: readonly number[], contracts: readonly Pick<AssistantContract, 'contractId'>[]): number | undefined {
  const others = contracts.map((item) => item.contractId).filter((id) => !picked.includes(id));
  if (topic === 'SHARE_DELAY' && others.length > 0) return others.length === 1 ? others[0] : undefined;
  return picked[1] ?? others[0];
}

/** 둘째 질문 아래 줄 「유나님 약속도 3/9(화)에 4만원 갚을 날이에요」. 회차를 못 읽었으면 null */
export function otherContractNote(name: string, items: readonly DueSource[] | undefined): string | null {
  const next = items ? dueItem(items) : null;
  return next ? `${peerCall(name)} 약속도 ${shortDateWithDay(next.dueDate)}에 ${moneyTight(next.amount)} 갚을 날이에요` : null;
}

// ─── 요청안(s4, b5, b6, b11)과 보낸 요청(s5, b8) ────────

export type SentItem = Pick<AssistantDraftItem, 'before' | 'after' | 'message'>;

/**
 * 실제로 보낸 일정과 말(약속 상세의 pendingChange 나 보내기 응답).
 * 「다른 안」이나 고쳐 쓴 말을 보냈으면 초안과 다르므로, 보낸 것을 모르면 초안으로 채우지 않고 null 이다(화면은 불러오는 중으로)
 */
export function sentItem(change: ChangeRequest | null | undefined): SentItem | null {
  if (change?.requesterRole !== 'BORROWER') return null;
  return { before: change.before, after: change.after, message: change.message ?? '' };
}

/** 안 하나를 가리키는 글: 요청안 번호와 약속마다 새 일정. 서버가 막은 안(SCHEDULE_INVALID)을 기억하는 데 쓴다(「다른 안」에는 번호가 없음) */
export function optionKey(draftId: string, items: readonly Pick<AssistantDraftItem, 'contractId' | 'after'>[]): string {
  return [draftId, ...items.map((item) => `${item.contractId}:${item.after.map((row) => `${row.label},${row.dueDate},${row.amount}`).join(';')}`)].join('|');
}

export type ScheduleRow = {
  key: string;
  name: string;
  date: string;
  amount: string;
  /** 이번 차례(바꾼 뒤 처음 낼 회차)면 노란 고리 */
  current: boolean;
  badge: '이번 차례' | '새 회차' | '그대로';
  changed: boolean;
};

export const sameItem = (a: ScheduleItem, b: ScheduleItem) => a.label === b.label && a.dueDate === b.dueDate && a.amount === b.amount;

/** 바꾼 뒤 회차 줄. 원래 일정에 똑같은 줄이 있으면 그대로 */
export function scheduleRows(before: readonly ScheduleItem[], after: readonly ScheduleItem[]): ScheduleRow[] {
  return after.map((item, index) => {
    const changed = !before.some((old) => sameItem(old, item));
    return {
      key: `${item.label}-${item.dueDate}`,
      name: installmentName(item.label),
      date: shortDateWithDay(item.dueDate),
      amount: moneyTight(item.amount),
      current: index === 0,
      badge: index === 0 ? '이번 차례' : changed ? '새 회차' : '그대로',
      changed,
    };
  });
}

/** 바뀐 줄만(보낸 요청). 견줄 원래 일정이 없으면 모두 */
export function changedRows(before: readonly ScheduleItem[], after: readonly ScheduleItem[]): ScheduleRow[] {
  const rows = scheduleRows(before, after);
  const changed = rows.filter((row) => row.changed);
  return before.length > 0 && changed.length > 0 ? changed : rows;
}

/** 파인 줄 「지금 | 2회차 2/28(일) 10만원」. 원래 일정에서 바뀌는 첫 회차 */
export function beforeLine(before: readonly ScheduleItem[], after: readonly ScheduleItem[]): string | null {
  const item = before.find((old) => !after.some((next) => sameItem(old, next))) ?? before[0];
  return item ? dueText(item) : null;
}

/** 회차가 늘면 나누기, 아니면 날짜 미루기(약속마다의 종류가 명세에 없어 회차 수로 본다) */
export const changeTypeOf = (item: Pick<AssistantDraftItem, 'before' | 'after'>): ChangeType => (item.after.length > item.before.length ? 'SPLIT' : 'POSTPONE');

export type DraftCard = { total: string; name: string; remaining: string; bars: BarView[]; note: string };

/** 요청안 살구 카드. 총 갚을 돈과 남은 돈은 회차 목록(API-TR-03) 서버 값, 막대는 낸 회차 + 바꾼 뒤 일정 */
export function draftCard(name: string, list: InstallmentList, after: readonly ScheduleItem[]): DraftCard {
  const paid = visibleInstallments(list.installments).filter((item) => item.status === 'PAID');
  const cells = [...paid.map((item) => ({ installmentId: item.installmentId, dueDate: item.dueDate, paid: true })), ...after.map((item, index) => ({ installmentId: -1 - index, dueDate: item.dueDate, paid: false }))];
  const paidNames = paid.map((item) => installmentName(item.label)).join(', ');
  return {
    total: `총 갚을 돈 ${moneyTight(list.principal)}`,
    name,
    remaining: moneyTight(list.remaining),
    bars: barViewsOf(cells, (cell) => (cell.paid ? 'paid' : cell.installmentId === -1 ? 'current' : 'future')),
    note: paidNames ? `바꾼 뒤 일정이에요. ${paidNames}는 냈어요` : '바꾼 뒤 일정이에요',
  };
}

const COUNT_WORDS = ['', '한', '두', '세', '네'];
export const countWord = (count: number) => COUNT_WORDS[count] ?? String(count);

/** 「두 분」, 「세 분」 */
export const peopleWord = (count: number) => `${countWord(count)}${count > 4 ? '' : ' '}분`;
/** 「두 약속」 */
export const contractsWord = (count: number) => (count > 4 ? `약속 ${count}개` : `${countWord(count)} 약속`);

/** unknown 은 됐다고도 안 됐다고도 할 수 없음(낼 수 있는지만). 보내기를 막지 않는다 */
export type CheckState = 'ok' | 'bad' | 'unknown';
export type CheckRow = { key: 'total' | 'last' | 'payable'; state: CheckState; text: string };
/** 확인 줄 앞에 읽어 주는 말 */
export const CHECK_WORD: Readonly<Record<CheckState, string>> = { ok: '확인됨', bad: '확인 안 됨', unknown: '확인하지 못함' };

/** 한 분에게만 보낸(묶음 번호가 없는) 열린 도우미 요청이 있는 약속. 없으면 undefined */
export function sentAlone(draft: Pick<AssistantDraft, 'items' | 'options'>, changeOf: (contractId: number) => ChangeRequest | null | undefined): AssistantDraftItem | undefined {
  return draftItems(draft).find((item) => {
    const change = changeOf(item.contractId);
    return change != null && fromHelper(change) && (change.batchId ?? null) === null;
  });
}

/**
 * 보낸 요청안에서 실제로 보낸 약속만. 「다른 안」은 요청안과 약속 수가 다를 수 있어, 보내지 않은 약속은 빼고 「다른 안」에만 있던 약속은 더한다.
 * 묶음 상태를 읽었으면 거기 있는 약속, 묶음 번호 없이 보낸 내 요청이 있으면 그 하나, 아직 모르면 요청안 그대로
 */
export function onlySent(draft: Pick<AssistantDraft, 'items' | 'options'>, changeOf: (contractId: number) => ChangeRequest | null | undefined, batch: Pick<ChangeBatch, 'items'> | undefined): AssistantDraftItem[] {
  const all = draftItems(draft);
  if (batch) return all.filter((item) => batch.items.some((one) => one.contractId === item.contractId));
  const alone = sentAlone(draft, changeOf);
  return alone ? [alone] : [...draft.items];
}

/** 바꾸기 전 회차의 합 = 요청안을 만들 때의 남은 돈 */
export const totalBefore = (item: Pick<AssistantDraftItem, 'before'> | undefined): number => item?.before.reduce((sum, row) => sum + row.amount, 0) ?? 0;

const lastDate = (items: readonly ScheduleItem[]) => items.reduce((last, item) => (item.dueDate > last ? item.dueDate : last), '');

/**
 * 지난 3달(이번 달은 뺌) 들어온 돈을 못 찾아 서버가 낼 수 있는지 확인하지 못함(ai-service simulate.py INCOME_UNKNOWN). 이때도 checks.payable 은 true 로 온다.
 * 들어올 돈을 모르는 것이라 실행의 모든 안에 해당한다(서버는 아직 「다른 안」을 주지 않아 안마다 가를 값도 없다)
 */
export const isIncomeUnknown = (warnings: readonly AssistantWarning[] | undefined): boolean => hasCode(warnings, 'INCOME_UNKNOWN');

const hasCode = (warnings: readonly AssistantWarning[] | undefined, code: string) => warnings?.some((item) => typeof item !== 'string' && item.code === code) ?? false;

/** 보내기 전 확인 세 줄. 되고 안 되고는 서버 checks 그대로, 글만 만든다. incomeUnknown 이면 낼 수 있다고 말하지 않는다(안 된다는 false 가 먼저) */
export function checkRows({ items, checks }: Pick<AssistantDraftOption, 'items' | 'checks'>, incomeUnknown: boolean): CheckRow[] {
  const total = totalBefore(items[0]);
  const dates = items.map((item) => shortDate(lastDate(checks.lastDateSame ? item.before : item.after))).join(', ');
  return [
    {
      key: 'total',
      state: checks.totalSame ? 'ok' : 'bad',
      text: checks.totalSame ? `남은 돈 ${moneyTight(total)} 그대로` : '남은 돈과 합계가 달라요',
    },
    { key: 'last', state: checks.lastDateSame ? 'ok' : 'bad', text: checks.lastDateSame ? `마지막 갚는 날 ${dates} 그대로` : `마지막 갚는 날이 ${dates}로 바뀌어요` },
    payableRow(checks, incomeUnknown),
  ];
}

function payableRow({ payable, payableReason }: AssistantDraftOption['checks'], incomeUnknown: boolean): CheckRow {
  if (!payable) return { key: 'payable', state: 'bad', text: payableReason?.trim() || '갚는 날 있는 돈으로 낼 수 없어요' };
  return incomeUnknown ? { key: 'payable', state: 'unknown', text: '갚는 날 낼 수 있는지 확인하지 못했어요' } : { key: 'payable', state: 'ok', text: '갚는 날마다 있는 돈으로 낼 수 있어요' };
}

/** 보낼 수 없는 이유(b6). 안 되는 것이 없으면 null(확인하지 못한 것은 막지 않는다) */
export function blockedReason(draft: Pick<AssistantDraftOption, 'items' | 'checks'>): string | null {
  return checkRows(draft, false).find((row) => row.state === 'bad')?.text ?? null;
}

/** 그 약속의 남은 변경 횟수(약속 상세 changeLimits). 도우미의 changeRequestsLeft 는 요청 횟수라 여기에 쓰지 않는다 */
export const changesLeft = ({ changesMax, changesUsed }: Pick<ChangeLimits, 'changesMax' | 'changesUsed'>): number => Math.max(0, changesMax - changesUsed);
/** 남은 횟수 「변경 3번 남음」(s2 단계, s4 파인 줄, 7j 약속 카드) */
export const changesLeftText = (limits: Pick<ChangeLimits, 'changesMax' | 'changesUsed'>): string => `변경 ${changesLeft(limits)}번 남음`;

/** 지금 보이는 안: 0 은 요청안, 1부터 「다른 안」. 끝까지 보면 처음 안으로 */
export function draftOptionAt(draft: AssistantDraftOption & { options: AssistantDraftOption[] }, index: number): AssistantDraftOption {
  return index === 0 ? draft : (draft.options[index - 1] ?? draft);
}

export const nextOptionIndex = (optionCount: number, index: number): number => (index >= optionCount ? 0 : index + 1);

/** 요청안 말풍선: 보낼 수 없음(b6) > 거절 뒤 다시 짠 안(b11) > 그냥(s4) */
export function draftBubble(name: string, blocked: boolean, afterReject: boolean): Bubble {
  const call = peerCall(name);
  if (blocked) return { lead: `${call}께 보낼 요청안`, title: '이대로는\n보낼 수 없어요' };
  if (afterReject) return { lead: `${call} 이유를 넣었어요`, title: '다시 짠\n요청안이에요' };
  return { lead: `${call}께 보낼 요청안`, title: '요청안을\n만들었어요' };
}

export type NoticeView = { title: string; lines: string[] };

/** 들어줄 수 없는 부탁(REVISE_DECLINED) 안내. 피그마에 없는 글(src/api/MISSING.md) */
const DECLINED: NoticeView = { title: '그 부탁대로는 바꿀 수 없어요', lines: ['전에 짠 요청안을 그대로 보여 드려요'] };
/** 낼 수 있는지 확인하지 못함(isIncomeUnknown) 안내. 피그마에 없는 글(src/api/MISSING.md) */
const INCOME_UNKNOWN: NoticeView = { title: '낼 수 있는지 확인하지 못했어요', lines: ['지난 3달 들어온 돈을 찾지 못했어요', '갚는 날에 낼 돈이 있을지 보고 보내 주세요'] };

/**
 * 요청안 위 노란 안내: 다시 부탁한 말을 들어줄 수 없음, 못 불러온 약속(b5), 낼 수 있는지 확인하지 못함. 같이 오면 이 순서로 첫째가 제목이고 나머지는 줄로 잇는다.
 * 뜻을 모르는 다른 code 는 말하지 않는다. payable 은 지금 보이는 안의 서버 확인: 낼 수 없다고 한 안에 「확인하지 못했어요」라 하지 않는다
 */
export function warningView(warnings: readonly AssistantWarning[] | undefined, contracts: readonly AssistantContract[], draftNames: readonly string[], payable: boolean): NoticeView | null {
  const notices = [hasCode(warnings, 'REVISE_DECLINED') ? DECLINED : null, unreadView(warnings ?? [], contracts, draftNames), payable && isIncomeUnknown(warnings) ? INCOME_UNKNOWN : null].filter((one) => one !== null);
  const [first, ...rest] = notices;
  return first ? { title: first.title, lines: [...first.lines, ...rest.flatMap((one) => [one.title, ...one.lines])] } : null;
}

/** 못 불러온 약속. 이름을 하나도 모르면 「일부 약속은 불러오지 못했어요」 */
function unreadView(warnings: readonly AssistantWarning[], contracts: readonly AssistantContract[], draftNames: readonly string[]): NoticeView | null {
  const unread = warnings.filter((item) => typeof item === 'string' || item.code === undefined || item.contractId !== undefined);
  if (unread.length === 0) return null;
  const names = unread.map((item) => (typeof item === 'string' ? item : item.lenderName || contracts.find((one) => one.contractId === item.contractId)?.lenderName || '').trim());
  // 문자열이 이름이 아니라 문장일 수 있어(모양 미정) 빈칸이 있으면 이름으로 쓰지 않는다
  const known = names.every((name) => name !== '' && !/\s/.test(name));
  const who = known ? `${[...new Set(names)].map((name) => peerCall(name)).join(', ')} 약속은` : '일부 약속은';
  return {
    title: `${who} 불러오지 못했어요`,
    lines: [`그래서 ${draftNames.map((name) => peerCall(name)).join(', ')} 약속만 바꾸는 안이에요`, '못 불러온 약속 때문에 돈이 모자랄 수 있어요'],
  };
}

/** b11 거절 줄. 요청안에 거절된 약속이 들어 있고 상대가 쓴 이유가 있을 때만. 기한이 지나 끝난 것은 거절이라 하지 않는다 */
export function rejectedLine(latest: Pick<AssistantLatest, 'lastRejection' | 'contracts'>, items: readonly AssistantDraftItem[]): { title: string; note: string } | null {
  const rejection = latest.lastRejection;
  if (!rejection || rejection.answer === 'EXPIRED' || !items.some((item) => item.contractId === rejection.contractId)) return null;
  const call = peerCall(latest.contracts.find((item) => item.contractId === rejection.contractId)?.lenderName);
  const reason = rejection.reason?.trim();
  return reason ? { title: `${call}이 거절했어요: 「${reason}」`, note: '이 이유를 넣어 다시 짰어요' } : null;
}

/** 남은 시간 「23시간」, 한 시간 아래는 「40분」. 분 아래는 버린다. 지났거나 모르면 null */
export function hoursLeft(deadline: string | null | undefined, now: number): string | null {
  const end = parseDeadline(deadline);
  if (end === null || end <= now) return null;
  const minutes = Math.floor((end - now) / 60_000);
  if (minutes < 1) return '1분';
  return minutes >= 60 ? `${Math.floor(minutes / 60)}시간` : `${minutes}분`;
}

// ─── 보내기 ────────────────────────────────────────────

/** 보낼 값: 약속마다 새 일정은 안 끝난 회차 전부(after 그대로, 앱이 고치지 않는다) */
export function sendItems(draftId: string, items: readonly AssistantDraftItem[]): (CreateChangeRequest & { contractId: number; assistantDraftId: string })[] {
  return items.map((item) => ({ contractId: item.contractId, type: changeTypeOf(item), newSchedule: item.after, message: item.message, source: 'AI', assistantDraftId: draftId }));
}

/** 보낸 안 하나: 요청안 번호와 그때 보이던 안의 약속들(「다른 안」이면 그 안) */
export type SendTry = { draftId: string; items: readonly AssistantDraftItem[] };

/** 날짜와 금액이 모두 같은 일정. 서버가 순서나 회차 이름, 날짜 뒤 시각을 다르게 적어도 같게 본다 */
function sameSchedule(a: readonly ScheduleItem[], b: readonly ScheduleItem[]): boolean {
  const keyOf = (items: readonly ScheduleItem[]) => items.map((item) => `${item.dueDate.slice(0, 10)} ${item.amount}`).sort().join('|');
  return keyOf(a) === keyOf(b);
}

/**
 * 결과를 모른 뒤 다시 읽은 값으로 보냈는지 본다. changes 는 items 순서대로 그 약속의 열린 요청.
 * sent 이 안이 갔음: 요청안이 SENT 거나, 약속마다 내가 도우미로 보낸 같은 일정의 요청이 열려 있음(여러 장이면 모두 같은 묶음)
 * other 다른 요청이 열려 있음(다른 기기에서 보냈거나 상대가 보냄). 이 안은 갈 수 없다
 * part 여러 장 가운데 일부만 보임(읽는 사이 들어온 것일 수 있어 아직 모름)
 * not 열린 요청 없음
 */
export function sendResult({ draftId, items }: SendTry, latest: AssistantLatest | null | undefined, changes: readonly (ChangeRequest | null | undefined)[]): 'sent' | 'other' | 'part' | 'not' {
  if (latest?.draft?.draftId === draftId && latest.draft.status !== 'READY' && latest.draft.status !== 'DISCARDED') return 'sent';
  const open = changes.filter((change) => change != null);
  if (open.length === 0) return 'not';
  const batchId = open[0].batchId ?? null;
  const mine = items.every((item, index) => {
    const change = changes[index];
    return !change || (fromHelper(change) && (change.batchId ?? null) === batchId && sameSchedule(change.after, item.after));
  });
  if (!mine || (batchId !== null) !== items.length > 1) return 'other';
  return open.length === items.length ? 'sent' : 'part';
}

/**
 * 서버의 요청안은 아직 보내기 전(READY)인데 약속 상세에는 이 안(「다른 안」도)이 그대로 열려 있음. 보냄 소식은 요청이 만들어진 뒤 조금 늦게 요청안에 닿는다.
 * changeOf 는 약속 상세의 열린 요청. 아직 못 읽었으면 undefined
 */
export function sentOpen({ draftId, items, options }: Pick<AssistantDraft, 'draftId' | 'items' | 'options'>, changeOf: (contractId: number) => ChangeRequest | null | undefined): boolean {
  return [{ items }, ...options].some((option) => sendResult({ draftId, items: option.items }, null, option.items.map((item) => changeOf(item.contractId))) === 'sent');
}

/** 보낸 것을 아는 요청안(sentId)은 서버가 아직 READY 라 해도 보냄으로 본다. 다른 요청안이거나 서버가 SENT 나 그 뒤 상태를 주면 서버 값 그대로 */
export function withSent<T extends AssistantLatest | undefined>(latest: T, sentId: string | null): T {
  if (!latest?.draft || latest.draft.status !== 'READY' || latest.draft.draftId !== sentId) return latest;
  return { ...latest, draft: { ...latest.draft, status: 'SENT' } };
}

/** 변경 이력(API-CTR-33)에서 그 번호의 요청이 어떻게 됐는지. 아직 못 읽었거나 이력에 없으면 undefined */
export function requestStatus(history: Pick<ChangeHistory, 'groups'> | undefined, changeId: number): ChangeRequest['status'] | undefined {
  return history?.groups.flatMap((group) => group.requests).find((request) => request.changeId === changeId)?.status;
}

/** 거두려는 사이 끝난 요청: answered 상대가 답함(a5), quiet 기한이 지났거나 다르게 끝남(다시 읽으면 b7 이 말해 준다) */
export function endedBy(status: ChangeRequest['status'] | undefined): 'answered' | 'quiet' {
  return status === 'ACCEPTED' || status === 'APPLIED' || status === 'REJECTED' ? 'answered' : 'quiet';
}

// ─── 오류 → 알림창 ─────────────────────────────────────

/** a11-send 는 보내기의 결과를 모를 때의 a11(이미 갔을 수 있어 글이 다르다) */
export type HelperDialog = 'a1' | 'a2' | 'a3' | 'a4' | 'a5' | 'a6' | 'a7' | 'a8' | 'a9' | 'a10' | 'a11' | 'a11-send' | 'a12';
export type HelperAction = 'start' | 'answer' | 'send' | 'cancel' | 'stop' | 'discard' | 'revise' | 'sign';

/** reload 조용히 다시 읽기(toast 가 있으면 한 줄 안내), invalid 이 안은 보낼 수 없음(b6 모양), none 앱 공통 처리(401) */
export type HelperOutcome =
  | { kind: 'dialog'; dialog: HelperDialog; contractId: number | null }
  | { kind: 'reload'; toast: string | null }
  | { kind: 'invalid' }
  | { kind: 'none' };

/** a9(남은 돈 바뀜)는 여기에 없다: 보내기 오류는 SCHEDULE_INVALID 하나라 앱이 회차를 다시 읽어 가려낸다(useHelperActions) */
const DIALOG_OF: Readonly<Record<string, HelperDialog>> = {
  RUN_IN_PROGRESS: 'a3',
  CHANGE_LIMIT_EXCEEDED: 'a6',
  SPLIT_LIMIT_EXCEEDED: 'a6',
  CHANGE_ALREADY_OPEN: 'a7',
  REPAYMENT_IN_PROGRESS: 'a8',
  SAME_AS_REJECTED: 'a10',
  REQUEST_LIMIT_EXCEEDED: 'a12',
};

/** ASSISTANT_DISABLED, RUN_NOT_WAITING_ANSWER 는 옛 이름이다. 명세 v0.6.86 부터 CONSENT_REQUIRED, INVALID_STATE 로 온다 */
const RELOAD_CODES: ReadonlySet<string> = new Set([
  'ASSISTANT_DISABLED',
  'CONSENT_REQUIRED',
  'IDEMPOTENCY_KEY_REUSED',
  'REQUEST_IN_PROGRESS',
  'RUN_NOT_WAITING_ANSWER',
  'RUN_NOT_FOUND',
  'DRAFT_NOT_FOUND',
  'CHANGE_NOT_FOUND',
  'BATCH_NOT_FOUND',
]);

/** 서버가 처리했는지 알 수 없는 실패: 연결 끊김과 시간 초과(status 0), 너무 많은 요청, 서버 오류 */
export function isUnknownResult(error: Pick<ApiError, 'status'>): boolean {
  return error.status === 0 || error.status === 429 || error.status >= 500;
}

/** 서버가 오류에 짚어 준 막힌 약속(details.contractId). 없으면 null */
export function blockedContractId(error: Pick<ApiError, 'details'>): number | null {
  const id = (error.details as { contractId?: unknown } | undefined)?.contractId;
  return typeof id === 'number' ? id : null;
}

export function helperOutcome(error: ApiError, action: HelperAction): HelperOutcome {
  if (error.status === 401) return { kind: 'none' };
  const contractId = blockedContractId(error);
  if (action === 'cancel' && error.code === 'INVALID_STATE') return { kind: 'dialog', dialog: 'a5', contractId };
  const dialog = DIALOG_OF[error.code];
  if (dialog) return { kind: 'dialog', dialog, contractId };
  if (error.code === 'SCHEDULE_INVALID') return { kind: 'invalid' };
  if (error.code === 'CONTRACT_NOT_SELECTABLE') return { kind: 'reload', toast: '지금은 고를 수 없는 약속이에요' };
  // 이미 끝난 약속, 실행, 요청안. 연결 문제가 아니므로 다시 읽어 화면을 고른다. 그만두기와 버리기는 하려던 대로 된 것이라 말없이.
  // 답하기는 이미 답한 질문이라(옛 RUN_NOT_WAITING_ANSWER 와 같이) 말없이
  if (error.code === 'INVALID_STATE') return { kind: 'reload', toast: action === 'stop' || action === 'discard' || action === 'answer' ? null : '그사이 내용이 바뀌었어요' };
  if (RELOAD_CODES.has(error.code)) return { kind: 'reload', toast: null };
  return { kind: 'dialog', dialog: 'a11', contractId };
}
