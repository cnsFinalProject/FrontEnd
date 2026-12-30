// 도우미(F5d) 목업과 변경 요청 목업 시험: 단계 → 질문 → 요청안 → 보내기 → 답, 상황 스위치. 주인 탁유진(15번)

import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';

import type { ContractDetail, CreateChangeRequest, InstallmentList } from '../../../types/index.ts';
import { mockAssistantMemories, mockAssistantSettings, resetAssistantMock } from './assistant.ts';
import { answerMockChange, lastMockChange, mockCancelBatch, mockChangeBatch, mockChangeHistory, mockWithdrawChange, setMockChangeLimits, withMockChangeDocuments, withMockChanges } from './change.ts';
import {
  beforeWithdraw,
  HELPER_DOYUN_CONTRACT_ID as DOYUN,
  HELPER_SCENARIOS,
  HELPER_STEP_MS,
  HELPER_YUNA_CONTRACT_ID as YUNA,
  helperStoryContract,
  helperStoryDocuments,
  helperStoryList,
  mockAnswerRun,
  mockAssistantLatest,
  mockDiscardDraft,
  mockHelperNow,
  mockHelperToday,
  mockReviseDraft,
  mockSendBatch,
  mockSendChange,
  mockStartRun,
  mockStopRun,
  resetHelperMock,
  setMockHelperEntry,
  setMockHelperScenario,
  type HelperSource,
} from './helper.ts';
import { F6G_LATE_CONTRACT_ID, repayStoryContract, repayStoryList } from './repayStory.ts';

const source: HelperSource = {
  detail: (id) => {
    const found = helperStoryContract(id) ?? repayStoryContract(id);
    return found ? withMockChanges(found) : null;
  },
  list: (id) => helperStoryList(id) ?? repayStoryList(id),
};

let clock = 0;
const latest = () => mockAssistantLatest(false, source, clock);
const step = (count: number) => {
  clock += count * HELPER_STEP_MS;
};
const start = (ids: number[], key = `key-${clock}`) => mockStartRun(false, ids, key, source, clock);
const fails = (code: string, work: () => unknown) => assert.throws(work, (error: { code?: string }) => error.code === code, code);
const answer = (value: string, remember = false) => {
  const { run, question } = latest();
  return mockAnswerRun(run?.runId ?? '', { questionId: question?.questionId ?? '', value, remember }, source, clock);
};
const sendNow = () => {
  const { draft } = latest();
  assert.ok(draft);
  const items = draft.items.map((item) => ({ contractId: item.contractId, type: 'SPLIT' as const, newSchedule: item.after, message: item.message, source: 'AI' as const, assistantDraftId: draft.draftId }));
  return items.length > 1 ? mockSendBatch(items, draft.draftId, source) : mockSendChange(items[0].contractId, items[0], source);
};
const at = (scenario: string) => {
  setMockHelperScenario(scenario);
  return latest();
};

afterEach(() => {
  clock = 0;
  resetHelperMock();
  resetAssistantMock();
});

test('처음: 켜져 있고 실행 없음, 약속 둘, 모자란 돈은 낼 돈에서 있는 돈을 뺀 것', () => {
  const value = latest();
  assert.equal(value.run, null);
  assert.deepEqual(value.contracts.map((item) => [item.lenderName, item.statusLine, item.selectable]), [
    ['박도윤', '2만 8천원 모자람', true],
    ['정유나', null, true],
  ]);
  assert.deepEqual(value.contracts[0].shortfall, { date: '2027-02-28', needed: 100_000, balance: 72_000, lacking: 28_000 });
  assert.equal(value.contracts[1].shortfall, null);
});

test('한 약속: 단계 셋 → 질문 → 답 → 단계 둘 → 요청안(남은 돈과 마지막 날 그대로)', () => {
  start([DOYUN]);
  assert.equal(latest().run?.status, 'RUNNING');
  assert.deepEqual(latest().run?.steps.map((item) => item.done), [false, false, false, false, false]);
  step(2);
  assert.equal(latest().run?.steps.filter((item) => item.done).length, 2);
  step(1);
  const asked = latest();
  assert.equal(asked.run?.status, 'NEEDS_USER');
  assert.deepEqual(asked.question?.chips, ['3/5 월급', '잘 모르겠어요', '직접 쓸게요']);
  assert.equal(asked.question?.topic, 'NEXT_INCOME_DATE');
  assert.equal(asked.question?.recentIncome.length, 3);
  answer('3/5 월급');
  assert.equal(latest().run?.status, 'RUNNING');
  assert.equal(latest().question, null);
  step(2);
  const { run, draft } = latest();
  assert.equal(run?.status, 'SUCCEEDED');
  assert.equal(draft?.status, 'READY');
  const [item] = draft?.items ?? [];
  assert.deepEqual(item.after, [
    { label: '2-1', dueDate: '2027-02-28', amount: 70_000 },
    { label: '2-2', dueDate: '2027-03-05', amount: 30_000 },
    { label: '3', dueDate: '2027-03-31', amount: 100_000 },
  ]);
  assert.equal(item.message, '도윤님, 2/28에 7만원 먼저 보내고\n3/5에 3만원 보낼게요.');
  assert.deepEqual(draft?.options.map((option) => option.kind), ['POSTPONE']);
  assert.equal(draft?.changeRequestsLeft, 3);
});

test('요청안의 changeRequestsLeft 는 서버처럼 남은 요청 횟수(변경 횟수가 아님)', () => {
  setMockHelperScenario('s4');
  setMockChangeLimits(DOYUN, { changesUsed: 2, requestsInCurrent: 1 });
  assert.equal(latest().draft?.changeRequestsLeft, 2);
});

test('두 약속: 둘째 질문에 앞의 답이 같이 오고, 「이 약속만 바꿔요」면 한 장', () => {
  start([YUNA, DOYUN]);
  step(3);
  answer('3/5 월급');
  assert.equal(latest().run?.status, 'RUNNING');
  step(1);
  assert.equal(latest().question?.text, '다른 약속도 같이 바꿀까요?');
  assert.equal(latest().question?.topic, 'SHARE_DELAY');
  assert.equal(latest().question?.previousAnswer, '3/5 월급');
  answer('이 약속만 바꿔요');
  step(2);
  assert.deepEqual(latest().draft?.items.map((item) => item.contractId), [DOYUN]);
});

test('같은 요청번호는 첫 결과를 다시 주고, 내용이 다르면 막는다. 만드는 중이면 새로 못 만든다', () => {
  const first = start([DOYUN], 'key-a');
  assert.deepEqual(start([DOYUN], 'key-a'), first);
  fails('IDEMPOTENCY_KEY_REUSED', () => start([YUNA], 'key-a'));
  fails('RUN_IN_PROGRESS', () => start([DOYUN], 'key-b'));
  fails('CONTRACT_NOT_SELECTABLE', () => start([], 'key-c'));
  fails('CONTRACT_NOT_SELECTABLE', () => start([999_999], 'key-d'));
  fails('CONSENT_REQUIRED', () => mockStartRun(true, [DOYUN], 'key-e', source, clock));
});

test('그만두기와 두 번 답하기', () => {
  const { runId } = start([DOYUN]);
  fails('INVALID_STATE', () => mockAnswerRun(runId, { questionId: 'x', value: 'y', remember: false }, source, clock));
  mockStopRun(runId, source, clock);
  assert.deepEqual([latest().run?.status, latest().run?.errorCode], ['FAILED', 'STOPPED_BY_USER']);
  fails('INVALID_STATE', () => mockStopRun(runId, source, clock));
  fails('RUN_NOT_FOUND', () => mockStopRun('other', source, clock));
});

test('기억하기는 켰을 때만 남는다', () => {
  start([DOYUN]);
  step(3);
  const before = mockAssistantMemories(false).length;
  answer('3/5 월급', true);
  const memories = mockAssistantMemories(false);
  assert.ok(memories.length >= before);
  assert.ok(memories.some((memory) => memory.lenderName === null && JSON.stringify(memory).includes('3/5 월급')));
});

test('버리기, 다시 부탁: 8만은 보낼 수 없는 안, 그 밖은 날을 늦춘 안', () => {
  const { draft } = at('s4');
  const id = draft?.draftId ?? '';
  mockReviseDraft(id, '3/5는 어려워요', 'r1', source, clock);
  step(2);
  assert.deepEqual(latest().draft?.items[0].after[1], { label: '2-2', dueDate: '2027-03-10', amount: 30_000 });
  mockReviseDraft(latest().draft?.draftId ?? '', '8만원으로', 'r2', source, clock);
  step(2);
  const tooMuch = latest().draft;
  assert.equal(tooMuch?.checks.payable, false);
  assert.equal(tooMuch?.checks.payableReason, '2/28에 있는 돈보다 8천원 많아요');
  mockDiscardDraft(tooMuch?.draftId ?? '', source, clock);
  assert.equal(latest().draft?.status, 'DISCARDED');
  fails('INVALID_STATE', () => mockDiscardDraft(tooMuch?.draftId ?? '', source, clock));
  fails('DRAFT_NOT_FOUND', () => mockDiscardDraft(id, source, clock));
});

test('다시 부탁: 새 안이 나올 때까지 앞의 안이 남고, 그만두거나 실패하면 그대로다', () => {
  const id = at('s4').draft?.draftId ?? '';
  const { runId } = mockReviseDraft(id, '3/5는 어려워요', 'r1', source, clock);
  assert.deepEqual([latest().run?.status, latest().draft?.draftId, latest().draft?.status], ['RUNNING', id, 'READY']);
  fails('RUN_IN_PROGRESS', () => mockReviseDraft(id, '또', 'r2', source, clock));
  mockStopRun(runId, source, clock);
  assert.deepEqual([latest().run?.errorCode, latest().draft?.draftId, latest().draft?.status], ['STOPPED_BY_USER', id, 'READY']);
  const before = at('a1-revise').draft?.draftId ?? '';
  mockReviseDraft(before, '3/5는 어려워요', 'r3', source, clock);
  step(2);
  assert.deepEqual([latest().run?.status, latest().draft?.draftId, latest().draft?.status], ['FAILED', before, 'READY']);
  mockReviseDraft(before, '3/5는 어려워요', 'r4', source, clock);
  step(2);
  assert.notEqual(latest().draft?.draftId, before, '다음에는 새 안');
  assert.equal(at('a1-again').draft?.status, 'REJECTED');
  start([DOYUN]);
  step(5);
  assert.deepEqual([latest().run?.status, latest().draft?.status], ['FAILED', 'REJECTED']);
});

test('두 장에서 다시 부탁하면 두 약속 모두로 다시 만든다', () => {
  for (const [scenario, checked] of [['7j', [true, true]], ['7j-added', [true, false]]] as const) {
    for (const [text, payable] of [['3/5는 어려워요', true], ['8만원으로', false]] as const) {
      const id = at(scenario).draft?.draftId ?? '';
      mockReviseDraft(id, text, `${scenario}-${text}`, source, clock);
      step(2);
      const { draft } = latest();
      assert.notEqual(draft?.draftId, id);
      assert.deepEqual(draft?.items.map((item) => [item.contractId, item.checked]), [[DOYUN, checked[0]], [YUNA, checked[1]]], `${scenario} ${text}`);
      assert.equal(draft?.checks.payable, payable);
    }
  }
});

test('들어줄 수 없는 부탁(줄이기, 빼기): 앞의 요청안이 그대로 남고 앞 경고 뒤에 REVISE_DECLINED 가 붙는다. 다시 해도 한 번만', () => {
  const before = at('b5').draft;
  for (const key of ['d1', 'd2']) {
    mockReviseDraft(before?.draftId ?? '', '3회차는 빼 줘', key, source, clock);
    assert.equal(latest().run?.status, 'RUNNING');
    step(2);
    const { run, draft } = latest();
    assert.deepEqual([run?.status, run?.noShortfall, draft], ['SUCCEEDED', false, before]);
    assert.deepEqual(run?.warnings, [{ contractId: YUNA, lenderName: '정유나' }, { code: 'REVISE_DECLINED' }]);
  }
});

test('기한이 지나 끝난 이유 셋, 이유 없음', () => {
  for (const [scenario, reason] of [['b7-expired', 'ANSWER_EXPIRED'], ['b7-sign', 'SIGN_EXPIRED'], ['b7-changed', 'SCHEDULE_CHANGED'], ['b7-ended', null]] as const) {
    const { draft, lastRejection } = at(scenario);
    assert.deepEqual([draft?.status, lastRejection?.answer, lastRejection?.reason ?? null], ['REJECTED', 'EXPIRED', null], scenario);
    assert.deepEqual([lastMockChange(DOYUN)?.status, lastMockChange(DOYUN)?.endReason], ['EXPIRED', reason], scenario);
  }
});

test('보내기 → 답 기다림(고를 수 없음) → 거두면 요청안으로, 요청 횟수는 쓴 것으로', () => {
  at('s4');
  sendNow();
  const sent = lastMockChange(DOYUN);
  assert.equal(sent?.status, 'PENDING');
  assert.equal(latest().draft?.status, 'SENT');
  assert.equal(latest().contracts[0].selectable, false);
  assert.equal(latest().contracts[0].pendingChangeStatus, 'PENDING');
  assert.equal(source.detail(DOYUN)?.myAction, 'WAIT_CHANGE');
  fails('CHANGE_ALREADY_OPEN', sendNow);
  mockWithdrawChange(sent?.changeId ?? 0, mockHelperNow());
  assert.equal(latest().draft?.status, 'READY');
  assert.equal(source.detail(DOYUN)?.changeLimits?.requestsInCurrent, 1);
  assert.equal(source.detail(DOYUN)?.pendingChange ?? null, null);
  fails('INVALID_STATE', () => mockWithdrawChange(sent?.changeId ?? 0, mockHelperNow()));
  fails('CHANGE_NOT_FOUND', () => mockWithdrawChange(1, mockHelperNow()));
});

test('수락: 서명할 차례와 새 차용증, 원래 차용증은 그대로', () => {
  assert.equal(at('b8').contracts[0].pendingChangeStatus, 'ACCEPTED');
  assert.equal(source.detail(DOYUN)?.myAction, 'SIGN_CHANGE');
  const documents = withMockChangeDocuments(DOYUN, helperStoryDocuments(DOYUN));
  const signed = documents?.items.filter((item) => item.kind === 'SIGNED') ?? [];
  assert.equal(signed.length, 2);
  assert.equal(signed[0].superseded, false);
  assert.ok(signed[1].docNo.endsWith('-2'));
  assert.equal(signed[1].signedAt, null);
});

test('거절: 이유와 다시 요청 기한, 같은 안은 다시 못 보내고, 다시 짠 안은 보낼 수 있다', () => {
  const rejected = at('b7');
  assert.equal(mockHelperToday(), '2027-02-22');
  assert.deepEqual(rejected.lastRejection, { contractId: DOYUN, date: '2027-02-22', answer: 'REJECTED', reason: '3/5는 어려워요' });
  const detail = source.detail(DOYUN) as ContractDetail;
  assert.equal(mockChangeHistory(detail).groups[0].reproposeUntil, '2027-02-27');
  const same = lastMockChange(DOYUN);
  fails('SAME_AS_REJECTED', () => mockSendChange(DOYUN, { type: 'SPLIT', newSchedule: same?.after ?? [], message: '' }, source));
  assert.equal(at('b11').draft?.status, 'READY');
  sendNow();
  assert.equal(lastMockChange(DOYUN)?.requestNo, 2);
});

test('서버 검사: 횟수, 합계, 지난 날짜', () => {
  const { draft } = at('s4');
  const body: CreateChangeRequest = { type: 'SPLIT', newSchedule: draft?.items[0].after ?? [], message: '' };
  fails('SCHEDULE_INVALID', () => mockSendChange(DOYUN, { ...body, newSchedule: body.newSchedule.slice(1) }, source));
  fails('SCHEDULE_INVALID', () => mockSendChange(DOYUN, { ...body, newSchedule: [{ ...body.newSchedule[0], dueDate: '2027-02-20' }, ...body.newSchedule.slice(1)] }, source));
  setMockChangeLimits(DOYUN, { requestsInCurrent: 3 });
  fails('REQUEST_LIMIT_EXCEEDED', () => mockSendChange(DOYUN, body, source));
  setMockChangeLimits(DOYUN, { splitsUsed: 3 });
  fails('CHANGE_LIMIT_EXCEEDED', () => mockSendChange(DOYUN, body, source));
  setMockChangeLimits(DOYUN, { changesUsed: 3 });
  fails('CHANGE_LIMIT_EXCEEDED', () => mockSendChange(DOYUN, body, source));
  fails('CONTRACT_NOT_FOUND', () => mockSendChange(1, body, source));
});

test('묶음: 하나가 안 되면 하나도 안 나가고, 거두면 모두, 한 분이 거절하면 끝', () => {
  at('7j');
  setMockChangeLimits(YUNA, { changesUsed: 3 });
  fails('CHANGE_LIMIT_EXCEEDED', sendNow);
  assert.equal(lastMockChange(DOYUN), null);
  at('7j');
  const { batchId } = sendNow() as { batchId: number };
  const nameOf = (id: number) => source.detail(id)?.peer?.name ?? '';
  assert.deepEqual(mockChangeBatch(batchId, nameOf).items.map((item) => [item.lenderName, item.status]), [['박도윤', 'PENDING'], ['정유나', 'PENDING']]);
  mockCancelBatch(batchId, mockHelperNow());
  assert.equal(mockChangeBatch(batchId, nameOf).endReason, 'WITHDRAWN');
  assert.equal(latest().draft?.status, 'READY');
  fails('INVALID_STATE', () => mockCancelBatch(batchId, mockHelperNow()));
  fails('BATCH_NOT_FOUND', () => mockCancelBatch(1, mockHelperNow()));
  at('7k');
  const change = lastMockChange(YUNA);
  answerMockChange(change?.changeId ?? 0, 'REJECTED', mockHelperNow(), { reason: '어려워요' });
  assert.equal(mockChangeBatch(change?.batchId ?? 0, nameOf).endReason, 'REJECTED');
  assert.equal(latest().draft?.status, 'REJECTED');
  at('7k-all');
  const accepted = lastMockChange(YUNA)?.batchId ?? 0;
  assert.ok(mockChangeBatch(accepted, nameOf).signDueAt, '모두 수락하면 서명 기한');
  mockCancelBatch(accepted, mockHelperNow());
  assert.deepEqual([lastMockChange(DOYUN)?.status, lastMockChange(YUNA)?.status], ['WITHDRAWN', 'WITHDRAWN'], '확정 전이면 모두 수락한 뒤에도 거둔다');
  assert.equal(latest().draft?.status, 'READY');
});

test('저절로 일어날 일(7k-live, 7k-a4)은 예약할 때의 요청에만: 취소하거나 다시 보낸 요청은 바꾸지 않는다', () => {
  const statuses = () => [lastMockChange(DOYUN)?.status, lastMockChange(YUNA)?.status];
  const after = (ms: number) => {
    clock += ms;
    return latest().draft?.status;
  };
  for (const scenario of ['7k-live', '7k-a4']) {
    at(scenario);
    mockCancelBatch(lastMockChange(DOYUN)?.batchId ?? 0, mockHelperNow());
    assert.equal(after(8_000), 'READY', scenario);
    assert.deepEqual(statuses(), ['WITHDRAWN', 'WITHDRAWN'], scenario);
    at(scenario);
    mockCancelBatch(lastMockChange(DOYUN)?.batchId ?? 0, mockHelperNow());
    sendNow();
    for (const ms of [8_000, 12_000, 12_000]) {
      assert.equal(after(ms), 'SENT', scenario);
      assert.deepEqual(statuses(), ['PENDING', 'PENDING'], scenario);
    }
  }
  // 그대로 두면 예약한 대로 바뀐다
  at('7k-live');
  after(8_000);
  assert.deepEqual(statuses(), ['ACCEPTED', 'PENDING']);
  after(12_000);
  assert.deepEqual(statuses(), ['PENDING', 'PENDING']);
  after(12_000);
  assert.deepEqual(statuses(), ['ACCEPTED', 'ACCEPTED']);
  at('7k-a4');
  assert.equal(after(6_000), 'REJECTED');
});

test('묶음이 끝난 까닭: 거절(이유 있음, 없음), 답 기한, 서명 기한, 남은 돈이 바뀜', () => {
  const nameOf = (id: number) => source.detail(id)?.peer?.name ?? '';
  for (const [scenario, reason, status] of [['7l', 'REJECTED', 'REJECTED'], ['7l-noreason', 'REJECTED', 'REJECTED'], ['7l-expired', 'EXPIRED', 'EXPIRED'], ['7l-sign', 'SIGN_EXPIRED', 'EXPIRED'], ['7l-changed', 'SCHEDULE_CHANGED', 'EXPIRED']] as const) {
    assert.equal(at(scenario).draft?.status, 'REJECTED', scenario);
    const changes = [lastMockChange(DOYUN), lastMockChange(YUNA)];
    const batch = mockChangeBatch(changes[0]?.batchId ?? 0, nameOf);
    assert.deepEqual([batch.status, batch.endReason], ['CANCELLED', reason], scenario);
    assert.ok(batch.endedAt, scenario);
    assert.ok(changes.some((change) => change?.status === status), scenario);
  }
});

test('묶음 보내기 상황: 오류마다 하나도 안 나가고, 7j-lost 는 저장된 채 응답을 잃는다', () => {
  for (const [scenario, code] of [['7j-a1', 'REPAYMENT_IN_PROGRESS'], ['7j-a2', 'CHANGE_ALREADY_OPEN'], ['7j-a3', 'SCHEDULE_INVALID'], ['7j-a4', 'REQUEST_LIMIT_EXCEEDED'], ['7j-limit', 'CHANGE_LIMIT_EXCEEDED'], ['7j-a5', 'VALIDATION_FAILED']] as const) {
    at(scenario);
    fails(code, sendNow);
    assert.equal(lastMockChange(DOYUN)?.requesterRole === 'BORROWER' || lastMockChange(YUNA) !== null, false, scenario);
  }
  at('7j-lost');
  assert.throws(sendNow);
  assert.ok(lastMockChange(DOYUN)?.batchId);
});

test('보내기 상황: 한 번만 그 오류로 끝나고, a11-lost 는 저장된 채 응답을 잃는다', () => {
  for (const [scenario, code] of [['a7', 'CHANGE_ALREADY_OPEN'], ['a8', 'REPAYMENT_IN_PROGRESS'], ['a9', 'SCHEDULE_INVALID'], ['a10', 'SAME_AS_REJECTED'], ['a11', 'NETWORK_ERROR'], ['a6', 'CHANGE_LIMIT_EXCEEDED'], ['a12', 'REQUEST_LIMIT_EXCEEDED']] as const) {
    at(scenario);
    fails(code, sendNow);
  }
  at('a9');
  assert.equal(source.list(DOYUN)?.remaining, 200_000);
  fails('SCHEDULE_INVALID', sendNow);
  assert.equal(source.list(DOYUN)?.remaining, 100_000, '그사이 2회차를 갚아 남은 돈이 바뀌었다');
  at('a11');
  fails('NETWORK_ERROR', sendNow);
  sendNow();
  assert.equal(latest().draft?.status, 'SENT');
  at('a11-lost');
  fails('NETWORK_ERROR', sendNow);
  assert.equal(latest().draft?.status, 'SENT');
  at('a5');
  const id = lastMockChange(DOYUN)?.changeId ?? 0;
  beforeWithdraw(id);
  fails('INVALID_STATE', () => mockWithdrawChange(id, mockHelperNow()));
});

test('켜기 전(b1), 약속 없음(b3), 고를 수 없음(b4), 모자라지 않음(b2)', () => {
  assert.equal(at('b1').assistantEnabled, false);
  assert.equal(mockAssistantSettings(false).enabled, false);
  assert.deepEqual(at('b3').contracts, []);
  // 서버처럼 답 기다림과 변경 다 씀은 statusLine 에 오지 않는다(화면 글은 domain/helper pickRow 가 채움)
  assert.deepEqual(at('b4').contracts.map((item) => [item.statusLine, item.selectable, item.pendingChangeStatus]), [['2만 8천원 모자람', false, 'PENDING'], [null, false, null]]);
  const fine = at('b2');
  assert.deepEqual([fine.run?.status, fine.run?.noShortfall, fine.contracts.some((item) => item.shortfall)], ['SUCCEEDED', true, false]);
});

test('연체 약속(b13): 오늘은 그 약속의 오늘, 밀린 회차는 날짜만 미룬다', () => {
  const value = at('b13');
  assert.equal(value.contracts[0].contractId, F6G_LATE_CONTRACT_ID);
  assert.ok(value.contracts[0].statusLine?.startsWith('연체'));
  start([F6G_LATE_CONTRACT_ID]);
  step(3);
  answer('3/5 월급');
  step(2);
  const draft = latest().draft;
  assert.equal(draft?.kind, 'POSTPONE');
  assert.ok((draft?.items[0].after[0].dueDate ?? '') > mockHelperToday());
});

test('연체 약속도 같이 고르면 두 장: 밀린 약속은 미루고 다른 약속도 빠지지 않는다', () => {
  at('b13');
  start([F6G_LATE_CONTRACT_ID, YUNA]);
  step(3);
  answer('3/5 월급');
  step(1);
  answer('같이 미뤄도 돼요');
  step(2);
  const { draft } = latest();
  assert.deepEqual(draft?.items.map((item) => [item.contractId, item.checked]), [[F6G_LATE_CONTRACT_ID, true], [YUNA, true]]);
  assert.equal(draft?.title, '요청안 2장');
  sendNow();
  assert.ok(lastMockChange(YUNA)?.batchId, '묶음으로 나간다');
});

test('묶음 서명 차례: 모두 수락하고 상대가 서명한 약속만 SIGN_CHANGE', () => {
  const actions = () => [source.detail(DOYUN)?.myAction, source.detail(YUNA)?.myAction];
  at('7k');
  assert.deepEqual(actions(), ['WAIT_CHANGE', 'WAIT_CHANGE']);
  at('7k-one');
  assert.deepEqual(actions(), ['WAIT_CHANGE', 'WAIT_CHANGE']);
  at('7k-wait-sign');
  assert.deepEqual(actions(), ['SIGN_CHANGE', 'WAIT_CHANGE']);
  at('7k-all');
  assert.deepEqual(actions(), ['SIGN_CHANGE', 'SIGN_CHANGE']);
});

test('변경 이력의 상태는 명세의 셋: 진행 중, 수락됨, 끝남', () => {
  const status = (scenario: string) => {
    at(scenario);
    return mockChangeHistory(source.detail(DOYUN) as ContractDetail).groups[0].status;
  };
  assert.deepEqual(['s5', 'b7', 'b8', 'b7-expired'].map(status), ['OPEN', 'OPEN', 'ACCEPTED', 'ENDED']);
});

test('들어온 약속 맞추기: 내가 빌린 상환 중 약속만, 다른 값은 그대로 둔다', () => {
  setMockHelperEntry(999_999, source);
  assert.equal(latest().contracts[0].contractId, DOYUN);
  start([DOYUN]);
  setMockHelperEntry(DOYUN, source);
  assert.equal(latest().run?.status, 'RUNNING', '같은 약속이면 하던 실행이 남는다');
  setMockHelperEntry(F6G_LATE_CONTRACT_ID, source);
  assert.equal(latest().contracts[0].contractId, F6G_LATE_CONTRACT_ID);
  assert.equal(latest().run, null);
});

test('모든 상황이 읽히고, 요청안은 남은 돈과 마지막 날을 바꾸지 않는다(연체 제외)', () => {
  for (const scenario of HELPER_SCENARIOS) {
    const { draft } = at(scenario);
    for (const item of draft?.items ?? []) {
      const list = source.list(item.contractId) as InstallmentList;
      assert.equal(item.after.reduce((sum, row) => sum + row.amount, 0), list.remaining, scenario);
      assert.equal(item.after.at(-1)?.dueDate, item.before.at(-1)?.dueDate, scenario);
    }
  }
});
