// 묶음 조정(7j, 7k, 7l) 글과 상태 시험. 주인 탁유진(17번)

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { AssistantContract, AssistantDraftItem, ChangeBatch, ChangeBatchItem, ChangeRequest, DocumentList, InstallmentList } from '../types/index.ts';
import {
  answerCard,
  batchBubble,
  batchNews,
  batchStage,
  bundleChecks,
  bundleCopy,
  bundleSendDialog,
  cancelDialog,
  cancelledToast,
  cancelLead,
  endedView,
  lackCard,
  messageKey,
  messageNote,
  newPaper,
  optionView,
  planRows,
  planTitle,
  privacyNote,
  sentToast,
  signCopy,
  swapViews,
  waitNote,
  withMessages,
} from './helperBundle.ts';

const before = [
  { label: '2', dueDate: '2027-02-28', amount: 100_000 },
  { label: '3', dueDate: '2027-03-31', amount: 100_000 },
];
const doyun: AssistantDraftItem = {
  contractId: 1,
  checked: true,
  before,
  after: [{ label: '2-1', dueDate: '2027-02-28', amount: 72_000 }, { label: '2-2', dueDate: '2027-03-05', amount: 28_000 }, before[1]],
  why: '왜',
  message: '도윤님, 부탁해요.',
};
const yunaBefore = [{ label: '1', dueDate: '2027-03-09', amount: 40_000 }];
const yuna: AssistantDraftItem = {
  contractId: 2,
  checked: false,
  before: yunaBefore,
  after: [{ label: '1-1', dueDate: '2027-03-09', amount: 22_000 }, { label: '1-2', dueDate: '2027-04-06', amount: 18_000 }],
  why: '도윤님 약속을 갚으면 모자라요',
  message: '유나님, 부탁해요.',
};
const postpone: AssistantDraftItem = { ...doyun, after: [{ ...before[0], dueDate: '2027-03-05' }, before[1]] };
/** 회차 둘(2, 3)이 함께 바뀌는 안: 2회차를 나누고 3회차를 미룬다 */
const twice: AssistantDraftItem = { ...doyun, after: [doyun.after[0], doyun.after[1], { ...before[1], dueDate: '2027-04-05' }] };
const okChecks = { totalSame: true, lastDateSame: true, payable: true };
const names: Record<number, string> = { 1: '박도윤', 2: '정유나', 3: '최민재' };
const nameOf = (id: number) => names[id];

const batchItem = (contractId: number, status: ChangeBatchItem['status'], extra: Partial<ChangeBatchItem> = {}): ChangeBatchItem =>
  ({ contractId, lenderName: names[contractId], after: contractId === 1 ? doyun.after : yuna.after, status, signed: false, expiresAt: '2027-02-22T00:30:00Z', rejectReason: null, ...extra }) as ChangeBatchItem;
const batch = (items: ChangeBatchItem[], extra: Partial<ChangeBatch> = {}): ChangeBatch => ({ items, status: 'OPEN', endedAt: null, endReason: null, signDueAt: null, ...extra });

test('7j 회차 줄: 바뀐 회차와 바로 다음 안 바뀐 회차 하나', () => {
  assert.deepEqual(planRows(doyun).map((row) => [row.name, row.date, row.amount, row.kind]), [
    ['2-1회차', '2월 28일', '7만 2천원', 'moved'],
    ['2-2회차', '3월 5일', '2만 8천원', 'new'],
    ['3회차', '3월 31일', '10만원', 'same'],
  ]);
  const long = { before: [...before, { label: '4', dueDate: '2027-04-30', amount: 50_000 }], after: [...doyun.after, { label: '4', dueDate: '2027-04-30', amount: 50_000 }] };
  assert.deepEqual(planRows(long).map((row) => row.name), ['2-1회차', '2-2회차', '3회차']);
  assert.deepEqual(planRows(postpone).map((row) => row.kind), ['new', 'same']);
});

test('회차가 둘 이상 바뀌는 안: 7j 는 하나만 말하지 않고 바뀐 줄 모두, 7k 는 나온 회차마다, 7l 은 회차마다 그대로', () => {
  assert.equal(planTitle(twice), '일정을 바꿔요');
  assert.deepEqual(planRows(twice).map((row) => [row.date, row.kind]), [['2월 28일', 'moved'], ['3월 5일', 'new'], ['4월 5일', 'new']]);
  const show = (plan: Pick<AssistantDraftItem, 'before' | 'after'>) => swapViews(plan).map(({ name, rows }) => [name, rows.map((row) => row.date)]);
  assert.deepEqual(show(twice), [['2회차', ['2월 28일', '3월 5일']], ['3회차', ['4월 5일']]]);
  // 회차 이름으로 짝을 모르면 지어내지 않고 원래 회차들 뒤에 모은다
  const unknown = { before, after: twice.after.map((item, index) => ({ ...item, label: `${index + 5}` })) };
  assert.deepEqual(show(unknown), [['2회차', []], ['3회차', ['2월 28일', '3월 5일', '4월 5일']]]);
  const long = [{ label: '12', dueDate: '2027-02-28', amount: 1_000 }, { label: '1', dueDate: '2027-01-28', amount: 1_000 }];
  assert.deepEqual(show({ before: long, after: [{ ...long[0], label: '12-1' }, { ...long[1], dueDate: '2027-01-29' }] }), [['12회차', ['2월 28일']], ['1회차', ['1월 29일']]], '「1」과 「12-1」을 헷갈리지 않는다');
  const list = { installments: [
    { installmentId: 11, label: '1', dueDate: '2027-01-31', amount: 100_000, status: 'PAID' },
    { installmentId: 12, ...before[0], status: 'SCHEDULED' },
    { installmentId: 13, ...before[1], status: 'SCHEDULED' },
    { installmentId: 14, label: '4', dueDate: '2027-04-30', amount: 50_000, status: 'SCHEDULED' },
  ] } as unknown as InstallmentList;
  const over = batch([batchItem(1, 'REJECTED', { after: [...twice.after, { label: '4', dueDate: '2027-04-30', amount: 50_000 }] })], { status: 'CANCELLED', endReason: 'REJECTED' });
  assert.deepEqual(endedView(over, () => ({ before: [...before, { label: '4', dueDate: '2027-04-30', amount: 50_000 }] }), () => list).cards[0].rows.map((row) => [row.date, row.kind]), [['1월 31일', 'paid'], ['2월 28일', 'kept'], ['3월 31일', 'kept'], ['4월 30일', 'next']]);
});

test('7j 카드 제목: 둘로, 셋으로, 미루기, 같은 일정', () => {
  assert.equal(planTitle(doyun), '2월 28일 10만원을 둘로 나눠요');
  assert.equal(planTitle(yuna), '3월 9일 4만원을 둘로 나눠요');
  assert.equal(planTitle({ before: yunaBefore, after: [...yuna.after, { label: '1-3', dueDate: '2027-05-06', amount: 1_000 }] }), '3월 9일 4만원을 셋으로 나눠요');
  assert.equal(planTitle(postpone), '2월 28일 10만원을 3월 5일로 미뤄요');
  assert.equal(planTitle({ before, after: before }), '일정을 바꿔요');
});

test('7j 모자랄 돈: 이 안에 든 약속의 가장 이른 날, 모자라지 않거나 지난 날이면 없음', () => {
  const contract = (contractId: number, shortfall: AssistantContract['shortfall']) => ({ contractId, lenderName: names[contractId], statusLine: '', selectable: true, shortfall }) as AssistantContract;
  const contracts = [contract(1, { date: '2027-02-28', lacking: 28_000 }), contract(2, { date: '2027-03-09', lacking: 18_000 }), contract(3, { date: '2027-02-25', lacking: 1_000 })];
  assert.deepEqual(lackCard(contracts, [doyun, yuna], '2027-02-21'), { label: '2월 28일에 모자랄 돈', amount: '2만 8천원' });
  assert.deepEqual(lackCard(contracts, [yuna], '2027-02-21'), { label: '3월 9일에 모자랄 돈', amount: '1만 8천원' });
  assert.equal(lackCard([contract(1, null)], [doyun], '2027-02-21'), null);
  assert.equal(lackCard(contracts, [doyun], '2027-03-01'), null);
});

test('7j 모자랄 돈: 같은 날 갚을 약속이 둘이면 나눠 온 몫 하나가 아니라 그날 모자랄 돈 전부', () => {
  const on = (contractId: number, lacking: number, extra: object = {}, date = '2027-02-28') => ({ contractId, lenderName: '', statusLine: null, selectable: true, shortfall: { date, lacking, ...extra } });
  const day = { needed: 140_000, balance: 20_000 };
  const card = { label: '2월 28일에 모자랄 돈', amount: '12만원' };
  assert.deepEqual(lackCard([on(1, 80_000, day), on(2, 40_000, day)], [doyun, yuna], '2027-02-21'), card);
  assert.deepEqual(lackCard([on(1, 80_000, day), on(2, 40_000, day)], [doyun], '2027-02-21'), card, '한 약속만 든 안이어도 그날 전체');
  assert.deepEqual(lackCard([on(1, 80_000), on(2, 40_000)], [doyun, yuna], '2027-02-21'), card, '옛 서버는 그날의 몫을 더한다');
  assert.equal(lackCard([on(1, 80_000), on(2, 40_000, {}, '2027-03-09')], [doyun, yuna], '2027-02-21')?.amount, '8만원', '다른 날의 몫은 더하지 않는다');
  assert.equal(lackCard([on(1, 80_000, { needed: 140_000, balance: null })], [doyun], '2027-02-21')?.amount, '8만원', '한 칸만 비어도 몫으로');
  assert.equal(lackCard([on(1, 80_000, { needed: 20_000, balance: 140_000 })], [doyun], '2027-02-21')?.amount, '8만원', '뺀 값이 음수면 쓰지 않는다');
  assert.equal(lackCard([on(1, 0, { needed: 20_000, balance: 20_000 })], [doyun], '2027-02-21'), null, '모자란 돈이 없으면 카드도 없다');
  assert.equal(lackCard([on(1, 80_000, { needed: 20_000, balance: 20_000 })], [doyun], '2027-02-21')?.amount, '8만원', '두 칸이 같은데 몫이 있으면 몫으로');
});

test('7j 모자랄 돈, 새 칸이 다 있을 때: 다른 날이면 먼저 오는 날의 것만, 같은 날 한 약속만 모자라면 그 돈', () => {
  const on = (contractId: number, shortfall: AssistantContract['shortfall']) => ({ contractId, lenderName: names[contractId], statusLine: null, selectable: true, shortfall });
  const apart = [
    on(2, { date: '2027-03-09', needed: 40_000, balance: 22_000, lacking: 18_000 }),
    on(1, { date: '2027-02-28', needed: 100_000, balance: 72_000, lacking: 28_000 }),
  ];
  assert.deepEqual(lackCard(apart, [doyun, yuna], '2027-02-21'), { label: '2월 28일에 모자랄 돈', amount: '2만 8천원' });
  assert.deepEqual(lackCard(apart, [yuna], '2027-02-21'), { label: '3월 9일에 모자랄 돈', amount: '1만 8천원' });
  assert.deepEqual(lackCard(apart, [doyun, yuna], '2027-03-01'), { label: '3월 9일에 모자랄 돈', amount: '1만 8천원' }, '앞의 날이 지났으면 다음 날');
  // 그날 갚을 돈 14만원, 있을 돈 11만원: 도윤님 10만원은 되고 유나님만 3만원 모자람
  const oneShort = [on(1, null), on(2, { date: '2027-02-28', needed: 140_000, balance: 110_000, lacking: 30_000 })];
  assert.deepEqual(lackCard(oneShort, [doyun, yuna], '2027-02-21'), { label: '2월 28일에 모자랄 돈', amount: '3만원' });
});

test('7j 큰 글: 두 분, 한 분, 세 분, 막힘, 거절 뒤', () => {
  const two = bundleCopy(['박도윤', '정유나'], false, null);
  assert.deepEqual(two, {
    bubble: { lead: '도우미가 짰어요', title: '약속 두 개를\n함께 바꿔요' },
    section: '바꿀 약속 2개',
    accept: '두 분 모두 수락해야 바뀌어요',
    acceptNote: '한 분이라도 거절하거나 기한이 지나면\n둘 다 원래대로예요',
    due: '답 기한은 두 분 모두 ',
    notes: '보내기 한 번에 두 분께 같이 가요\n보내기 전까지 아무것도 안 바뀌어요',
    send: '이대로 두 분께 보내기',
  });
  const one = bundleCopy(['박도윤'], false, null);
  assert.deepEqual([one.bubble.title, one.section, one.accept, one.due, one.send], ['약속 하나를\n바꿔요', '바꿀 약속 1개', '도윤님이 수락해야 바뀌어요', '답 기한은 ', '이대로 도윤님께 보내기']);
  assert.ok(![one.acceptNote, one.notes, one.accept].some((text) => text.includes('분')), '한 분이면 「두 분」이라 하지 않는다');
  const three = bundleCopy(['박도윤', '정유나', '최민재'], false, null);
  assert.deepEqual([three.bubble.title, three.send], ['약속 세 개를\n함께 바꿔요', '이대로 세 분께 보내기']);
  assert.match(three.acceptNote, /모두 원래대로예요$/);
  assert.equal(bundleCopy(['박도윤', '정유나'], true, '도윤님').bubble.title, '이대로는\n보낼 수 없어요');
  assert.equal(bundleCopy(['박도윤', '정유나'], false, '도윤님').bubble.lead, '도윤님 이유를 넣었어요');
});

test('7j 자동 확인: 되는 줄은 7j 글, 안 되는 줄은 s4 와 같은 이유', () => {
  assert.deepEqual(bundleChecks({ items: [doyun, yuna], checks: okChecks }, false).map((row) => row.text), ['남은 돈 합계는 그대로예요', '마지막 상환일은 그대로예요', '바뀐 날짜에 낼 돈이 있어요']);
  const bad = bundleChecks({ items: [doyun, yuna], checks: { ...okChecks, payable: false, payableReason: '2/28에 있는 돈보다 8천원 많아요' } }, true);
  assert.deepEqual(bad.map((row) => row.state), ['ok', 'ok', 'bad']);
  assert.equal(bad[2].text, '2/28에 있는 돈보다 8천원 많아요');
  const unknown = bundleChecks({ items: [doyun, yuna], checks: okChecks }, true)[2];
  assert.deepEqual([unknown.state, unknown.text], ['unknown', '갚는 날 낼 수 있는지 확인하지 못했어요']);
});

test('7j 고친 말: 안마다 약속마다 따로, 빈 말도 그대로 간다', () => {
  const items = [doyun, yuna];
  const edits = { [messageKey('d1', items, 1)]: '이렇게 보낼게요', [messageKey('d1', items, 2)]: '' };
  assert.deepEqual(withMessages('d1', items, edits).map((item) => item.message), ['이렇게 보낼게요', '']);
  assert.equal(withMessages('d1', [doyun], edits)[0].message, doyun.message, '다른 안에는 옮겨 가지 않는다');
  assert.equal(withMessages('d2', items, edits)[0].message, doyun.message);
  assert.deepEqual([messageNote('가', '가'), messageNote('가', '나'), messageNote('가', ' ')], ['도우미가 써 둔 말이 있어요', '내가 고친 말이 있어요', '말 없이 보내요']);
});

test('7j 시트 안내: 다른 분 약속은 볼 수 없다', () => {
  assert.equal(privacyNote('박도윤', ['정유나']), '도윤님은 유나님 약속을 볼 수 없어요');
  assert.equal(privacyNote('박도윤', ['정유나', '최민재']), '도윤님은 다른 약속을 볼 수 없어요');
  assert.equal(privacyNote('박도윤', []), null);
});

test('7j 다른 안: 함께 가는 안은 날짜만, 한 분에게만 가는 안은 금액까지', () => {
  const both = optionView({ items: [doyun, yuna], checks: okChecks }, 0, nameOf, false);
  assert.deepEqual([both.title, both.lines, both.onlyTo], ['안 1 두 약속 함께 나누기', ['도윤님 2월 28일, 3월 5일', '유나님 3월 9일, 4월 6일'], null]);
  assert.deepEqual(both.checks.map((check) => check.text), ['합계 그대로', '마지막 상환일 그대로', '낼 수 있어요']);
  const one = optionView({ items: [doyun], checks: { ...okChecks, payable: false } }, 1, nameOf, true);
  assert.deepEqual([one.title, one.lines, one.onlyTo], ['안 2 도윤님 약속만 나누기', ['도윤님 2월 28일 7만 2천원, 3월 5일 2만 8천원'], '도윤님께만 가는 요청이에요']);
  assert.deepEqual([one.checks[2].state, one.checks[2].text], ['bad', '낼 돈이 모자라요']);
  const unknown = optionView({ items: [doyun], checks: okChecks }, 1, nameOf, true).checks[2];
  assert.deepEqual([unknown.state, unknown.text], ['unknown', '낼 수 있는지 확인하지 못했어요']);
  assert.equal(optionView({ items: [postpone], checks: okChecks }, 2, nameOf, false).title, '안 3 도윤님 약속만 미루기');
  assert.equal(optionView({ items: [postpone, yuna], checks: okChecks }, 1, nameOf, false).title, '안 2 두 약속 함께 바꾸기');
});

test('보낸 토스트: 기한을 모르면 첫 줄만', () => {
  assert.deepEqual(sentToast(2, '2027-02-11T11:14:00Z'), { message: '두 분께 보냈어요', sub: '2월 11일 20:14까지 답을 기다려요' });
  assert.deepEqual(sentToast(3, undefined), { message: '세 분께 보냈어요' });
});

test('7k 답 상태: 서명까지 했다는 말은 서버가 그렇다고 할 때만', () => {
  const now = Date.parse('2027-02-21T00:36:00Z');
  assert.deepEqual(answerCard(batchItem(1, 'PENDING'), now), { contractId: 1, name: '박도윤', pill: { text: '답 기다림', tone: 'wait' }, left: '23시간 54분 남음' });
  assert.equal(answerCard(batchItem(1, 'PENDING', { expiresAt: '2027-02-21T00:00:00Z' }), now).left, null);
  assert.deepEqual(answerCard(batchItem(1, 'ACCEPTED'), now).pill, { text: '수락했어요', tone: 'ok' });
  assert.deepEqual(answerCard(batchItem(1, 'ACCEPTED', { signed: true }), now), { contractId: 1, name: '박도윤', pill: { text: '수락하고 서명했어요', tone: 'ok' }, left: null });
  assert.equal(answerCard(batchItem(1, 'REJECTED'), now).pill.tone, 'no');
});

test('7k 말풍선: 기다림, 일부 수락, 모두 수락(상대 서명 남음, 내 차례)', () => {
  const wait = [batchItem(1, 'PENDING'), batchItem(2, 'PENDING')];
  const some = [batchItem(1, 'ACCEPTED'), batchItem(2, 'PENDING')];
  const all = [batchItem(1, 'ACCEPTED'), batchItem(2, 'ACCEPTED')];
  assert.deepEqual([wait, some, all].map(batchStage), ['wait', 'some', 'all']);
  assert.deepEqual(batchBubble(wait, 'wait'), { lead: '두 분께 보냈어요', title: '답을 기다려요' });
  assert.deepEqual(batchBubble(some, 'wait'), { lead: '도윤님이 수락했어요', title: '유나님 답을\n기다려요' });
  assert.deepEqual(batchBubble(all, 'wait'), { lead: '두 분 모두 수락했어요', title: '서명을\n기다려요' });
  assert.equal(batchBubble(all, 'signed').title, '새 일정으로\n바꾸고 있어요');
  assert.equal(batchBubble(all, null).title, '최신 내용을\n확인하고 있어요');
  assert.deepEqual(batchBubble(all, 'sign'), { lead: '두 분 모두 수락했어요', title: '새 차용증에\n서명해 주세요' });
  assert.deepEqual(batchBubble([...some, batchItem(3, 'PENDING')], 'wait'), { lead: '도윤님이 수락했어요', title: '두 분 답을\n기다려요' });
});

test('7k 회차 칸과 안내 글', () => {
  assert.deepEqual(swapViews(doyun).map(({ name, date, amount, rows }) => ({ name, date, amount, rows: rows.map((row) => [row.date, row.amount]) })), [
    { name: '2회차', date: '2월 28일', amount: '10만원', rows: [['2월 28일', '7만 2천원'], ['3월 5일', '2만 8천원']] },
  ]);
  assert.match(waitNote(2), /두 약속 모두 원래대로예요$/);
  assert.deepEqual(signCopy(2), {
    dueNote: '서명하지 않으면 두 약속 모두 원래대로예요',
    notes: '인증은 한 번만 하면 돼요\n인증 뒤 10분 안에 두 장 모두 서명돼요\n지금 차용증은 「대체됨」으로 남아요',
    button: '원문 보고 두 장 서명하기',
  });
  assert.equal(signCopy(3).button, '원문 보고 세 장 서명하기');
});

test('7k 새 차용증 번호: 이 변경의 차용증과 대체되는 차용증, 못 읽으면 없음', () => {
  const paper = (documentId: number, docNo: string, changeId: number | null, version: number, superseded = false) => ({ documentId, docNo, kind: 'SIGNED', changeId, version, superseded });
  const list = { items: [paper(1, 'L-20261119-0042', null, 1), paper(2, 'L-20261119-0042-2', 9, 2)] } as unknown as DocumentList;
  assert.deepEqual(newPaper(list, 9), { docNo: 'L-20261119-0042-2', replaces: 'L-20261119-0042를 대체해요' });
  assert.equal(newPaper({ items: [paper(1, 'L-20261205-0017', null, 1), paper(2, 'L-20261205-0017-2', 9, 2)] } as unknown as DocumentList, 9)?.replaces, 'L-20261205-0017을 대체해요');
  assert.equal(newPaper(list, 8), null);
  assert.equal(newPaper(undefined, 9), null);
  assert.equal(newPaper(list, undefined), null);
});

test('7k 토스트: 새 수락과 수락 취소만, 끝난 묶음은 말하지 않는다', () => {
  const wait = batch([batchItem(1, 'PENDING'), batchItem(2, 'PENDING')]);
  const some = batch([batchItem(1, 'ACCEPTED'), batchItem(2, 'PENDING')]);
  const all = batch([batchItem(1, 'ACCEPTED'), batchItem(2, 'ACCEPTED')]);
  assert.deepEqual(batchNews(wait, some), { message: '도윤님이 수락했어요', sub: '유나님 답을 기다려요' });
  assert.deepEqual(batchNews(some, all), { message: '유나님이 수락했어요' });
  assert.equal(batchNews(some, some), null);
  assert.deepEqual(batchNews(some, wait), { message: '도윤님이 수락을 취소했어요', sub: '2월 22일 09:30까지 다시 답할 수 있어요' });
  assert.equal(batchNews(some, { ...some, status: 'CANCELLED' }), null);
  assert.deepEqual(cancelledToast(2), { message: '요청을 취소했어요', sub: '두 약속 모두 지금 일정 그대로예요' });
});

test('7k 토스트: 한 번 읽은 사이 한 분은 수락, 한 분은 수락 취소면 둘 다 말한다', () => {
  const old = batch([batchItem(1, 'PENDING'), batchItem(2, 'ACCEPTED')]);
  const now = batch([batchItem(1, 'ACCEPTED'), batchItem(2, 'PENDING')]);
  assert.deepEqual(batchNews(old, now), { message: '도윤님이 수락했어요', sub: '유나님이 수락을 취소했어요' });
  assert.equal(batchNews(now, now), null, '같은 응답을 다시 읽으면 말하지 않는다');
});

test('7k 취소 확인: 아무도 a1, 일부 a2, 모두 a6. 서명한 분이 없으면 서명을 말하지 않는다', () => {
  const wait = [batchItem(1, 'PENDING'), batchItem(2, 'PENDING')];
  const some = [batchItem(1, 'ACCEPTED'), batchItem(2, 'PENDING')];
  const all = [batchItem(1, 'ACCEPTED', { signed: true }), batchItem(2, 'ACCEPTED')];
  assert.deepEqual([wait, some, all].map(cancelDialog), ['7k-a1', '7k-a2', '7k-a6']);
  assert.deepEqual([wait, some, all].map(cancelLead), [null, '도윤님 수락까지 취소돼요.', '두 분 수락과 서명까지 모두 취소돼요.']);
});

test('7j 오류표: 피그마에 있는 것만 바꾸고, 모르면 「아직 안 갔어요」로 바꾸지 않는다', () => {
  assert.deepEqual((['a8', 'a7', 'a12', 'a11'] as const).map(bundleSendDialog), ['7j-a1', '7j-a2', '7j-a4', '7j-a5']);
  assert.deepEqual((['a6', 'a9', 'a10', 'a11-send'] as const).map(bundleSendDialog), ['a6', 'a9', 'a10', 'a11-send']);
  assert.equal(bundleSendDialog('7j-a3'), '7j-a3');
});

test('7l 끝난 까닭 다섯과 모름', () => {
  const lists: Record<number, InstallmentList> = {
    1: { installments: [{ installmentId: 11, label: '1', dueDate: '2027-01-31', amount: 100_000, status: 'PAID' }, { installmentId: 12, ...before[0], status: 'SCHEDULED' }, { installmentId: 13, ...before[1], status: 'SCHEDULED' }] } as unknown as InstallmentList,
    2: { installments: [{ installmentId: 21, ...yunaBefore[0], status: 'SCHEDULED' }] } as unknown as InstallmentList,
  };
  const requests: Record<number, ChangeRequest> = { 1: { before, rejectReasonCode: 'DATE', rejectMessage: '한 번에 받고 싶어요.' } as ChangeRequest, 2: { before: yunaBefore } as ChangeRequest };
  const show = (items: ChangeBatchItem[], endReason: ChangeBatch['endReason']) => endedView(batch(items, { status: 'CANCELLED', endReason, endedAt: '2027-02-11T00:30:00Z' }), (id) => requests[id], (id) => lists[id]);

  const rejected = show([batchItem(1, 'REJECTED', { rejectReason: '한 번에 받고 싶어요.' }), batchItem(2, 'EXPIRED')], 'REJECTED');
  assert.deepEqual(rejected.lead, { kind: 'person', name: '박도윤', text: '님이 거절했어요' });
  assert.deepEqual([rejected.title, rejected.endedAt, rejected.note], ['두 약속 모두\n원래대로예요', '2월 11일 09:30에 끝났어요', '거절 이유를 넣어 다시 짤 수 있어요']);
  const [first, second] = rejected.cards;
  assert.deepEqual(first.rows.map((row) => [row.date, row.amount, row.kind]), [['1월 31일', '냈어요', 'paid'], ['2월 28일', '10만원', 'kept'], ['3월 31일', '10만원', 'next']]);
  assert.equal(first.wanted, '2월 28일 7만 2천원, 3월 5일 2만 8천원');
  assert.deepEqual(first.refusal, { title: '도윤님이 남긴 거절 이유', chip: '날짜', text: '한 번에 받고 싶어요.' });
  assert.deepEqual([first.pill.text, second.pill.text, second.refusal], ['거절했어요', '함께 취소됐어요', null]);

  const late = show([batchItem(1, 'EXPIRED', { signed: true }), batchItem(2, 'EXPIRED')], 'EXPIRED');
  assert.deepEqual(late.lead, { kind: 'person', name: '정유나', text: '님 답 기한이 지났어요' });
  assert.deepEqual(late.cards.map((card) => card.pill.text), ['함께 취소됐어요', '답 없음']);
  assert.equal(late.note, '도우미에서 다시 짤 수 있어요');
  assert.deepEqual(show([batchItem(1, 'EXPIRED'), batchItem(2, 'EXPIRED')], 'EXPIRED').lead, { kind: 'note', text: '답 기한이 지났어요' });
  // 답 기한 때문이 아니면, 서버가 모두 EXPIRED 로 주어도 「답 없음」이라고 상대 탓을 하지 않는다
  for (const [endReason, text] of [['SIGN_EXPIRED', '서명 기한이 지났어요'], ['SCHEDULE_CHANGED', '그사이 남은 돈이 바뀌었어요'], [null, '요청이 끝났어요']] as const) {
    const quiet = show([batchItem(1, 'EXPIRED'), batchItem(2, 'EXPIRED')], endReason);
    assert.deepEqual(quiet.lead, { kind: 'note', text });
    assert.deepEqual(quiet.cards.map((card) => card.pill.text), ['함께 취소됐어요', '함께 취소됐어요']);
  }
});

test('7l 끝난 뒤 따로 바꾼 약속: 날짜와 금액은 바꾸기 전 일정, 지금 회차 목록은 냈는지만', () => {
  const over = batch([batchItem(1, 'REJECTED')], { status: 'CANCELLED', endReason: 'REJECTED' });
  const first = { installmentId: 11, label: '1', dueDate: '2027-01-31', amount: 100_000, status: 'PAID' };
  const rowsOf = (...items: object[]) => endedView(over, () => ({ before }), () => ({ installments: [first, ...items] }) as unknown as InstallmentList).cards[0].rows.map((row) => [row.date, row.amount, row.kind]);
  const original = [['1월 31일', '냈어요', 'paid'], ['2월 28일', '10만원', 'kept'], ['3월 31일', '10만원', 'next']];
  // 같은 회차 이름으로 날짜와 금액만 바뀜
  assert.deepEqual(rowsOf({ installmentId: 12, label: '2', dueDate: '2027-03-05', amount: 90_000, status: 'SCHEDULED' }, { installmentId: 13, label: '3', dueDate: '2027-04-07', amount: 110_000, status: 'SCHEDULED' }), original);
  // 2회차를 나눠 이제 2회차가 없음
  assert.deepEqual(
    rowsOf(
      { installmentId: 12, ...before[0], status: 'SUPERSEDED' },
      { installmentId: 14, label: '2-1', dueDate: '2027-02-28', amount: 50_000, status: 'SCHEDULED' },
      { installmentId: 15, label: '2-2', dueDate: '2027-03-05', amount: 50_000, status: 'SCHEDULED' },
      { installmentId: 13, ...before[1], status: 'SCHEDULED' },
    ),
    original,
  );
  // 미룬 뒤 냈으면 낸 회차로, 날짜는 원래 날짜
  assert.deepEqual(rowsOf({ installmentId: 12, label: '2', dueDate: '2027-03-05', amount: 100_000, status: 'PAID' }, { installmentId: 13, ...before[1], status: 'SCHEDULED' })[1], ['2월 28일', '냈어요', 'paid']);
});

test('7l 이력을 읽는 중이거나 못 읽음: 지금 회차를 원래 일정인 것처럼 「그대로」라고 하지 않는다. 이력이 오면 채워진다', () => {
  const over = batch([batchItem(1, 'REJECTED', { rejectReason: '어려워요' })], { status: 'CANCELLED', endReason: 'REJECTED' });
  // 묶음이 끝난 뒤 따로 바꾼 약속
  const list = { installments: [{ installmentId: 12, label: '2', dueDate: '2027-03-10', amount: 90_000, status: 'SCHEDULED' }, { installmentId: 13, label: '3', dueDate: '2027-03-31', amount: 110_000, status: 'SCHEDULED' }] } as unknown as InstallmentList;
  const [unread] = endedView(over, () => undefined, () => list).cards;
  assert.deepEqual([unread.rows, unread.wanted, unread.refusal?.text], [[], null, '어려워요']);
  const [read] = endedView(over, () => ({ before }), () => list).cards;
  assert.deepEqual(read.rows.map((row) => [row.date, row.amount, row.kind]), [['2월 28일', '10만원', 'kept'], ['3월 31일', '10만원', 'next']]);
});

test('7l 못 읽은 값은 그리지 않는다', () => {
  const view = endedView(batch([batchItem(1, 'REJECTED'), batchItem(2, 'EXPIRED')], { status: 'CANCELLED', endReason: 'REJECTED' }), () => undefined, () => undefined);
  assert.equal(view.endedAt, null);
  assert.deepEqual(view.cards.map((card) => [card.rows.length, card.wanted, card.refusal]), [[0, null, null], [0, null, null]]);
  assert.equal(view.note, '도우미에서 다시 짤 수 있어요');
});
