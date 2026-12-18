import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { ContractCard, MeSummary, SummaryContract } from '../types/index.ts';
import { amountNote, barsOf, buildHomeCards, cardDestination, cardHref, dDayText, homeCounts, onlyKind, toggleKind } from './homeCards.ts';

const TODAY = '2027-02-19';

const card = (over: Partial<ContractCard>): ContractCard => ({
  contractId: 1,
  contractNo: 'L-1',
  status: 'REPAYING',
  endReason: null,
  myRole: 'LENDER',
  peerName: '최민재',
  amount: 120_000,
  paidTotal: null,
  installmentCount: 4,
  myAction: 'WAIT_REPAYMENT',
  changePending: false,
  updatedAt: '2027-02-19T01:00:00Z',
  closedAt: null,
  ...over,
});

const minjae: SummaryContract = {
  contractId: 1,
  myRole: 'LENDER',
  remaining: 90_000,
  nextDueDate: '2027-02-07',
  nextAmount: 30_000,
  overdue: true,
  overdueDays: 12,
  installments: [
    { installmentId: 13, label: '3', dueDate: '2027-03-07', amount: 30_000, status: 'SCHEDULED' },
    { installmentId: 11, label: '1', dueDate: '2027-01-07', amount: 30_000, status: 'PAID' },
    { installmentId: 12, label: '2', dueDate: '2027-02-07', amount: 30_000, status: 'OVERDUE' },
    { installmentId: 14, label: '4', dueDate: '2027-04-07', amount: 30_000, status: 'SCHEDULED' },
  ],
};

const yuna: SummaryContract = {
  contractId: 2,
  myRole: 'BORROWER',
  remaining: 50_000,
  nextDueDate: '2027-03-08',
  nextAmount: 50_000,
  overdue: false,
  overdueDays: 0,
  installments: [{ installmentId: 21, label: '1', dueDate: '2027-03-08', amount: 50_000, status: 'SCHEDULED' }],
};

const summary: MeSummary = { toReceive: 90_000, toRepay: 50_000, contracts: [minjae, yuna] };

test('피그마 F1f 카드: 최민재 연체 12일 9만 원 남음, 정유나 상환 중 D-17, 김서준 서명 대기 20만 원 빌려줄 돈', () => {
  const views = buildHomeCards(
    [
      card({}),
      card({ contractId: 2, myRole: 'BORROWER', peerName: '정유나', amount: 50_000, installmentCount: 1 }),
      card({ contractId: 3, status: 'SIGNING', peerName: '김서준', amount: 200_000, myAction: 'WAIT_PEER_SIGN' }),
    ],
    summary,
    TODAY,
  );
  assert.deepEqual(views[0].pill, { tone: 'overdue', front: '연체', back: '12일' });
  assert.deepEqual(views[0].amount, { kind: 'remaining', won: 90_000 });
  assert.equal(views[0].label, '최민재님, 받을 약속, 연체 12일, 9만 원 남음, 다음 2월 7일 3만 원');
  assert.deepEqual(views[1].pill, { tone: 'repaying', front: '상환 중', back: 'D-17' });
  assert.equal(views[1].role, 'borrower');
  assert.deepEqual(views[2].pill, { tone: 'waiting', front: '서명 대기', back: null });
  assert.equal(views[2].bars, 'unsigned');
  assert.equal(amountNote(views[2].amount, 'lender'), '빌려줄 돈');
});

test('변경 요청 중(F-CTR-02): 연체가 아니면 한 칸 알약, 연체면 「연체 | 12일」을 두고 읽기 글에 같이', () => {
  const views = buildHomeCards(
    [
      card({ changePending: true }),
      card({ contractId: 2, myRole: 'BORROWER', peerName: '정유나', amount: 50_000, installmentCount: 1, changePending: true }),
      card({ contractId: 3, status: 'SIGNING', peerName: '김서준', changePending: true }),
    ],
    summary,
    TODAY,
  );
  assert.deepEqual(views[0].pill, { tone: 'overdue', front: '연체', back: '12일' });
  assert.equal(views[0].label, '최민재님, 받을 약속, 연체 12일, 변경 요청 중, 9만 원 남음, 다음 2월 7일 3만 원');
  assert.deepEqual(views[1].pill, { tone: 'repaying', front: '변경 요청 중', back: null });
  assert.equal(views[1].label, '정유나님, 갚을 약속, 변경 요청 중, 5만 원 남음, 다음 3월 8일 5만 원');
  // 상환 전 상태에는 변경 요청이 없다(서버가 그렇게 줘도 상태 이름을 따른다)
  assert.deepEqual(views[2].pill, { tone: 'waiting', front: '서명 대기', back: null });
});

test('회차 막대: 날짜 순, 낸 회차 초록, 기한 지남, 안 낸 첫 예정이 이번 차례', () => {
  assert.deepEqual(barsOf(minjae), [
    { key: '11', state: 'paid', date: '1/7' },
    { key: '12', state: 'overdue', date: '2/7' },
    { key: '13', state: 'current', date: '3/7' },
    { key: '14', state: 'future', date: '4/7' },
  ]);
});

test('회차가 많으면(7칸 이상) 날짜는 이번 차례와 기한 지난 칸에만', () => {
  const installments = Array.from({ length: 8 }, (_, index) => ({
    installmentId: index + 1,
    label: String(index + 1),
    dueDate: `2027-${String(index + 1).padStart(2, '0')}-10`,
    amount: 10_000,
    status: index < 2 ? ('PAID' as const) : ('SCHEDULED' as const),
  }));
  const bars = barsOf({ ...yuna, installments });
  assert.deepEqual(
    bars.map((bar) => bar.date),
    [null, null, '3/10', null, null, null, null, null],
  );
});

test('D-N: 다음 갚는 날까지, 오늘이거나 지났으면 「오늘」', () => {
  assert.equal(dDayText('2027-03-08', TODAY), 'D-17');
  assert.equal(dDayText(TODAY, TODAY), '오늘');
  assert.equal(dDayText('2027-02-18', TODAY), '오늘');
});

test('끝난 연결(ENDED, CANCELLED)은 홈에 그리지 않고, 금액 없는 연결 단계는 「금액 정하는 중」', () => {
  const views = buildHomeCards(
    [
      card({ contractId: 7, status: 'ENDED' }),
      card({ contractId: 8, status: 'CANCELLED' }),
      card({ contractId: 9, status: 'WAITING_PEER', peerName: null, amount: null, installmentCount: null }),
    ],
    { toReceive: 0, toRepay: 0, contracts: [] },
    TODAY,
  );
  assert.equal(views.length, 1);
  assert.deepEqual(views[0].amount, { kind: 'none' });
  assert.deepEqual(views[0].pill, { tone: 'waiting', front: '연결 대기', back: null });
  assert.match(views[0].label, /^상대 기다리는 중, 받을 약속, 연결 대기, 금액 정하는 중$/);
});

test('완납: 「완납」 알약과 「15만 원 다 받았어요」', () => {
  const [view] = buildHomeCards([card({ status: 'COMPLETED', paidTotal: 150_000 })], { toReceive: 0, toRepay: 0, contracts: [] }, TODAY);
  assert.deepEqual(view.pill, { tone: 'done', front: '완납', back: null });
  assert.equal(amountNote(view.amount, 'lender'), '15만 원 다 받았어요');
  assert.equal(amountNote(view.amount, 'borrower'), '15만 원 다 갚았어요');
});

test('숫자: 카드 수, 역할별 카드 수, 남은 돈이 있는 약속 수', () => {
  const views = buildHomeCards(
    [card({}), card({ contractId: 2, myRole: 'BORROWER', peerName: '정유나' }), card({ contractId: 3, status: 'SIGNING', peerName: '김서준' })],
    summary,
    TODAY,
  );
  assert.deepEqual(homeCounts(views, summary), { cards: 3, byRole: { lender: 2, borrower: 1 }, owing: { lender: 1, borrower: 1 } });
});

test('고르기: 둘 다 켤 수 있고 마지막 하나는 못 끈다, 돈 타일은 그쪽만', () => {
  assert.deepEqual(toggleKind({ lender: true, borrower: true }, 'lender'), { lender: false, borrower: true });
  assert.deepEqual(toggleKind({ lender: false, borrower: true }, 'borrower'), { lender: false, borrower: true });
  assert.deepEqual(toggleKind({ lender: false, borrower: true }, 'lender'), { lender: true, borrower: true });
  assert.deepEqual(onlyKind('borrower'), { lender: false, borrower: true });
});

test('누르면 갈 곳: 연결 단계는 그 연결 화면, 나머지는 약속 상세', () => {
  const at = (over: Partial<ContractCard>) => cardDestination(card({ peerName: null, myAction: 'WAIT_PEER', ...over }));
  // 띄운 QR(상대 없음), 상대가 찍은 뒤
  assert.equal(at({ status: 'WAITING_PEER' }), 'connectQr');
  assert.equal(at({ status: 'PEER_JOINED', peerName: '이하린' }), 'connectQr');
  assert.equal(at({ status: 'PEER_CONFIRMED', peerName: '이하린', myAction: 'CONFIRM_PEER' }), 'connectQr');
  // 찍은 QR
  assert.equal(at({ myRole: 'BORROWER', status: 'PEER_JOINED', peerName: '박도윤', myAction: 'CONFIRM_PEER' }), 'connectScan');
  // 보낸 초대(두 역할). 이름이 빠져 와도 빌리는 사람은 QR 을 띄우지 않으니 초대
  assert.equal(at({ status: 'WAITING_PEER', peerName: '이하*' }), 'connectInvite');
  assert.equal(at({ myRole: 'BORROWER', status: 'WAITING_PEER', peerName: '이하*' }), 'connectInvite');
  assert.equal(at({ myRole: 'BORROWER', status: 'WAITING_PEER' }), 'connectInvite');
  // 받은 초대(두 역할)
  assert.equal(at({ status: 'WAITING_PEER', peerName: '이하린', myAction: 'CONFIRM_PEER' }), 'connectOpen');
  assert.equal(at({ myRole: 'BORROWER', status: 'WAITING_PEER', peerName: '박도윤', myAction: 'CONFIRM_PEER' }), 'connectOpen');
  assert.equal(at({ status: 'NEGOTIATING', myAction: 'WAIT_OFFER' }), 'contract');
  assert.equal(at({ status: 'REPAYING' }), 'contract');
  const [view] = buildHomeCards([card({ status: 'PEER_JOINED' })], { toReceive: 0, toRepay: 0, contracts: [] }, TODAY);
  assert.equal(view.open, 'connectQr');
});

test('갈 곳의 주소: 번호만 싣는다', () => {
  assert.deepEqual(cardHref({ open: 'connectInvite', contractId: 5001 }), { pathname: '/connect/invite', params: { contractId: '5001' } });
  assert.deepEqual(cardHref({ open: 'connectOpen', contractId: 7001 }), { pathname: '/connect/open/[contractId]', params: { contractId: '7001' } });
  assert.deepEqual(cardHref({ open: 'contract', contractId: 42 }), { pathname: '/contract/[id]', params: { id: '42' } });
});
