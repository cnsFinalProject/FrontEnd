import assert from 'node:assert/strict';
import { test } from 'node:test';

import { confirmingRepayment, doyunAsPeer } from '../api/mock/fixtures/contract.ts';
import { receiptDocuments } from '../api/mock/fixtures/document.ts';
import {
  F6A_CONTRACT_ID,
  F6B_CONTRACT_ID,
  F6G_BEFORE_CONTRACT_ID,
  F6G_CONTRACT_ID,
  F6G_LATE_CONTRACT_ID,
  repayStoryList,
} from '../api/mock/fixtures/repayStory.ts';
import type { InstallmentList } from '../types/index.ts';
import { receiptView } from './contractDetail.ts';
import {
  alertNext,
  checkingView,
  COMMON_ALERT_BODY,
  confirmBubble,
  doneLabel,
  doneReceiptGoal,
  nextTurnView,
  remainCard,
  repayAlertText,
  repayDoneView,
  repayEntry,
  sendButtonText,
  sendCardLabel,
  sendSummaryView,
  sentAtOf,
} from './repay.ts';

const f6a = repayStoryList(F6A_CONTRACT_ID) as InstallmentList;
const f6g = repayStoryList(F6G_CONTRACT_ID) as InstallmentList;
const target = { installmentId: 4605, label: '2-2', amount: 30_000, dueDate: '2027-03-05' };

/** 2-2회차를 갚은 뒤 서버가 줄 목록(PAID, 갚은 돈 20만원) */
const f6aPaid: InstallmentList = {
  ...f6a,
  paid: 200_000,
  remaining: 100_000,
  installments: f6a.installments.map((item) => (item.installmentId === 4605 ? { ...item, status: 'PAID', paidAt: '2027-03-05T09:40:02Z', payable: false } : item)),
};

test('갚을 수 있는 회차가 있으면 s2 보낼 돈 확인부터(F6a 2-2회차 3만원, F6g 2회차 10만원)', () => {
  assert.deepEqual(repayEntry(f6a, '2027-03-05'), { kind: 'confirm', target });
  assert.deepEqual(repayEntry(f6g, '2027-02-28'), { kind: 'confirm', target: { installmentId: 4702, label: '2', amount: 100_000, dueDate: '2027-02-28' } });
  // 연체된 회차도 갚을 수 있다(F6g b2)
  assert.equal(repayEntry(repayStoryList(F6G_LATE_CONTRACT_ID) as InstallmentList, '2027-03-01').kind, 'confirm');
});

test('서버가 갚을 수 없다고 하면(상환일 전, 이미 갚음) 약속 상세로', () => {
  assert.deepEqual(repayEntry(repayStoryList(F6G_BEFORE_CONTRACT_ID) as InstallmentList, '2027-02-26'), { kind: 'leave' });
  assert.deepEqual(repayEntry(f6aPaid, '2027-03-05'), { kind: 'leave' });
});

test('결과를 모르는 갚기가 있으면 보내지 않고 a7 로 지켜본다', () => {
  assert.deepEqual(repayEntry({ ...f6a, pendingRepayment: confirmingRepayment }, '2027-03-05'), { kind: 'watch', transferId: 7212, installmentId: 4205 });
});

test('s2 말풍선, 버튼, 보낼 돈 타일 글(F6a 2308:256, 2308:265)', () => {
  assert.deepEqual(confirmBubble(target, doyunAsPeer.name), { lead: '2-2회차 갚기', title: '도윤님께 3만원\n보낼게요' });
  assert.equal(sendButtonText(target), '3만원 보내기');
  assert.equal(sendCardLabel(target), '2-2회차 갚기');
  assert.deepEqual(sendSummaryView(f6a, target, doyunAsPeer), {
    amount: '3만원',
    amountFull: '30,000원',
    note: '회차 금액은 한 번에 보내요',
    rows: [
      { label: '받는 사람', value: '박도윤 (doyun99)' },
      { label: '보내는 곳', value: '내 주계좌' },
      { label: '회차', value: '2-2회차, 3/5(금)' },
      { label: '갚은 뒤 2-2회차', value: '다 갚음' },
    ],
    after: { amount: '10만원', count: '1번 남음', sub: null },
  });
});

test('F6g 는 나누지 않은 2회차 글(2339:204)', () => {
  const whole = { installmentId: 4702, label: '2', amount: 100_000, dueDate: '2027-02-28' };
  assert.deepEqual(confirmBubble(whole, doyunAsPeer.name), { lead: '2회차 갚기', title: '도윤님께 10만원\n보낼게요' });
  const view = sendSummaryView(f6g, whole, doyunAsPeer);
  assert.equal(view.rows[2].value, '2회차, 2/28(일)');
  assert.deepEqual(view.after, { amount: '10만원', count: '1번 남음', sub: null });
});

test('s4 다 갚았어요: 서버 송금 값으로 금액, 보낸 시각(나간 시각), 거래번호(F6a 2308:378)', () => {
  // 요청 18:39, 나감 18:40, 도착 18:41
  const sent = { amount: 30_000, transferNo: 'T-20270305-0371', requestedAt: '2027-03-05T09:39:58Z', withdrawnAt: '2027-03-05T09:40:01Z', depositedAt: '2027-03-05T09:41:02Z' };
  const done = repayDoneView(sent, '2-2', doyunAsPeer);
  assert.deepEqual(done.bubble, { lead: '도윤님과의 약속', title: '3만원 보냈어요!\n2-2회차 다 갚았어요' });
  assert.equal(done.amount, '3만원');
  assert.equal(done.amountFull, '30,000원');
  assert.equal(done.note, '도윤님에게 알림을 보냈어요\n2-2회차 영수증이 나왔어요');
  // 나누지 않은 회차는 F6g s4 2339:344 「2회차 10만원⏎다 갚았어요」
  const whole = repayDoneView({ amount: 100_000, transferNo: 'T-20270228-0201', requestedAt: '2027-02-28T09:40:00Z' }, '2', doyunAsPeer);
  assert.deepEqual(whole.bubble, { lead: '도윤님과의 약속', title: '2회차 10만원\n다 갚았어요' });
  assert.equal(whole.note, '도윤님에게 알림을 보냈어요\n2회차 영수증이 나왔어요');
  assert.deepEqual(done.rows, [
    { label: '회차', value: '2-2회차' },
    { label: '받는 사람', value: '박도윤 (doyun99)' },
    { label: '보낸 시각', value: '2027.03.05 18:40' },
    { label: '거래번호', value: 'T-20270305-0371' },
  ]);
});

test('s4 회차 이름이 비면 「영수증 보기」는 영수증 주소 대신 약속 상세로(F6aRepay onReceipt)', () => {
  // 보낸 회차를 알면 그 이름, 들어올 때 지켜본 갚기라 몰랐으면 새로 읽은 목록에서 찾는다
  assert.equal(doneLabel('2-2', f6a, 4605), '2-2');
  assert.equal(doneLabel(undefined, f6a, 4605), '2-2');
  assert.deepEqual(doneReceiptGoal(doneLabel(undefined, f6a, 4605)), { kind: 'receipt', no: '2-2' });
  // 목록에도 없는 회차(대체된 회차 등)거나 목록을 못 읽었으면 빈 이름 → 약속 상세
  assert.equal(doneLabel(undefined, f6a, 9999), '');
  assert.equal(doneLabel(null, undefined, 4605), '');
  assert.equal(doneLabel(' ', f6a, null), '');
  assert.deepEqual(doneReceiptGoal(''), { kind: 'detail' });
  assert.deepEqual(doneReceiptGoal(doneLabel(undefined, f6a, 9999)), { kind: 'detail' });
  // 이름이 비면 s4 글도 회차 이름 없이
  assert.equal(repayDoneView({ amount: 30_000, transferNo: 'T-20270305-0371', requestedAt: '2027-03-05T09:40:00Z' }, '', doyunAsPeer).bubble.title, '3만원 보냈어요!\n다 갚았어요');
});

test('보낸 시각은 나간 시각, 없으면 요청 시각이다. 도착 시각은 쓰지 않는다(최다인님 12-29)', () => {
  const arrived = { requestedAt: 'a', withdrawnAt: 'b', depositedAt: 'c' };
  assert.equal(sentAtOf(arrived), 'b');
  assert.equal(sentAtOf({ ...arrived, withdrawnAt: null }), 'a');
  assert.equal(sentAtOf({ requestedAt: 'a' }), 'a');
});

test('s4 남은 돈 카드와 다음 회차 타일은 갚은 뒤 새로 읽은 값(F6a 2308:448, 2308:484)', () => {
  assert.equal(remainCard(f6aPaid, '2027-03-05').paidNote, '30만원 중 20만원 갚았어요');
  assert.equal(remainCard(f6aPaid, '2027-03-05').remaining, '10만원');
  assert.deepEqual(nextTurnView(f6aPaid, '2027-03-05'), { title: '다음은 3회차', date: '3/31(수)', amount: '10만원' });
});

test('a7 은행이 확인하고 있어요 단계(F6a 2308:1718)', () => {
  const view = checkingView({ amount: 30_000, peerName: doyunAsPeer.name, sentAt: '2027-03-05T09:40:00Z' });
  assert.deepEqual(view.bubble, { lead: '도윤님께 보낸 3만원', title: '은행이 확인하고\n있어요' });
  assert.deepEqual(
    view.steps.map((step) => [step.title, step.sub, step.state]),
    [
      ['보냈어요', '03.05 18:40, 내 주계좌에서 3만원', 'done'],
      ['은행이 확인하고 있어요', '도윤님 계좌에 들어가는지 확인 중', 'now'],
      ['도윤님 계좌에 도착', '도윤님 주계좌에 들어가면 끝나요', 'todo'],
    ],
  );
  assert.deepEqual(view.note, { main: '결과는 알림으로 알려 드릴게요', sub: '돈이 두 번 나가지 않아요. 이 화면을 닫아도 괜찮아요' });
});

test('a7 송금 기록을 확인하기 전에는 「보냈어요」도, 알림을 준다는 말도 하지 않는다(가안 글, PR #119)', () => {
  for (const sentAt of [null, undefined, '']) {
    const view = checkingView({ amount: 30_000, peerName: doyunAsPeer.name, sentAt });
    assert.deepEqual(view.bubble, { lead: '도윤님께 3만원 갚기', title: '결과를 확인하고\n있어요' });
    assert.deepEqual(
      view.steps.map((step) => [step.title, step.sub, step.state]),
      [
        ['보냈는지 확인하고 있어요', '내 주계좌에서 3만원', 'now'],
        ['은행 확인', '도윤님 계좌에 들어가는지 확인', 'todo'],
        ['도윤님 계좌에 도착', '도윤님 주계좌에 들어가면 끝나요', 'todo'],
      ],
    );
    assert.deepEqual(view.note, { main: '갚기 결과를 아직 확인하지 못했어요', sub: '화면을 닫았다면 갚기를 다시 열어 확인해 주세요' });
  }
});

test('알림창 글은 이번 회차 금액과 받는 사람으로(F6a a3~a9)', () => {
  const input = { amount: 30_000, peerName: doyunAsPeer.name, label: '2-2' };
  assert.equal(repayAlertText('a3', input).title, '주계좌에 돈이 부족해요');
  assert.match(repayAlertText('a3', input).body, /3만원보다 적어요/);
  assert.deepEqual(
    [repayAlertText('a6', input).title, repayAlertText('a6', input).primary, repayAlertText('a6', input).secondary],
    ['3만원을 돌려드렸어요', '다시 갚기', '나중에 갚기'],
  );
  assert.match(repayAlertText('a6', input).body, /2-2회차는 아직 안 갚은 그대로예요/);
  assert.match(repayAlertText('a8', input).body, /도윤님 주계좌가 같아요/);
  for (const alert of ['a3', 'a4', 'a5', 'a8', 'a9'] as const) assert.equal(repayAlertText(alert, input).primary, '확인');
});

test('공통 알림창은 서버 문장을 쓰고, 없으면 기본 글', () => {
  const input = { amount: 30_000, peerName: doyunAsPeer.name, label: '2-2' };
  assert.deepEqual(repayAlertText('common', { ...input, message: '오늘 보낼 수 있는 돈을 넘었어요.' }), {
    title: '지금은 갚을 수 없어요',
    body: '오늘 보낼 수 있는 돈을 넘었어요.',
    primary: '확인',
  });
  assert.equal(repayAlertText('common', { ...input, message: '  ' }).body, COMMON_ALERT_BODY);
  assert.equal(repayAlertText('common', input).body, COMMON_ALERT_BODY);
});

test('알림창을 닫으면 a5 만 약속 상세, 나머지는 보낼 돈 확인으로', () => {
  assert.equal(alertNext('a5'), 'detail');
  for (const alert of ['a3', 'a4', 'a6', 'a8', 'a9', 'common'] as const) assert.equal(alertNext(alert), 'confirm');
});

test('s4 영수증이 아직 없으면 「영수증이 나왔어요」 줄을 뺀다(PR #69 진성민, 영수증은 EVT-08 로 늦게 생길 수 있음)', () => {
  const sent = { amount: 30_000, transferNo: 'T-20270305-0371', requestedAt: '2027-03-05T09:40:00Z' };
  assert.equal(repayDoneView(sent, '2-2', doyunAsPeer, false).note, '도윤님에게 알림을 보냈어요');
  assert.equal(repayDoneView(sent, '2-2', doyunAsPeer, true).note, '도윤님에게 알림을 보냈어요\n2-2회차 영수증이 나왔어요');
  assert.equal(repayDoneView(sent, '', doyunAsPeer, true).note, '도윤님에게 알림을 보냈어요\n영수증이 나왔어요');
});

test('s4 마지막 회차를 갚아 약속이 완납(COMPLETED)이면 알약은 「완납」, 아직 상환 중이면 그대로(들어옴과 같다)', () => {
  const allPaid: InstallmentList = {
    ...f6a,
    paid: f6a.principal,
    remaining: 0,
    installments: f6a.installments.map((item) => ({ ...item, status: 'PAID' as const, paidAt: item.paidAt ?? '2027-03-05T09:40:02Z', payable: false })),
  };
  assert.deepEqual(remainCard(allPaid, '2027-03-05', 'COMPLETED').smallPill, { kind: 'status', pill: { tone: 'done', front: '완납', back: null } });
  assert.equal(remainCard(allPaid, '2027-03-05', 'COMPLETED').remaining, '0원');
  const repaying = remainCard(allPaid, '2027-03-05', 'REPAYING').smallPill;
  assert.ok(repaying.kind !== 'status' || repaying.pill.front !== '완납');
});

test('앞서 떠난 화면의 시도가 끝나지 않았으면 s2 대신 a7 에서 조회로만(목록에 아직 흔적이 없어도), 결과를 모르는 갚기가 목록에 있으면 그 송금을 지켜본다', () => {
  const open = { installmentId: 4605, settled: false };
  assert.deepEqual(repayEntry(f6a, '2027-03-05', open), { kind: 'resume', installmentId: 4605 });
  assert.deepEqual(repayEntry({ ...f6a, pendingRepayment: confirmingRepayment }, '2027-03-05', open), { kind: 'watch', transferId: 7212, installmentId: 4205 });
  // 끝난 시도는 보지 않는다
  assert.deepEqual(repayEntry(f6a, '2027-03-05', { installmentId: 4605, settled: true }), { kind: 'confirm', target });
});

// ─── F6b 한 번에 갚기(11번, 피그마 12.20 F6b 2316:31) ─────────────────

const f6b = repayStoryList(F6B_CONTRACT_ID) as InstallmentList;
const yuna = { name: '정유나', loginId: 'yuna_jung' };
const once = { installmentId: 5501, label: '1', amount: 50_000, dueDate: '2026-12-17' };

test('F6b s2: 말풍선 「한 번에 갚기」, 보낼 돈 타일은 「약속한 돈을 한 번에 보내요」, 「갚은 뒤 | 약속 끝」, 파인 줄 「0원」과 안내(2316:170)', () => {
  assert.deepEqual(repayEntry(f6b, '2026-12-17'), { kind: 'confirm', target: once });
  assert.deepEqual(confirmBubble(once, yuna.name, true), { lead: '한 번에 갚기', title: '유나님께 5만원\n보낼게요' });
  assert.equal(sendButtonText(once), '5만원 보내기');
  assert.equal(sendCardLabel(once, true), '한 번에 갚기');
  assert.deepEqual(sendSummaryView(f6b, once, yuna), {
    amount: '5만원',
    amountFull: '50,000원',
    note: '약속한 돈을 한 번에 보내요',
    rows: [
      { label: '받는 사람', value: '정유나 (yuna_jung)' },
      { label: '보내는 곳', value: '내 주계좌' },
      { label: '회차', value: '한 번에 갚기, 12/17(목)' },
      { label: '갚은 뒤', value: '약속 끝' },
    ],
    after: { amount: '0원', count: null, sub: '다 갚으면 유나님과 약속이 끝나요' },
  });
});

test('F6b s4: 약속이 완납(COMPLETED)이면 「5만원 다 갚았어요! / 유나님과의 약속이⏎끝났어요」, 그 전에는 끝났다고 말하지 않는다(2316:333)', () => {
  const sent = { amount: 50_000, transferNo: 'T-20261217-0214', requestedAt: '2026-12-17T10:20:00Z', depositedAt: '2026-12-17T10:20:02Z' };
  const ended = repayDoneView(sent, '1', yuna, true, { ended: true });
  assert.deepEqual(ended.bubble, { lead: '5만원 다 갚았어요!', title: '유나님과의 약속이\n끝났어요' });
  assert.equal(ended.note, '유나님에게 알림을 보냈어요\n완납 영수증이 나왔어요');
  assert.deepEqual(ended.rows, [
    { label: '회차', value: '한 번에 갚기' },
    { label: '받는 사람', value: '정유나 (yuna_jung)' },
    { label: '보낸 시각', value: '2026.12.17 19:20' },
    { label: '거래번호', value: 'T-20261217-0214' },
  ]);
  assert.deepEqual(repayDoneView(sent, '1', yuna, true, { ended: false }).bubble, { lead: '유나님과의 약속', title: '5만원\n다 갚았어요' });
  assert.equal(repayDoneView(sent, '1', yuna, false, { ended: true }).note, '유나님에게 알림을 보냈어요');
});

test('F6b s4 영수증 줄: 영수증이 있어도 약속이 완납이 되기 전에는 「완납 영수증」이라 하지 않는다(영수증 화면 판 제목과 같게, PR #71)', () => {
  const sent = { amount: 50_000, transferNo: 'T-20261217-0214', requestedAt: '2026-12-17T10:20:00Z', depositedAt: '2026-12-17T10:20:02Z' };
  const content = { ...receiptDocuments[9001].content, installmentLabel: '1', amount: 50_000, remainingAfter: 0, remainingInstallments: 0 };
  // 완납 전(상환 중인데 영수증 번호는 나옴): s4 줄과 s5 판 제목이 모두 「한 번에 갚기 영수증」
  assert.equal(repayDoneView(sent, '1', yuna, true, { ended: false }).note, '유나님에게 알림을 보냈어요\n한 번에 갚기 영수증이 나왔어요');
  assert.equal(receiptView(content, 'R-1', 'borrower', null, { ended: false }).title, '한 번에 갚기 영수증');
  // 완납 뒤: 둘 다 「완납 영수증」
  assert.equal(repayDoneView(sent, '1', yuna, true, { ended: true }).note, '유나님에게 알림을 보냈어요\n완납 영수증이 나왔어요');
  assert.equal(receiptView(content, 'R-1', 'borrower', null, { ended: true }).title, '완납 영수증');
});

test('F6b s4 「약속 끝」 카드: 0원 남음, 완납 알약, 「5만원 다 갚았어요」(2316:297)', () => {
  const paid: InstallmentList = {
    ...f6b,
    paid: 50_000,
    remaining: 0,
    installments: f6b.installments.map((item) => ({ ...item, status: 'PAID' as const, paidAt: '2026-12-17T10:20:02Z', payable: false })),
  };
  const card = remainCard(paid, '2026-12-17', 'COMPLETED');
  assert.equal(card.remaining, '0원');
  assert.equal(card.paidNote, '5만원 다 갚았어요');
  assert.deepEqual(card.smallPill, { kind: 'status', pill: { tone: 'done', front: '완납', back: null } });
  assert.equal(nextTurnView(paid, '2026-12-17'), null);
});

test('F6b 알림창: a6 마지막 줄은 「약속은 끝나지 않고 그대로예요.」, a10 「이미 다 갚은 약속이에요」(2316:889, 2316:1376)', () => {
  const input = { amount: 50_000, peerName: yuna.name, label: '1', oneShot: true };
  assert.deepEqual(repayAlertText('a6', input), {
    title: '5만원을 돌려드렸어요',
    body: '유나님 주계좌에 들어가지 않아\n내 주계좌로 돌려드렸어요.\n약속은 끝나지 않고 그대로예요.',
    primary: '다시 갚기',
    secondary: '나중에 갚기',
  });
  assert.deepEqual(repayAlertText('a10', input), {
    title: '이미 다 갚은 약속이에요',
    body: '이 약속은 이미 다 갚아서 끝났어요.\n빠져나간 돈은 없어요.',
    primary: '끝난 약속 보기',
    secondary: '홈으로',
  });
  assert.equal(repayAlertText('a3', input).title, '주계좌에 돈이 부족해요');
  // a10: 「끝난 약속 보기」 → F9e, 「홈으로」와 덮개, 뒤로 키 → 홈. 나머지 알림창의 보조 버튼은 약속 상세
  assert.equal(alertNext('a10', 'primary'), 'done');
  assert.equal(alertNext('a10', 'secondary'), 'home');
  assert.equal(alertNext('a10', 'close'), 'home');
  assert.equal(alertNext('a6', 'secondary'), 'detail');
  assert.equal(alertNext('a6', 'close'), 'confirm');
});
