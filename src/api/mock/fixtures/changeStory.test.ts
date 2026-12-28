// 갚는 중 변경 목업(1091, 1092)과 도우미 이야기(1071)가 요청과 적용된 일정을 섞지 않는지 본다. 주인 진성민(4.6.1~4.6.3)

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { ChangeRequest, ContractDetail, InstallmentList, ScheduleItem } from '../../../types/index.ts';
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
  mockStoryAccept,
  mockStoryReject,
  mockStorySend,
  mockStoryWithdraw,
  setChangeScenario,
} from './changeStory.ts';
import { HELPER_DOYUN_CONTRACT_ID as HELPER, helperStoryContract, helperStoryDocuments, helperStoryList } from './helper.ts';
import { helperSigned } from './signedPaper.ts';

test.beforeEach(resetChangeMock);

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
        if (side === helper) assert.deepEqual(helperSigned(HELPER, 2, () => '')?.terms.installments.slice(1), FIRST);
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
