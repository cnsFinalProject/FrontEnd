import assert from 'node:assert/strict';
import { test } from 'node:test';

import { baseContractAsLender, baseInstallmentList, homeInstallmentLists, MINJAE_CONTRACT_ID, MOCK_TODAY, minjaeContract } from '../api/mock/fixtures/contract.ts';
import { documentLists, receiptDocuments } from '../api/mock/fixtures/document.ts';
import type { DocumentItem, Installment, InstallmentList } from '../types/index.ts';
import { nextDue } from './contractDetail.ts';
import {
  COMPLETE_POLL_LIMIT,
  completePollOn,
  hasSplit,
  installmentBarNotes,
  latestPaid,
  moneyInCard,
  moneyInReceipt,
  moneyInShown,
  moneyInView,
  RECEIPT_POLL_LIMIT,
  receiptPending,
  receiptPollOn,
  senderText,
  splitBarNotes,
  splitNote,
} from './moneyIn.ts';

const minjaeList = homeInstallmentLists[MINJAE_CONTRACT_ID];
const patch = (list: InstallmentList, label: string, change: Partial<Installment>): InstallmentList => ({
  ...list,
  installments: list.installments.map((item) => (item.label === label ? { ...item, ...change } : item)),
});

test('들어옴 화면은 상환 중과 끝난 약속만 그린다(그 밖은 약속 상세로)', () => {
  assert.equal(moneyInShown('REPAYING'), true);
  assert.equal(moneyInShown('COMPLETED'), true);
  for (const status of ['NEGOTIATING', 'SIGNING', 'DISBURSING', 'CANCELLED', 'ENDED'] as const) assert.equal(moneyInShown(status), false);
});

test('이번에 받은 회차: PAID 중 받은 시각이 가장 늦은 것(기본 약속은 2-1회차)', () => {
  assert.equal(latestPaid(baseInstallmentList.installments)?.label, '2-1');
  assert.equal(latestPaid(minjaeList.installments)?.label, '1');
});

test('이번에 받은 회차: 늦게 받은 앞 회차가 더 늦게 들어오면 그 회차(회차 순서가 아니라 받은 시각)', () => {
  const late = patch(baseInstallmentList, '1', { paidAt: '2027-03-01T00:30:00Z' });
  assert.equal(latestPaid(late.installments)?.label, '1');
});

test('이번에 받은 회차: 받은 시각이 없거나 잘못된 PAID 는 고르지 않고, 다 받은 회차가 없으면 null', () => {
  const noTime = patch(baseInstallmentList, '2-1', { paidAt: null });
  assert.equal(latestPaid(noTime.installments)?.label, '1');
  const broken = patch(noTime, '1', { paidAt: 'not-a-date' });
  assert.equal(latestPaid(broken.installments), null);
  const unpaid = baseInstallmentList.installments.map((item) => ({ ...item, status: 'SCHEDULED' as const, paidAt: null }));
  assert.equal(latestPaid(unpaid), null);
});

test('이번에 받은 회차: 받은 시각이 같으면 회차 순서가 뒤인 것', () => {
  const same = patch(baseInstallmentList, '1', { paidAt: '2027-02-28T11:05:40Z' });
  assert.equal(latestPaid(same.installments)?.label, '2-1');
});

test('「이번에 받은 돈」(F6e 2321:66): 말풍선 「2-1회차 7만원이⏎들어왔어요」, 표 4줄, 날짜는 2027.02.28 모양', () => {
  const item = latestPaid(baseInstallmentList.installments);
  assert.ok(item);
  const view = moneyInView(item, baseContractAsLender.peer);
  assert.equal(view.title, '2-1회차 7만원이\n들어왔어요');
  assert.equal(view.amount, '7만원');
  assert.equal(view.amountFull, '70,000원');
  assert.equal(view.label, '2-1');
  assert.deepEqual(
    view.rows.map((row) => [row.label, row.value]),
    [
      ['회차', '2-1회차'],
      ['원래 받을 날', '2027.02.28'],
      ['받은 날', '2027.02.28'],
      ['보낸 사람', '이하린 (harin_lee)'],
    ],
  );
});

test('늦게 받은 회차(F6e b1): 두 날짜만 다르고 연체 글은 없다. 받은 날은 한국 날짜', () => {
  const late = moneyInView({ label: '2-1', amount: 70_000, dueDate: '2027-02-28', paidAt: '2027-03-01T15:30:00Z' }, baseContractAsLender.peer);
  assert.deepEqual(
    late.rows.slice(1, 3).map((row) => row.value),
    ['2027.02.28', '2027.03.02'],
  );
  assert.ok(late.rows.every((row) => !/늦|연체|지남/.test(row.value)));
});

test('보낸 사람: 아이디가 없으면 이름만, 상대 정보가 없으면 줄을 뺀다', () => {
  assert.equal(senderText({ name: '최민재', loginId: 'minjae_choi' }), '최민재 (minjae_choi)');
  assert.equal(senderText({ name: '최민재' }), '최민재');
  const view = moneyInView({ label: '1', amount: 30_000, dueDate: '2027-01-17', paidAt: '2027-01-17T02:10:00Z' }, null);
  assert.deepEqual(
    view.rows.map((row) => row.label),
    ['회차', '원래 받을 날', '받은 날'],
  );
});

test('F5b 모양(최민재 1043, 1회차): 「1회차 3만원이⏎들어왔어요」, 보낸 사람 「최민재 (minjae_choi)」', () => {
  const item = latestPaid(minjaeList.installments);
  assert.ok(item);
  const view = moneyInView(item, minjaeContract.peer);
  assert.equal(view.title, '1회차 3만원이\n들어왔어요');
  assert.equal(view.rows[3].value, '최민재 (minjae_choi)');
});

test('「남은 돈」 카드: 약속 상세 카드와 같고 작은 알약만 「상환 중」 한 칸, 끝난 약속은 「완납」', () => {
  const card = moneyInCard(baseInstallmentList, 'REPAYING', MOCK_TODAY);
  assert.equal(card.total, '총 받을 돈 30만원');
  assert.equal(card.remaining, '13만원');
  assert.equal(card.paidNote, '17만원 받았어요');
  assert.deepEqual(card.smallPill, { kind: 'status', pill: { tone: 'repaying', front: '상환 중', back: null } });
  assert.deepEqual(
    card.bars.map((bar) => [bar.state, bar.date]),
    [
      ['paid', '1/31'],
      ['paid', '2/28'],
      ['current', '3/5'],
      ['future', '3/31'],
    ],
  );
  const done = moneyInCard(baseInstallmentList, 'COMPLETED', MOCK_TODAY);
  assert.deepEqual(done.smallPill, { kind: 'status', pill: { tone: 'done', front: '완납', back: null } });
});

test('연체가 있는 약속(최민재)은 약속 상세 규칙 그대로: 이름 알약 자리에 「연체 | 12일」', () => {
  const card = moneyInCard(minjaeList, 'REPAYING', MOCK_TODAY);
  assert.deepEqual(card.overduePill, { tone: 'overdue', front: '연체', back: '12일' });
  assert.deepEqual(card.smallPill, { kind: 'status', pill: { tone: 'repaying', front: '상환 중', back: null } });
});

test('막대 아래 글(F6e 2321:334~337): 나눈 회차가 있을 때만 「2-1회 7만원」, 칸 key 는 막대와 같다', () => {
  assert.equal(hasSplit(baseInstallmentList.installments), true);
  assert.deepEqual(splitBarNotes(baseInstallmentList.installments), {
    '4201': '1회 10만원',
    '4204': '2-1회 7만원',
    '4205': '2-2회 3만원',
    '4203': '3회 10만원',
  });
  assert.equal(hasSplit(minjaeList.installments), false);
  assert.equal(splitBarNotes(minjaeList.installments), null);
});

test('막대 아래 글은 나누지 않은 약속에도 만들 수 있다(F6g s4 2339:585 「남은 돈」 카드)', () => {
  assert.deepEqual(installmentBarNotes(minjaeList.installments), Object.fromEntries(minjaeList.installments.map((item) => [String(item.installmentId), `${item.label}회 ${item.amount / 10_000}만원`])));
  assert.deepEqual(installmentBarNotes(baseInstallmentList.installments), splitBarNotes(baseInstallmentList.installments));
});

test('막대 아래 글: 대체된 옛 회차는 보지 않고, 회차가 많아 막대 날짜가 없는 칸은 글도 비운다', () => {
  const withOld: Installment[] = [
    ...baseInstallmentList.installments,
    { installmentId: 4202, label: '2', dueDate: '2027-02-28', amount: 100_000, status: 'SUPERSEDED', overdueDays: 0, paidAt: null, payable: false, receiptDocumentId: null },
  ];
  assert.equal(Object.keys(splitBarNotes(withOld) ?? {}).includes('4202'), false);
  const many: Installment[] = Array.from({ length: 8 }, (_, index) => ({
    installmentId: 5000 + index,
    label: index === 1 ? '2-1' : String(index + 1),
    dueDate: `2027-0${index + 1}-10`,
    amount: 10_000,
    status: index === 0 ? ('PAID' as const) : ('SCHEDULED' as const),
    overdueDays: 0,
    paidAt: index === 0 ? '2027-01-10T01:00:00Z' : null,
    payable: false,
    receiptDocumentId: null,
  }));
  assert.deepEqual(splitBarNotes(many), { '5001': '2-1회 1만원' });
});

test('나눈 까닭 한 줄(F6e 2321:338): 다음 회차가 나눈 회차일 때만, 요청한 사람은 짐작하지 않는다', () => {
  const next = nextDue(baseInstallmentList.installments, MOCK_TODAY);
  assert.equal(next?.label, '2-2');
  assert.equal(splitNote(baseInstallmentList.installments, next), '2회차를 2-1회차, 2-2회차로 나눴어요');
  assert.equal(splitNote(minjaeList.installments, nextDue(minjaeList.installments, MOCK_TODAY)), null);
  assert.equal(splitNote(baseInstallmentList.installments, null), null);
  const afterSplit = patch(baseInstallmentList, '2-2', { status: 'PAID', paidAt: '2027-03-05T01:00:00Z' });
  assert.equal(splitNote(afterSplit.installments, nextDue(afterSplit.installments, MOCK_TODAY)), null);
});

test('영수증: 회차의 문서 번호로 읽은 문서(API-DOC-03)가 먼저, 없으면 문서 목록에서 회차 이름으로', () => {
  const items = documentLists[baseContractAsLender.contractId].items;
  const item = latestPaid(baseInstallmentList.installments);
  assert.ok(item);
  const detail = receiptDocuments[9002].document;
  assert.equal(moneyInReceipt(item, detail, undefined)?.docNo, 'R-20270228-0002');
  assert.equal(moneyInReceipt(item, undefined, items)?.docNo, 'R-20270228-0002');
  // 번호가 없는 회차는 목록에서 찾고, 목록에도 없으면 null
  const noId = { label: '2-1', receiptDocumentId: null };
  assert.equal(moneyInReceipt(noId, detail, items)?.documentId, 9002);
  assert.equal(moneyInReceipt(noId, undefined, items.filter((doc: DocumentItem) => doc.kind !== 'RECEIPT')), null);
});

test('영수증 기다림: 번호도 없고 목록에도 없을 때만 다시 읽는다', () => {
  const items = documentLists[baseContractAsLender.contractId].items;
  assert.equal(receiptPending(baseInstallmentList.installments, items), false);
  const fresh = patch(baseInstallmentList, '2-2', { status: 'PAID', paidAt: '2027-03-01T02:00:00Z', receiptDocumentId: null });
  assert.equal(receiptPending(fresh.installments, items), true);
  assert.equal(receiptPending(fresh.installments, undefined), true);
  assert.equal(receiptPending(patch(fresh, '2-2', { receiptDocumentId: 9003 }).installments, items), false);
  assert.equal(receiptPending(undefined, items), false);
});

test('영수증 기다림: 번호가 있어도 그 문서(API-DOC-03) 읽기가 실패했고 목록에도 없으면 기다린다', () => {
  const items = documentLists[baseContractAsLender.contractId].items;
  const fresh = patch(baseInstallmentList, '2-2', { status: 'PAID', paidAt: '2027-03-01T02:00:00Z', receiptDocumentId: 9003 });
  assert.equal(receiptPending(fresh.installments, items), false);
  assert.equal(receiptPending(fresh.installments, items, true), true);
  // 목록에 그 회차 영수증이 있으면 DOC-03 이 실패해도 목록 것으로 그리므로 기다리지 않는다
  assert.equal(receiptPending(baseInstallmentList.installments, items, true), false);
});

test('영수증 다시 읽기: 한도(10번)에 닿으면 멈춘다', () => {
  const items = documentLists[baseContractAsLender.contractId].items;
  const fresh = patch(baseInstallmentList, '2-2', { status: 'PAID', paidAt: '2027-03-01T02:00:00Z', receiptDocumentId: null });
  const input = { installments: fresh.installments, documents: items, listFailed: false, detail: 'ok' as const, tries: 0 };
  assert.equal(RECEIPT_POLL_LIMIT, 10);
  assert.equal(receiptPollOn(input), true);
  assert.equal(receiptPollOn({ ...input, tries: RECEIPT_POLL_LIMIT - 1 }), true);
  assert.equal(receiptPollOn({ ...input, tries: RECEIPT_POLL_LIMIT }), false);
  // 영수증이 생기면 한도 전이라도 멈춘다
  assert.equal(receiptPollOn({ ...input, installments: baseInstallmentList.installments }), false);
});

test('영수증 다시 읽기: 회차나 문서 목록 읽기가 실패하면 예전 data 가 기다림이어도 바로 멈춘다(403, 404 포함)', () => {
  const items = documentLists[baseContractAsLender.contractId].items;
  const fresh = patch(baseInstallmentList, '2-2', { status: 'PAID', paidAt: '2027-03-01T02:00:00Z', receiptDocumentId: null });
  const stale = { installments: fresh.installments, documents: items, listFailed: true, detail: 'ok' as const, tries: 0 };
  assert.equal(receiptPending(stale.installments, stale.documents), true);
  assert.equal(receiptPollOn(stale), false);
});

test('영수증 다시 읽기: 영수증 문서가 실패하면 한도 안에서 기다리고, 볼 수 없음(403, 404)이면 멈춘다', () => {
  const items = documentLists[baseContractAsLender.contractId].items;
  const fresh = patch(baseInstallmentList, '2-2', { status: 'PAID', paidAt: '2027-03-01T02:00:00Z', receiptDocumentId: 9003 });
  const input = { installments: fresh.installments, documents: items, listFailed: false, tries: 0 };
  assert.equal(receiptPollOn({ ...input, detail: 'ok' }), false);
  assert.equal(receiptPollOn({ ...input, detail: 'failed' }), true);
  assert.equal(receiptPollOn({ ...input, detail: 'failed', tries: RECEIPT_POLL_LIMIT }), false);
  assert.equal(receiptPollOn({ ...input, detail: 'cannotSee' }), false);
});

test('완납 기다리기: 보이는 회차가 모두 다 받음인데 약속이 상환 중일 때만 약속을 다시 읽는다(PR #65 진성민)', () => {
  const allPaid = minjaeList.installments.map((item) => ({ ...item, status: 'PAID' as const }));
  const input = { status: 'REPAYING' as const, installments: allPaid, contractFailed: false, tries: 0 };
  assert.equal(completePollOn(input), true);
  assert.equal(completePollOn({ ...input, status: 'COMPLETED' }), false, '완납이면 멈춘다');
  assert.equal(completePollOn({ ...input, installments: minjaeList.installments }), false, '안 받은 회차가 있으면 읽지 않는다');
  assert.equal(completePollOn({ ...input, installments: undefined }), false, '이 화면을 연 뒤 받은 회차가 아직 없으면 판단하지 않는다');
  assert.equal(completePollOn({ ...input, installments: [] }), false);
  assert.equal(completePollOn({ ...input, contractFailed: true }), false, '약속 읽기가 실패하면(볼 수 없음 포함) 멈춘다');
  assert.equal(completePollOn({ ...input, tries: COMPLETE_POLL_LIMIT - 1 }), true);
  assert.equal(completePollOn({ ...input, tries: COMPLETE_POLL_LIMIT }), false, '한도에 닿으면 멈춘다');
});

test('완납 기다리기: 대체된 회차(SUPERSEDED)는 세지 않는다', () => {
  const split = [
    { label: '1', status: 'PAID' as const },
    { label: '2', status: 'SUPERSEDED' as const },
    { label: '2-1', status: 'PAID' as const },
    { label: '2-2', status: 'PAID' as const },
  ];
  const input = { status: 'REPAYING' as const, contractFailed: false, tries: 0 };
  assert.equal(completePollOn({ ...input, installments: split }), true);
  assert.equal(completePollOn({ ...input, installments: [{ label: '2', status: 'SUPERSEDED' as const }] }), false);
});
