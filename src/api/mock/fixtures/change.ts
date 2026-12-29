// 변경 요청(change) 목업: 보내기, 거두기, 이력, 묶음(API-CTR-29, 30, 33, 34, 35, 37). 주인 진성민, F5d 도우미가 쓰는 만큼 탁유진이 먼저 만듦(15번)
// 이번 세션에 보낸 요청만 기억하고, 약속 상세(API-CTR-02)와 문서 목록(API-DOC-02)에 얹는다(withMockChanges, withMockChangeDocuments).
// 보낸 요청이 없는 약속은 아무것도 바꾸지 않는다. 기본 이야기의 변경 요청 스위치(changePending)는 fixtures/contract.ts 그대로다.
// 서버 검사 순서(명세 CTR-29 오류): 역할 → 열린 요청 → 갚기 확인 중 → 변경, 나누기, 요청 횟수 → 새 일정(합계, 날짜) → 거절된 것과 같은 안.
// 시각은 약속 이야기의 시각(now)을 받아 쓴다. 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { apiError } from '../../client.ts';
import { DAILY_LIMIT_WON } from '../../../domain/schedule.ts';
import type {
  ChangeBatch,
  ChangeEndReason,
  ChangeGroup,
  ChangeHistory,
  ChangeLimits,
  ChangeRejectReason,
  ChangeRequest,
  ContractDetail,
  CreateChangeRequest,
  DocumentItem,
  DocumentList,
  DocumentSignature,
  InstallmentList,
  PartyRole,
  ScheduleItem,
} from '../../../types/index.ts';

const DAY_MS = 86_400_000;
/** 변경 하나 안에서 보낼 수 있는 요청 수 */
const REQUESTS_MAX = 3;

type Batch = { contractIds: number[]; changeIds: number[]; endedAt: string | null; endReason: ChangeBatch['endReason'] };

const changeMock = {
  seq: 0,
  batchSeq: 0,
  /** 약속마다 보낸 요청(보낸 순서) */
  changes: new Map<number, ChangeRequest[]>(),
  /** 새 일정이 된(APPLIED) 앞 변경들의 요청(끝난 순서). 그 뒤 새 요청이 거절되거나 거둬져도 일정, 차용증, 쓴 횟수에 남는다 */
  applied: new Map<number, ChangeRequest[][]>(),
  batches: new Map<number, Batch>(),
  /** 약속마다 다시 요청할 수 있는 마지막 날 */
  repropose: new Map<number, string | null>(),
  /** 다시 제안 기한이 지나 끝난 변경의 약속(목업 상황). 새로 보내면 새 변경이다 */
  ended: new Set<number>(),
  /** 그 뒤에 있었던 다른 변경(목업 상황, 이력에만 보인다) */
  later: new Map<number, ChangeGroup>(),
  /** 목업 상황이 정한 남은 횟수(3번 다 씀 등) */
  limits: new Map<number, Partial<ChangeLimits>>(),
  /** 수락했지만 아직 상대가 새 차용증에 서명하지 않은 약속(목업 상황) */
  unsigned: new Set<number>(),
  /** 새 일정은 적용됐는데 새 차용증 PDF 를 아직 만드는 약속(목업 상황) */
  making: new Set<number>(),
  /** 내가 새 차용증에 서명한 것: 받은 요청(7m)을 수락한 뒤, 또는 보낸 묶음에 상대가 모두 서명한 뒤(27번) */
  mySignatures: new Map<number, DocumentSignature>(),
};

/** 처음으로(목업 상황을 바꿀 때, 테스트) */
export function resetChangeMock(): void {
  changeMock.seq = 0;
  changeMock.batchSeq = 0;
  changeMock.changes.clear();
  changeMock.applied.clear();
  changeMock.batches.clear();
  changeMock.repropose.clear();
  changeMock.ended.clear();
  changeMock.later.clear();
  changeMock.limits.clear();
  changeMock.unsigned.clear();
  changeMock.making.clear();
  changeMock.mySignatures.clear();
}

/** 상대가 보낸 요청 하나를 그대로 둔다(7m 목업 상황, fixtures/bundleReceived.ts). 그 약속의 앞 요청과 내 서명은 지운다 */
export function putMockChange(contractId: number, change: ChangeRequest): void {
  changeMock.changes.set(contractId, [change]);
  changeMock.applied.delete(contractId);
  changeMock.ended.delete(contractId);
  changeMock.later.delete(contractId);
  changeMock.mySignatures.delete(contractId);
}

/**
 * 갚는 중 변경 이야기(7a, 7b, 7c, fixtures/changeStory.ts)를 처음 모습으로: 한 변경 안에서 오간 요청 모두와 다시 제안할 수 있는 마지막 날.
 * unsigned 는 수락한 상대가 새 차용증에 아직 서명하지 않음, ended 는 다시 제안 기한이 지나 변경이 끝남, later 는 그 뒤에 있었던 변경, making 은 새 차용증 PDF 를 만드는 중. 그 약속의 앞 요청, 서명, 남은 횟수는 지운다
 */
export function putMockChangeStory(contractId: number, changes: ChangeRequest[], opts: { reproposeUntil?: string | null; unsigned?: boolean; ended?: boolean; later?: ChangeGroup; making?: boolean } = {}): void {
  changeMock.changes.set(contractId, changes);
  changeMock.applied.delete(contractId);
  changeMock.mySignatures.delete(contractId);
  changeMock.limits.delete(contractId);
  changeMock.repropose.set(contractId, opts.reproposeUntil ?? null);
  if (opts.later) changeMock.later.set(contractId, opts.later);
  else changeMock.later.delete(contractId);
  if (opts.ended) changeMock.ended.add(contractId);
  else changeMock.ended.delete(contractId);
  if (opts.unsigned) changeMock.unsigned.add(contractId);
  else changeMock.unsigned.delete(contractId);
  if (opts.making) changeMock.making.add(contractId);
  else changeMock.making.delete(contractId);
}

/** 새 차용증 PDF 가 다 만들어짐(목업 상황) */
export function finishMockPaper(contractId: number): void {
  changeMock.making.delete(contractId);
}

/** 새 차용증 PDF 를 아직 만드는지(목업 상황) */
export const isMockPaperMaking = (contractId: number): boolean => changeMock.making.has(contractId);

/** 그 약속의 요청을 이 목업에 둔 적이 있는지(빈 목록이어도 참). 다른 목업이 모두 지우면 거짓 */
export const hasMockChangeStory = (contractId: number): boolean => changeMock.changes.has(contractId);

/** 상대가 새 차용증에 서명함(목업 상황) */
export function signMockPeer(contractId: number): void {
  changeMock.unsigned.delete(contractId);
}

/** 수락했지만 상대가 아직 새 차용증에 서명하지 않음(목업 상황) */
export function holdMockPeer(contractId: number): void {
  changeMock.unsigned.add(contractId);
}

/** 상대가 새 차용증에 아직 서명하지 않았는지(목업 상황) */
export const isMockPeerUnsigned = (contractId: number): boolean => changeMock.unsigned.has(contractId);

/** 내가 새 차용증에 서명함. null 이면 서명을 거둠(수락 취소, 끝남) */
export function setMockMySignature(contractId: number, signature: DocumentSignature | null): void {
  if (signature) changeMock.mySignatures.set(contractId, signature);
  else changeMock.mySignatures.delete(contractId);
}

const isOpenStatus = (status: ChangeRequest['status'] | undefined) => status === 'PENDING' || status === 'ACCEPTED';
const isOpen = (change: ChangeRequest) => isOpenStatus(change.status);

const listOf = (contractId: number) => changeMock.changes.get(contractId) ?? [];

/** 그 약속의 지금 변경에서 오간 요청 모두 */
export const mockChangesOf = (contractId: number): readonly ChangeRequest[] => listOf(contractId);

/** 그 약속에 마지막으로 보낸 요청. 없으면 null */
export function lastMockChange(contractId: number): ChangeRequest | null {
  return listOf(contractId).at(-1) ?? null;
}

const isApplied = (contractId: number): boolean => lastMockChange(contractId)?.status === 'APPLIED';

/** 새 일정이 된 요청들(된 순서). n 번째가 차용증 n+1 판이다 */
export function appliedMockChanges(contractId: number): ChangeRequest[] {
  const before = (changeMock.applied.get(contractId) ?? []).map((requests) => requests[requests.length - 1]);
  const last = lastMockChange(contractId);
  return last?.status === 'APPLIED' ? [...before, last] : before;
}

/** 마지막 요청의 새 차용증 판 번호(수락하면 생긴다) */
export const mockPaperVersion = (contractId: number): number => (changeMock.applied.get(contractId)?.length ?? 0) + 2;

/** 마지막 요청이 상대가 보낸 것인지 */
const isTheirs = (contractId: number, role: PartyRole): boolean => (lastMockChange(contractId)?.requesterRole ?? role) !== role;

/** 목업 상황: 그 약속의 남은 횟수를 정한다 */
export function setMockChangeLimits(contractId: number, limits: Partial<ChangeLimits>): void {
  changeMock.limits.set(contractId, limits);
}

/** 목업 상황: 수락은 했지만 상대 서명이 아직이다(내 서명 차례가 아님) */
export function setMockLenderUnsigned(contractId: number): void {
  changeMock.unsigned.add(contractId);
}

const plusDay = (iso: string) => new Date(Date.parse(iso) + DAY_MS).toISOString();

const scheduleOf = (list: InstallmentList): ScheduleItem[] =>
  list.installments.filter((item) => item.status !== 'PAID' && item.status !== 'SUPERSEDED').map(({ label, dueDate, amount }) => ({ label, dueDate, amount }));

const sameSchedule = (a: readonly ScheduleItem[], b: readonly ScheduleItem[]) =>
  a.length === b.length && a.every((item, index) => item.dueDate === b[index].dueDate && item.amount === b[index].amount);

/** 상세에 남은 횟수와 열린 요청, 할 일을 얹는다. 보낸 요청도 정한 횟수도 없으면 그대로 */
export function withMockChanges(detail: ContractDetail): ContractDetail {
  const changes = listOf(detail.contractId);
  const limits = changeMock.limits.get(detail.contractId);
  if (changes.length === 0 && !limits) return detail;
  const open = changes.find(isOpen) ?? null;
  const base = detail.changeLimits;
  const changeLimits = base ? { ...base, requestsInCurrent: Math.max(base.requestsInCurrent, changeMock.ended.has(detail.contractId) || isApplied(detail.contractId) ? 0 : changes.length), ...limits } : base;
  if (!open) return { ...detail, changeLimits };
  // 받은 요청(7m): 수락한 사람이 바로 먼저 서명한다. 다른 분의 답은 기다리지 않는다
  if (open.requesterRole !== detail.myRole && open.status === 'ACCEPTED') {
    const mine = changeMock.mySignatures.get(detail.contractId);
    const document = {
      version: (detail.document?.version ?? 1) + 1,
      signatures: mine ? [mine] : [],
      signOrder: [detail.myRole, open.requesterRole],
    };
    return { ...detail, changeLimits, pendingChange: open, myAction: mine ? 'WAIT_CHANGE' : 'SIGN_CHANGE', document };
  }
  // 묶음은 모두 수락한 뒤에야 서명한다. 상대가 먼저 서명해야 내 차례다
  const mates = (open.batchId === null ? undefined : changeMock.batches.get(open.batchId)?.changeIds) ?? [open.changeId];
  const canSign = !changeMock.unsigned.has(detail.contractId) && mates.every((id) => findChange(id)?.status === 'ACCEPTED');
  const signing = canSign ? 'SIGN_CHANGE' : 'WAIT_CHANGE';
  const mine = changeMock.mySignatures.get(detail.contractId);
  if (open.status === 'ACCEPTED' && mine) {
    // 내가 서명한 장. 묶음의 다른 장까지 서명해야 함께 바뀐다
    const document = {
      version: (detail.document?.version ?? 1) + 1,
      signatures: [{ role: detail.myRole === 'BORROWER' ? ('LENDER' as const) : ('BORROWER' as const), signedAt: open.answeredAt ?? mine.signedAt }, mine],
      signOrder: detail.document?.signOrder ?? ['LENDER', 'BORROWER'],
    };
    return { ...detail, changeLimits, pendingChange: open, myAction: 'WAIT_CHANGE', document };
  }
  const myAction = open.status === 'ACCEPTED' ? signing : open.requesterRole === detail.myRole ? 'WAIT_CHANGE' : 'RESPOND_CHANGE';
  return { ...detail, changeLimits, pendingChange: open, myAction };
}

/** 수락된 요청과 앞서 새 일정이 된 요청의 새 차용증(번호 끝에 판 번호). 원래 차용증은 두 사람이 서명할 때까지(APPLIED) 대체되지 않는다 */
export function withMockChangeDocuments(contractId: number, list: DocumentList | undefined): DocumentList | undefined {
  const accepted = listOf(contractId).filter(({ status }) => status === 'ACCEPTED');
  // 만드는 중인 것은 마지막 판뿐이다
  return list && [...appliedMockChanges(contractId), ...accepted].reduce((now, change, index, all) => withPaper(now, change, index === all.length - 1 && changeMock.making.has(contractId)), list);
}

function withPaper(list: DocumentList, accepted: ChangeRequest, making: boolean): DocumentList {
  const signed = list.items.filter((item) => item.kind === 'SIGNED');
  const now = signed.reduce<DocumentItem | null>((last, item) => (!last || (item.version ?? 0) > (last.version ?? 0) ? item : last), null);
  if (!now) return list;
  const version = (now.version ?? 1) + 1;
  const root = now.docNo.split('-').slice(0, 3).join('-');
  const paper: DocumentItem = {
    ...now,
    documentId: 9700 + accepted.changeId,
    docNo: `${root}-${version}`,
    // 문서확인번호는 두 사람 서명이 끝난 판에만 있다
    verifyCode: accepted.status === 'APPLIED' ? `BR-2027-MOCK-${accepted.changeId}` : null,
    signedAt: accepted.appliedAt ?? null,
    version,
    changeId: accepted.changeId,
    changeType: accepted.type,
    superseded: false,
    status: making ? 'GENERATING' : now.status,
    createdAt: accepted.answeredAt ?? accepted.createdAt,
  };
  const items = accepted.status === 'APPLIED' ? list.items.map((item) => (item === now ? { ...item, superseded: true } : item)) : list.items;
  return { ...list, items: [...items, paper] };
}

/** 묶음 안 어느 약속 때문인지 오류에 싣는다(명세 details.contractId) */
function reject(contractId: number, code: string, message: string, status = 409, details: Record<string, unknown> = {}): never {
  const error = apiError(code, message, status);
  error.details = { contractId, ...details };
  throw error;
}

function check(detail: ContractDetail, list: InstallmentList, body: CreateChangeRequest, today: string): void {
  const id = detail.contractId;
  if (detail.status !== 'REPAYING') reject(id, 'INVALID_STATE', '지금은 일정을 바꿀 수 없어요.');
  if (detail.pendingChange) reject(id, 'CHANGE_ALREADY_OPEN', '이미 답을 기다리는 요청이 있어요.');
  if (list.pendingRepayment) reject(id, 'REPAYMENT_IN_PROGRESS', '갚은 돈을 확인하고 있어요.', 409, { transferId: list.pendingRepayment.transferId });
  const limits = detail.changeLimits;
  if (limits && limits.changesUsed >= limits.changesMax) reject(id, 'CHANGE_LIMIT_EXCEEDED', '일정을 3번 다 바꿨어요.');
  if (limits && body.type === 'SPLIT' && limits.splitsUsed >= limits.splitsMax) reject(id, 'CHANGE_LIMIT_EXCEEDED', '회차를 3번 다 나눴어요.');
  // 상대가 보내 온 변경은 내가 보내면 끝나고 새 변경이 된다. 그 횟수와 거절된 안은 세지 않는다(API-CTR-29)
  const theirs = isTheirs(id, detail.myRole);
  if (limits && !theirs && !isApplied(id) && limits.requestsInCurrent >= limits.requestsMax) reject(id, 'REQUEST_LIMIT_EXCEEDED', '이번 변경은 요청을 3번 다 보냈어요.');
  const total = body.newSchedule.reduce((sum, item) => sum + item.amount, 0);
  // 그사이 갚아 남은 돈이 바뀐 것도 보내기에서는 이 오류로 온다(SCHEDULE_CHANGED 는 수락과 서명의 오류)
  if (total !== list.remaining) reject(id, 'SCHEDULE_INVALID', '새 일정의 합계가 남은 돈과 달라요.', 422);
  if (body.newSchedule.some((item) => item.dueDate < today)) reject(id, 'SCHEDULE_INVALID', '지난 날짜로는 바꿀 수 없어요.', 422);
  const { newSchedule } = body;
  if (newSchedule.some(({ amount }) => amount <= 0 || amount > DAILY_LIMIT_WON)) reject(id, 'SCHEDULE_INVALID', '회차 금액을 확인해 주세요.', 422);
  // 같은 날도 막는다(명세에는 「날짜 순서」만 있음, src/api/MISSING.md)
  if (newSchedule.some((item, index) => index > 0 && item.dueDate <= newSchedule[index - 1].dueDate)) reject(id, 'SCHEDULE_INVALID', '회차 날짜의 순서가 맞지 않아요.', 422);
  const last = changeMock.ended.has(id) || theirs ? null : lastMockChange(id);
  if (last && (last.status === 'REJECTED' || last.status === 'EXPIRED') && sameSchedule(last.after, body.newSchedule)) {
    reject(id, 'SAME_AS_REJECTED', '거절된 것과 같은 안이에요.', 422);
  }
}

function add(detail: ContractDetail, list: InstallmentList, body: CreateChangeRequest, now: string, role: PartyRole, batchId: number | null): ChangeRequest {
  // 끝난 변경, 새 일정이 된 변경이나 상대가 보내 온 변경 뒤에 내가 보내면 새 변경의 첫 요청이다(목업 이력에는 새 변경만 남는다)
  const mineAfterTheirs = role === detail.myRole && isTheirs(detail.contractId, role);
  const applied = isApplied(detail.contractId);
  if (applied) {
    changeMock.applied.set(detail.contractId, [...(changeMock.applied.get(detail.contractId) ?? []), listOf(detail.contractId)]);
    changeMock.mySignatures.delete(detail.contractId);
  }
  const before = changeMock.ended.delete(detail.contractId) || applied || mineAfterTheirs ? [] : listOf(detail.contractId);
  changeMock.seq += 1;
  const change: ChangeRequest = {
    changeId: 6100 + changeMock.seq,
    changeGroupId: before[0]?.changeGroupId ?? 6000 + changeMock.seq,
    requestNo: before.length + 1,
    type: body.type,
    requesterRole: role,
    before: scheduleOf(list),
    after: body.newSchedule,
    message: body.message,
    status: 'PENDING',
    expiresAt: plusDay(now),
    source: body.source ?? 'MANUAL',
    createdAt: now,
    batchId,
    signDueAt: null,
  };
  changeMock.changes.set(detail.contractId, [...before, change]);
  return change;
}

/** 요청 하나를 검사 없이 넣는다(목업 상황: 상대가 보낸 요청, 이미 보낸 요청) */
export function seedMockChange(detail: ContractDetail, list: InstallmentList, body: CreateChangeRequest, now: string, role: PartyRole = detail.myRole): ChangeRequest {
  return add(detail, list, body, now, role, null);
}

type Side = { detail: ContractDetail; list: InstallmentList };

/** API-CTR-29 */
export function mockCreateChange(side: Side, body: CreateChangeRequest, now: string, today: string): { change: ChangeRequest; limits: ChangeLimits } {
  check(side.detail, side.list, body, today);
  const change = add(side.detail, side.list, body, now, side.detail.myRole, null);
  return { change, limits: limitsOf(side.detail) };
}

/** API-CTR-34. 하나라도 안 되면 하나도 보내지 않는다 */
export function mockCreateBatch(sides: readonly (Side & { body: CreateChangeRequest })[], now: string, today: string): { batchId: number; changes: ChangeRequest[] } {
  for (const side of sides) check(side.detail, side.list, side.body, today);
  changeMock.batchSeq += 1;
  const batchId = 6500 + changeMock.batchSeq;
  const changes = sides.map((side) => add(side.detail, side.list, side.body, now, side.detail.myRole, batchId));
  changeMock.batches.set(batchId, { contractIds: sides.map((side) => side.detail.contractId), changeIds: changes.map((change) => change.changeId), endedAt: null, endReason: null });
  return { batchId, changes };
}

function limitsOf(detail: ContractDetail): ChangeLimits {
  return withMockChanges(detail).changeLimits as ChangeLimits;
}

/** 새 차용증에 내가 이미 서명했는지 */
export const hasMockMySignature = (contractId: number): boolean => changeMock.mySignatures.has(contractId);

/** 요청의 칸을 바꾼다. 없는 번호면 null */
export function editMockChange(changeId: number, patch: Partial<ChangeRequest>): ChangeRequest | null {
  return edit(changeId, patch);
}

function edit(changeId: number, patch: Partial<ChangeRequest>): ChangeRequest | null {
  for (const [contractId, changes] of changeMock.changes) {
    const found = changes.find((change) => change.changeId === changeId);
    if (!found) continue;
    const next = { ...found, ...patch };
    changeMock.changes.set(
      contractId,
      changes.map((change) => (change === found ? next : change)),
    );
    return next;
  }
  return null;
}

/** 새 일정이 된 앞 변경의 요청도 찾는다(적용된 묶음을 그 뒤에 읽을 때) */
const findChange = (changeId: number) => [...changeMock.changes.values(), ...[...changeMock.applied.values()].flat()].flat().find((change) => change.changeId === changeId) ?? null;

type AnswerExtra = {
  reason?: string;
  /** 이유 칩. 안 주면 기타, null 이면 고르지 않음 */
  code?: ChangeRejectReason | null;
  reproposeUntil?: string | null;
  endReason?: ChangeEndReason | null;
};

/** 상대의 답(목업 상황): 수락이면 서명 기한 24시간, 거절이면 이유와 다시 요청할 수 있는 날, 기한 지남이면 끝난 이유(안 주면 답 기한) */
export function answerMockChange(changeId: number, answer: 'ACCEPTED' | 'REJECTED' | 'EXPIRED', at: string, extra: AnswerExtra = {}): void {
  const change = edit(changeId, {
    status: answer,
    answeredAt: at,
    ...(answer === 'ACCEPTED' ? { signDueAt: plusDay(at) } : null),
    ...(answer === 'EXPIRED' ? { endReason: extra.endReason === undefined ? ('ANSWER_EXPIRED' as const) : extra.endReason } : null),
    ...(answer === 'REJECTED' ? { rejectReasonCode: extra.code === undefined ? ('OTHER' as const) : extra.code, rejectMessage: extra.reason ?? null } : null),
  });
  if (!change) return;
  for (const [contractId, changes] of changeMock.changes) {
    if (changes.includes(change)) changeMock.repropose.set(contractId, extra.reproposeUntil ?? null);
  }
  if (change.batchId !== null && answer !== 'ACCEPTED') {
    const late = change.endReason === 'ANSWER_EXPIRED' || !change.endReason ? 'EXPIRED' : change.endReason;
    endBatch(change.batchId, at, answer === 'REJECTED' ? 'REJECTED' : late);
  }
}

/** 상대가 수락을 취소함(API-CTR-36, 목업 상황): 다시 답 기다림. 그 약속의 새 차용증과 서명만 없어지고, 묶음의 다른 약속에 내가 한 서명은 남는다(F-AI-06) */
export function undoMockAccept(changeId: number): void {
  for (const [contractId, changes] of changeMock.changes) if (changes.some((change) => change.changeId === changeId)) changeMock.mySignatures.delete(contractId);
  edit(changeId, { status: 'PENDING', answeredAt: null, signDueAt: null });
}

/** 묶음이 끝나면 그 묶음에 내가 한 서명도 모두 거둔다 */
function dropSignatures(batchId: number | null): void {
  for (const contractId of (batchId === null ? undefined : changeMock.batches.get(batchId)?.contractIds) ?? []) changeMock.mySignatures.delete(contractId);
}

/** 묶음의 약속들(없는 번호면 빈 목록) */
export const mockBatchContracts = (batchId: number): readonly number[] => changeMock.batches.get(batchId)?.contractIds ?? [];

/** 묶음의 약속마다 두 사람 서명이 끝남: 모두 함께 새 일정으로(하나씩 바뀌지 않는다) */
export function applyMockBatch(batchId: number, at: string): void {
  for (const changeId of changeMock.batches.get(batchId)?.changeIds ?? []) edit(changeId, { status: 'APPLIED', appliedAt: at });
}

function endBatch(batchId: number, at: string, endReason: ChangeBatch['endReason']): void {
  const batch = changeMock.batches.get(batchId);
  if (!batch) return;
  changeMock.batches.set(batchId, { ...batch, endedAt: at, endReason });
  dropSignatures(batchId);
  for (const changeId of batch.changeIds) {
    // 이미 수락한 약속도 함께 원래대로
    if (isOpenStatus(findChange(changeId)?.status)) edit(changeId, { status: 'WITHDRAWN', answeredAt: at });
  }
}

/** API-CTR-30 요청 거두기. 상대가 먼저 답했으면 INVALID_STATE */
export function mockWithdrawChange(changeId: number, now: string): ChangeRequest {
  const change = findChange(changeId);
  if (!change) throw apiError('CHANGE_NOT_FOUND', '변경 요청을 찾을 수 없어요.', 404);
  if (change.status !== 'PENDING') throw apiError('INVALID_STATE', '이미 답이 온 요청이에요.', 409);
  return edit(changeId, { status: 'WITHDRAWN', answeredAt: now }) as ChangeRequest;
}

/** 변경 하나의 상태: 수락됨, 답을 기다리거나 다시 제안할 수 있음, 끝남 */
function groupStatus(requests: readonly ChangeRequest[]): ChangeGroup['status'] {
  const last = requests.at(-1)?.status;
  if (last === 'ACCEPTED' || last === 'APPLIED') return 'ACCEPTED';
  const again = (last === 'REJECTED' || last === 'WITHDRAWN') && requests.length < REQUESTS_MAX;
  return last === 'PENDING' || again ? 'OPEN' : 'ENDED';
}

/** API-CTR-33 변경 이력(이번 세션에 보낸 것만). 다시 요청 기한은 목업 상황이 정한 날이고, 다시 요청할 수 있을 때만 준다 */
export function mockChangeHistory(detail: ContractDetail): ChangeHistory {
  const requests = listOf(detail.contractId);
  const limits = limitsOf(detail);
  if (requests.length === 0) return { groups: [], limits };
  const status = changeMock.ended.has(detail.contractId) ? 'ENDED' : groupStatus(requests);
  const again = status === 'OPEN' && requests.at(-1)?.status !== 'PENDING';
  const later = changeMock.later.get(detail.contractId);
  const done = (changeMock.applied.get(detail.contractId) ?? []).map((past): ChangeGroup => ({ changeGroupId: past[0].changeGroupId, status: 'ACCEPTED', reproposeUntil: null, requests: past })).reverse();
  return { groups: [...(later ? [later] : []), { changeGroupId: requests[0].changeGroupId, status, reproposeUntil: again ? (changeMock.repropose.get(detail.contractId) ?? null) : null, requests }, ...done], limits };
}

/** API-CTR-35 묶음 거두기. 확정 전이면 두 분이 모두 수락한 뒤에도 거둘 수 있다(새 차용증도 함께 없던 것으로) */
export function mockCancelBatch(batchId: number, now: string): { batchId: number; status: 'CANCELLED' } {
  const batch = changeMock.batches.get(batchId);
  if (!batch) throw apiError('BATCH_NOT_FOUND', '묶음 요청을 찾을 수 없어요.', 404);
  const confirmed = batch.changeIds.every((id) => !isOpenStatus(findChange(id)?.status));
  if (batch.endedAt || confirmed) throw apiError('INVALID_STATE', '이미 끝난 요청이에요.', 409);
  for (const changeId of batch.changeIds) edit(changeId, { status: 'WITHDRAWN', answeredAt: now });
  changeMock.batches.set(batchId, { ...batch, endedAt: now, endReason: 'WITHDRAWN' });
  dropSignatures(batchId);
  return { batchId, status: 'CANCELLED' };
}

/** API-CTR-37 묶음 상태. 두 분이 모두 수락하면 서명 기한이 정해진다(늦게 온 수락부터 24시간) */
export function mockChangeBatch(batchId: number, nameOf: (contractId: number) => string): ChangeBatch {
  const batch = changeMock.batches.get(batchId);
  if (!batch) throw apiError('BATCH_NOT_FOUND', '묶음 요청을 찾을 수 없어요.', 404);
  const changes = batch.changeIds.map((id) => findChange(id) as ChangeRequest);
  const allAccepted = changes.every((change) => change.status === 'ACCEPTED');
  const last = changes.map((change) => change.signDueAt ?? '').sort().at(-1);
  return {
    items: changes.map((change, index) => ({
      contractId: batch.contractIds[index],
      lenderName: nameOf(batch.contractIds[index]),
      status: change.status,
      expiresAt: change.expiresAt,
      after: change.after,
      // 상대가 새 차용증에 서명했는지. 수락한 사람이 먼저 서명한다
      signed: change.status === 'APPLIED' || (change.status === 'ACCEPTED' && !changeMock.unsigned.has(batch.contractIds[index])),
      rejectReason: change.rejectMessage ?? null,
    })),
    status: batch.endedAt ? 'CANCELLED' : changes.every((change) => change.status === 'APPLIED') ? 'CONFIRMED' : 'OPEN',
    endedAt: batch.endedAt,
    endReason: batch.endReason,
    signDueAt: allAccepted && last ? last : null,
  };
}
