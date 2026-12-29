// 연체 안내(F8b), 사정 알림 받기(F8d) 글과 고르기. 주인 탁유진(12번). 값은 피그마 12.20 F8b 2342:48, F8d 2349:49 그대로

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { ChangeRequest, Installment, InstallmentList, OverdueNote } from '../types/index.ts';
import {
  addDays,
  answeredText,
  changeBlock,
  chooseLead,
  clearedBubble,
  clearedNames,
  compareView,
  confirmBody,
  ackedBubble,
  confirmingBand,
  dayOf,
  declineBody,
  declinedBubble,
  findSentNote,
  greeting,
  latestNote,
  nextScheduled,
  noteMessage,
  noteSettled,
  noticeBubble,
  noticeTime,
  olderNotes,
  olderNoteText,
  optionViews,
  overdueAlertAt,
  overdueTile,
  overdueView,
  payDateAllowed,
  payDateRange,
  payLabel,
  receivedBubble,
  receivedChipText,
  sendLabel,
  sendOutcome,
  sentView,
  settledBand,
  sameNoteBody,
  withRo,
} from './overdue.ts';
import { repayEntry } from './repay.ts';

const item = (over: Partial<Installment>): Installment => ({
  installmentId: 1,
  label: '1',
  dueDate: '2027-01-31',
  amount: 100_000,
  status: 'PAID',
  overdueDays: 0,
  paidAt: '2027-01-31T05:07:22Z',
  payable: false,
  receiptDocumentId: null,
  ...over,
});

/** 피그마 F8b: 30만원 3회, 1회 냄, 2회차 2/28 연체 1일 */
const late: InstallmentList = {
  principal: 300_000,
  paid: 100_000,
  remaining: 200_000,
  installments: [
    item({ installmentId: 4901 }),
    item({ installmentId: 4902, label: '2', dueDate: '2027-02-28', status: 'OVERDUE', overdueDays: 1, paidAt: null, payable: true }),
    item({ installmentId: 4903, label: '3', dueDate: '2027-03-31', status: 'SCHEDULED', paidAt: null }),
  ],
  pendingRepayment: null,
};

const note: OverdueNote = {
  noteId: 8101,
  payDate: '2027-03-05',
  reason: '월급이 3월 5일에 들어와요',
  message: '3/5(금)에 2회차를 갚을게요.\n월급이 3월 5일에 들어와요.',
  installments: [{ installmentId: 4902, label: '2', dueDate: '2027-02-28', amount: 100_000 }],
  answer: null,
  createdAt: '2027-03-01T01:12:00Z',
  answeredAt: null,
};

test('밀린 돈: 2회차 10만원, 2/28(일), 연체 1일, 갚을 수 있음(서버 payable)', () => {
  const view = overdueView(late);
  assert.ok(view);
  assert.equal(view.names, '2회차');
  assert.equal(view.amount, '10만원');
  assert.equal(view.date, '2/28(일)');
  assert.equal(view.days, 1);
  assert.deepEqual(view.pay, { installmentId: 4902, name: '2회차', amount: '10만원', payable: true });
  assert.equal(chooseLead(view), '2회차 10만원, 연체 1일째');
  assert.equal(payLabel(view), '2회차 10만원 갚기');
  assert.deepEqual(noticeBubble(view, greeting('이하린', '박도윤')), { lead: '하린님, 2회차 갚는 날이 지났어요', title: '같이 방법을\n찾아봐요' });
});

test('밀린 회차가 둘이고 금액이 다르면: 요약은 둘 다, 갚기 버튼과 「지금 갚기」는 갚기 화면이 보낼 한 회차만(repayEntry 와 같은 회차)', () => {
  const two = (firstPayable: boolean): InstallmentList => ({
    ...late,
    installments: [
      item({ installmentId: 4901 }),
      item({ installmentId: 4902, label: '2', dueDate: '2027-02-28', amount: 70_000, status: 'OVERDUE', overdueDays: 32, paidAt: null, payable: firstPayable }),
      item({ installmentId: 4903, label: '3', dueDate: '2027-03-31', amount: 130_000, status: 'OVERDUE', overdueDays: 1, paidAt: null, payable: true }),
    ],
  });
  const view = overdueView(two(true));
  assert.ok(view);
  assert.equal(chooseLead(view), '2회차, 3회차 20만원, 연체 32일째');
  assert.equal(payLabel(view), '2회차 7만원 갚기');
  assert.equal(optionViews(view, '박도윤').find((one) => one.key === 'pay')?.desc, '2회차 7만원을 바로 보내요');
  const entry = repayEntry(two(true), '2027-04-01');
  assert.equal(entry.kind, 'confirm');
  assert.ok(entry.kind === 'confirm');
  assert.equal(entry.target.installmentId, view.pay.installmentId);
  assert.equal(entry.target.amount, 70_000);
  assert.equal(view.pay.payable, true);
  // 앞 회차를 갚을 수 없으면 뒤 회차가 갚을 수 있어도 갚기 화면이 열리지 않으므로 버튼도 끈다
  assert.equal(overdueView(two(false))?.pay.payable, false);
  assert.equal(repayEntry(two(false), '2027-04-01').kind, 'leave');
});

test('연체가 없으면 밀린 돈 없음(b2), 「○회차를 갚아서」는 그 회차를 실제로 갚았을 때만', () => {
  const paid: InstallmentList = { ...late, installments: late.installments.map((one) => (one.label === '2' ? { ...one, status: 'PAID', overdueDays: 0, paidAt: '2027-03-01T03:00:00Z' } : one)) };
  assert.equal(overdueView(paid), null);
  assert.equal(clearedNames(paid, [4902]), '2회차', '이 화면에서 본 밀린 회차를 갚음');
  assert.equal(clearedNames(paid, null), '2회차', '풀린 뒤 처음 열면 상환일보다 늦게 갚은 회차');
  assert.deepEqual(clearedBubble('박도윤', '2회차'), { lead: '도윤님과의 약속', title: '2회차를 갚아서\n연체가 풀렸어요' });
  // 새 일정이 적용돼 2회차가 대체되고 새 회차가 생김(갚지 않고 풀림)
  const replaced: InstallmentList = {
    ...late,
    installments: [
      ...late.installments.map((one) => (one.label === '2' ? { ...one, status: 'SUPERSEDED' as const, overdueDays: 0, payable: false } : one)),
      item({ installmentId: 4904, label: '2-1', dueDate: '2027-03-12', status: 'SCHEDULED', paidAt: null }),
    ],
  };
  assert.equal(clearedNames(replaced, [4902]), null);
  assert.equal(clearedNames(replaced, null), null, '제때 낸 1회차는 이름으로 쓰지 않음');
  assert.deepEqual(clearedBubble('박도윤', null), { lead: '도윤님과의 약속', title: '연체가 풀려서\n더 알릴 게 없어요' });
});

test('날짜 뒤 「로」, 「으로」는 요일 글자로', () => {
  assert.equal(withRo('3/1(월)'), '3/1(월)로');
  assert.equal(withRo('3/2(화)'), '3/2(화)로');
  assert.equal(withRo('3/3(수)'), '3/3(수)로');
  assert.equal(withRo('3/4(목)'), '3/4(목)으로');
  assert.equal(withRo('3/5(금)'), '3/5(금)으로');
  assert.equal(withRo('3/6(토)'), '3/6(토)로');
  assert.equal(withRo('3/7(일)'), '3/7(일)로');
});

test('부름말: 내 이름을 모르거나 상대와 같으면 빼고', () => {
  assert.equal(greeting('이하린', '박도윤'), '하린님, ');
  assert.equal(greeting(undefined, '박도윤'), '');
  assert.equal(greeting('박도윤', '박도윤'), '');
});

test('s2 다섯 방법 글(피그마 그대로), 도우미 배지는 「AI 도우미」', () => {
  const view = overdueView(late);
  assert.ok(view);
  const options = optionViews(view, '박도윤');
  assert.deepEqual(
    options.map((one) => [one.title, one.desc]),
    [
      ['지금 갚기', '2회차 10만원을 바로 보내요'],
      ['회차 나누기 요청', '2회차를 둘로 나눠요.\n도윤님이 수락하고 서명하면 바뀌어요'],
      ['날짜 미루기 요청', '2회차 날짜를 미뤄요.\n도윤님이 수락하고 서명하면 바뀌어요'],
      ['상환 일정 도우미', '갚을 일정을 같이 짜 드려요'],
      ['갚을 날 남기기', '조건은 그대로 두고, 갚을 날만 도윤님 화면에 보여요'],
    ],
  );
  assert.equal(options[3].mark, 'AI 도우미');
});

test('갚을 날은 오늘부터 30일(가안), 범위 밖은 못 고름', () => {
  assert.equal(addDays('2027-03-01', 30), '2027-03-31');
  assert.deepEqual(payDateRange('2027-03-01'), { min: '2027-03-01', max: '2027-03-31' });
  assert.equal(payDateAllowed('2027-03-05', '2027-03-01'), true);
  assert.equal(payDateAllowed('2027-02-28', '2027-03-01'), false);
  assert.equal(payDateAllowed('2027-04-01', '2027-03-01'), false);
  assert.equal(payDateAllowed(null, '2027-03-01'), false);
});

test('「도윤님께 가는 말」: 날짜와 회차, 사정(마침표 붙임). 금액은 넣지 않음', () => {
  assert.equal(noteMessage('2027-03-05', '2회차', '월급이 3월 5일에 들어와요'), '3/5(금)에 2회차를 갚을게요.\n월급이 3월 5일에 들어와요.');
  assert.equal(noteMessage('2027-03-05', '2회차', '  '), '3/5(금)에 2회차를 갚을게요.');
  assert.equal(noteMessage('2027-03-05', '2회차', '곧 들어와요!'), '3/5(금)에 2회차를 갚을게요.\n곧 들어와요!');
  assert.doesNotMatch(noteMessage('2027-03-05', '2회차', '월급'), /만원|원/);
  assert.equal(sendLabel('2027-03-05'), '3/5에 갚겠다고 남기기');
  assert.equal(sendLabel(null), '갚겠다고 남기기');
  assert.equal(confirmBody('2027-03-05', '박도윤'), '3/5(금)에 갚겠다는 말이\n도윤님 화면에도 보여요.\n약속 조건은 그대로예요.');
});

test('알림 시각: 한국 시간 오전/오후, 연체 알림은 상환일 다음 날 9:00', () => {
  assert.equal(noticeTime('2027-03-01T01:12:00Z'), '3/1 오전 10:12');
  assert.equal(noticeTime('2027-03-01T11:30:00Z'), '3/1 오후 8:30');
  assert.equal(noticeTime('2027-03-01T03:00:00Z'), '3/1 오후 12:00');
  assert.equal(noticeTime(overdueAlertAt('2027-02-28')), '3/1 오전 9:00');
  assert.equal(noticeTime('엉뚱한 값'), '');
  assert.equal(dayOf('2027-03-01T01:12:00Z'), '3/1(월)');
});

const pending = (requesterRole: 'BORROWER' | 'LENDER'): ChangeRequest => ({
  changeId: 2,
  changeGroupId: 2,
  requestNo: 1,
  type: 'POSTPONE',
  requesterRole,
  before: [],
  after: [],
  status: 'PENDING',
  expiresAt: '2027-03-02T01:00:00Z',
  source: 'MANUAL',
  createdAt: '2027-03-01T01:00:00Z',
  batchId: null,
});

test('일정 바꾸기 막힘: 확인 중(b3) > 답 기다리는 요청(b1) > 3번 다 씀(b4), 피그마 글', () => {
  const limits = { changesUsed: 0, changesMax: 3 };
  const full = { changesUsed: 3, changesMax: 3 };
  assert.equal(changeBlock({ peerName: '박도윤', confirming: false, change: null, limits }), null);
  assert.equal(changeBlock({ peerName: '박도윤', confirming: false, change: pending('BORROWER'), limits }), '도윤님 답을 기다리는 요청이 있어요');
  assert.equal(changeBlock({ peerName: '박도윤', confirming: false, change: null, limits: full }), '이 약속은 일정을 3번 다 바꿔서 더 바꿀 수 없어요');
  assert.equal(changeBlock({ peerName: '박도윤', confirming: true, change: pending('BORROWER'), limits: full }), '확인이 끝나면 알려 드릴게요');
  // 상대가 보낸 요청은 약속 상세와 같은 글
  assert.equal(changeBlock({ peerName: '박도윤', confirming: false, change: pending('LENDER'), limits }), '받은 요청에 먼저 답해 주세요');
});

test('b3 띠: 결과를 모르는 갚기의 회차와 금액(서버 값)', () => {
  const list = { ...late, pendingRepayment: { transferId: 1, transferNo: 'T', kind: 'REPAY' as const, contractId: 1049, installmentId: 4902, amount: 100_000, status: 'CONFIRMING' as const, nextAction: 'WAIT' as const, requestedAt: '' } };
  const band = confirmingBand(list);
  assert.equal(band?.tag, '확인 중');
  assert.equal(band?.title, '2회차 10만원을\n은행이 확인하고 있어요');
  assert.equal(band?.note, '확인이 끝날 때까지 다시 보내지 않아요');
  assert.equal(confirmingBand(late), null);
});

test('s4 알린 내용: 서버가 돌려준 알림 그대로', () => {
  const view = sentView(note, '박도윤');
  assert.deepEqual(view.bubble, { lead: '2회차 갚을 날', title: '도윤님 화면에도\n보여요' });
  assert.equal(view.payDate, '3/5(금)');
  assert.equal(view.sentDay, '3/1(월)');
  assert.equal(view.owed, '2회차 10만원');
  assert.equal(view.note, '3/5 전에 갚아도 돼요.\n날짜를 고쳐도 옛 기록은 남아요.');
});

test('F8d: 가장 최근 알림에 답하고, 옛 알림은 「지난 알림」(최근 것부터)', () => {
  const resent: OverdueNote = { ...note, noteId: 8102, payDate: '2027-03-08', createdAt: '2027-03-01T11:30:00Z' };
  assert.equal(latestNote([resent, note])?.noteId, 8102);
  assert.deepEqual(olderNotes([note, resent]).map((one) => one.noteId), [8101]);
  assert.equal(latestNote([]), null);
  assert.equal(olderNoteText(note), '3/5(금)으로 알렸어요, 3/1 오전 10:12');
  assert.equal(olderNoteText({ ...note, payDate: '2027-03-08' }), '3/8(월)로 알렸어요, 3/1 오전 10:12');
  assert.equal(receivedChipText('이하린', false), '하린님이 갚을 날을 알렸어요');
  assert.equal(receivedChipText('이하린', true), '하린님이 갚을 날을 다시 알렸어요');
  assert.deepEqual(receivedBubble(note, greeting('박도윤', '이하린'), '이하린'), { lead: '도윤님, 하린님이 갚을 날을 알렸어요', title: '3/5(금)에\n갚을 수 있대요' });
  assert.deepEqual(compareView(note), { before: '2/28(일)', after: '3/5(금)', amount: '10만원' });
});

test('F8d 답: 이미 답함 줄, 거절 확인 글', () => {
  assert.equal(answeredText({ answer: 'ACK', answeredAt: '2027-03-01T02:00:00Z' }), '3/1에 「알겠어요」로 답했어요');
  assert.equal(answeredText({ answer: 'DECLINE', answeredAt: '2027-03-01T02:00:00Z' }), '3/1에 「거절하기」로 답했어요');
  assert.equal(answeredText({ answer: null, answeredAt: null }), null);
  assert.equal(declineBody(note, '이하린'), '하린님 화면에 「3/5는 어려워요」라고 보여요.\n약속 조건은 그대로고, 2회차는 연체 그대로예요.');
  assert.deepEqual(ackedBubble(note, '이하린'), { lead: '하린님 화면에도 보여요', title: '3/5까지\n기다릴게요' });
  assert.deepEqual(declinedBubble(note), { lead: '2회차 받을 날', title: '3/5는 어렵다고\n답했어요' });
});

test('F8d b3: 알림의 회차를 모두 받았으면(PAID) 답하지 않아도 됨, 띠 글', () => {
  assert.equal(noteSettled(note, late), false);
  const paid: InstallmentList = { ...late, installments: late.installments.map((one) => (one.label === '2' ? { ...one, status: 'PAID', paidAt: '2027-03-01T03:00:00Z' } : one)) };
  assert.equal(noteSettled(note, paid), true);
  assert.deepEqual(settledBand(note, paid, '이하린'), { title: '2회차 10만원을 받았어요\n연체가 풀렸어요', sub: '하린님이 3/1에 2회차를 갚았어요' });
  assert.deepEqual(nextScheduled(late, '2027-03-01'), { name: '3회차', value: '3/31(수), 10만원' });
});

test('약속 상세 연체 타일, 빌려준 사람(F5a): 받은 알림이 있을 때만, 내 답은 답했을 때만 → F8d', () => {
  const link = { text: '보기 ›', to: 'overdue', label: '하린님이 알린 날 보기' };
  const tile = { tag: '하린님이 알렸어요', title: '3/5(금)에 갚겠다고 했어요', body: null, note: null, link };
  assert.deepEqual(overdueTile([note], late, 'lender', '이하린'), tile);
  assert.deepEqual(overdueTile([{ ...note, answer: 'ACK' }], late, 'lender', '이하린'), { ...tile, body: '알겠다고 답했어요' });
  assert.deepEqual(overdueTile([{ ...note, answer: 'DECLINE' }], late, 'lender', '이하린'), { ...tile, body: '어렵다고 답했어요' });
  assert.equal(overdueTile([note], late, 'lender', null)?.tag, '상대방이 알렸어요');
  assert.equal(overdueTile([note], late, 'lender', null)?.link?.label, '상대방이 알린 날 보기');
  assert.equal(overdueTile([], late, 'lender', '이하린'), null, '알림이 없으면 재촉할 것도 없다');
  assert.equal(overdueTile(undefined, late, 'lender', '이하린'), null, '읽는 중, 못 읽음');
});

test('약속 상세 연체 타일, 빌린 사람(F5c): 연체면 늘 F8b 로 가는 길, 알린 날과 상대의 답', () => {
  const link = { text: '어떻게 할까요? ›', to: 'overdue' };
  const plain = { tag: '연체', title: '같이 방법을 찾아봐요', body: null, note: null, link };
  assert.deepEqual(overdueTile(undefined, late, 'borrower', '박도윤'), plain, '읽는 중, 못 읽음');
  assert.deepEqual(overdueTile([], late, 'borrower', '박도윤'), plain);
  const tile = { tag: '내가 알린 날', title: '3/5(금)에 갚겠다고 알렸어요', body: '도윤님은 아직 답하지 않았어요', note: null, link };
  assert.deepEqual(overdueTile([note], late, 'borrower', '박도윤'), tile);
  assert.deepEqual(overdueTile([{ ...note, answer: 'ACK' }], late, 'borrower', '박도윤'), { ...tile, body: '도윤님이 알겠다고 했어요' });
  assert.deepEqual(overdueTile([{ ...note, answer: 'DECLINE' }], late, 'borrower', '박도윤'), { ...tile, body: '도윤님이 3/5는 어렵다고 했어요' });
  assert.equal(overdueTile([note], late, 'borrower', undefined)?.body, '상대방은 아직 답하지 않았어요');
  // 고쳐서 다시 알리면 새 알림만 본다(앞 알림의 답은 말하지 않음)
  const resent: OverdueNote = { ...note, noteId: 8102, payDate: '2027-03-08', createdAt: '2027-03-01T11:30:00Z' };
  assert.deepEqual(overdueTile([resent, { ...note, answer: 'DECLINE' }], late, 'borrower', '박도윤'), { ...tile, title: '3/8(월)에 갚겠다고 알렸어요' });
});

test('약속 상세 연체 타일: 연체가 아니면 없음. 알린 회차를 갚았거나 새 일정으로 바뀌고 다른 회차가 밀렸으면 옛 알림은 말하지 않는다', () => {
  const turn2 = (over: Partial<Installment>, ...more: Installment[]): InstallmentList => ({
    ...late,
    installments: [...late.installments.map((one) => (one.label === '2' ? { ...one, overdueDays: 0, payable: false, ...over } : one)), ...more],
  });
  const other = item({ installmentId: 4904, label: '2-1', dueDate: '2027-03-12', status: 'OVERDUE', overdueDays: 1, paidAt: null, payable: true });
  const cases: [string, InstallmentList, InstallmentList][] = [
    ['갚음', turn2({ status: 'PAID', paidAt: '2027-03-01T03:00:00Z' }), turn2({ status: 'PAID', paidAt: '2027-03-01T03:00:00Z' }, other)],
    ['새 일정', turn2({ status: 'SUPERSEDED' }), turn2({ status: 'SUPERSEDED' }, other)],
  ];
  for (const [name, clear, lateAgain] of cases) {
    for (const role of ['lender', 'borrower'] as const) assert.equal(overdueTile([note], clear, role, '박도윤'), null, `${name}, 연체 풀림`);
    assert.equal(overdueTile([note], lateAgain, 'lender', '이하린'), null, `${name}, 다른 회차가 밀림`);
    assert.equal(overdueTile([note], lateAgain, 'borrower', '박도윤')?.tag, '연체', `${name}, 다른 회차가 밀림`);
  }
});

test('보내기 오류 갈래: 연결 끊김과 5xx 는 결과 모름, 이미 답함과 연체 아님은 새로 읽기, 그 밖은 안내', () => {
  assert.deepEqual(sendOutcome({ code: 'NETWORK_ERROR', message: 'x', status: 0 }), { kind: 'unknown' });
  assert.deepEqual(sendOutcome({ code: 'UPSTREAM', message: 'x', status: 503 }), { kind: 'unknown' });
  assert.deepEqual(sendOutcome(new Error('x')), { kind: 'unknown' });
  assert.deepEqual(sendOutcome({ code: 'INVALID_STATE', message: 'x', status: 409 }), { kind: 'reload', message: 'x' });
  assert.deepEqual(sendOutcome({ code: 'NOT_OVERDUE', message: 'x', status: 409 }), { kind: 'reload', message: 'x' });
  assert.deepEqual(sendOutcome({ code: 'ALREADY_ANSWERED', message: 'x', status: 409 }), { kind: 'reload', message: 'x' });
  assert.deepEqual(sendOutcome({ code: 'ROLE_NOT_ALLOWED', message: '빌린 사람만', status: 403 }), { kind: 'blocked', message: '빌린 사람만' });
});

test('같은 알림인지는 날짜, 사정, 보낼 말을 모두 본다', () => {
  const body = { payDate: '2027-03-05', reason: '월급', message: '말' };
  assert.equal(sameNoteBody(body, { ...body }), true);
  assert.equal(sameNoteBody({ ...body, reason: null }, { payDate: body.payDate, message: '말' }), true, '빈 칸과 null 은 같다');
  assert.equal(sameNoteBody(body, { ...body, payDate: '2027-03-06' }), false);
  assert.equal(sameNoteBody(body, { ...body, reason: '월급.' }), false);
  assert.equal(sameNoteBody(body, { ...body, message: '다른 말' }), false);
});

test('결과를 모를 때 찾기: 보내기 전에 없던 번호 + 같은 날짜와 말만, 전 번호를 모르면 찾지 않음', () => {
  const body = { payDate: note.payDate, message: note.message };
  const fresh: OverdueNote = { ...note, noteId: 8201, createdAt: '2027-03-01T03:01:00Z' };
  assert.equal(findSentNote([note, fresh], new Set([8101]), body)?.noteId, 8201);
  assert.equal(findSentNote([note], new Set([8101]), body), null);
  assert.equal(findSentNote([note, fresh], null, body), null);
  assert.equal(findSentNote([note, fresh], new Set([8101]), { payDate: '2027-03-06', message: note.message }), null);
});
