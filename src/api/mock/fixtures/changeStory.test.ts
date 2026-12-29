// 갚는 중 변경 목업(1091, 1092)과 도우미 이야기(1071)가 요청과 적용된 일정을 섞지 않는지 본다. 주인 진성민(4.6.1~4.6.3)

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { ChangeRequest, ContractDetail, InstallmentList, ScheduleItem } from '../../../types/index.ts';
import { sha256Hex } from '../../../lib/sha256.ts';
import type { DevFlags } from '../../../store/devState.ts';
import { answerMockChange, editMockChange, lastMockChange, mockChangeHistory, mockCreateChange, mockWithdrawChange, resetChangeMock, withMockChangeDocuments, withMockChanges } from './change.ts';
import {
  CHANGE_ANSWER_CONTRACT_ID as ANSWER,
  CHANGE_ANSWER_REQUEST_ID,
  CHANGE_SEND_CONTRACT_ID as SEND,
  CHANGE_STORY_REQUEST_ID,
  changeStoryContract,
  changeStoryDocuments,
  changeStoryList,
  changeStoryOfRequest,
  changeStorySigned,
  mockStoryAccept,
  mockStoryPaperBytes,
  mockStoryReject,
  mockStorySend,
  mockStorySign,
  mockStoryWithdraw,
  setChangeScenario,
} from './changeStory.ts';
import { HELPER_DOYUN_CONTRACT_ID as HELPER, helperStoryContract, helperStoryDocuments, helperStoryList, mockAssistantLatest, mockSendChange, resetHelperMock, setMockHelperScenario } from './helper.ts';
import { helperSigned } from './signedPaper.ts';

test.beforeEach(resetHelperMock);

test('7a-wait 와 7b 를 함께 두어도 답과 거두기는 그 약속의 요청만 바꾼다', () => {
  const both = () => {
    setChangeScenario('7a-wait');
    setChangeScenario('7b');
  };
  const states = () => [SEND, ANSWER].map((id) => lastMockChange(id)?.status);
  both();
  assert.deepEqual([CHANGE_STORY_REQUEST_ID, CHANGE_ANSWER_REQUEST_ID].map(changeStoryOfRequest), [SEND, ANSWER]);
  mockStoryAccept(ANSWER);
  assert.deepEqual(states(), ['PENDING', 'ACCEPTED']);
  both();
  mockStoryReject(ANSWER, {});
  assert.deepEqual(states(), ['PENDING', 'REJECTED']);
  both();
  mockStoryWithdraw(SEND, lastMockChange(SEND)!.changeId);
  assert.deepEqual(states(), ['WITHDRAWN', 'PENDING']);
});

type Side = { detail: () => ContractDetail; list: () => InstallmentList; documents: () => ReturnType<typeof withMockChangeDocuments> };
const story: Side = {
  detail: () => withMockChanges(changeStoryContract(SEND)!),
  list: () => changeStoryList(SEND)!,
  documents: () => withMockChangeDocuments(SEND, changeStoryDocuments(SEND)),
};
const helper: Side = {
  detail: () => withMockChanges(helperStoryContract(HELPER)!),
  list: () => helperStoryList(HELPER)!,
  documents: () => withMockChangeDocuments(HELPER, helperStoryDocuments(HELPER)),
};
const rowsOf = ({ installments }: InstallmentList): ScheduleItem[] => installments.filter(({ status }) => status !== 'PAID').map(({ label, dueDate, amount }) => ({ label, dueDate, amount }));
const FIRST: ScheduleItem[] = [
  { label: '2', dueDate: '2027-03-05', amount: 100_000 },
  { label: '3', dueDate: '2027-03-31', amount: 100_000 },
];
const NEXT: ScheduleItem[] = [{ ...FIRST[0], dueDate: '2027-03-09' }, FIRST[1]];

for (const [name, side, send] of [
  ['1091', story, (newSchedule: ScheduleItem[]) => mockStorySend(SEND, { type: 'POSTPONE', newSchedule }).change],
  ['1071', helper, (newSchedule: ScheduleItem[]) => mockCreateChange({ detail: helper.detail(), list: helper.list() }, { type: 'POSTPONE', newSchedule }, '2027-02-21T03:00:00Z', '2027-02-21').change],
] as const)
  test(`${name}: 새 일정이 적용된 뒤 다음 요청을 보내고 거절되거나 거둬도 적용된 일정, 차용증, 쓴 횟수가 남는다`, () => {
    for (const end of ['reject', 'withdraw'] as const) {
      resetChangeMock();
      if (side === story) setChangeScenario('7a');
      const apply = (change: ChangeRequest) => {
        answerMockChange(change.changeId, 'ACCEPTED', '2027-02-21T04:00:00Z');
        editMockChange(change.changeId, { status: 'APPLIED', appliedAt: '2027-02-21T05:00:00Z' });
      };
      apply(send(FIRST));
      const kept = () => {
        const { contractNo, document, changeLimits } = side.detail();
        const record = side.documents()?.signatureRecord;
        assert.deepEqual(rowsOf(side.list()), FIRST);
        assert.deepEqual([contractNo, document?.version, document?.signatures.length, changeLimits?.changesUsed], ['L-20261119-0042-2', 2, 2, 1]);
        assert.deepEqual(side.documents()?.items.filter(({ kind }) => kind === 'SIGNED').map(({ docNo, superseded }) => [docNo, superseded]), [['L-20261119-0042', true], ['L-20261119-0042-2', false]]);
        // 서명 기록도 지금 차용증 것이라야 차용증 보기의 서명 줄이 보인다
        assert.equal(record?.contractNo, 'L-20261119-0042-2');
        assert.deepEqual(record?.signatures.map(({ role, signedAt }) => ({ role, signedAt })), document?.signatures);
        assert.ok(record?.signatures.every((one) => one.name));
        const [first, second] = [1, 2].map((version) => (side === helper ? helperSigned(HELPER, version, () => '') : changeStorySigned(SEND, version, () => ''))?.terms);
        assert.deepEqual([first?.amount, first?.installments[1].dueDate], [300_000, '2027-02-28']);
        assert.deepEqual(second?.installments.slice(1), FIRST);
      };
      kept();
      const second = send(NEXT);
      assert.equal(second.requestNo, 1);
      kept();
      if (end === 'reject') answerMockChange(second.changeId, 'REJECTED', '2027-02-21T06:00:00Z');
      else mockWithdrawChange(second.changeId, '2027-02-21T06:00:00Z');
      kept();
      assert.deepEqual(mockChangeHistory(side.detail()).groups.map(({ requests }) => requests.map(({ status }) => status)), [[end === 'reject' ? 'REJECTED' : 'WITHDRAWN'], ['APPLIED']]);
      // 두 번째도 적용되면 3판이다
      apply(send([{ ...FIRST[0], dueDate: '2027-03-11' }, FIRST[1]]));
      assert.deepEqual([side.detail().contractNo, side.detail().document?.version, side.documents()?.items.at(-1)?.docNo, side.detail().changeLimits?.changesUsed], ['L-20261119-0042-3', 3, 'L-20261119-0042-3', 2]);
    }
  });

test('7b-live-withdrawn: 기다리는 요청만 거두고, 그 전에 수락한 요청은 그대로 둔다', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2027-02-10T11:14:00Z') });
  const statusLater = () => {
    t.mock.timers.tick(60_000);
    changeStoryList(ANSWER);
    return lastMockChange(ANSWER)?.status;
  };
  setChangeScenario('7b-live-withdrawn');
  mockStoryAccept(ANSWER);
  assert.equal(statusLater(), 'ACCEPTED');
  setChangeScenario('7b-live-withdrawn');
  assert.equal(statusLater(), 'WITHDRAWN');
});

for (const [scenario, id] of [['7h-again', SEND], ['7e', ANSWER]] as const)
  test(`${scenario}: 다시 온 제안의 수락과 두 서명은 제안을 보낸 뒤 순서대로다`, () => {
    setChangeScenario(scenario);
    const { change } = mockStoryAccept(id);
    const { signatures } = mockStorySign(id, { version: 2, docHash: sha256Hex(mockStoryPaperBytes(id, 2)), identityVerificationId: `again-${id}` }, {} as DevFlags);
    editMockChange(change.changeId, { status: 'APPLIED' });
    const second = changeStoryContract(id)!.document!.signatures[1].signedAt;
    const times = [change.createdAt, change.answeredAt!, signatures[0].signedAt, second, change.signDueAt!].map((at) => Date.parse(at));
    assert.deepEqual(times, [...times].sort((a, b) => a - b));
  });

test('1071: 회차를 낸 뒤 남은 회차를 미뤄도 낸 회차와 원금이 남는다', () => {
  // a9: 요청안을 보내는 사이 다른 기기에서 2회차를 갚음
  const source = { detail: helper.detail, list: helper.list };
  setMockHelperScenario('a9');
  mockAssistantLatest(false, source);
  assert.throws(() => mockSendChange(HELPER, { type: 'POSTPONE', source: 'AI', newSchedule: FIRST }, source));
  const before = helper.list();
  assert.deepEqual([before.paid, before.remaining], [200_000, 100_000]);
  const { change } = mockCreateChange({ detail: helper.detail(), list: before }, { type: 'POSTPONE', newSchedule: [{ label: '3', dueDate: '2027-04-05', amount: 100_000 }] }, '2027-02-21T03:00:00Z', '2027-02-21');
  answerMockChange(change.changeId, 'ACCEPTED', '2027-02-21T04:00:00Z');
  editMockChange(change.changeId, { status: 'APPLIED', appliedAt: '2027-02-21T05:00:00Z' });
  const { principal, paid, remaining, installments } = helper.list();
  assert.deepEqual([principal, paid, remaining], [300_000, 200_000, 100_000]);
  assert.deepEqual(installments.map(({ label, status }) => [label, status]), [['1', 'PAID'], ['2', 'PAID'], ['3', 'SCHEDULED']]);
  assert.equal(new Set(installments.map(({ installmentId }) => installmentId)).size, 3);
  assert.equal(helperSigned(HELPER, 2, () => '')?.terms.amount, 300_000);
});
