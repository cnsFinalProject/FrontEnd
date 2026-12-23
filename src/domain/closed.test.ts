import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  CLOSED_HARIN_BORROWER_ID,
  CLOSED_HARIN_LENDER_ID,
  CLOSED_MINJAE_ID,
  CLOSED_SEOJUN_ID,
  CLOSED_YUNA_ID,
  closedStoryCards,
  closedStoryContract,
  closedStoryDocuments,
  closedStoryInstallments,
  closedStoryCertificate,
  closedStoryPayoff,
  setClosedScenario,
} from '../api/mock/fixtures/closedStory.ts';
import type { ContractCard, Installment, Offer, OfferStatus, PartyRole } from '../types/index.ts';
import {
  agreedAmount,
  awaitsPaidOff,
  baseContractNo,
  CLOSED_POLL_LIMIT,
  docWaitText,
  receiptsPending,
  unpaidLeft,
  checkPeriod,
  closedBubble,
  closedCard,
  closedCountLead,
  closedDocRows,
  closedPill,
  closedReceiptRows,
  closedRow,
  closedTypeOf,
  dayOfField,
  doneScreen,
  endedBand,
  endedRecord,
  groupByYear,
  keepUntil,
  paidNote,
  paidOffBubble,
  payoffView,
  certificateView,
  periodOfChip,
  periodRowText,
  receiptTileTitle,
  showsPaidOff,
  supersededDesc,
  twoPeopleText,
  payoffPeople,
  cancelledCardDate,
} from './closed.ts';

const url = (documentId: number) => `https://mock.invalid/documents/${documentId}.pdf`;
const harinList = () => closedStoryInstallments(CLOSED_HARIN_LENDER_ID)!;
const yunaList = () => closedStoryInstallments(CLOSED_YUNA_ID)!;
const people = { lender: { name: '박도윤', loginId: 'doyun99' }, borrower: { name: '이하린', loginId: 'harin_lee' } };

test('done 주소: view=paid 이고 완납, 회차 2개 이상이면 F9c, 아니면 F9e(결정 1)', () => {
  const items = harinList().installments;
  assert.equal(doneScreen('paid', 'COMPLETED', null, items), 'paid');
  assert.equal(doneScreen(undefined, 'COMPLETED', null, items), 'detail');
  // 한 번에 갚은 약속은 F9c 를 거치지 않는다
  assert.equal(doneScreen('paid', 'COMPLETED', null, yunaList().installments), 'detail');
  assert.equal(doneScreen('paid', 'COMPLETED', null, undefined), 'detail');
  assert.equal(doneScreen('paid', 'CANCELLED', 'CANCEL_AGREED', undefined), 'detail');
  assert.equal(doneScreen(undefined, 'CANCELLED', 'UNSENT_24H', undefined), 'detail');
  assert.equal(doneScreen(undefined, 'ENDED', 'EXPIRED', undefined), 'detail');
  // 연결 단계에서 끊긴 취소는 끝난 약속이 아니다(결정 18)
  assert.equal(doneScreen(undefined, 'CANCELLED', 'CONNECT_EXPIRED', undefined), 'home');
  assert.equal(doneScreen(undefined, 'REPAYING', null, items), 'active');
});

test('완납 화면 조건은 대체된 회차를 세지 않는다', () => {
  const two: Pick<Installment, 'label' | 'status'>[] = [
    { label: '1', status: 'PAID' },
    { label: '2', status: 'SUPERSEDED' },
  ];
  assert.equal(showsPaidOff('COMPLETED', two), false);
  assert.equal(showsPaidOff('REPAYING', harinList().installments), false);
  assert.equal(showsPaidOff('COMPLETED', harinList().installments), true);
});

test('기간 칩: 오늘에서 N개월 앞 날의 다음 날부터 오늘까지(결정 10), 전체는 null', () => {
  assert.deepEqual(periodOfChip('3m', '2027-03-31'), { from: '2027-01-01', to: '2027-03-31' });
  assert.deepEqual(periodOfChip('1m', '2027-03-31'), { from: '2027-03-01', to: '2027-03-31' });
  assert.deepEqual(periodOfChip('6m', '2027-03-31'), { from: '2026-10-01', to: '2027-03-31' });
  assert.deepEqual(periodOfChip('1y', '2027-03-31'), { from: '2026-04-01', to: '2027-03-31' });
  // 그 달에 없는 날은 그 달 마지막 날로 본 뒤 다음 날
  assert.deepEqual(periodOfChip('1m', '2027-05-31'), { from: '2027-05-01', to: '2027-05-31' });
  assert.equal(periodOfChip('all', '2027-03-31'), null);
});

test('기간 칸 검사: 전체, 범위, 시작이 늦음(b4), 덜 침', () => {
  assert.deepEqual(checkPeriod('', ''), { kind: 'all' });
  assert.deepEqual(checkPeriod('2027.01.01', '2027.03.31'), { kind: 'range', from: '2027-01-01', to: '2027-03-31' });
  assert.deepEqual(checkPeriod('2027.03.15', '2027.02.01'), { kind: 'order' });
  assert.deepEqual(checkPeriod('2027.03', '2027.03.31'), { kind: 'incomplete' });
  assert.deepEqual(checkPeriod('2027.02.30', '2027.03.31'), { kind: 'incomplete' });
  assert.equal(dayOfField('2027.02.28'), '2027-02-28');
  assert.equal(dayOfField('2027.13.01'), null);
  assert.equal(periodRowText(null), '전체');
  assert.equal(periodRowText({ from: '2027-01-01', to: '2027-03-31' }), '2027.01.01 ~ 2027.03.31');
});

test('상태 칩은 closedType 으로(결정 9)', () => {
  assert.equal(closedTypeOf('all'), undefined);
  assert.equal(closedTypeOf('paid'), 'PAID_OFF');
  assert.equal(closedTypeOf('cancelled'), 'CANCELLED_OR_ENDED');
  assert.deepEqual(closedPill('COMPLETED'), { text: '완납', tone: 'done' });
  assert.deepEqual(closedPill('CANCELLED'), { text: '취소', tone: 'quiet' });
  assert.deepEqual(closedPill('ENDED'), { text: '협상 종료', tone: 'quiet' });
});

test('목록 줄과 해마다 묶음(피그마 F9d 2366:55)', () => {
  setClosedScenario('normal');
  const cards = closedStoryCards();
  const groups = groupByYear(cards);
  assert.deepEqual(
    groups.map((group) => group.year),
    ['2027년', '2026년'],
  );
  assert.equal(groups[0].rows.length, 1);
  assert.equal(groups[1].rows.length, 4);
  const harin = groups[0].rows[0];
  assert.equal(harin.name, '이하린');
  assert.equal(harin.loginId, 'harin_lee');
  assert.equal(harin.endDate, '2027.03.31');
  assert.deepEqual(harin.tile, { kind: 'lend', label: '받은 돈', amount: '30만원' });
  const rows = groups[1].rows;
  assert.deepEqual(
    rows.map((row) => [row.name, row.pill.text, row.endDate, row.tile?.label, row.tile?.amount]),
    [
      ['정유나', '완납', '2026.12.17', '갚은 돈', '5만원'],
      ['김서준', '협상 종료', '2026.11.24', '안 맺음', '20만원'],
      ['최민재', '취소', '2026.10.03', '안 보냄', '5만원'],
      ['이하린', '완납', '2026.08.30', '받은 돈', '10만원'],
    ],
  );
  assert.equal(closedCountLead('박도윤', 5), '도윤님, 끝난 약속 5건');
  assert.equal(closedCountLead(null, 0), '끝난 약속 0건');
});

test('아이디가 없는 줄은 아이디를 그리지 않는다', () => {
  const card = { ...closedStoryCards()[0], peerLoginId: undefined } as ContractCard;
  assert.equal(closedRow(card).loginId, null);
});

test('약속 카드: 기간, 금액, 「모두 받았어요」, 막대 아래 회차 금액', () => {
  const lender = closedStoryContract(CLOSED_HARIN_LENDER_ID)!;
  const card = closedCard({ ...lender, me: 'lender' }, harinList(), 'paid');
  assert.equal(card.period, '2026.11.19 ~ 2027.03.31');
  assert.equal(card.amount, '30만원');
  assert.equal(card.doneText, '모두 받았어요');
  assert.equal(card.bars.length, 4);
  assert.deepEqual(Object.values(card.notes), ['1회 10만원', '2-1회 7만원', '2-2회 3만원', '3회 10만원']);
  const borrower = closedStoryContract(CLOSED_HARIN_BORROWER_ID)!;
  assert.equal(closedCard({ ...borrower, me: 'borrower' }, harinList(), 'detail').doneText, '다 갚았어요');
  // 한 번에 갚은 약속은 「한 번 5만원」(F9e b1 2370:604)
  const yuna = closedStoryContract(CLOSED_YUNA_ID)!;
  const one = closedCard({ ...yuna, me: 'borrower' }, yunaList(), 'detail');
  assert.equal(one.period, '2026.12.03 ~ 2026.12.17');
  assert.deepEqual(Object.values(one.notes), ['한 번 5만원']);
});

test('말풍선 글(F9c, F9e)', () => {
  assert.deepEqual(paidOffBubble('lender', '박도윤', '이하린', 300_000), { lead: '도윤님, 하린님이 모두 갚았어요', title: '30만원 약속이\n끝났어요' });
  assert.deepEqual(paidOffBubble('borrower', '이하린', '박도윤', 300_000), { lead: '하린님, 도윤님께 모두 갚았어요', title: '30만원 약속을\n끝냈어요' });
  assert.deepEqual(closedBubble('COMPLETED', 'lender', '이하린', 300_000), { lead: '하린님과의 약속', title: '30만원\n모두 받았어요' });
  assert.deepEqual(closedBubble('COMPLETED', 'borrower', '정유나', 50_000), { lead: '유나님과의 약속', title: '5만원\n모두 갚았어요' });
  assert.deepEqual(closedBubble('CANCELLED', 'lender', '최민재', 50_000), { lead: '민재님과의 약속', title: '보내기 전에\n취소됐어요' });
  assert.deepEqual(closedBubble('ENDED', 'lender', '김서준', 200_000), { lead: '서준님과의 약속', title: '서명 전에\n끝났어요' });
});

test('회차별 영수증 줄: 낸 날(한국 날짜)과 「에 받음」, 한 번에 갚은 빌린 사람은 「한 번에 갚음」', () => {
  const rows = closedReceiptRows(harinList().installments, 'lender');
  assert.deepEqual(
    rows.map((row) => [row.name, `${row.date}${row.tail}`, row.amount, row.badge]),
    [
      ['1회차', '1/31(일)에 받음', '10만원', 'receipt'],
      ['2-1회차', '2/28(일)에 받음', '7만원', 'receipt'],
      ['2-2회차', '3/5(금)에 받음', '3만원', 'receipt'],
      ['3회차', '3/31(수)에 받음', '10만원', 'receipt'],
    ],
  );
  const yuna = closedReceiptRows(yunaList().installments, 'borrower');
  assert.deepEqual([yuna[0].name, `${yuna[0].date}${yuna[0].tail}`], ['한 번에 갚음', '12/17(목)에 갚음']);
  assert.equal(receiptTileTitle(yunaList().installments), '영수증');
  assert.equal(receiptTileTitle(harinList().installments), '회차별 영수증');
});

test('완납 확인서 미리보기(피그마 2362:188)', () => {
  setClosedScenario('normal');
  const docs = closedStoryDocuments(CLOSED_HARIN_LENDER_ID)!;
  const payoffDoc = docs.items.find((item) => item.kind === 'PAYOFF_CONFIRMATION')!;
  const detail = closedStoryPayoff(payoffDoc.documentId, url)!;
  const view = payoffView(detail.content, payoffDoc.docNo, people);
  assert.equal(view.docNo, 'P-20261119-0042');
  assert.equal(view.total, '30만원');
  assert.equal(view.totalFull, '300,000원');
  assert.deepEqual(
    view.rows.map((row) => [row.label, row.value]),
    [
      ['약속 번호', 'L-20261119-0042'],
      ['마지막 차용증', 'L-20261119-0042-2'],
      ['두 사람', '박도윤 (doyun99)\n이하린 (harin_lee)'],
      ['빌려준 날', '2026.11.19 18:53'],
      ['다 갚은 날', '2027.03.31 19:10'],
      ['빌린 돈', '30만원'],
    ],
  );
  assert.deepEqual(view.table[1], { label: '2-1회차', date: '2027.02.28', amount: '7만원', receiptNo: 'R-20270228-0002' });
  assert.equal(view.remaining, '0원');
});

test('거래 내역 증명서 미리보기(피그마 2362:258)', () => {
  const docs = closedStoryDocuments(CLOSED_HARIN_LENDER_ID)!;
  const certDoc = docs.items.find((item) => item.kind === 'TRANSACTION_CERTIFICATE')!;
  const detail = closedStoryCertificate(certDoc.documentId, url)!;
  const view = certificateView(detail.content, certDoc.docNo, people);
  assert.equal(view.count, '5건');
  assert.deepEqual(view.blocks[0], {
    title: '빌려준 돈',
    amount: '30만원',
    route: '박도윤 → 이하린',
    withdrawnAt: '2026.11.19 18:52',
    depositedAt: '2026.11.19 18:53',
    withdrawTranId: 'T-20261119-0087',
    depositTranId: 'T-20261119-0088',
  });
  assert.equal(view.blocks[1].title, '1회차');
  assert.equal(view.blocks[1].route, '이하린 → 박도윤');
  assert.deepEqual(
    view.totals.map((row) => `${row.label} ${row.value}`),
    ['빌려준 돈 30만원', '갚은 돈 합계 30만원', '남은 돈 0원', '수수료 없음'],
  );
});

test('두 사람: 아이디를 모르면 이름만', () => {
  assert.equal(twoPeopleText({ name: '박도윤', loginId: null }, { name: '이하린', loginId: 'harin_lee' }), '박도윤\n이하린 (harin_lee)');
});

test('F9e 문서 줄: 지금 판, 대체됨(「2회차를 나누기 전 약속」), 확인서, 증명서', () => {
  const docs = closedStoryDocuments(CLOSED_HARIN_LENDER_ID)!;
  const rows = closedDocRows(docs.items, 'COMPLETED', harinList().installments);
  assert.deepEqual(
    rows.map((row) => [row.title, row.docNo, row.pill?.text ?? null, row.desc]),
    [
      ['차용증 원문', 'L-20261119-0042-2', '지금 판', null],
      ['예전 차용증', 'L-20261119-0042', '대체됨', '2회차를 나누기 전 약속'],
      ['완납 확인서', 'P-20261119-0042', null, null],
      ['거래 내역 증명서', 'H-20261119-0042', null, null],
    ],
  );
  assert.equal(rows[0].version, 2);
  assert.equal(baseContractNo(docs.items, null), 'L-20261119-0042');
  // 대체된 판이 없으면 지금 판 알약도 없다(F9e b1)
  const yuna = closedDocRows(closedStoryDocuments(CLOSED_YUNA_ID)!.items, 'COMPLETED', yunaList().installments);
  assert.deepEqual(
    yuna.map((row) => [row.title, row.pill]),
    [
      ['차용증 원문', null],
      ['완납 확인서', null],
      ['거래 내역 증명서', null],
    ],
  );
  // 취소된 약속: 번호 없이 보기만 설명
  const minjae = closedDocRows(closedStoryDocuments(CLOSED_MINJAE_ID)!.items, 'CANCELLED', []);
  assert.equal(minjae.length, 1);
  assert.equal(minjae[0].docNo, null);
  assert.equal(minjae[0].desc, '보기만 돼요.\n돈을 보내기 전에 취소돼서\n내려받을 수 없어요');
  assert.equal(supersededDesc({ changeType: 'POSTPONE' }, harinList().installments), '바꾸기 전 약속');
});

test('보관 날과 아래 안내(결정 14 가안)', () => {
  assert.equal(keepUntil(harinList().installments), '2037.03.31');
  assert.equal(paidNote(harinList().installments), '약속한 두 사람만 볼 수 있어요\n서명한 차용증은 2037.03.31까지 보관해요');
  assert.equal(paidNote(yunaList().installments), '약속한 두 사람만 볼 수 있어요\n서명한 차용증은 2036.12.17까지 보관해요');
  assert.equal(keepUntil([]), null);
});

test('협상 종료 띠: 지우는 날 전이면 「지워요」(결정 17 가안), 지났으면 피그마 「지웠어요」', () => {
  assert.equal(endedBand('2026-12-24T03:00:00Z', '2027-03-31'), '서명 전에 끝난 약속이라\n원문은 30일 뒤 지웠어요');
  assert.equal(endedBand('2027-04-20T03:00:00Z', '2027-03-31'), '서명 전에 끝난 약속이라\n원문은 30일 뒤 지워요');
  const seojun = closedStoryContract(CLOSED_SEOJUN_ID)!;
  assert.deepEqual(endedRecord('ENDED', seojun.closedAt, 200_000), {
    amount: '20만원',
    dateLabel: '끝난 날',
    date: '2026.11.24(화)',
    pill: { text: '협상 종료', tone: 'quiet' },
  });
  const minjae = closedStoryContract(CLOSED_MINJAE_ID)!;
  assert.equal(endedRecord('CANCELLED', minjae.closedAt, 50_000).date, '2026.10.03(토)');
  assert.equal(cancelledCardDate(minjae.closedAt), '2026.10.03(토) 취소');
});

test('두 사람 아이디: 확인서 내용에 아이디가 있으면 그것, 없으면 화면이 아는 아이디', () => {
  const known = { lender: { name: '박도윤', loginId: 'doyun_park' }, borrower: { name: '이하린', loginId: null } };
  assert.deepEqual(payoffPeople({ lender: { name: '박도윤', loginId: 'doyun99' }, borrower: { name: '이하린', loginId: 'harin_lee' } }, known), {
    lender: { name: '박도윤', loginId: 'doyun99' },
    borrower: { name: '이하린', loginId: 'harin_lee' },
  });
  assert.deepEqual(payoffPeople({ lender: { name: '박도윤' }, borrower: { name: '이하린' } }, known), known);
  assert.deepEqual(payoffPeople(null, known), known);
});

test('보관 끝날: 10년 뒤에 2월 29일이 없으면 그 달 마지막 날', () => {
  const row = (dueDate: string) => ({ label: '1', status: 'PAID' as const, dueDate });
  assert.equal(keepUntil([row('2028-02-29')]), '2038.02.28');
  assert.equal(keepUntil([row('2030-02-28')]), '2040.02.28');
  // 마지막 상환일(가장 늦은 날) 기준
  assert.equal(keepUntil([row('2026-01-31'), row('2026-02-28')]), '2036.02.28');
  assert.equal(keepUntil([row('2030-02-28'), row('2030-02-27')]), '2040.02.28');
  assert.equal(keepUntil([row('2030-12-31')]), '2040.12.31');
});

test('서버가 금액을 주지 않으면 목록 금액 타일과 「약속 금액」이 없다', () => {
  const card = { contractId: 9, status: 'ENDED', myRole: 'LENDER', amount: null, paidTotal: null, peerName: '김서준', peerLoginId: null, closedAt: '2026-11-24T03:00:00Z' } as unknown as ContractCard;
  const row = closedRow(card);
  assert.equal(row.tile, null);
  assert.equal(row.accessibilityLabel.includes('안 맺음'), false);
  assert.equal(endedRecord('ENDED', card.closedAt, null).amount, null);
});

test('완납 기다리기: 나눈 약속의 회차가 모두 PAID 이고 다시 읽는 중일 때만', () => {
  const two = [
    { label: '1', status: 'PAID' as const },
    { label: '2', status: 'PAID' as const },
  ];
  assert.equal(awaitsPaidOff(true, two), true);
  // 다시 읽기가 끝났으면(한도, 실패) 기다리지 않음
  assert.equal(awaitsPaidOff(false, two), false);
  // 한 번에 갚는 약속, 아직 안 낸 회차가 있음
  assert.equal(awaitsPaidOff(true, [{ label: '1', status: 'PAID' as const }]), false);
  assert.equal(awaitsPaidOff(true, [two[0], { label: '2', status: 'SCHEDULED' as const }]), false);
  assert.equal(awaitsPaidOff(true, undefined), false);
});

test('늦은 영수증: 다 낸 살아 있는 회차에 영수증 번호가 없으면 기다린다', () => {
  assert.equal(receiptsPending([{ label: '1', status: 'PAID', receiptDocumentId: 1 }]), false);
  assert.equal(receiptsPending([{ label: '1', status: 'PAID', receiptDocumentId: null }]), true);
  assert.equal(receiptsPending([{ label: '1', status: 'SUPERSEDED', receiptDocumentId: null }]), false);
  assert.equal(receiptsPending([{ label: '1', status: 'SCHEDULED', receiptDocumentId: null }]), false);
  assert.equal(receiptsPending(undefined), false);
  assert.equal(CLOSED_POLL_LIMIT, 10);
});

test('아직 안 낸 회차가 남은 목록과, 낸 시각을 모르는 줄: 상환일을 받은 날처럼 적지 않는다(PR #83)', () => {
  assert.equal(unpaidLeft([{ label: '1', status: 'PAID' }, { label: '2', status: 'SUPERSEDED' }]), false);
  assert.equal(unpaidLeft([{ label: '1', status: 'PAID' }, { label: '2', status: 'SCHEDULED' }]), true);
  assert.equal(unpaidLeft([{ label: '1', status: 'OVERDUE' }]), true);
  assert.equal(unpaidLeft(undefined), false);
  setClosedScenario('normal');
  const items = harinList().installments.map((item) => (item.label === '3' ? { ...item, status: 'SCHEDULED' as const, paidAt: null, receiptDocumentId: null } : item));
  const last = closedReceiptRows(items, 'lender').at(-1)!;
  assert.deepEqual([last.name, last.date, last.tail, last.badge, last.accessibilityLabel], ['3회차', '', '', null, '3회차 10만원']);
});

test('확인서 기다림 글: 피그마 b2 글, 증명서만 없을 때와 멈춤, 실패는 가안', () => {
  assert.deepEqual(docWaitText('payoff', true, 'waiting'), { title: '확인서를 만들고 있어요', sub: '잠시 뒤 여기에 보여요' });
  assert.deepEqual(docWaitText('certificate', true, 'waiting'), { title: '증명서도 만들고 있어요', sub: '확인서와 같이 보여요' });
  assert.deepEqual(docWaitText('certificate', false, 'waiting'), { title: '증명서를 만들고 있어요', sub: '잠시 뒤 여기에 보여요' });
  assert.deepEqual(docWaitText('payoff', false, 'stopped'), { title: '확인서가 아직 안 나왔어요', sub: null });
  assert.deepEqual(docWaitText('certificate', false, 'stopped'), { title: '증명서가 아직 안 나왔어요', sub: null });
  assert.deepEqual(docWaitText('certificate', true, 'stopped'), { title: '증명서도 아직 안 나왔어요', sub: null });
  assert.deepEqual(docWaitText('payoff', true, 'failed'), { title: '문서를 불러오지 못했어요', sub: null });
});

test('약속 금액: 상대가 거둔 제안의 금액은 쓰지 않고 내가 거둔 제안은 그대로(F-CTR-12, historyView visibleOffers 와 같은 규칙)', () => {
  const offer = (status: OfferStatus, proposerRole: PartyRole) => ({ myRole: 'LENDER' as const, latestOffer: { status, proposerRole, terms: { amount: 200_000 } } as Offer });
  assert.equal(agreedAmount(offer('WITHDRAWN', 'BORROWER')), null);
  assert.equal(agreedAmount(offer('WITHDRAWN', 'LENDER')), 200_000);
  // 거둔 것이 아니면 누가 보냈든 그대로(30일이 지난 협상 종료 포함, 피그마 F9e b2)
  for (const status of ['EXPIRED', 'REJECTED', 'ACCEPTED'] as const) assert.equal(agreedAmount(offer(status, 'BORROWER')), 200_000, status);
  assert.equal(agreedAmount({ myRole: 'LENDER', latestOffer: null }), null);
  assert.equal(agreedAmount({ myRole: 'LENDER' }), null);
});
