// 상환 일정 도우미(F5d) 화면 고르기, 글, 오류 표 시험. 주인 탁유진(15번)

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { ApiError, AssistantContract, AssistantDraft, AssistantDraftItem, AssistantLatest, AssistantRun, AssistantWarning, ChangeGroup, ChangeRequest, Installment, InstallmentList } from '../types/index.ts';
import {
  answerChips,
  answerSentence,
  beforeLine,
  blockedReason,
  changedRows,
  changesLeftText,
  changeTypeOf,
  checkRows,
  draftBubble,
  draftCard,
  draftOptionAt,
  draftItems,
  dueItem,
  endedBatchOf,
  endedBy,
  endedRequest,
  firstPicked,
  focusContract,
  focusView,
  helloLead,
  helperOutcome,
  helperPollMs,
  helperView,
  hoursLeft,
  incomeView,
  isIncomeUnknown,
  isBundle,
  isUnknownResult,
  myPicks,
  nextOptionIndex,
  nextPayLead,
  onlySent,
  optionKey,
  otherContractId,
  otherContractNote,
  peopleWord,
  pickRow,
  questionView,
  rejectedLine,
  rejectionView,
  requestStatus,
  runLead,
  scheduleRows,
  sendItems,
  sendResult,
  sentItem,
  sentMissing,
  sentOpen,
  stepViews,
  twoLines,
  warningView,
  withSent,
  type HelperAction,
} from './helper.ts';

const TODAY = '2027-02-21';
const doyun: AssistantContract = { contractId: 1, lenderName: '박도윤', statusLine: '2만 8천원 모자람', selectable: true, shortfall: { date: '2027-02-28', lacking: 28_000, balance: 72_000 } };
const yuna: AssistantContract = { contractId: 2, lenderName: '정유나', statusLine: '괜찮아요', selectable: true, shortfall: null };

const inst = (id: number, label: string, dueDate: string, amount: number, status: Installment['status'], overdueDays = 0) => ({ installmentId: id, label, dueDate, amount, status, overdueDays }) as Installment;
const plan = [inst(11, '1', '2027-01-31', 100_000, 'PAID'), inst(12, '2', '2027-02-28', 100_000, 'SCHEDULED'), inst(13, '3', '2027-03-31', 100_000, 'SCHEDULED')];
const latePlan = [plan[0], { ...plan[1], status: 'OVERDUE', overdueDays: 1 } as Installment, plan[2]];
const list = { principal: 300_000, remaining: 200_000, installments: plan } as InstallmentList;

const before = [
  { label: '2', dueDate: '2027-02-28', amount: 100_000 },
  { label: '3', dueDate: '2027-03-31', amount: 100_000 },
];
const split: AssistantDraftItem = {
  contractId: 1,
  checked: true,
  before,
  after: [{ label: '2-1', dueDate: '2027-02-28', amount: 70_000 }, { label: '2-2', dueDate: '2027-03-05', amount: 30_000 }, before[1]],
  why: '왜',
  message: '도윤님, 부탁해요.',
};
const postpone: AssistantDraftItem = { ...split, after: [{ ...before[0], dueDate: '2027-03-05' }, before[1]] };
const okChecks = { totalSame: true, lastDateSame: true, payable: true };
const draft = (status: AssistantDraft['status'], items = [split], options: AssistantDraft['options'] = []): AssistantDraft =>
  ({ draftId: 'd1', status, title: '2회차를 둘로 나눠요', kind: 'SPLIT', items, checks: okChecks, options }) as AssistantDraft;
const run = (status: AssistantRun['status'], extra: Partial<AssistantRun> = {}): AssistantRun => ({ runId: 'r1', status, contractIds: [1], steps: [], noShortfall: false, warnings: [], errorCode: null, ...extra }) as AssistantRun;
const latest = (extra: Partial<AssistantLatest> = {}): AssistantLatest =>
  ({ assistantEnabled: true, contracts: [doyun, yuna], run: null, question: null, draft: null, lastRejection: null, ...extra }) as AssistantLatest;

const view = (value: AssistantLatest, extra: Partial<Parameters<typeof helperView>[0]> = {}) =>
  helperView({ latest: value, changeOf: () => null, batchId: null, batchEnded: false, sentGone: false, isLate: () => false, hasEntry: false, reproposeUntil: null, today: TODAY, ...extra });
const change = (status: ChangeRequest['status'], extra: Partial<ChangeRequest> = {}) => ({ changeId: 9, status, requesterRole: 'BORROWER', source: 'AI', ...extra }) as ChangeRequest;
const rejection = { contractId: 1, date: '2027-02-22', reason: '3/5는 어려워요' };

test('화면 고르기: 꺼짐 > 약속 없음 > 만드는 중 > 질문 > 요청안 > 보낸 것 > 거절 > 실패 > 모자라지 않음 > 고르기', () => {
  assert.equal(view(latest({ assistantEnabled: false, contracts: [], run: run('RUNNING') })).kind, 'consent');
  assert.equal(view(latest({ contracts: [], run: run('RUNNING') })).kind, 'empty');
  assert.equal(view(latest({ run: run('RUNNING'), draft: draft('READY') })).kind, 'running');
  const question = { questionId: 'q1', text: '언제?', chips: [], recentIncome: [] };
  assert.equal(view(latest({ run: run('NEEDS_USER'), question, draft: draft('SENT') })).kind, 'question');
  assert.equal(view(latest({ run: run('SUCCEEDED'), draft: draft('READY') })).kind, 'draft');
  assert.equal(view(latest({ draft: draft('SENT') })).kind, 'sent');
  assert.equal(view(latest({ draft: draft('SENT') }), { changeOf: () => change('ACCEPTED') }).kind, 'sign');
  assert.deepEqual(view(latest()), { kind: 'pick', rejected: false, failedRunId: null });
  assert.equal(view(latest({ draft: draft('DISCARDED'), run: run('SUCCEEDED') })).kind, 'pick');
  assert.equal(view(latest({ draft: draft('READY', []) })).kind, 'pick', '빈 요청안은 그리지 않는다');
});

test('화면 고르기: 약속이 두 개 이상이면 7j → 7k → 7l, 취소하면 다시 7j', () => {
  const second = { ...split, contractId: 2 };
  const only = (items: AssistantDraftItem[]) => ({ title: '한 장', kind: 'SPLIT', items, checks: okChecks }) as AssistantDraft['options'][number];
  const failed = run('FAILED', { errorCode: 'UPSTREAM_UNAVAILABLE' });
  assert.deepEqual(view(latest({ draft: draft('READY', [split, second]) })), { kind: 'bundle', failedRunId: null });
  assert.equal(view(latest({ draft: draft('READY', [split], [only([split, second])]) })).kind, 'bundle', '다른 안에만 두 장이 있어도');
  assert.equal(view(latest({ draft: draft('READY', [split], [only([postpone])]) })).kind, 'draft');
  assert.deepEqual(view(latest({ run: failed, draft: draft('READY', [split, second]) })), { kind: 'bundle', failedRunId: 'r1' });
  const sent = latest({ draft: draft('SENT', [split, second]) });
  assert.equal(view(sent).kind, 'batch', '아직 무엇을 보냈는지 몰라도 두 장짜리 요청안이면');
  assert.equal(view(sent, { batchId: 7, changeOf: () => change('ACCEPTED', { batchId: 7 }) }).kind, 'batch', '모두 수락해도 b8 이 아니다');
  assert.equal(view(latest({ draft: draft('SENT', [split], [only([split, second])]) }), { batchId: 7 }).kind, 'batch', '요청안은 한 장, 보낸 안은 두 장');
  const over = latest({ draft: draft('REJECTED', [split, second]), lastRejection: rejection });
  assert.equal(view(over, { batchEnded: true }).kind, 'batchEnded');
  assert.equal(view(over, { batchEnded: true, reproposeUntil: '2027-02-20' }).kind, 'batchEnded', '다시 요청 기한이 지나도 끝난 것은 보여 준다');
  assert.deepEqual(view(over), { kind: 'pick', rejected: true, failedRunId: null }, '묶음을 못 읽었거나 이미 봤으면 b7');
  assert.deepEqual(view({ ...over, run: failed }, { batchEnded: true }), { kind: 'pick', rejected: true, failedRunId: 'r1' }, '다시 짜다 실패했으면 고르기 위에 a1');
  assert.deepEqual([isBundle(draft('READY')), isBundle(draft('READY', [split, second]))], [false, true]);
  assert.deepEqual(draftItems(draft('READY', [split], [only([postpone, second])])).map((item) => item.contractId), [1, 2]);
});

test('보냄인데 열린 요청이 없는 두 장: 끝난 묶음을 이력에서 찾으면 7l, 없으면 s1. 하나라도 못 읽었으면 단정하지 않는다', () => {
  const second = { ...split, contractId: 2 };
  const sent = draft('SENT', [split, second]);
  assert.equal(view(latest({ draft: sent }), { sentGone: true, batchEnded: true }).kind, 'batchEnded');
  assert.deepEqual(view(latest({ draft: sent }), { sentGone: true }), { kind: 'pick', rejected: false, failedRunId: null });
  assert.equal(sentMissing(sent, () => null), true);
  assert.equal(sentMissing(sent, () => change('PENDING', { requesterRole: 'LENDER' })), true, '상대가 새로 보낸 요청은 이 요청안이 아니다');
  assert.equal(sentMissing(sent, (id) => (id === 1 ? null : undefined)), false);
  assert.equal(sentMissing(sent, (id) => (id === 1 ? null : change('PENDING'))), false);
  assert.equal(sentMissing(draft('SENT'), () => null), false, '약속 하나는 F5d 그대로');
  assert.equal(sentMissing(draft('READY', [split, second]), () => null), false);
  const ended = (batchId: number, createdAt: string, extra: Partial<ChangeRequest> = {}) => change('REJECTED', { batchId, createdAt, after: split.after, ...extra });
  const history = (requests: ChangeRequest[]) => ({ groups: [{ requests } as ChangeGroup] });
  const found = history([ended(8, '2027-02-21T01:00:00Z'), ended(7, '2027-02-20T01:00:00Z'), ended(9, '2027-02-21T02:00:00Z', { status: 'PENDING' })]);
  assert.equal(endedBatchOf(sent, (id) => (id === 1 ? found : undefined)), 8, '끝난 것 가운데 마지막');
  assert.equal(endedBatchOf(sent, () => history([ended(8, '2027-02-21T01:00:00Z', { after: postpone.after })])), undefined, '다른 안이면 이 묶음이 아니다');
  assert.equal(endedBatchOf(sent, () => undefined), undefined);
});

test('화면 고르기: 거절은 다시 요청 기한까지만 b7, 지나면 보통 고르기', () => {
  const rejected = latest({ draft: draft('REJECTED'), lastRejection: rejection });
  assert.deepEqual(view(rejected), { kind: 'pick', rejected: true, failedRunId: null });
  assert.deepEqual(view(rejected, { reproposeUntil: TODAY }), { kind: 'pick', rejected: true, failedRunId: null });
  assert.deepEqual(view(rejected, { reproposeUntil: '2027-02-20' }), { kind: 'pick', rejected: false, failedRunId: null });
});

test('화면 고르기: 실패는 a1 실행 번호를 주고, 내가 멈춘 것은 주지 않는다', () => {
  assert.deepEqual(view(latest({ run: run('FAILED', { errorCode: 'UPSTREAM_UNAVAILABLE' }) })), { kind: 'pick', rejected: false, failedRunId: 'r1' });
  assert.deepEqual(view(latest({ run: run('FAILED', { errorCode: 'STOPPED_BY_USER' }) })), { kind: 'pick', rejected: false, failedRunId: null });
  const failed = run('FAILED', { errorCode: 'UPSTREAM_UNAVAILABLE' });
  assert.deepEqual(view(latest({ run: failed, draft: draft('READY') })), { kind: 'draft', failedRunId: 'r1' }, '다시 부탁이 안 되면 앞의 요청안 위에');
  assert.deepEqual(view(latest({ run: failed, draft: draft('REJECTED'), lastRejection: rejection })), { kind: 'pick', rejected: true, failedRunId: 'r1' });
  assert.deepEqual(view(latest({ run: run('FAILED', { errorCode: 'STOPPED_BY_USER' }), draft: draft('READY') })), { kind: 'draft', failedRunId: null }, '그만두면 앞의 요청안으로');
});

test('화면 고르기: b2 는 모자란 약속도 밀린 약속도 없고 고른 약속으로 들어오지 않았을 때만', () => {
  const fine = latest({ contracts: [{ ...doyun, shortfall: null }, yuna], run: run('SUCCEEDED', { noShortfall: true }) });
  assert.equal(view(fine).kind, 'fine');
  assert.equal(view(fine, { hasEntry: true }).kind, 'pick');
  assert.equal(view(fine, { isLate: (id) => id === 2 }).kind, 'pick');
  assert.equal(view({ ...fine, contracts: [doyun] }).kind, 'pick');
});

test('다시 읽는 간격: 만드는 중 2초, 보낸 뒤 기다림 간격, 그 밖은 읽지 않음', () => {
  assert.equal(helperPollMs(undefined, 5_000), false);
  assert.equal(helperPollMs(latest({ run: run('RUNNING'), draft: draft('SENT') }), 5_000), 2_000);
  assert.equal(helperPollMs(latest({ run: run('SUCCEEDED'), draft: draft('SENT') }), 5_000), 5_000);
  assert.equal(helperPollMs(latest({ run: run('SUCCEEDED'), draft: draft('READY') }), 5_000), false);
  assert.equal(helperPollMs(latest({ run: run('NEEDS_USER'), draft: draft('SENT') }), 5_000), false);
});

test('처음 체크: 주소로 온 약속 > 실패한 실행의 약속 > 거절된 약속에서 내가 고른 것, 고를 수 없는 약속은 뺀다', () => {
  const pick = { kind: 'pick', rejected: false, failedRunId: null } as const;
  assert.deepEqual(firstPicked(latest(), null, pick), []);
  assert.deepEqual(firstPicked(latest(), 2, pick), [2]);
  assert.deepEqual(firstPicked(latest(), 99, pick), []);
  assert.deepEqual(firstPicked(latest({ contracts: [{ ...doyun, selectable: false }] }), 1, pick), []);
  const both = [split, { ...split, contractId: 2 }];
  assert.deepEqual(firstPicked(latest({ draft: draft('REJECTED', both), lastRejection: rejection }), null, { ...pick, rejected: true }), [1, 2]);
  const added = [split, { ...split, contractId: 2, checked: false }];
  assert.deepEqual(firstPicked(latest({ draft: draft('REJECTED', added), lastRejection: rejection }), null, { ...pick, rejected: true }), [1], '같이 바꾼 약속은 체크하지 않는다');
  assert.deepEqual(myPicks({ run: null, draft: draft('READY', added) }), [1]);
  assert.deepEqual(myPicks({ run: run('SUCCEEDED', { contractIds: [2] }), draft: draft('READY', [{ ...split, checked: false }]) }), [2]);
  assert.deepEqual(firstPicked(latest({ lastRejection: rejection }), null, { ...pick, rejected: true }), [1]);
  assert.deepEqual(firstPicked(latest({ run: run('FAILED', { contractIds: [2, 99] }) }), null, { ...pick, failedRunId: 'r1' }), [2]);
});

test('다음에 낼 회차는 밀린 회차가 먼저', () => {
  assert.equal(dueItem(plan)?.label, '2');
  assert.equal(dueItem([plan[1], { ...plan[2], status: 'OVERDUE' } as Installment])?.label, '3');
  assert.equal(dueItem([plan[0]]), null);
});

test('고르기 줄: 알약 글은 서버 그대로, 모양과 이유만 앱이 고른다', () => {
  assert.deepEqual(pickRow(doyun, list, undefined), {
    contractId: 1,
    name: '박도윤',
    due: '2/28(일) 10만원',
    pill: { text: '2만 8천원 모자람', tone: 'lack', lateDays: 0 },
    selectable: true,
    reason: null,
  });
  assert.equal(pickRow(yuna, undefined, undefined).due, null, '회차를 못 읽으면 날짜 없이');
  assert.equal(pickRow(yuna, undefined, undefined).pill.tone, 'fine');
  assert.deepEqual(pickRow(doyun, { installments: latePlan }, undefined).pill, { text: '연체 1일', tone: 'late', lateDays: 1 }, '연체가 모자람보다 먼저');
  const blocked = { ...doyun, selectable: false };
  const waiting = pickRow(blocked, list, { pendingChange: change('PENDING') });
  assert.deepEqual([waiting.pill.tone, waiting.reason], ['wait', '답을 기다리는 요청이 있어요']);
  const used = pickRow(blocked, list, { pendingChange: null, changeLimits: { changesUsed: 3, changesMax: 3 } as never });
  assert.deepEqual([used.pill.tone, used.reason], ['quiet', '일정을 3번 다 바꿨어요']);
  assert.equal(pickRow(blocked, list, undefined).reason, null, '모르면 이유를 지어내지 않는다');
});

test('고르기 줄, 서버가 준 열린 요청(pendingChangeStatus): 답 기다림과 서명 기다림을 가르고, 모자람 글이 와도 까닭을 말한다', () => {
  const blocked = { ...doyun, statusLine: '2만원 모자람', selectable: false };
  const shown = (row: ReturnType<typeof pickRow>) => [row.pill.text, row.pill.tone, row.reason];
  const WAIT = ['답 기다림', 'wait', '답을 기다리는 요청이 있어요'];
  const SIGN = ['서명 기다림', 'wait', '서명을 기다리는 요청이 있어요'];
  assert.deepEqual(shown(pickRow({ ...blocked, pendingChangeStatus: 'PENDING' }, list, undefined)), WAIT, '상세를 못 읽어도 안다');
  assert.deepEqual(shown(pickRow({ ...blocked, pendingChangeStatus: 'ACCEPTED' }, list, { pendingChange: change('PENDING') })), SIGN, '서버 값이 옛 상세보다 먼저');
  assert.deepEqual(shown(pickRow({ ...blocked, statusLine: null, shortfall: null, pendingChangeStatus: 'ACCEPTED' }, undefined, undefined)), SIGN);
  assert.deepEqual(shown(pickRow({ ...blocked, statusLine: '연체 1일', pendingChangeStatus: 'PENDING' }, { installments: latePlan }, undefined)), WAIT, '연체 중에도');
  // 옛 서버: 칸이 없으면 약속 상세로
  assert.deepEqual(shown(pickRow(blocked, list, { pendingChange: change('ACCEPTED') })), SIGN);
  assert.deepEqual(shown(pickRow(blocked, list, { pendingChange: change('PENDING') })), WAIT);
  // 서버가 열린 요청이 없다고 했으면 상세에 남은 옛 요청을 믿지 않는다. 남은 까닭은 횟수
  const used = { changesUsed: 3, changesMax: 3 } as never;
  assert.deepEqual(shown(pickRow({ ...blocked, pendingChangeStatus: null }, list, { pendingChange: change('PENDING'), changeLimits: used })), ['3번 바꿈', 'quiet', '일정을 3번 다 바꿨어요']);
  assert.deepEqual(shown(pickRow({ ...blocked, pendingChangeStatus: null }, list, { pendingChange: change('PENDING'), changeLimits: { changesUsed: 2, changesMax: 3 } as never })), ['3번 바꿈', 'quiet', '일정을 3번 다 바꿨어요'], '상세의 횟수가 옛 값이어도');
  const noCount = ['다 바꿈', 'quiet', '변경 횟수를 다 썼어요'];
  assert.deepEqual(shown(pickRow({ ...blocked, pendingChangeStatus: null }, list, undefined)), noCount, '상세를 못 읽으면 숫자 없이');
  assert.deepEqual(shown(pickRow({ ...yuna, statusLine: null, selectable: false, pendingChangeStatus: null }, undefined, undefined)), noCount, '흐린 줄에 「괜찮아요」만 뜨지 않는다');
});

test('고르기 줄, statusLine 이 null: 앱이 채우고 글과 모양이 어긋나지 않는다', () => {
  const pill = (value: AssistantContract, installments?: Installment[]) => pickRow(value, installments && { installments }, undefined).pill;
  assert.deepEqual(pill({ ...yuna, statusLine: null, pendingChangeStatus: null }, plan), { text: '괜찮아요', tone: 'fine', lateDays: 0 });
  assert.deepEqual(pill({ ...doyun, statusLine: null }, plan), { text: '2만 8천원 모자람', tone: 'lack', lateDays: 0 });
  assert.deepEqual(pill({ ...yuna, statusLine: null }, latePlan), { text: '연체 1일', tone: 'late', lateDays: 1 });
  assert.deepEqual(pill({ ...yuna, statusLine: '연체 3일' }), { text: '연체 3일', tone: 'late', lateDays: 3 }, '회차를 못 읽어도 연체 모양');
});

test('고르기 줄, 모자람 글: 서버의 「28,000원 모자람」을 팀 표기로 만든다. 연체 글은 서버 그대로이고 모자람보다 먼저', () => {
  const pill = (statusLine: string, extra: Partial<AssistantContract> = {}) => pickRow({ ...doyun, statusLine, ...extra }, list, undefined).pill;
  assert.deepEqual(pill('28,000원 모자람'), { text: '2만 8천원 모자람', tone: 'lack', lateDays: 0 });
  assert.equal(pill('2만원 모자람', { shortfall: { date: '2027-02-28', lacking: 20_000 } }).text, '2만원 모자람');
  assert.deepEqual(pill('연체 3일'), { text: '연체 3일', tone: 'late', lateDays: 3 });
  assert.equal(pill('28,000원 모자람', { shortfall: null }).text, '28,000원 모자람', '금액을 모르면 서버 글 그대로');
});

test('카드로 보일 약속: 밀린 약속 > 모자란 약속 > 처음 고른 약속', () => {
  const all = [yuna, doyun];
  assert.equal(focusContract(all, [], () => false), null);
  assert.equal(focusContract(all, [1, 2], () => false)?.contractId, 1);
  assert.equal(focusContract(all, [1, 2], (id) => id === 2)?.contractId, 2);
  assert.equal(focusContract(all, [2], () => false)?.contractId, 2);
});

test('s1 카드와 낼 돈: 피그마 글 그대로', () => {
  const lack = focusView(doyun, plan, TODAY);
  assert.deepEqual(lack.bubble, { lead: '2/28(일) 2회차', title: '2만 8천원이\n모자라요' });
  assert.deepEqual([lack.card?.label, lack.card?.amount, lack.card?.unit], ['2/28(일)에 모자란 돈', '2만 8천원', '모자람']);
  assert.deepEqual(lack.tile, { title: '2/28(일)에 낼 돈', sub: '2회차, 7일 남았어요', amount: '10만원' });
  assert.deepEqual(lack.balance, { label: '2/28에 있을 돈', amount: '7만 2천원' }, '피그마는 「지금 있는 돈」(12-30 결정으로 다름)');
  assert.equal(focusView(doyun, plan, '2027-02-28').tile?.sub, '2회차, 오늘이에요');
  assert.equal(focusView({ ...doyun, shortfall: { date: '2027-02-28', lacking: 28_000 } }, plan, TODAY).balance, null, '잔액이 없으면 줄을 빼려고 null');
});

test('s1 있는 돈 줄: 모자라는 날이 오늘보다 뒤면 「2/28에 있을 돈」, 오늘이거나 지났으면 「지금 있는 돈」', () => {
  const row = (shortfall: AssistantContract['shortfall'], today: string, items: Installment[] | undefined = plan) => focusView({ ...doyun, shortfall }, items, today).balance;
  const lack = { date: '2027-02-28', lacking: 28_000, balance: 72_000 };
  assert.deepEqual(row(lack, '2027-02-27'), { label: '2/28에 있을 돈', amount: '7만 2천원' }, '하루 전');
  assert.deepEqual(row(lack, '2027-02-28'), { label: '지금 있는 돈', amount: '7만 2천원' }, '오늘');
  assert.deepEqual(row(lack, '2027-03-01', latePlan), { label: '지금 있는 돈', amount: '7만 2천원' }, '지난 날');
  assert.deepEqual(row({ ...lack, balance: 0 }, TODAY), { label: '2/28에 있을 돈', amount: '0원' }, '0원도 줄이 있다');
  assert.equal(row({ ...lack, balance: null }, TODAY), null);
  assert.equal(row(null, TODAY), null);
  assert.equal(row({ date: '2027-03-31', lacking: 28_000 }, '2027-03-01', latePlan), null, '연체여도 금액이 없으면 줄이 없다');
  // 연체 카드는 2회차(2/28)를 말해도, 이 줄은 돈이 모자라는 3회차 날이다
  const late = focusView({ ...doyun, shortfall: { date: '2027-03-31', lacking: 60_000, balance: 40_000 } }, latePlan, '2027-03-01');
  assert.deepEqual([late.kind, late.tile?.sub, late.balance], ['late', '2/28(일)이 지났어요', { label: '3/31에 있을 돈', amount: '4만원' }]);
});

test('s1 있는 돈 줄: 지금 잔액이 아니라 서버가 계산한 그날의 돈이라 날짜를 말한다(오늘 12/30)', () => {
  const today = '2026-12-30';
  // 잔액 1만원, 한 달 입금 5만원, 2/28 에 20만원
  const once = focusView({ ...doyun, shortfall: { date: '2027-02-28', needed: 200_000, balance: 110_000, lacking: 90_000 } }, [inst(1, '1', '2027-02-28', 200_000, 'SCHEDULED')], today);
  assert.deepEqual(once.balance, { label: '2/28에 있을 돈', amount: '11만원' });
  // 잔액 9만원, 한 달 입금 2만원, 1/31 과 2/28 에 10만원씩
  const two = [inst(1, '1', '2027-01-31', 100_000, 'SCHEDULED'), inst(2, '2', '2027-02-28', 100_000, 'SCHEDULED')];
  const second = focusView({ ...doyun, shortfall: { date: '2027-02-28', needed: 100_000, balance: 30_000, lacking: 70_000 } }, two, today);
  assert.deepEqual(second.balance, { label: '2/28에 있을 돈', amount: '3만원' });
  assert.equal(second.tile?.title, '2/28(일)에 낼 돈');
});

test('s1 같은 날 갚을 약속이 둘: 낼 돈과 모자란 돈은 고른 약속의 몫, 있을 돈은 그날 하나', () => {
  const yunaPlan = [inst(21, '1', '2027-02-28', 40_000, 'SCHEDULED')];
  const shown = (contract: AssistantContract, items: Installment[]) => {
    const { kind, card, tile, balance } = focusView(contract, items, TODAY);
    return [kind, card?.amount, tile?.amount, balance?.label, balance?.amount];
  };
  const both = { date: '2027-02-28', needed: 140_000, balance: 20_000 };
  assert.deepEqual(shown({ ...doyun, shortfall: { ...both, lacking: 80_000 } }, plan), ['lack', '8만원', '10만원', '2/28에 있을 돈', '2만원']);
  assert.deepEqual(shown({ ...yuna, shortfall: { ...both, lacking: 40_000 } }, yunaPlan), ['lack', '4만원', '4만원', '2/28에 있을 돈', '2만원']);
  // 도윤님 몫은 되고 유나님 몫만 모자람
  const one = { ...yuna, shortfall: { date: '2027-02-28', needed: 140_000, balance: 110_000, lacking: 30_000 } };
  const fine = { ...doyun, shortfall: null };
  assert.equal(focusContract([fine, one], [1, 2], () => false)?.contractId, 2, '모자란 약속을 카드로');
  assert.deepEqual(shown(one, yunaPlan), ['lack', '3만원', '4만원', '2/28에 있을 돈', '11만원']);
  assert.deepEqual(shown(fine, plan), ['fine', undefined, '10만원', undefined, undefined]);
});

test('모자라는 날이 뒤 회차: 말풍선, 카드, 타일, 고르기 줄, 만드는 중이 모두 그날의 회차를 말한다', () => {
  const at = (date: string): AssistantContract => ({ ...doyun, shortfall: { date, lacking: 28_000, balance: 72_000 } });
  const last = [plan[0], plan[1], { ...plan[2], amount: 120_000 } as Installment];
  const value = focusView(at('2027-03-31'), last, TODAY);
  assert.deepEqual([value.bubble.lead, value.card?.label], ['3/31(수) 3회차', '3/31(수)에 모자란 돈']);
  assert.deepEqual(value.tile, { title: '3/31(수)에 낼 돈', sub: '3회차, 38일 남았어요', amount: '12만원' });
  assert.deepEqual(value.card?.bars.map((bar) => bar.state), ['paid', 'current', 'future'], '막대는 회차 원장 그대로');
  assert.equal(pickRow(at('2027-03-31'), { installments: last }, undefined).due, '3/31(수) 12만원');
  const running = { name: '박도윤', items: last, lackDate: '2027-03-31' };
  assert.equal(runLead([running]), '도윤님 3회차');
  assert.equal(stepViews(['가', '나', '다', '라', '마'].map((name) => ({ name, done: false })), [running])[0].sub, '도윤님 약속, 3회차 3/31(수) 12만원');
  // 그날의 회차를 못 찾으면 날짜만
  for (const items of [plan, [plan[1], { ...plan[1], installmentId: 99, label: '9', dueDate: '2027-03-15', status: 'PAID' } as Installment]]) {
    const blind = focusView(at('2027-03-15'), items, TODAY);
    assert.deepEqual([blind.bubble.lead, blind.card?.label, blind.tile], ['3/15(월)', '3/15(월)에 모자란 돈', null]);
  }
  assert.equal(pickRow(at('2027-03-15'), list, undefined).due, '3/15(월)');
  assert.equal(runLead([{ ...running, lackDate: '2027-03-15' }]), '도윤님 약속');
  // 밀린 회차가 있으면 그것이 먼저, 고를 수 없는 줄은 다음 회차
  assert.equal(focusView(at('2027-03-31'), latePlan, '2027-03-01').bubble.lead, '2회차 10만원');
  assert.equal(pickRow({ ...at('2027-03-31'), selectable: false, pendingChangeStatus: 'PENDING' }, list, undefined).due, '2/28(일) 10만원');
});

test('b13 연체 카드와 모자라지 않은 약속, 회차를 못 읽은 약속', () => {
  const late = focusView(doyun, latePlan, '2027-03-01');
  assert.equal(late.kind, 'late');
  assert.deepEqual(late.bubble, { lead: '2회차 10만원', title: '갚을 날이\n하루 지났어요' });
  assert.deepEqual([late.card?.label, late.card?.unit], ['2/28(일)에 못 낸 돈', '연체']);
  assert.deepEqual([late.tile?.title, late.tile?.sub], ['2회차를 못 갚았어요', '2/28(일)이 지났어요']);
  assert.equal(focusView(doyun, [{ ...latePlan[1], overdueDays: 12 }], '2027-03-12').bubble.title, '갚을 날이\n12일 지났어요');
  const fine = focusView(yuna, plan, TODAY);
  assert.deepEqual([fine.kind, fine.card], ['fine', null]);
  assert.equal(focusView(yuna, undefined, TODAY).bubble.lead, '유나님 약속');
  const blind = focusView(doyun, undefined, TODAY);
  assert.deepEqual([blind.bubble.lead, blind.tile, blind.card?.bars], ['2/28(일)', null, []]);
});

test('b1, b2 말풍선 작은 줄', () => {
  assert.equal(helloLead('이하린', ['박도윤']), '하린님, 안녕하세요');
  assert.equal(helloLead('박도윤', ['박도윤']), '안녕하세요');
  assert.equal(helloLead(null, []), '안녕하세요');
  assert.equal(nextPayLead(['2027-03-09', undefined, '2027-02-28']), '다음 갚는 날 2/28(일)');
  assert.equal(nextPayLead([undefined]), '상환 일정 도우미');
});

test('b7 거절 칸: 이유와 기한은 있을 때만, 기한 지남은 끝난 이유마다 글이 다르다', () => {
  assert.deepEqual(rejectionView(rejection, '박도윤', { status: 'REJECTED' }, '2027-02-27'), {
    title: '2/22(월) 도윤님이 거절했어요',
    reason: '3/5는 어려워요',
    note: '원래 약속은 그대로예요\n다시 요청은 2/27(토)까지 보낼 수 있어요',
  });
  assert.deepEqual(rejectionView({ ...rejection, reason: ' ' }, '박도윤', { status: 'REJECTED' }, null), { title: '2/22(월) 도윤님이 거절했어요', reason: null, note: '원래 약속은 그대로예요' });
  assert.equal(rejectionView(rejection, '박도윤', undefined, null).title, '2/22(월) 도윤님이 거절했어요', '이력을 못 읽어도 이유가 있으면 거절');
  const kept = '원래 약속은 그대로예요';
  const ended = (endReason?: ChangeRequest['endReason']) => rejectionView({ ...rejection, reason: null }, '박도윤', { status: 'EXPIRED', endReason }, '2027-02-27');
  assert.deepEqual(ended('ANSWER_EXPIRED'), { title: '2/22(월) 도윤님이\n24시간 안에 답하지 않았어요', reason: null, note: kept });
  assert.deepEqual(ended('SIGN_EXPIRED'), { title: '2/22(월) 서명할 시간이 지났어요', reason: null, note: `${kept}\n변경 횟수도 돌아왔어요` });
  assert.deepEqual(ended('SCHEDULE_CHANGED'), { title: '그사이 남은 돈이 바뀌었어요', reason: null, note: kept });
  assert.deepEqual(ended(), { title: '요청 기한이 지났어요', reason: null, note: kept });
  assert.equal(rejectionView({ ...rejection, reason: null }, '박도윤', undefined, null).title, '요청 기한이 지났어요', '모르면 상대 탓으로 말하지 않는다');
});

test('b7 서버 answer: 이력을 못 찾아도 거절과 기한 지남을 가른다. 이력과 다르면 answer 가 먼저', () => {
  const kept = '원래 약속은 그대로예요';
  const silent = { ...rejection, answer: 'REJECTED', reason: null } as const;
  assert.deepEqual(rejectionView(silent, '박도윤', undefined, null), { title: '2/22(월) 도윤님이 거절했어요', reason: null, note: kept });
  assert.deepEqual(rejectionView({ ...silent, answer: 'EXPIRED' }, '박도윤', undefined, null), { title: '요청 기한이 지났어요', reason: null, note: kept });
  assert.equal(rejectionView({ ...silent, answer: null }, '박도윤', undefined, null).title, '요청 기한이 지났어요');
  assert.equal(rejectionView(silent, '박도윤', { status: 'EXPIRED', endReason: 'SIGN_EXPIRED' }, null).title, '2/22(월) 도윤님이 거절했어요');
  assert.equal(rejectionView({ ...silent, answer: 'EXPIRED' }, '박도윤', { status: 'REJECTED' }, null).title, '요청 기한이 지났어요');
  assert.equal(rejectionView({ ...silent, answer: 'EXPIRED' }, '박도윤', { status: 'EXPIRED', endReason: 'SIGN_EXPIRED' }, null).title, '2/22(월) 서명할 시간이 지났어요', '같으면 이력의 끝난 이유까지');
});

test('b7 거절 이유: 글이 없으면 이력의 글, 그것도 없으면 고른 칩의 글', () => {
  const reasonOf = (reason: string | null, ended: Partial<ChangeRequest>) => rejectionView({ ...rejection, answer: 'REJECTED', reason }, '박도윤', { status: 'REJECTED', ...ended }, null).reason;
  assert.equal(reasonOf(null, { rejectReasonCode: 'DATE', rejectMessage: null }), '날짜');
  assert.equal(reasonOf(null, { rejectReasonCode: 'MORE_INSTALLMENTS', rejectMessage: ' ' }), '회차가 늘어나요');
  assert.equal(reasonOf(null, { rejectReasonCode: 'DATE', rejectMessage: '한 번에 받고 싶어요' }), '한 번에 받고 싶어요');
  assert.equal(reasonOf('3/5는 어려워요', { rejectReasonCode: 'DATE' }), '3/5는 어려워요');
  assert.equal(reasonOf(null, { rejectReasonCode: null }), null);
  assert.equal(rejectionView({ ...rejection, reason: null }, '박도윤', { status: 'EXPIRED', rejectReasonCode: 'DATE' }, null).reason, null, '기한 지남에는 거절 이유가 없다');
});

test('b7 이 말하는 요청: 내가 도우미로 보내 끝난 것. 그 뒤 상대의 새 요청이나 직접 보낸 요청은 아니다', () => {
  const ended = (changeId: number, status: ChangeRequest['status'], extra: Partial<ChangeRequest> = {}) => change(status, { changeId, answeredAt: '2027-02-22T01:00:00Z', ...extra });
  const group = (reproposeUntil: string | null, ...requests: ChangeRequest[]): ChangeGroup => ({ changeGroupId: 1, status: 'OPEN', reproposeUntil, requests });
  let answer: 'REJECTED' | 'EXPIRED' | undefined;
  const pick = (...groups: ReturnType<typeof group>[]) => endedRequest({ groups }, { date: '2027-02-22', answer });
  const late = ended(1, 'EXPIRED', { endReason: 'SIGN_EXPIRED' });
  const asked = ended(2, 'PENDING', { requesterRole: 'LENDER', source: 'MANUAL', answeredAt: null });
  for (const found of [pick(group(null, late, asked)), pick(group(null, late), group(null, asked))]) {
    assert.equal(found?.request.changeId, 1);
    assert.equal(rejectionView({ ...rejection, reason: null }, '박도윤', found?.request, null).title, '2/22(월) 서명할 시간이 지났어요');
  }
  const refused = ended(3, 'REJECTED');
  const manual = ended(4, 'EXPIRED', { source: 'MANUAL' });
  assert.deepEqual([pick(group('2027-02-27', refused), group(null, manual))].map((found) => [found?.request.changeId, found?.reproposeUntil]), [[3, '2027-02-27']]);
  assert.equal(pick(group(null, refused, ended(5, 'EXPIRED', { answeredAt: '2027-02-24T01:00:00Z' })))?.request.changeId, 3, '거절 날짜와 같은 날 끝난 것');
  assert.equal(pick(group(null, ended(6, 'EXPIRED', { answeredAt: null, expiresAt: '2027-02-21T16:00:00Z' })))?.request.changeId, 6);
  assert.equal(pick(group(null, asked)), undefined);
  assert.equal(pick(group('2027-02-20', ended(7, 'REJECTED', { answeredAt: '2027-02-15T01:00:00Z' }))), undefined, '앞서 거절된 다른 요청을 지금 요청으로 쓰지 않는다');
  assert.equal(endedRequest(undefined, { date: '2027-02-22' }), undefined);
  // 서버 answer 와 결과가 다른 요청은 다른 요청일 수 있다: 같은 날 결과까지 같은 것을 고르고, 없으면 쓰지 않는다
  answer = 'REJECTED';
  assert.equal(pick(group('2027-02-27', refused, ended(8, 'EXPIRED')))?.request.changeId, 3, '같은 날 뒤에 기한이 지난 다른 요청이 있어도');
  assert.equal(pick(group('2027-02-27', late)), undefined);
  answer = 'EXPIRED';
  assert.equal(pick(group('2027-02-27', refused)), undefined, '다시 요청 기한도 쓰지 않는다');
});

test('s2 단계: 다섯이면 피그마 이름, 아니면 서버 이름에서 가운데 점만 바꾼다', () => {
  const steps = ['약속 읽기', '남은 회차 · 변경 요청 횟수', '최근 3달 들어온 돈', '다시 계산', '정리'].map((name, index) => ({ name, done: index < 2 }));
  const limits = { changesUsed: 0, changesMax: 3 } as never;
  const views = stepViews(steps, [{ name: '박도윤', items: plan, limits }]);
  assert.deepEqual(views.map((step) => step.state), ['done', 'done', 'current', 'todo', 'todo']);
  assert.deepEqual(views.map((step) => step.title), ['약속 읽기', '남은 회차와 변경 요청 횟수 보기', '최근 3달 들어온 돈 보기', '일정 다시 계산', '요청안 정리']);
  assert.deepEqual(views.map((step) => step.sub), ['도윤님 약속, 2회차 2/28(일) 10만원', '남은 회차 2개, 변경 3번 남음', '날짜와 금액만 읽어요', null, null]);
  assert.deepEqual(stepViews(steps.map((step) => ({ ...step, done: false })), [{ name: '박도윤', items: plan, limits }]).map((step) => step.sub), ['도윤님 약속, 2회차 2/28(일) 10만원', null, null, null, null], '둘째 줄은 그 단계에 들어간 뒤에만');
  assert.deepEqual(stepViews(steps, [{ name: '박도윤' }]).map((step) => step.sub).slice(0, 2), ['도윤님 약속', null], '못 읽은 값은 줄을 뺀다');
  assert.deepEqual(stepViews(steps, [{ name: '박도윤' }, { name: '정유나' }])[0].sub, '도윤님, 유나님 약속');
  const other = stepViews([{ name: '읽기 · 보기', done: false }], []);
  assert.deepEqual(other, [{ title: '읽기, 보기', sub: null, state: 'current' }]);
  assert.equal(stepViews(steps.map((step) => ({ ...step, done: true })), []).some((step) => step.state !== 'done'), false);
  assert.equal(runLead([{ name: '박도윤', items: plan }]), '도윤님 2회차');
  assert.equal(runLead([{ name: '박도윤', items: plan }, { name: '정유나' }]), '도윤님, 유나님 약속');
  assert.equal(runLead([]), '상환 일정 도우미');
});

test('질문 글: 두 줄로 나누기, 들어온 돈(금액 없이 날짜만), 앞 답 문장, 다른 약속 줄', () => {
  assert.equal(twoLines('다음 돈은 언제 들어와요?'), '다음 돈은\n언제 들어와요?');
  assert.equal(twoLines('다른 약속도 같이 바꿀까요?'), '다른 약속도\n같이 바꿀까요?');
  assert.equal(twoLines('언제예요?'), '언제예요?');
  const income = incomeView({ recentIncome: [{ date: '2027-01-05', amount: 1 }, { date: '2026-12-05', amount: 1 }, { date: '2027-02-05', amount: 1 }], incomeNote: '매달 5일쯤 월급이 들어왔어요' });
  assert.deepEqual(income, { title: '매달 5일쯤 월급이 들어왔어요', dates: '12/5, 1/5, 2/5에 들어왔어요' });
  assert.equal(incomeView({ recentIncome: [{ date: '2027-01-05', amount: 1 }] })?.title, null);
  assert.equal(incomeView({ recentIncome: [] }), null);
  assert.equal(answerSentence('3/5 월급'), '3/5에 월급이 들어와요');
  assert.equal(answerSentence(' 잘 모르겠어요 '), '잘 모르겠어요');
  assert.equal(otherContractNote('정유나', [inst(21, '1', '2027-03-09', 40_000, 'SCHEDULED')]), '유나님 약속도 3/9(화)에 4만원 갚을 날이에요');
  assert.equal(otherContractNote('정유나', undefined), null);
});

test('바뀌는 회차: 배지, 바뀐 줄만, 지금 줄, 종류와 제목', () => {
  assert.deepEqual(scheduleRows(before, split.after).map((row) => [row.name, row.date, row.amount, row.badge, row.current]), [
    ['2-1회차', '2/28(일)', '7만원', '이번 차례', true],
    ['2-2회차', '3/5(금)', '3만원', '새 회차', false],
    ['3회차', '3/31(수)', '10만원', '그대로', false],
  ]);
  assert.deepEqual(changedRows(before, split.after).map((row) => row.name), ['2-1회차', '2-2회차']);
  assert.equal(changedRows([], split.after).length, 3, '견줄 일정이 없으면 모두');
  assert.equal(beforeLine(before, split.after), '2회차 2/28(일) 10만원');
  assert.equal(beforeLine([], split.after), null);
  assert.deepEqual([changeTypeOf(split), changeTypeOf(postpone)], ['SPLIT', 'POSTPONE']);
});

test('요청안 카드: 총액과 남은 돈은 서버 값, 막대는 낸 회차 + 바꾼 뒤 일정', () => {
  const card = draftCard('박도윤', list, split.after);
  assert.deepEqual([card.total, card.remaining, card.note], ['총 갚을 돈 30만원', '20만원', '바꾼 뒤 일정이에요. 1회차는 냈어요']);
  assert.deepEqual(card.bars.map((bar) => bar.state), ['paid', 'current', 'future', 'future']);
  assert.equal(draftCard('박도윤', { ...list, installments: [] }, split.after).note, '바꾼 뒤 일정이에요');
});

test('보내기 전 확인: 되고 안 되고는 서버 값, 이유 글', () => {
  assert.deepEqual(checkRows({ items: [split], checks: okChecks }, false).map((row) => row.text), ['남은 돈 20만원 그대로', '마지막 갚는 날 3/31 그대로', '갚는 날마다 있는 돈으로 낼 수 있어요']);
  assert.equal(blockedReason({ items: [split], checks: okChecks }), null);
  assert.equal(blockedReason({ items: [split], checks: { ...okChecks, payable: false, payableReason: '2/28에 있는 돈보다 8천원 많아요' } }), '2/28에 있는 돈보다 8천원 많아요');
  assert.equal(blockedReason({ items: [split], checks: { ...okChecks, payable: false } }), '갚는 날 있는 돈으로 낼 수 없어요');
  assert.equal(blockedReason({ items: [split], checks: { ...okChecks, totalSame: false } }), '남은 돈과 합계가 달라요');
  assert.equal(blockedReason({ items: [split], checks: { ...okChecks, lastDateSame: false } }), '마지막 갚는 날이 3/31로 바뀌어요');
  assert.equal(changesLeftText({ changesMax: 3, changesUsed: 1 }), '변경 2번 남음');
  assert.equal(changesLeftText({ changesMax: 3, changesUsed: 4 }), '변경 0번 남음');
  assert.deepEqual([peopleWord(2), peopleWord(3), peopleWord(5)], ['두 분', '세 분', '5분']);
});

test('낼 수 있는지 확인하지 못함(INCOME_UNKNOWN): 낼 수 있다고도 없다고도 하지 않고 막지 않는다. 안 된다는 서버 값이 먼저', () => {
  const unknown = [{ contractId: 2 }, { code: 'INCOME_UNKNOWN' }];
  assert.deepEqual([isIncomeUnknown(unknown), isIncomeUnknown([{ code: 'REVISE_DECLINED' }, '정유나']), isIncomeUnknown(undefined)], [true, false, false]);
  const option = { items: [split], checks: okChecks };
  assert.deepEqual(checkRows(option, true).map((row) => row.state), ['ok', 'ok', 'unknown']);
  assert.equal(checkRows(option, true)[2].text, '갚는 날 낼 수 있는지 확인하지 못했어요');
  assert.equal(blockedReason(option), null);
  const short = { items: [split], checks: { ...okChecks, payable: false } };
  assert.deepEqual([checkRows(short, true)[2].state, checkRows(short, true)[2].text], ['bad', '갚는 날 있는 돈으로 낼 수 없어요']);
});

test('보낸 것: 열린 요청의 값만 쓰고, 모르면 초안으로 채우지 않는다', () => {
  const real = change('PENDING', { before, after: postpone.after, message: '3/5에 한 번에 보낼게요.' });
  assert.deepEqual(sentItem(real), { before, after: postpone.after, message: '3/5에 한 번에 보낼게요.' });
  assert.equal(sentItem({ ...real, message: undefined })?.message, '', '말 없이 보냈으면 말이 없다');
  assert.equal(sentItem(null), null);
  assert.equal(sentItem(undefined), null);
  assert.equal(sentItem(change('PENDING', { requesterRole: 'LENDER', after: [] })), null, '상대가 보낸 요청은 내가 보낸 것이 아니다');
});

test('막힌 안은 그 안만, 거두려는 사이 끝난 요청은 답했는지로 나눈다', () => {
  assert.notEqual(optionKey('d1', [split]), optionKey('d1', [postpone]));
  assert.equal(optionKey('d1', [split]), optionKey('d1', [{ ...split }]));
  assert.notEqual(optionKey('d1', [split]), optionKey('d2', [split]));
  assert.deepEqual((['ACCEPTED', 'REJECTED', 'APPLIED', 'EXPIRED', 'WITHDRAWN'] as const).map(endedBy), ['answered', 'answered', 'answered', 'quiet', 'quiet']);
});

test('다른 안 보기: 끝까지 보면 처음 안으로', () => {
  const option = { title: '날짜만 미뤄요', kind: 'POSTPONE', items: [postpone], checks: okChecks } as AssistantDraft['options'][number];
  const value = draft('READY', [split], [option]);
  assert.equal(draftOptionAt(value, 0).title, '2회차를 둘로 나눠요');
  assert.equal(draftOptionAt(value, 1).title, '날짜만 미뤄요');
  assert.equal(draftOptionAt(value, 7).title, '2회차를 둘로 나눠요');
  assert.deepEqual([nextOptionIndex(1, 0), nextOptionIndex(1, 1), nextOptionIndex(0, 0)], [1, 0, 0]);
});

test('요청안 말풍선: b6 보낼 수 없음이 b11, s4 보다 먼저', () => {
  assert.deepEqual(draftBubble('박도윤', false, false), { lead: '도윤님께 보낼 요청안', title: '요청안을\n만들었어요' });
  assert.equal(draftBubble('박도윤', true, true).title, '이대로는\n보낼 수 없어요');
  assert.deepEqual(draftBubble('박도윤', false, true), { lead: '도윤님 이유를 넣었어요', title: '다시 짠\n요청안이에요' });
});

test('b5 안내: 문자열 이름, 약속 번호, 문장(이름 모름)', () => {
  const contracts = [doyun, yuna];
  assert.equal(warningView([], contracts, ['박도윤'], true), null);
  assert.equal(warningView(undefined, contracts, ['박도윤'], true), null);
  assert.equal(warningView(['정유나'], contracts, ['박도윤'], true)?.title, '유나님 약속은 불러오지 못했어요');
  assert.equal(warningView([{ contractId: 2 }], contracts, ['박도윤'], true)?.title, '유나님 약속은 불러오지 못했어요');
  assert.equal(warningView(['일부 약속을 읽지 못함'], contracts, ['박도윤'], true)?.title, '일부 약속은 불러오지 못했어요');
  assert.deepEqual(warningView([{ contractId: 2 }], contracts, ['박도윤'], true)?.lines, ['그래서 도윤님 약속만 바꾸는 안이에요', '못 불러온 약속 때문에 돈이 모자랄 수 있어요']);
});

test('질문 모양: 무엇을 묻는지는 topic, 첫 번째 답은 있을 때만. topic 이 없으면 앞 답으로 고른다', () => {
  const base = { questionId: 'q', text: '?', chips: [], recentIncome: [{ date: '2027-02-05', amount: 420_000 }] };
  const income = { title: null, dates: '2/5에 들어왔어요' };
  const ONE = '하나만 물어볼게요';
  const MORE = '하나 더 물어볼게요';
  // 서버는 앞 답을 주지 않고, 들어온 돈은 어느 질문에나 준다
  assert.deepEqual(questionView({ ...base, topic: 'SHARE_DELAY' }), { lead: ONE, sharing: true, answer: null, income: null });
  assert.deepEqual(questionView({ ...base, topic: 'SHARE_DELAY', previousAnswer: '3/5 월급' }), { lead: MORE, sharing: true, answer: '3/5에 월급이 들어와요', income: null });
  assert.deepEqual(questionView({ ...base, topic: 'NEXT_INCOME_DATE' }), { lead: ONE, sharing: false, answer: null, income });
  assert.deepEqual(questionView({ ...base, topic: 'NEXT_INCOME_DATE', previousAnswer: '이 약속만 바꿔요' }), { lead: MORE, sharing: false, answer: '이 약속만 바꿔요', income });
  assert.deepEqual(questionView(base), { lead: ONE, sharing: false, answer: null, income });
  assert.deepEqual(questionView({ ...base, previousAnswer: '3/5 월급' }), { lead: MORE, sharing: true, answer: '3/5에 월급이 들어와요', income: null });
});

test('같이 바꿀지 묻는 약속: 고르지 않은 약속이 하나일 때만 안다', () => {
  const contracts = [1, 2, 3].map((contractId) => ({ contractId }));
  assert.equal(otherContractId('SHARE_DELAY', [1], contracts.slice(0, 2)), 2);
  assert.equal(otherContractId('SHARE_DELAY', [1, 2], contracts), 3, '같이 고른 약속을 묻는 것이 아니다');
  assert.equal(otherContractId('SHARE_DELAY', [1], contracts), undefined, '둘이면 어느 쪽인지 모른다');
  assert.equal(otherContractId('SHARE_DELAY', [1, 2], contracts.slice(0, 2)), 2);
  assert.equal(otherContractId(undefined, [1, 2], contracts), 2);
  assert.equal(otherContractId(undefined, [1], contracts), 2);
});

test('다시 부탁을 들어줄 수 없음(REVISE_DECLINED): 못 불러온 약속으로 세지 않고, 같이 오면 두 뜻이 모두 보인다', () => {
  const contracts = [doyun, yuna];
  const show = (...warnings: AssistantWarning[]) => warningView(warnings, contracts, ['박도윤'], true);
  const DECLINED = { code: 'REVISE_DECLINED' };
  const title = '그 부탁대로는 바꿀 수 없어요';
  const kept = '전에 짠 요청안을 그대로 보여 드려요';
  const lost = ['유나님 약속은 불러오지 못했어요', '그래서 도윤님 약속만 바꾸는 안이에요', '못 불러온 약속 때문에 돈이 모자랄 수 있어요'];
  assert.deepEqual(show(DECLINED), { title, lines: [kept] });
  assert.deepEqual(show(DECLINED, DECLINED), { title, lines: [kept] });
  assert.deepEqual(show({ contractId: 2, lenderName: '정유나' }, DECLINED), { title, lines: [kept, ...lost] });
  assert.deepEqual(show({ contractId: 2 }, DECLINED, { contractId: 2, lenderName: '정유나' }, DECLINED), { title, lines: [kept, ...lost] }, '같은 경고가 두 번 와도 한 번만');
  assert.equal(show({ code: 'SOMETHING_NEW' }), null, '모르는 code 를 못 불러왔다고 하지 않는다');
  const INCOME = { code: 'INCOME_UNKNOWN' };
  const income = ['낼 수 있는지 확인하지 못했어요', '지난 3달 들어온 돈을 찾지 못했어요', '갚는 날에 낼 돈이 있을지 보고 보내 주세요'];
  assert.deepEqual(show(INCOME), { title: income[0], lines: income.slice(1) });
  assert.deepEqual(show(INCOME, { contractId: 2 }), { title: lost[0], lines: [...lost.slice(1), ...income] });
  assert.deepEqual(show(INCOME, DECLINED), { title, lines: [kept, ...income] });
  assert.deepEqual(show({ contractId: 2 }, INCOME, DECLINED, INCOME), { title, lines: [kept, ...lost, ...income] }, '셋이 모두 와도 다 보인다');
  assert.equal(warningView([INCOME], contracts, ['박도윤'], false), null, '낼 수 없다고 한 안에는 말하지 않는다');
});

test('b11 거절 줄: 요청안에 거절된 약속이 있고 이유가 있을 때만', () => {
  const value = latest({ lastRejection: rejection });
  assert.deepEqual(rejectedLine(value, [split]), { title: '도윤님이 거절했어요: 「3/5는 어려워요」', note: '이 이유를 넣어 다시 짰어요' });
  assert.equal(rejectedLine(value, [{ ...split, contractId: 2 }]), null);
  assert.equal(rejectedLine(latest({ lastRejection: { ...rejection, reason: null } }), [split]), null);
  assert.equal(rejectedLine(latest({ lastRejection: { ...rejection, answer: 'REJECTED', reason: null } }), [split]), null);
  assert.equal(rejectedLine(latest({ lastRejection: { ...rejection, answer: 'EXPIRED' } }), [split]), null, '기한이 지난 것을 거절이라 하지 않는다');
  assert.ok(rejectedLine(latest({ lastRejection: { ...rejection, answer: 'REJECTED' } }), [split]));
});

test('남은 시간: 시간, 한 시간 아래는 분, 지났거나 모르면 없음', () => {
  const now = Date.parse('2027-02-21T00:00:00Z');
  assert.equal(hoursLeft('2027-02-21T23:59:00Z', now), '23시간');
  assert.equal(hoursLeft('2027-02-21T00:40:30Z', now), '40분');
  assert.equal(hoursLeft('2027-02-21T00:00:30Z', now), '1분');
  assert.equal(hoursLeft('2027-02-21T00:00:00Z', now), null);
  assert.equal(hoursLeft(undefined, now), null);
});

test('질문 칩: 「직접 쓸게요」는 서버가 주지 않아도 끝에 하나, 두 번 나오지 않는다', () => {
  assert.deepEqual(answerChips(['2/5 월급', '잘 모르겠어요']), ['2/5 월급', '잘 모르겠어요', '직접 쓸게요']);
  assert.deepEqual(answerChips(['2/5 월급', '직접 쓸게요']), ['2/5 월급', '직접 쓸게요']);
  assert.deepEqual(answerChips(['직접  쓸게요 ', '2/5 월급', '직접쓸게요']), ['2/5 월급', '직접 쓸게요'], '띄어쓰기만 다르면 같은 칩');
  assert.deepEqual(answerChips([]), ['직접 쓸게요']);
});

test('보낸 약속만: 두 장 가운데 한 장짜리 안을 보냈으면 보내지 않은 약속을 뺀다', () => {
  const items = [split, { ...split, contractId: 2 }];
  const ids = (changes: Record<number, ChangeRequest | null>, batch?: Parameters<typeof onlySent>[2]) => onlySent({ items, options: [] }, (id) => changes[id], batch).map((item) => item.contractId);
  assert.deepEqual(ids({ 1: change('PENDING', { batchId: null }), 2: null }), [1]);
  assert.deepEqual(ids({ 2: change('PENDING', { batchId: null }) }), [2]);
  assert.deepEqual(ids({ 1: change('PENDING', { batchId: 7 }) }), [1, 2], '묶음이면 둘 다. 하나를 아직 못 읽었어도');
  assert.deepEqual(ids({}), [1, 2], '아직 모르면 요청안 그대로');
  assert.deepEqual(ids({ 1: change('PENDING', { batchId: null, requesterRole: 'LENDER' }) }), [1, 2]);
  assert.deepEqual(ids({}, { items: [{ contractId: 2 }] } as unknown as Parameters<typeof onlySent>[2]), [2], '묶음 상태에 있는 약속만');
  const two = latest({ draft: { ...draft('SENT'), items } });
  assert.equal(view(two, { changeOf: (id) => (id === 1 ? change('PENDING', { batchId: null }) : null) }).kind, 'sent');
  assert.equal(view(two, { changeOf: (id) => (id === 1 ? change('ACCEPTED', { batchId: null }) : null) }).kind, 'sign');
  assert.equal(view(two, { batchId: 7, changeOf: () => change('PENDING', { batchId: 7 }) }).kind, 'batch');
});

test('보낼 값: after 를 고치지 않고 그대로', () => {
  assert.deepEqual(sendItems('d1', [split]), [{ contractId: 1, type: 'SPLIT', newSchedule: split.after, message: split.message, source: 'AI', assistantDraftId: 'd1' }]);
});

test('보낸 것 확인: 요청안이 SENT 거나, 같은 일정의 내 요청이 열려 있을 때만', () => {
  const ready = latest({ draft: draft('READY') });
  const one = { draftId: 'd1', items: [split] };
  const mine = (extra: Partial<ChangeRequest> = {}) => change('PENDING', { after: split.after, batchId: null, ...extra });
  assert.equal(sendResult(one, latest({ draft: draft('SENT') }), []), 'sent');
  assert.equal(sendResult(one, latest({ draft: { ...draft('SENT'), draftId: 'd2' } }), [null]), 'not');
  assert.equal(sendResult(one, ready, [undefined]), 'not');
  assert.equal(sendResult(one, ready, [mine()]), 'sent');
  const shuffled = [...split.after].reverse().map((row) => ({ ...row, label: `${row.label}회차`, dueDate: `${row.dueDate}T00:00:00Z` }));
  assert.equal(sendResult(one, ready, [mine({ after: shuffled })]), 'sent', '순서나 표기가 달라도 날짜와 금액이 같으면 같은 안');
  assert.equal(sendResult(one, ready, [mine({ after: postpone.after })]), 'other', '다른 기기에서 보낸 다른 안');
  assert.equal(sendResult(one, ready, [mine({ source: 'MANUAL' })]), 'other');
  assert.equal(sendResult(one, null, [mine({ requesterRole: 'LENDER' })]), 'other', '상대가 보낸 요청은 내 것이 아니다');
  const both = { draftId: 'd1', items: [split, { ...split, contractId: 2 }] };
  assert.equal(sendResult(both, ready, [mine({ batchId: 7 }), mine({ batchId: 7 })]), 'sent');
  assert.equal(sendResult(both, ready, [mine({ batchId: 7 }), null]), 'part', '한 약속만 보이면 아직 모른다');
  assert.equal(sendResult(both, ready, [mine({ batchId: 7 }), mine({ batchId: 8 })]), 'other');
  assert.equal(sendResult(both, ready, [mine(), mine()]), 'other', '따로 보낸 요청 둘은 이 묶음이 아니다');
  assert.equal(sendResult(both, ready, [null, null]), 'not');
});

test('보냄 소식이 늦은 요청안: 약속 상세에 이 안이 열려 있으면 보낸 것, 보냄으로 바꾸는 것은 READY 인 그 요청안만', () => {
  const mine = (extra: Partial<ChangeRequest> = {}) => change('PENDING', { after: split.after, batchId: null, ...extra });
  const two = { ...split, contractId: 2 };
  const option = { ...draft('READY'), items: [split] };
  const both = { ...draft('READY'), draftId: 'd1', items: [split, two], options: [option] };
  const by = (one: ChangeRequest | null | undefined, other: ChangeRequest | null | undefined) => sentOpen(both, (id) => (id === 1 ? one : other));
  assert.equal(by(mine({ batchId: 7 }), mine({ batchId: 7 })), true);
  assert.equal(by(mine(), null), true, '「다른 안」을 한 분께만');
  assert.equal(by(mine({ batchId: 7 }), null), false, '묶음의 일부만 보임');
  assert.equal(by(null, null), false);
  assert.equal(by(undefined, undefined), false, '못 읽음');
  assert.equal(by(mine({ after: before }), null), false, '다른 일정');
  assert.equal(by(mine({ source: 'MANUAL' }), null), false, '직접 보낸 요청');
  const ready = latest({ draft: { ...draft('READY'), draftId: 'd1' } });
  assert.equal(withSent(ready, 'd1').draft?.status, 'SENT');
  assert.equal(withSent(ready, 'd2'), ready);
  assert.equal(withSent(ready, null), ready);
  assert.equal(withSent(undefined, 'd1'), undefined);
  for (const status of ['SENT', 'REJECTED', 'DONE', 'DISCARDED'] as const) {
    const value = latest({ draft: { ...draft(status), draftId: 'd1' } });
    assert.equal(withSent(value, 'd1'), value, status);
  }
});

test('사라진 요청이 어떻게 끝났는지: 이력에서 그 번호의 것만, 못 읽었거나 없으면 모름', () => {
  const group = (...requests: ChangeRequest[]) => ({ changeGroupId: 1, status: 'OPEN' as const, reproposeUntil: null, requests });
  const history = { groups: [group(change('PENDING', { changeId: 3 })), group(change('WITHDRAWN', { changeId: 1 }), change('REJECTED', { changeId: 2 }))] };
  assert.deepEqual([1, 2, 3, 4].map((id) => requestStatus(history, id)), ['WITHDRAWN', 'REJECTED', 'PENDING', undefined]);
  assert.equal(requestStatus(undefined, 1), undefined);
});

test('오류 → 알림창: 총괄 결정 표', () => {
  const outcome = (code: string, action: HelperAction = 'send', status = 409, details?: unknown) => helperOutcome({ code, status, details, message: '' } as unknown as ApiError, action);
  const dialogs = {
    RUN_IN_PROGRESS: 'a3',
    CHANGE_LIMIT_EXCEEDED: 'a6',
    SPLIT_LIMIT_EXCEEDED: 'a6',
    CHANGE_ALREADY_OPEN: 'a7',
    REPAYMENT_IN_PROGRESS: 'a8',
    SAME_AS_REJECTED: 'a10',
    REQUEST_LIMIT_EXCEEDED: 'a12',
    SOMETHING_ELSE: 'a11',
  };
  for (const [code, dialog] of Object.entries(dialogs)) assert.deepEqual(outcome(code), { kind: 'dialog', dialog, contractId: null }, code);
  assert.deepEqual(outcome('CHANGE_ALREADY_OPEN', 'send', 409, { contractId: 2 }), { kind: 'dialog', dialog: 'a7', contractId: 2 });
  assert.deepEqual(outcome('SCHEDULE_INVALID', 'send', 422), { kind: 'invalid' });
  assert.deepEqual(outcome('CONTRACT_NOT_SELECTABLE', 'start'), { kind: 'reload', toast: '지금은 고를 수 없는 약속이에요' });
  for (const code of ['ASSISTANT_DISABLED', 'CONSENT_REQUIRED', 'IDEMPOTENCY_KEY_REUSED', 'REQUEST_IN_PROGRESS', 'RUN_NOT_WAITING_ANSWER', 'RUN_NOT_FOUND', 'DRAFT_NOT_FOUND']) {
    assert.deepEqual(outcome(code, 'answer'), { kind: 'reload', toast: null }, code);
  }
  assert.deepEqual(outcome('INVALID_STATE', 'answer'), { kind: 'reload', toast: null }, '이미 답한 질문(옛 RUN_NOT_WAITING_ANSWER)과 같다');
  assert.deepEqual(outcome('CONSENT_REQUIRED', 'start', 422), outcome('ASSISTANT_DISABLED', 'start'), '도우미가 꺼짐: 옛 이름과 같다');
  assert.deepEqual(outcome('INVALID_STATE', 'cancel'), { kind: 'dialog', dialog: 'a5', contractId: null });
  assert.deepEqual(outcome('INVALID_STATE', 'stop'), { kind: 'reload', toast: null });
  assert.deepEqual(outcome('INVALID_STATE', 'discard'), { kind: 'reload', toast: null });
  for (const action of ['send', 'revise'] as const) {
    assert.deepEqual(outcome('INVALID_STATE', action), { kind: 'reload', toast: '그사이 내용이 바뀌었어요' }, `${action}: 연결 문제가 아니라 a11 이 아니다`);
  }
  assert.deepEqual(outcome('UNAUTHORIZED', 'send', 401), { kind: 'none' });
  assert.deepEqual([0, 429, 500, 503, 409, 404].map((status) => isUnknownResult({ status })), [true, true, true, true, false, false]);
});
