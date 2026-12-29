// 갚는 중 변경의 셈과 갈래(7a, 7b, 7c), 주인 진성민(4.6.1)
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { apiError } from '../api/client.ts';
import type { ChangeRequest } from '../types/index.ts';
import {
  acceptSingleCopy,
  answerQuestion,
  canChange,
  canRepropose,
  changedPlaces,
  changedTitle,
  comparedPlaces,
  draftFor,
  draftFromPlan,
  draftProblem,
  gapText,
  maxDateOf,
  minDateOf,
  newScheduleOf,
  nextDayRow,
  nextDueOf,
  offerTitle,
  previousRequest,
  rejectedPlans,
  rejectedResult,
  rejectSingleCopy,
  reproposeBlock,
  reproposeBlockCopy,
  resentTitle,
  problemNote,
  roomNote,
  sameSchedule,
  sendCount,
  sendFailure,
  withAmount,
  withDate,
  withdrawFailure,
} from './changeRequest.ts';

const second = { label: '2', dueDate: '2027-02-28', amount: 100_001 };
const third = { label: '3', dueDate: '2027-03-31', amount: 100_000 };
const open = [second, third];
const TODAY = '2027-02-10';
/** 2회차 다음 안 끝난 회차의 날 */
const NEXT = third.dueDate;
const change = (patch: Partial<ChangeRequest> = {}): ChangeRequest => ({
  changeId: 1, changeGroupId: 1, requestNo: 1, type: 'SPLIT', requesterRole: 'BORROWER', before: open,
  after: [{ label: '2-1', dueDate: '2027-02-28', amount: 72_001 }, { label: '2-2', dueDate: '2027-03-05', amount: 28_000 }, third],
  status: 'REJECTED', expiresAt: '2027-02-11T11:14:00Z', rejectReasonCode: null, rejectMessage: null, source: 'MANUAL',
  createdAt: '2027-02-10T11:14:00Z', answeredAt: null, appliedAt: null, batchId: null, signDueAt: null, ...patch,
});

test('처음 안은 합계가 맞고, 새 일정은 안 끝난 회차 전부', () => {
  const draft = draftFor(second, 'SPLIT', TODAY, NEXT);
  assert.equal(draftProblem(second, draft, TODAY, NEXT), null);
  const next = newScheduleOf(open, draft)!;
  assert.deepEqual(next.map(({ label }) => label), ['2-1', '2-2', '3']);
  assert.equal(next.reduce((sum, { amount }) => sum + amount, 0), 200_001);
  assert.equal(newScheduleOf([third], draft), null);
});

test('앞 조각을 고치면 뒤 조각이 나머지, 뒤 조각만 고치면 합계가 어긋난다', () => {
  const draft = draftFor(second, 'SPLIT', TODAY, NEXT);
  assert.equal(withAmount(draft, 0, 72_001, second.amount).pieces[1].amount, 28_000);
  const off = withAmount(draft, 1, 1, second.amount);
  assert.equal(draftProblem(second, off, TODAY, NEXT), 'SUM');
  assert.match(gapText(off, second.amount), /모자라요$/);
  assert.equal(draftProblem(second, withAmount(draft, 0, second.amount, second.amount), TODAY, NEXT), 'AMOUNT');
});

test('앞당길 수 없고, 이미 지난 회차는 오늘부터', () => {
  const draft = draftFor(second, 'SPLIT', TODAY, NEXT);
  assert.equal(draftProblem(second, withDate(draft, 0, '2027-02-27'), TODAY, NEXT), 'DATE');
  assert.equal(withDate(draft, 0, '2027-03-20').pieces[1].dueDate, '2027-03-21');
  assert.equal(minDateOf(draft, second, null, TODAY), '2027-03-01');
  assert.equal(minDateOf(draft, second, 0, '2027-03-10'), '2027-03-10');
  assert.equal(draftProblem(second, { ...draft, type: 'POSTPONE', postponeTo: second.dueDate }, TODAY, NEXT), 'DATE');
});

test('새 날짜는 다음 안 끝난 회차보다 앞이어야 하고 같은 날도 안 된다. 마지막 회차는 끝이 없다', () => {
  const draft = draftFor(second, 'SPLIT', TODAY, NEXT);
  const postpone = (postponeTo: string) => ({ ...draft, type: 'POSTPONE' as const, postponeTo });
  assert.equal(nextDueOf(open, '2'), '2027-03-31');
  assert.equal(draftProblem(second, postpone('2027-03-30'), TODAY, NEXT), null);
  assert.equal(draftProblem(second, postpone('2027-03-31'), TODAY, NEXT), 'DATE');
  assert.equal(draftProblem(second, postpone('2027-04-15'), TODAY, NEXT), 'DATE');
  assert.equal(draftProblem(second, withDate(draft, 1, '2027-03-31'), TODAY, NEXT), 'DATE');
  assert.equal(maxDateOf(null, NEXT), '2027-03-30');
  assert.equal(maxDateOf(1, NEXT), '2027-03-30');
  // 앞 조각을 마지막 날로 골라도 뒤 조각의 날이 남는다
  assert.equal(draftProblem(second, withDate(draft, 0, maxDateOf(0, NEXT)!), TODAY, NEXT), null);
  for (const schedule of [open, [third]]) assert.equal(nextDueOf(schedule, '3'), null);
  assert.equal(maxDateOf(null, null), undefined);
  assert.equal(draftProblem(third, { ...draftFor(third, 'POSTPONE', TODAY, null), postponeTo: '2028-12-31' }, TODAY, null), null);
});

test('안 끝난 회차가 36회면 더 나누지 못하고 미루기만 된다', () => {
  const draft = draftFor(second, 'SPLIT', TODAY, NEXT);
  assert.deepEqual([draftProblem(second, draft, TODAY, NEXT, 35), draftProblem(second, draft, TODAY, NEXT, 36)], [null, 'COUNT']);
  assert.equal(draftProblem(second, { ...draft, type: 'POSTPONE' }, TODAY, NEXT, 36), null);
  assert.match(problemNote('COUNT')!, /더 나눌 수 없어요/);
});

test('두 조각의 날짜는 앞이 먼저이고 같은 날도 안 된다', () => {
  const draft = draftFor(second, 'SPLIT', TODAY, NEXT);
  assert.equal(draftProblem(second, { ...draft, pieces: [draft.pieces[0], { ...draft.pieces[1], dueDate: draft.pieces[0].dueDate }] }, TODAY, NEXT), 'DATE');
  assert.equal(draftProblem(second, { ...draft, pieces: [{ ...draft.pieces[0], dueDate: '2027-03-10' }, draft.pieces[1]] }, TODAY, NEXT), 'DATE');
  assert.equal(minDateOf(withDate(draft, 0, '2027-03-02'), second, 1, TODAY), '2027-03-03');
});

test('이미 나눈 회차: 처음 날짜는 다음 조각보다 앞, 고를 날이 없는 방법은 막고 까닭을 말한다', () => {
  const again = draftFor(second, 'SPLIT', TODAY, '2027-03-05');
  assert.deepEqual([again.pieces[1].dueDate, again.postponeTo], ['2027-03-04', '2027-03-04']);
  assert.equal(draftProblem(second, again, TODAY, '2027-03-05'), null);
  // 하루 차이면 둘 다, 이미 지난 회차가 내일 회차와 붙어 있으면 오늘로 미루기만
  for (const type of ['SPLIT', 'POSTPONE'] as const) {
    assert.equal(canChange(second, type, TODAY, '2027-03-01'), false);
    assert.equal(draftProblem(second, draftFor(second, type, TODAY, '2027-03-01'), TODAY, '2027-03-01'), 'ROOM');
  }
  assert.match(roomNote(second, TODAY, '2027-03-01')!, /다른 회차를 골라 주세요/);
  const late = draftFor(second, 'SPLIT', '2027-03-04', '2027-03-05');
  assert.deepEqual([late.type, late.postponeTo], ['POSTPONE', '2027-03-04']);
  assert.equal(draftProblem(second, late, '2027-03-04', '2027-03-05'), null);
  assert.match(roomNote(second, '2027-03-04', '2027-03-05')!, /날짜 미루기만/);
  assert.match(roomNote(second, '2027-03-04', '2027-03-05', true)!, /날짜 미뤄 주기만/);
  assert.equal(roomNote(second, TODAY, '2027-03-02'), null);
});

test('회차 하나는 1,000만 원까지', () => {
  const big = { ...second, amount: 10_000_001 };
  assert.equal(draftProblem(big, draftFor(big, 'POSTPONE', TODAY, NEXT), TODAY, NEXT), 'AMOUNT');
  const draft = draftFor(big, 'SPLIT', TODAY, NEXT);
  assert.equal(draftProblem(big, withAmount(draft, 0, 10_000_000, big.amount), TODAY, NEXT), null);
  const huge = { ...second, amount: 10_000_002 };
  assert.equal(draftProblem(huge, withAmount(draft, 0, 10_000_001, huge.amount), TODAY, NEXT), 'AMOUNT');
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
  assert.equal(rejectedResult(group(change(), 'OPEN'), 'BORROWER')?.state, 'open');
  assert.equal(rejectedResult(group(change(), 'ENDED'), 'BORROWER', 1)?.state, 'late');
  // 뒤에 다른 변경이 있으면 왜 끝났는지 모른다
  const later = { changeGroupId: 2, status: 'ACCEPTED' as const, reproposeUntil: null, requests: [change({ changeId: 2, status: 'APPLIED', createdAt: '2027-02-12T00:00:00Z' })] };
  assert.equal(rejectedResult({ groups: [later, ...group(change(), 'ENDED')!.groups] }, 'BORROWER', 1)?.state, 'ended');
  // 같은 조건을 막는 안은 열린 변경에서 거절된 것만
  assert.deepEqual(rejectedPlans(group(change(), 'OPEN'), 'BORROWER'), [change().after]);
  assert.deepEqual(rejectedPlans(group(change(), 'ENDED'), 'BORROWER'), []);
  assert.deepEqual(rejectedPlans(group(change({ status: 'WITHDRAWN' }), 'OPEN'), 'BORROWER'), []);
  // 상대가 보내 온 변경은 내가 보내면 끝난다: 그 안도 횟수도 내 것이 아니다
  const limits = { requestsInCurrent: 1, requestsMax: 3 };
  assert.deepEqual(rejectedPlans(group(change(), 'OPEN'), 'LENDER'), []);
  assert.equal(sendCount(group(change(), 'OPEN'), 'LENDER', limits), '');
  assert.equal(sendCount(group(change(), 'OPEN'), 'BORROWER', limits), ' (2/3)');
  assert.equal(sendCount(group(change(), 'ENDED'), 'BORROWER', limits), '');
});

test('다시 제안 기한은 그날까지, 요청 3번째 거절이면 끝', () => {
  const result = { change: change(), reproposeUntil: '2027-02-27', state: 'open' as const };
  assert.equal(reproposeBlock(result, 3, '2027-02-27'), null);
  assert.equal(reproposeBlock(result, 3, '2027-02-28'), 'late');
  assert.equal(reproposeBlock({ ...result, change: change({ requestNo: 3 }) }, 3, '2027-02-27'), 'full');
  // 끝난 변경은 서버가 날을 주지 않아도(null) 막는다
  assert.equal(reproposeBlock({ ...result, reproposeUntil: null, state: 'late' }, 3, '2027-02-20'), 'late');
  assert.equal(reproposeBlock({ ...result, reproposeUntil: null, state: 'ended' }, 3, '2027-02-20'), 'ended');
  assert.doesNotMatch(JSON.stringify(reproposeBlockCopy('late', { ...result, reproposeUntil: null, state: 'late' }, 3)), /null|undefined|NaN/);
});

test('답하는 쪽: 상대가 다시 보낼 수 있는 것은 요청이 남았고 원래 상환일 전날까지', () => {
  assert.equal(canRepropose(change(), 3, '2027-02-27'), true);
  assert.equal(canRepropose(change(), 3, '2027-02-28'), false);
  assert.equal(canRepropose(change({ requestNo: 3 }), 3, '2027-02-11'), false);
});

test('보내기 실패: 결과를 모르면 저장된 요청과 견주고, 503 도 결과 모름이고 앱이 못 보낸 것만 저장 안 됨으로 본다', () => {
  const lost = apiError('TIMEOUT', '', 0);
  const mine = change({ status: 'PENDING' });
  const fresh = (pendingChange: ChangeRequest | null, status = 'REPAYING') => ({ status, myRole: 'BORROWER', pendingChange }) as Parameters<typeof sendFailure>[2];
  assert.equal(sendFailure(lost, mine.after, fresh(mine), false, 'SPLIT'), 'sent');
  assert.equal(sendFailure(lost, open, fresh(mine), false, 'SPLIT'), 'mine');
  assert.equal(sendFailure(lost, mine.after, fresh(null), false, 'SPLIT'), 'unsure');
  assert.equal(sendFailure(lost, mine.after, fresh(null), true, 'SPLIT'), 'unread');
  assert.equal(sendFailure(lost, mine.after, fresh({ ...mine, requesterRole: 'LENDER' }), false, 'SPLIT'), 'theirs');
  const bounced = apiError('UPSTREAM_UNAVAILABLE', '', 503);
  assert.equal(sendFailure(bounced, mine.after, fresh(null), false, 'SPLIT'), 'unsure');
  assert.equal(sendFailure(bounced, mine.after, fresh(mine), false, 'SPLIT'), 'sent');
  assert.equal(sendFailure(apiError('TOKEN_REFRESH_FAILED', '', 0), mine.after, fresh(null), false, 'SPLIT'), 'failed');
  assert.equal(withdrawFailure(bounced, true, false), 'unsure');
  assert.equal(sendFailure(apiError('GATEWAY_TIMEOUT', '', 504), mine.after, fresh(null), false, 'SPLIT'), 'unsure');
  assert.equal(sendFailure(apiError('SAME_AS_REJECTED', '', 409), mine.after, fresh(null), false, 'SPLIT'), 'same');
  assert.equal(sendFailure(lost, mine.after, fresh(null, 'COMPLETED'), false, 'SPLIT'), 'moved');
  assert.equal(withdrawFailure(lost, true, false), 'unsure');
  assert.equal(withdrawFailure(lost, false, false), 'moved');
});

test('횟수를 다 씀: 옛 이름과 새 이름(CHANGE_LIMIT_EXCEEDED 하나) 모두 남은 횟수와 요청 종류로 변경인지 나누기인지 고른다', () => {
  const at = (code: string, changesUsed: number | null, splitsUsed: number, type: ChangeRequest['type']) =>
    sendFailure(
      apiError(code, '', 409),
      open,
      { status: 'REPAYING', myRole: 'BORROWER', pendingChange: null, changeLimits: changesUsed === null ? null : { changesUsed, changesMax: 3, requestsInCurrent: 0, requestsMax: 3, splitsUsed, splitsMax: 3 } },
      false,
      type,
    );
  assert.equal(at('SPLIT_LIMIT_EXCEEDED', 1, 3, 'SPLIT'), 'splits');
  assert.equal(at('CHANGE_LIMIT_EXCEEDED', 3, 3, 'SPLIT'), 'limit');
  assert.equal(at('CHANGE_LIMIT_EXCEEDED', 3, 1, 'SPLIT'), 'limit');
  assert.equal(at('CHANGE_LIMIT_EXCEEDED', 1, 3, 'SPLIT'), 'splits');
  // 미루기는 나누기 횟수와 상관없다
  assert.equal(at('CHANGE_LIMIT_EXCEEDED', 1, 3, 'POSTPONE'), 'limit');
  // 나누기인데 어느 쪽인지 모르면 단정하지 않고 서버 글로 알린다
  assert.equal(at('CHANGE_LIMIT_EXCEEDED', 1, 1, 'SPLIT'), 'other');
  assert.equal(at('CHANGE_LIMIT_EXCEEDED', null, 0, 'SPLIT'), 'other');
});

test('7b 글: 실제로 보내는 것만 말하고 가운데 점을 쓰지 않는다', () => {
  assert.equal(answerQuestion(change()), '2회차를 둘로\n나눠 받을까요?');
  assert.equal(rejectSingleCopy('하린님', {}).lines.length, 1);
  assert.match(rejectSingleCopy('하린님', { reasonCode: 'DATE' }).lines[1].text, /거절 이유가 가요/);
  assert.doesNotMatch(JSON.stringify(acceptSingleCopy(change())), /·/);
});

const split = (first: number, date: string) => [{ label: '2-1', dueDate: '2027-02-28', amount: first }, { label: '2-2', dueDate: date, amount: 100_001 - first }, third];
const moved = [{ ...second, dueDate: '2027-03-05' }, third];

test('다시 온 제안은 바로 앞 요청과 견준다. 이력에 없거나 첫 요청이면 견주지 않는다', () => {
  const requests = [1, 2, 3].map((requestNo) => change({ changeId: requestNo, requestNo }));
  const history = { groups: [{ changeGroupId: 9, status: 'ENDED' as const, reproposeUntil: null, requests: [change({ changeId: 90, requestNo: 1 })] }, { changeGroupId: 1, status: 'OPEN' as const, reproposeUntil: null, requests }] };
  assert.equal(previousRequest(history, { changeId: 3 })?.changeId, 2);
  assert.equal(previousRequest(history, { changeId: 1 }), null);
  assert.equal(previousRequest(history, { changeId: 77 }), null);
  assert.equal(previousRequest(undefined, { changeId: 3 }), null);
});

test('지난 안과 달라진 날짜와 금액만 말하고, 방법이 다르면 방법을 말한다', () => {
  const past = { before: open, after: split(72_000, '2027-03-05') };
  const values = (now: typeof past) => comparedPlaces(past, now).map(({ label, lead, old, next, tail }) => [label, lead, old, next, tail]);
  assert.deepEqual(values({ before: open, after: split(72_000, '2027-03-02') }), [['날짜', '2-2회차', '3월 5일', '3월 2일', null], ['금액', null, null, null, '지난 안과 같아요']]);
  assert.deepEqual(values({ before: open, after: split(80_000, '2027-03-05') }).map(([label, lead, , , tail]) => [label, lead, tail]), [['날짜', null, '지난 안과 같아요'], ['금액', '2-1회차', null], ['금액', '2-2회차', null]]);
  assert.deepEqual(values({ before: open, after: moved })[0], ['방법', null, '2회차 둘로 나눠요', '2회차 미뤄요', null]);
  assert.equal(resentTitle(past, { before: open, after: split(72_000, '2027-03-02') }), '2-2회차를 당겨서\n다시 보냈어요');
  assert.equal(resentTitle(past, { before: open, after: split(72_000, '2027-03-07') }), '2-2회차를 미뤄서\n다시 보냈어요');
  for (const now of [split(80_000, '2027-03-02'), moved]) assert.equal(resentTitle(past, { before: open, after: now }), '일정을 고쳐서\n다시 보냈어요');
  assert.equal(resentTitle(null, past), '일정을 고쳐서\n다시 보냈어요');
});

test('그사이 앞 회차를 냈어도 바꾸려는 회차의 달라진 날짜만 말한다', () => {
  const pieces = (last: string) => [{ label: '3-1', dueDate: '2027-03-31', amount: 50_000 }, { label: '3-2', dueDate: last, amount: 50_000 }];
  const past = { before: open, after: [second, ...pieces('2027-04-07')] };
  const now = { before: [third], after: pieces('2027-04-05') };
  assert.deepEqual(comparedPlaces(past, now).map(({ label, lead, old, next, tail }) => [label, lead, old, next, tail]), [['날짜', '3-2회차', '4월 7일', '4월 5일', null], ['금액', null, null, null, '지난 안과 같아요']]);
  assert.equal(resentTitle(past, now), '3-2회차를 당겨서\n다시 보냈어요');
  // 바꾸려던 회차 자체를 냈으면 다른 회차의 안이라 방법으로 견준다
  const other = { before: open, after: split(72_000, '2027-03-05') };
  assert.equal(comparedPlaces(other, now)[0].label, '방법');
});

test('받은 제안의 머리 글과 바뀐 곳', () => {
  assert.equal(offerTitle({ before: open, after: split(72_000, '2027-03-05') }), '2회차를 둘로\n나눠 받겠대요');
  assert.equal(offerTitle({ before: open, after: moved }), '2회차를 3월 5일로\n미뤄 주겠대요');
  assert.deepEqual(changedPlaces({ before: open, after: split(72_000, '2027-03-05') }).map(({ label, lead }) => [label, lead]), [['금액', '2월 28일'], ['날짜', '2-2회차']]);
  assert.equal(changedPlaces({ before: open, after: moved })[1].tail?.endsWith('그대로예요'), true);
  assert.equal(changedTitle({ before: open, after: moved }), '2회차 일정이\n바뀌었어요');
});

test('바뀐 뒤 다음 날: 역할 말, 오늘, 지남, 다 갚음', () => {
  const row = (dueDate: string, status: 'SCHEDULED' | 'OVERDUE' | 'PAID' = 'SCHEDULED') => ({ installmentId: 1, label: '2-1', dueDate, amount: 72_000, status, overdueDays: 0, paidAt: null, payable: false, receiptDocumentId: null });
  const other = row('2027-03-31');
  const list = (first: ReturnType<typeof row>) => [first, { ...other, installmentId: 2, label: '3' }];
  assert.deepEqual(nextDayRow(list(row('2027-02-28')), 'LENDER', '2027-02-11'), { title: '다음 받을 날 2월 28일', sub: '2-1회차 7만 2천 원, 17일 남았어요' });
  assert.ok(nextDayRow(list(row('2027-02-28')), 'BORROWER', '2027-02-28')?.sub.endsWith('오늘이에요'));
  assert.ok(nextDayRow(list(row('2027-02-28', 'OVERDUE')), 'BORROWER', '2027-03-02')?.sub.endsWith('2일 지났어요'));
  assert.equal(nextDayRow([row('2027-02-28', 'PAID')], 'BORROWER', '2027-03-02'), null);
});
