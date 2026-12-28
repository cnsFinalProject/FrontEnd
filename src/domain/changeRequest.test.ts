// 갚는 중 변경의 셈과 갈래(7a, 7b, 7c), 주인 진성민(4.6.1)
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { apiError } from '../api/client.ts';
import type { ChangeRequest } from '../types/index.ts';
import {
  acceptSingleCopy,
  answerQuestion,
  draftFor,
  draftFromPlan,
  draftProblem,
  gapText,
  minDateOf,
  newScheduleOf,
  rejectedResult,
  rejectSingleCopy,
  reproposeBlock,
  sameSchedule,
  sendFailure,
  withAmount,
  withDate,
  withdrawFailure,
} from './changeRequest.ts';

const second = { label: '2', dueDate: '2027-02-28', amount: 100_001 };
const third = { label: '3', dueDate: '2027-03-31', amount: 100_000 };
const open = [second, third];
const TODAY = '2027-02-10';
const change = (patch: Partial<ChangeRequest> = {}): ChangeRequest => ({
  changeId: 1, changeGroupId: 1, requestNo: 1, type: 'SPLIT', requesterRole: 'BORROWER', before: open,
  after: [{ label: '2-1', dueDate: '2027-02-28', amount: 72_001 }, { label: '2-2', dueDate: '2027-03-05', amount: 28_000 }, third],
  status: 'REJECTED', expiresAt: '2027-02-11T11:14:00Z', rejectReasonCode: null, rejectMessage: null, source: 'MANUAL',
  createdAt: '2027-02-10T11:14:00Z', answeredAt: null, appliedAt: null, batchId: null, signDueAt: null, ...patch,
});

test('처음 안은 합계가 맞고, 새 일정은 안 끝난 회차 전부', () => {
  const draft = draftFor(second, 'SPLIT', TODAY);
  assert.equal(draftProblem(second, draft, TODAY), null);
  const next = newScheduleOf(open, draft)!;
  assert.deepEqual(next.map(({ label }) => label), ['2-1', '2-2', '3']);
  assert.equal(next.reduce((sum, { amount }) => sum + amount, 0), 200_001);
  assert.equal(newScheduleOf([third], draft), null);
});

test('앞 조각을 고치면 뒤 조각이 나머지, 뒤 조각만 고치면 합계가 어긋난다', () => {
  const draft = draftFor(second, 'SPLIT', TODAY);
  assert.equal(withAmount(draft, 0, 72_001, second.amount).pieces[1].amount, 28_000);
  const off = withAmount(draft, 1, 1, second.amount);
  assert.equal(draftProblem(second, off, TODAY), 'SUM');
  assert.match(gapText(off, second.amount), /모자라요$/);
  assert.equal(draftProblem(second, withAmount(draft, 0, second.amount, second.amount), TODAY), 'AMOUNT');
});

test('앞당길 수 없고, 이미 지난 회차는 오늘부터', () => {
  const draft = draftFor(second, 'SPLIT', TODAY);
  assert.equal(draftProblem(second, withDate(draft, 0, '2027-02-27'), TODAY), 'DATE');
  assert.equal(withDate(draft, 0, '2027-03-20').pieces[1].dueDate, '2027-03-21');
  assert.equal(minDateOf(draft, second, null, TODAY), '2027-03-01');
  assert.equal(minDateOf(draft, second, 0, '2027-03-10'), '2027-03-10');
  assert.equal(draftProblem(second, { ...draft, type: 'POSTPONE', postponeTo: second.dueDate }, TODAY), 'DATE');
});

test('거절된 안을 채운다. 그사이 회차가 바뀌었으면 채우지 않는다', () => {
  const draft = draftFromPlan(open, change(), TODAY)!;
  assert.ok(sameSchedule(newScheduleOf(open, draft)!, change().after));
  assert.equal(draftFromPlan([third], change(), TODAY), null);
});

test('거절 결과: 내가 보낸 단일 요청만, 끝난 변경은 번호를 줄 때만', () => {
  const group = (one: ChangeRequest, status: 'OPEN' | 'ENDED') => ({ groups: [{ changeGroupId: 1, status, reproposeUntil: '2027-02-27', requests: [one] }] }) as Parameters<typeof rejectedResult>[0];
  assert.equal(rejectedResult(group(change(), 'OPEN'), 'BORROWER')?.reproposeUntil, '2027-02-27');
  assert.equal(rejectedResult(group(change(), 'OPEN'), 'LENDER'), null);
  assert.equal(rejectedResult(group(change({ batchId: 3 }), 'OPEN'), 'BORROWER'), null);
  assert.equal(rejectedResult(group(change(), 'ENDED'), 'BORROWER'), null);
  assert.ok(rejectedResult(group(change(), 'ENDED'), 'BORROWER', 1));
});

test('다시 제안 기한은 그날까지, 요청 3번째 거절이면 끝', () => {
  const result = { change: change(), reproposeUntil: '2027-02-27' };
  assert.equal(reproposeBlock(result, 3, '2027-02-27'), null);
  assert.equal(reproposeBlock(result, 3, '2027-02-28'), 'late');
  assert.equal(reproposeBlock({ ...result, change: change({ requestNo: 3 }) }, 3, '2027-02-27'), 'full');
});

test('보내기 실패: 결과를 모르면 저장된 요청과 견주고, 503 도 결과 모름이고 앱이 못 보낸 것만 저장 안 됨으로 본다', () => {
  const lost = apiError('TIMEOUT', '', 0);
  const mine = change({ status: 'PENDING' });
  const fresh = (pendingChange: ChangeRequest | null, status = 'REPAYING') => ({ status, myRole: 'BORROWER', pendingChange }) as Parameters<typeof sendFailure>[2];
  assert.equal(sendFailure(lost, mine.after, fresh(mine), false), 'sent');
  assert.equal(sendFailure(lost, open, fresh(mine), false), 'mine');
  assert.equal(sendFailure(lost, mine.after, fresh(null), false), 'unsure');
  assert.equal(sendFailure(lost, mine.after, fresh(null), true), 'unread');
  assert.equal(sendFailure(lost, mine.after, fresh({ ...mine, requesterRole: 'LENDER' }), false), 'theirs');
  const bounced = apiError('UPSTREAM_UNAVAILABLE', '', 503);
  assert.equal(sendFailure(bounced, mine.after, fresh(null), false), 'unsure');
  assert.equal(sendFailure(bounced, mine.after, fresh(mine), false), 'sent');
  assert.equal(sendFailure(apiError('TOKEN_REFRESH_FAILED', '', 0), mine.after, fresh(null), false), 'failed');
  assert.equal(withdrawFailure(bounced, true, false), 'unsure');
  assert.equal(sendFailure(apiError('GATEWAY_TIMEOUT', '', 504), mine.after, fresh(null), false), 'unsure');
  assert.equal(sendFailure(apiError('SAME_AS_REJECTED', '', 409), mine.after, fresh(null), false), 'same');
  assert.equal(sendFailure(lost, mine.after, fresh(null, 'COMPLETED'), false), 'moved');
  assert.equal(withdrawFailure(lost, true, false), 'unsure');
  assert.equal(withdrawFailure(lost, false, false), 'moved');
});

test('7b 글: 실제로 보내는 것만 말하고 가운데 점을 쓰지 않는다', () => {
  assert.equal(answerQuestion(change()), '2회차를 둘로\n나눠 받을까요?');
  assert.equal(rejectSingleCopy('하린님', {}).lines.length, 1);
  assert.match(rejectSingleCopy('하린님', { reasonCode: 'DATE' }).lines[1].text, /거절 이유가 가요/);
  assert.doesNotMatch(JSON.stringify(acceptSingleCopy(change())), /·/);
});
