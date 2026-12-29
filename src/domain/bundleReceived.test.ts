// 7m 묶음 조정 요청 받기의 화면 고르기, 글, 실패 뒤 할 일 시험. 주인 탁유진(18번)

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { ChangeRequest, ContractDetail, DocumentList, ScheduleItem } from '../types/index.ts';
import {
  acceptCopy,
  answerFailure,
  answerNote,
  appliedToast,
  balanceChangedCopy,
  changedLines,
  changedTotal,
  changeSignFailure,
  endedCopy,
  expiredCopy,
  messageOf,
  paperOf,
  paperVersionOf,
  pickChange,
  quotaPill,
  receivedView,
  rejectBody,
  rejectCopy,
  repayingCopy,
  requestBubble,
  requestRows,
  shownDialog,
  signDueTitle,
  signedCopy,
  signedSub,
  undoCopy,
  undoneToast,
  unsureCopy,
  type DialogCopy,
} from './bundleReceived.ts';
import { signedByMe } from './changeSigned.ts';

const item = (label: string, dueDate: string, amount: number): ScheduleItem => ({ label, dueDate, amount });
const second = item('2', '2027-03-09', 40_000);
const third = item('3', '2027-05-09', 40_000);
/** 피그마 7m: 3월 9일 4만원 → 3월 9일 2만 2천원 + 4월 6일 1만 8천원 */
const split = { before: [second, third], after: [item('2-1', '2027-03-09', 22_000), item('2-2', '2027-04-06', 18_000), third] };
const three = { before: [second, third], after: [item('2-1', '2027-03-09', 20_000), item('2-2', '2027-03-20', 10_000), item('2-3', '2027-04-06', 10_000), third] };
const postpone = { before: [second, third], after: [item('2', '2027-04-06', 40_000), third] };
const both = { before: [second, third], after: [item('2', '2027-04-06', 40_000), item('3', '2027-06-09', 40_000)] };

const change = (patch: Partial<ChangeRequest>): ChangeRequest => ({
  changeId: 9,
  changeGroupId: 1,
  requestNo: 1,
  type: 'SPLIT',
  requesterRole: 'BORROWER',
  ...split,
  status: 'PENDING',
  expiresAt: '2027-02-11T11:14:00Z',
  source: 'AI',
  createdAt: '2027-02-10T11:14:00Z',
  batchId: 77,
  ...patch,
});

const texts = ({ lines }: DialogCopy) => lines.map((one) => (one.strong ? `*${one.text}` : one.text));

test('화면 고르기 표', () => {
  const view = (status: ChangeRequest['status'], endReason: ChangeRequest['endReason'], signed: boolean, accepted: boolean) => receivedView({ status, endReason }, { signed, accepted });
  const table = [
    ['PENDING', null, false, false, 'respond'],
    ['PENDING', null, true, true, 'respond'],
    ['ACCEPTED', null, false, true, 'sign'],
    ['ACCEPTED', null, true, true, 'signed'],
    ['APPLIED', null, true, true, 'applied'],
    ['REJECTED', null, false, false, 'rejected'],
    ['EXPIRED', 'ANSWER_EXPIRED', false, false, 'expired'],
    ['EXPIRED', 'ANSWER_EXPIRED', false, true, 'ended'],
    ['EXPIRED', 'SIGN_EXPIRED', false, true, 'ended'],
    ['EXPIRED', 'SCHEDULE_CHANGED', false, false, 'ended'],
    ['EXPIRED', null, false, false, 'ended'],
    ['WITHDRAWN', null, false, false, 'ended'],
  ] as const;
  for (const [status, endReason, signed, accepted, want] of table) assert.equal(view(status, endReason, signed, accepted), want, `${status} ${endReason} ${signed} ${accepted}`);
});

test('내 서명은 새 판의 서명 목록만 믿고, 아니면 할 일로 본다', () => {
  const detail = (version: number, roles: readonly ('LENDER' | 'BORROWER')[], myAction: ContractDetail['myAction']) =>
    ({ myRole: 'LENDER', myAction, document: { version, signatures: roles.map((role) => ({ role, signedAt: '2027-02-11T00:30:00Z' })) } }) as unknown as ContractDetail;
  // 옛 차용증에 두 사람 서명이 있어도 새 서명이 아니다
  assert.equal(signedByMe(detail(1, ['LENDER', 'BORROWER'], 'SIGN_CHANGE'), 2), false);
  assert.equal(signedByMe(detail(1, ['LENDER', 'BORROWER'], 'WAIT_CHANGE'), 2), true);
  assert.equal(signedByMe(detail(2, ['LENDER'], 'SIGN_CHANGE'), 2), true);
  assert.equal(signedByMe(detail(2, [], 'WAIT_CHANGE'), 2), false);
  assert.equal(signedByMe(detail(2, ['BORROWER'], 'SIGN_CHANGE'), 2), false);
  assert.equal(signedByMe(detail(2, ['LENDER'], 'SIGN_CHANGE'), null), false);
});

test('볼 요청: 상세가 먼저, 없으면 이력의 끝난 요청, 옛 이력은 기다린다', () => {
  const history = (...requests: ChangeRequest[]) => ({ groups: [{ changeGroupId: 1, status: 'OPEN' as const, reproposeUntil: null, requests }] });
  const pending = change({});
  assert.deepEqual(pickChange({ pending, wanted: undefined, history: undefined, reading: false }), { state: 'ready', change: pending });
  assert.deepEqual(pickChange({ pending, wanted: 9, history: undefined, reading: false }), { state: 'ready', change: pending });
  const ended = change({ changeId: 8, status: 'WITHDRAWN' });
  assert.deepEqual(pickChange({ pending, wanted: 8, history: history(ended), reading: false }), { state: 'ready', change: ended });
  assert.deepEqual(pickChange({ pending: null, wanted: 9, history: history(pending), reading: true }), { state: 'loading' });
  assert.deepEqual(pickChange({ pending: null, wanted: 9, history: history(pending), reading: false }), { state: 'none' });
  assert.deepEqual(pickChange({ pending: null, wanted: 9, history: history(ended), reading: false }), { state: 'none' });
  assert.deepEqual(pickChange({ pending: null, wanted: undefined, history: history(ended), reading: false }), { state: 'none' });
});

test('새 차용증 판: 문서 목록, 수락 응답, 상세 순서', () => {
  const doc = (docNo: string, version: number, changeId: number | null) => ({ kind: 'SIGNED', docNo, version, changeId, superseded: false });
  const list = { items: [doc('L-20261205-0017', 1, null), doc('L-20261205-0017-2', 2, 9)] } as unknown as DocumentList;
  const paper = paperOf(list, 9, undefined);
  assert.deepEqual(paper, { docNo: 'L-20261205-0017-2', version: 2, replaces: 'L-20261205-0017을 대체해요' });
  assert.equal(paperVersionOf(paper, null), 2);
  assert.deepEqual(paperOf(undefined, 9, { contractNo: 'L-20261205-0017-2', version: 2 }), { docNo: 'L-20261205-0017-2', version: 2, replaces: null });
  assert.equal(paperOf(list, 8, undefined), null);
  const signature = { role: 'LENDER' as const, signedAt: '2027-02-11T00:30:00Z' };
  assert.equal(paperVersionOf(null, { version: 2, signatures: [signature] }), 2);
  assert.equal(paperVersionOf(null, { version: 1, signatures: [] }), null);
  assert.equal(paperVersionOf(null, { version: 2, signatures: [signature, { ...signature, role: 'BORROWER' }] }), null);
});

test('말풍선 제목: 나누기, 셋으로, 미루기, 여러 회차', () => {
  assert.equal(requestBubble(split), '3월 9일 회차를\n둘로 나눠 보내겠대요');
  assert.equal(requestBubble(three), '3월 9일 회차를\n셋으로 나눠 보내겠대요');
  assert.equal(requestBubble(postpone), '3월 9일 회차를\n4월 6일로 미루겠대요');
  assert.equal(requestBubble(both), '일정을 바꿔서\n보내겠대요');
  assert.equal(requestBubble({ before: [second], after: [second] }), '일정을 바꿔서\n보내겠대요');
});

test('남은 횟수 알약은 서버 값, 못 읽으면 없음', () => {
  assert.equal(quotaPill({ changesUsed: 0, changesMax: 3 }), '변경 3번 남음');
  assert.equal(quotaPill({ changesUsed: 3, changesMax: 3 }), '변경 0번 남음');
  assert.equal(quotaPill(null), null);
});

test('회차 칸', () => {
  assert.deepEqual(requestRows(split), [
    {
      key: '2-2027-03-09',
      name: '3월 9일 회차',
      date: '3월 9일',
      amount: '4만원',
      badge: '둘로 나눠요',
      rows: [
        { key: '2-1-2027-03-09', name: '3월 9일', date: '', amount: '2만 2천원' },
        { key: '2-2-2027-04-06', name: '4월 6일', date: '새 날짜', amount: '1만 8천원' },
      ],
    },
    { key: '3-2027-05-09', name: '5월 9일 회차', date: '마지막 회차', amount: '4만원', badge: null, rows: [] },
  ]);
  assert.equal(requestRows(three)[0].badge, '셋으로 나눠요');
  assert.deepEqual([requestRows(postpone)[0].badge, requestRows(postpone)[0].rows.length], ['미뤄요', 1]);
  assert.deepEqual(requestRows(both).map((row) => row.badge), ['미뤄요', '미뤄요']);
});

test('바뀐 곳 줄', () => {
  const short = (plan: Parameters<typeof changedLines>[0]) => changedLines(plan).map(({ label, lead, old, next, tail }) => [label, lead, old, next, tail]);
  assert.deepEqual(short(split), [
    ['금액', '3월 9일', '4만원', '2만 2천원', null],
    ['날짜', null, null, '4월 6일', '1만 8천원'],
  ]);
  assert.deepEqual(short(three).map(([, , , next]) => next), ['2만원', '3월 20일', '4월 6일']);
  assert.deepEqual(short(postpone), [['날짜', null, '3월 9일', '4월 6일', null]]);
  assert.deepEqual(short({ before: [second], after: [item('2', '2027-04-06', 50_000)] }), [['날짜', null, '3월 9일', '4월 6일', '5만원']]);
  assert.deepEqual(changedLines(split).map(({ spoken }) => spoken), ['금액, 3월 9일 4만원에서 2만 2천원으로 바뀌어요', '날짜, 4월 6일 새 날짜, 1만 8천원']);
});

test('합계는 바뀌는 회차의 합, 「그대로예요」는 정말 같을 때만', () => {
  assert.deepEqual(changedTotal(split), { amount: '4만원', same: true });
  assert.deepEqual(changedTotal(both), { amount: '8만원', same: true });
  assert.deepEqual(changedTotal({ before: [second], after: [item('2', '2027-04-06', 50_000)] }), { amount: '5만원', same: false });
  assert.equal(changedTotal({ before: [second], after: [second] }), null);
});

test('보낸 말, 안내, 서명함 첫 행', () => {
  assert.equal(messageOf(change({ message: '  ' })), null);
  assert.equal(messageOf(change({ message: ' 고마워요 ' })), '고마워요');
  assert.equal(answerNote('도윤님', '하린님'), '수락하면 새 차용증에 도윤님이 먼저 서명해요\n하린님은 모두 수락한 뒤 서명해요');
  assert.equal(signedSub('2027-02-11T00:30:00Z', 'L-20261205-0017-2'), '2월 11일 09:30\n새 차용증 L-20261205-0017-2');
  assert.equal(signedSub(null, 'L-1'), '새 차용증 L-1');
  assert.equal(signedSub(undefined, null), '');
});

test('a1 수락할까요', () => {
  assert.deepEqual(texts(acceptCopy(split, '하린님')), [
    '3월 9일 회차를 이렇게 나눠요',
    '*3월 9일 2만 2천원',
    '*4월 6일 1만 8천원',
    '*수락하고 바로 서명해요.',
    '하린님은 모두 수락한 뒤 서명해요.',
  ]);
  assert.deepEqual(texts(acceptCopy(postpone, '하린님')).slice(0, 2), ['3월 9일 회차를 이렇게 바꿔요', '*4월 6일 4만원']);
  assert.deepEqual(texts(acceptCopy(both, '하린님')).slice(0, 3), ['일정을 이렇게 바꿔요', '*4월 6일 4만원', '*6월 9일 4만원']);
});

test('a3 마지막 줄은 보내는 것만 말한다(네 갈래)', () => {
  const last = (reason: Parameters<typeof rejectBody>[0], message: string) => texts(rejectCopy('하린님', rejectBody(reason, message))).slice(2);
  assert.deepEqual(last('DATE', '고마워요'), ['하린님께 거절 이유와 덧붙인 말이 가요.']);
  assert.deepEqual(last('DATE', '   '), ['하린님께 거절 이유가 가요.']);
  assert.deepEqual(last(null, '고마워요'), ['하린님께 덧붙인 말이 가요.']);
  assert.deepEqual(last(null, ''), []);
  assert.deepEqual(rejectBody(null, ' '), {});
  assert.deepEqual(rejectBody('OTHER', ' 다음에 '), { reasonCode: 'OTHER', message: '다음에' });
});

test('a4 수락 취소: 기한 전과 뒤', () => {
  const due = '2027-02-11T11:14:00Z';
  assert.deepEqual(texts(undoCopy(due, Date.parse('2027-02-11T00:30:00Z'))), [
    '내 서명도 거둬지고 지금 일정 그대로예요.',
    '*10시간 44분 남았어요.',
    '2월 11일 20:14까지 다시 답할 수 있어요.',
    '지나면 모두 원래대로예요.',
  ]);
  const late = texts(undoCopy(due, Date.parse(due)));
  assert.deepEqual(late, ['내 서명도 거둬지고 지금 일정 그대로예요.', '*지금 취소하면 요청이 바로 끝나요.']);
  assert.deepEqual(texts(undoCopy('', 0)), ['내 서명도 거둬지고 지금 일정 그대로예요.']);
});

test('a2, a5~a8, 결과 모름, 토스트', () => {
  assert.deepEqual(texts(signedCopy('하린님')), ['*모두 수락하고 하린님이 서명하면 새 일정이에요.', '다 바뀌면 알려 드려요.']);
  assert.deepEqual(texts(expiredCopy('2027-02-11T11:14:00Z')), ['*지금 일정 그대로예요.', '2월 11일 20:14까지 답하지 않아', '요청이 끝났어요.']);
  assert.deepEqual(texts(repayingCopy('하린님', 'accept')), ['하린님이 보낸 갚기 결과가 나오면', '수락할 수 있어요.', '거절은 지금도 할 수 있어요.']);
  assert.deepEqual(texts(repayingCopy('하린님', 'sign')), ['하린님이 보낸 갚기 결과가 나오면', '서명할 수 있어요.']);
  assert.deepEqual(texts(balanceChangedCopy('accept')), ['*이 요청으로는 수락할 수 없어요.', '지금 일정 그대로예요.']);
  assert.deepEqual([endedCopy('하린님').title, ...texts(endedCopy('하린님'))], ['하린님 요청이 원래대로 끝났어요', '*지금 일정 그대로예요.', '수락하고 서명했어도 없던 것이 돼요.']);
  assert.equal(unsureCopy('undo').title, '아직 확인하지 못했어요');
  assert.deepEqual(undoneToast('2027-02-11T11:14:00Z'), { message: '수락을 취소했어요', sub: '2월 11일 20:14까지 다시 답할 수 있어요' });
  assert.equal(appliedToast('하린님').sub, '하린님까지 서명해서 새 차용증이 됐어요');
});

const error = (code: string, status: number) => ({ code, status });

test('답 실패 뒤 할 일', () => {
  const table = [
    ['accept', error('SCHEDULE_CHANGED', 409), 'ended', false, 'balance'],
    ['accept', error('SCHEDULE_CHANGED', 409), null, true, 'balance'],
    ['accept', error('REPAYMENT_IN_PROGRESS', 409), 'respond', false, 'repaying'],
    ['accept', error('CHANGE_EXPIRED', 409), 'respond', false, 'expired'],
    ['accept', error('CHANGE_EXPIRED', 409), 'expired', false, 'moved'],
    ['accept', error('INVALID_STATE', 409), 'ended', false, 'moved'],
    ['accept', error('INVALID_STATE', 409), 'respond', false, 'other'],
    ['accept', error('SAFETY_CHECK_REQUIRED', 409), 'respond', false, 'other'],
    ['accept', error('UPSTREAM_UNAVAILABLE', 503), 'respond', false, 'other'],
    ['accept', error('NETWORK_ERROR', 0), 'respond', false, 'unsure'],
    ['accept', error('TIMEOUT', 0), 'sign', false, 'moved'],
    ['accept', error('UPSTREAM_UNAVAILABLE', 504), 'respond', false, 'unsure'],
    ['accept', error('HTTP_500', 500), 'respond', false, 'unsure'],
    ['accept', error('NETWORK_ERROR', 0), 'respond', true, 'unread'],
    ['accept', new Error('?'), 'respond', false, 'unsure'],
    ['accept', undefined, 'respond', false, 'unsure'],
    ['reject', error('NETWORK_ERROR', 0), 'rejected', false, 'moved'],
    ['undo', error('NETWORK_ERROR', 0), 'respond', false, 'moved'],
    ['undo', error('NETWORK_ERROR', 0), 'signed', false, 'unsure'],
    ['undo', error('UPSTREAM_UNAVAILABLE', 503), 'signed', false, 'other'],
  ] as const;
  for (const [kind, failed, fresh, unread, want] of table) assert.equal(answerFailure(kind, failed, fresh, unread), want, JSON.stringify([kind, failed, fresh, unread]));
});

test('서명 실패 뒤 할 일', () => {
  const next = (failed: unknown, fresh: Parameters<typeof changeSignFailure>[1], rechecks = 0, unread = false) => changeSignFailure(failed, fresh, { unread, rechecks });
  assert.equal(next(error('NETWORK_ERROR', 0), 'sign'), 'recheck');
  assert.equal(next(error('NETWORK_ERROR', 0), 'sign', 1), 'retry');
  assert.equal(next(error('NETWORK_ERROR', 0), 'signed', 1), 'moved');
  assert.equal(next(error('REQUEST_IN_PROGRESS', 409), 'sign', 2), 'recheck');
  assert.equal(next(error('REQUEST_IN_PROGRESS', 409), 'sign', 3), 'retry');
  assert.equal(next(error('UPSTREAM_UNAVAILABLE', 503), 'sign'), 'retry');
  assert.equal(next(error('UPSTREAM_UNAVAILABLE', 504), 'sign'), 'recheck');
  assert.equal(next(error('IDENTITY_MISMATCH', 403), 'sign'), 'identity');
  assert.equal(next(error('HASH_MISMATCH', 409), 'sign'), 'document');
  assert.equal(next(error('REPAYMENT_IN_PROGRESS', 409), 'sign'), 'repaying');
  assert.equal(next(error('SCHEDULE_CHANGED', 409), 'ended'), 'balance');
  assert.equal(next(error('ALREADY_SIGNED', 409), 'signed'), 'moved');
  assert.equal(next(error('SIGN_ORDER', 409), 'sign'), 'other');
  // 명세 v0.6.77: 이미 서명함과 지금은 서명할 수 없음이 같은 이름이다. 저장됐다고 단정하지 않고 약속을 한 번 더 읽어 정한다
  assert.equal(next(error('INVALID_STATE', 409), 'sign'), 'recheck');
  assert.equal(next(error('INVALID_STATE', 409), 'sign', 1), 'other');
  assert.equal(next(error('INVALID_STATE', 409), 'signed'), 'moved');
  assert.equal(next(error('INVALID_STATE', 409), 'ended'), 'moved');
  assert.equal(next(error('INVALID_STATE', 409), 'sign', 0, true), 'unread');
  assert.equal(next(error('NETWORK_ERROR', 0), 'sign', 0, true), 'unread');
});

test('지금 띄울 알림창: 그 화면에서 뜻이 있을 때만, 끝난 요청이 먼저', () => {
  assert.equal(shownDialog('accept', 'respond'), 'accept');
  assert.equal(shownDialog('accept', 'sign'), null);
  assert.equal(shownDialog('undo', 'signed'), 'undo');
  assert.equal(shownDialog('undo', 'respond'), null);
  assert.equal(shownDialog('signed', 'sign'), 'signed');
  assert.equal(shownDialog(null, 'expired'), 'expired');
  assert.equal(shownDialog('accept', 'ended'), 'ended');
  // 남은 돈이 바뀐 까닭은 요청이 끝난 뒤에도 먼저 말한다
  assert.equal(shownDialog('balanceAccept', 'ended'), 'balanceAccept');
  assert.equal(shownDialog('balanceSign', null), 'balanceSign');
  // 모두 바뀌었거나 아직 모르면 띄우지 않는다
  assert.equal(shownDialog('undo', 'applied'), null);
  assert.equal(shownDialog('accept', null), null);
});

test('서명 기한 글과 이름을 모를 때', () => {
  assert.equal(signDueTitle('2027-02-12T00:30:00Z'), '2월 12일 09:30까지 서명해요');
  assert.equal(signDueTitle(null), null);
  assert.equal(answerNote(null, '하린님'), '수락하면 새 차용증에 내가 먼저 서명해요\n하린님은 모두 수락한 뒤 서명해요');
});
