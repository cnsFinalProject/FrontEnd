import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';

import {
  CLOSED_CONNECT_ID,
  CLOSED_HARIN_LENDER_ID,
  CLOSED_MINJAE_ID,
  CLOSED_SEOJUN_ID,
  DOCS_MAKING_MS,
  closedStoryCards,
  closedStoryContract,
  closedStoryDocuments,
  closedStoryInstallments,
  closedStoryPage,
  closedStoryCertificate,
  closedStoryPayoff,
  closedStoryReceipt,
  closedStorySigned,
  isClosedStoryContract,
  setClosedScenario,
} from './closedStory.ts';

const url = (documentId: number) => `https://mock.invalid/documents/${documentId}.pdf`;
const ids = (query: Parameters<typeof closedStoryCards>[0] = {}) => closedStoryCards(query).map((card) => card.contractId);

afterEach(() => setClosedScenario('normal'));

test('끝난 약속 목록: 끝난 날 최신부터 다섯 건, 연결 단계에서 끊긴 약속은 없음', () => {
  assert.deepEqual(ids(), [1301, 1303, 1304, 1305, 1306]);
  assert.equal(ids().includes(CLOSED_CONNECT_ID), false);
  assert.equal(isClosedStoryContract(CLOSED_CONNECT_ID), true);
});

test('목록 거르기: 상태, 아이디(앞뒤 빈칸만 빼고 똑같이), 끝난 날(한국 날짜)', () => {
  assert.deepEqual(ids({ closedType: 'PAID_OFF' }), [1301, 1303, 1306]);
  assert.deepEqual(ids({ closedType: 'CANCELLED_OR_ENDED' }), [1304, 1305]);
  assert.deepEqual(ids({ peerLoginId: ' harin_lee ' }), [1301, 1306]);
  assert.deepEqual(ids({ peerLoginId: 'harin' }), []);
  assert.deepEqual(ids({ peerLoginId: 'jiwoo_han' }), []);
  assert.deepEqual(ids({ from: '2027-01-01', to: '2027-03-31' }), [1301]);
  assert.deepEqual(ids({ from: '2027-02-01', to: '2027-02-28' }), []);
  assert.deepEqual(ids({ from: '2026-10-03', to: '2026-10-03' }), [1305]);
});

test('목업 상황: 하나도 없음, 불러오지 못함', () => {
  setClosedScenario('empty');
  assert.deepEqual(ids(), []);
  setClosedScenario('loadFail');
  assert.throws(() => closedStoryCards(), { code: 'NETWORK_ERROR' });
  assert.throws(() => closedStoryContract(CLOSED_HARIN_LENDER_ID), { code: 'NETWORK_ERROR' });
});

test('남의 약속(notParty)은 약속, 회차, 문서 모두 403', () => {
  setClosedScenario('notParty');
  assert.throws(() => closedStoryContract(CLOSED_HARIN_LENDER_ID), { code: 'NOT_PARTY' });
  assert.throws(() => closedStoryInstallments(CLOSED_HARIN_LENDER_ID), { code: 'NOT_PARTY' });
  assert.throws(() => closedStoryDocuments(CLOSED_HARIN_LENDER_ID), { code: 'NOT_PARTY' });
});

test('확인서 만드는 중(docsMaking): 정해진 시간이 지나기 전에는 목록에 확인서와 증명서가 없다', () => {
  setClosedScenario('docsMaking', 1_000);
  const kinds = (now: number) => closedStoryDocuments(CLOSED_HARIN_LENDER_ID, now)!.items.map((item) => item.kind);
  assert.equal(kinds(1_000).includes('PAYOFF_CONFIRMATION'), false);
  assert.equal(kinds(1_000).includes('RECEIPT'), true);
  assert.equal(kinds(1_000 + DOCS_MAKING_MS).includes('PAYOFF_CONFIRMATION'), true);
  assert.equal(kinds(1_000 + DOCS_MAKING_MS).includes('TRANSACTION_CERTIFICATE'), true);
});

test('PDF 상태: 정본은 주소, 만드는 중은 주소 없이 GENERATING, 실패는 주소 없음', () => {
  const payoffId = closedStoryDocuments(CLOSED_HARIN_LENDER_ID)!.items.find((item) => item.kind === 'PAYOFF_CONFIRMATION')!.documentId;
  const ready = closedStoryPayoff(payoffId, url, 0)!;
  assert.equal(ready.document.status, 'READY');
  assert.equal(ready.url, url(payoffId));
  assert.equal(ready.urlExpiresAt, new Date(5 * 60_000).toISOString());
  setClosedScenario('pdfGenerating');
  assert.equal(closedStoryPayoff(payoffId, url)!.document.status, 'GENERATING');
  assert.equal(closedStoryPayoff(payoffId, url)!.url, null);
  // 만드는 중은 피그마 F9c b1, F9e b4 처럼 완납 확인서만. 증명서와 차용증은 준비됨
  const certificateId = closedStoryDocuments(CLOSED_HARIN_LENDER_ID)!.items.find((item) => item.kind === 'TRANSACTION_CERTIFICATE')!.documentId;
  assert.equal(closedStoryCertificate(certificateId, url)!.document.status, 'READY');
  assert.equal(closedStorySigned(CLOSED_HARIN_LENDER_ID, 2, url)!.status, 'READY');
  setClosedScenario('pdfFailed');
  assert.equal(closedStoryPayoff(payoffId, url)!.url, null);
});

test('서명한 차용증 판: 지금 판과 대체된 판, 취소된 약속은 보기만(downloadable false)', () => {
  const now = closedStorySigned(CLOSED_HARIN_LENDER_ID, 2, url)!;
  assert.equal(now.contractNo, 'L-20261119-0042-2');
  assert.equal(now.downloadable, true);
  assert.equal(now.status, 'READY');
  const old = closedStorySigned(CLOSED_HARIN_LENDER_ID, 1, url)!;
  assert.equal(old.contractNo, 'L-20261119-0042');
  assert.deepEqual(
    old.terms.installments.map((row) => row.label),
    ['1', '2', '3'],
  );
  assert.equal(closedStorySigned(CLOSED_HARIN_LENDER_ID, 9, url), null);
  const cancelled = closedStorySigned(CLOSED_MINJAE_ID, 1, url)!;
  assert.equal(cancelled.downloadable, false);
  assert.notEqual(cancelled.url, null);
});

test('협상 종료 30일 안(endedRecent): 목록과 상세가 같은 날(3/21)과 지우는 날을 쓴다', () => {
  setClosedScenario('endedRecent');
  const detail = closedStoryContract(CLOSED_SEOJUN_ID)!;
  assert.equal(detail.offersPurgeAt?.slice(0, 10), '2027-04-20');
  const card = closedStoryCards().find((item) => item.contractId === CLOSED_SEOJUN_ID)!;
  assert.equal(card.closedAt, detail.closedAt);
});

test('docFail: 문서 목록은 읽히고 확인서, 증명서 내용만 읽지 못한다', () => {
  setClosedScenario('docFail');
  const items = closedStoryDocuments(CLOSED_HARIN_LENDER_ID)!.items;
  const payoffId = items.find((item) => item.kind === 'PAYOFF_CONFIRMATION')!.documentId;
  const certificateId = items.find((item) => item.kind === 'TRANSACTION_CERTIFICATE')!.documentId;
  assert.throws(() => closedStoryPayoff(payoffId, url), { code: 'NETWORK_ERROR' });
  assert.throws(() => closedStoryCertificate(certificateId, url), { code: 'NETWORK_ERROR' });
  assert.ok(closedStoryContract(CLOSED_HARIN_LENDER_ID));
});

test('완납 확인서 두 사람 아이디는 피그마, 영수증과 같다(doyun99, harin_lee)', () => {
  const payoffId = closedStoryDocuments(CLOSED_HARIN_LENDER_ID)!.items.find((item) => item.kind === 'PAYOFF_CONFIRMATION')!.documentId;
  const content = closedStoryPayoff(payoffId, url)!.content;
  assert.deepEqual(content.lender, { name: '박도윤', loginId: 'doyun99' });
  assert.deepEqual(content.borrower, { name: '이하린', loginId: 'harin_lee' });
});

test('늦는 상황: certMaking 은 증명서만 잠시 없음, docsLate 는 끝내 없음, receiptLate 는 마지막 회차 영수증 번호만 잠시 없음', () => {
  const kinds = () => closedStoryDocuments(CLOSED_HARIN_LENDER_ID)!.items.map((item) => item.kind);
  setClosedScenario('certMaking');
  assert.ok(kinds().includes('PAYOFF_CONFIRMATION'));
  assert.equal(kinds().includes('TRANSACTION_CERTIFICATE'), false);
  setClosedScenario('certMaking', Date.now() - 60_000);
  assert.ok(kinds().includes('TRANSACTION_CERTIFICATE'));
  setClosedScenario('docsLate', Date.now() - 60_000);
  assert.equal(kinds().includes('PAYOFF_CONFIRMATION'), false);
  assert.equal(kinds().includes('TRANSACTION_CERTIFICATE'), false);
  setClosedScenario('receiptLate');
  const late = closedStoryInstallments(CLOSED_HARIN_LENDER_ID)!.installments;
  assert.equal(late.find((item) => item.label === '3')!.receiptDocumentId, null);
  assert.notEqual(late.find((item) => item.label === '1')!.receiptDocumentId, null);
  setClosedScenario('receiptLate', Date.now() - 60_000);
  assert.notEqual(closedStoryInstallments(CLOSED_HARIN_LENDER_ID)!.installments.find((item) => item.label === '3')!.receiptDocumentId, null);
});

test('거래 내역 증명서의 은행 거래번호는 회차마다 그 영수증과 똑같다(PR #83 코드래빗)', () => {
  for (const contractId of [1301, 1303, 1306]) {
    const items = closedStoryDocuments(contractId)!.items;
    const certificate = closedStoryCertificate(items.find((item) => item.kind === 'TRANSACTION_CERTIFICATE')!.documentId, url)!.content;
    const repaid = certificate.items.filter((item) => item.kind === 'REPAY');
    const receipts = items.filter((item) => item.kind === 'RECEIPT').map((item) => closedStoryReceipt(item.documentId)!.content);
    assert.ok(repaid.length > 0);
    assert.deepEqual(
      repaid.map((item) => [item.installmentLabel, item.withdrawTranId, item.depositTranId]),
      receipts.map((content) => [content.installmentLabel, content.withdrawTranId, content.depositTranId]),
    );
  }
  // 피그마 거래 내역 증명서 값(13번 결정 16)
  const first = closedStoryReceipt(13101)!.content;
  assert.deepEqual([first.withdrawTranId, first.depositTranId], ['T-20270131-0193', 'T-20270131-0194']);
});

test('끝난 약속 목록의 한 쪽: 기본 20건, 최대 50건, cursor 는 앞 쪽의 nextCursor 그대로', () => {
  const [card] = closedStoryCards();
  const cards = Array.from({ length: 60 }, (_, index) => ({ ...card, contractId: 2000 + index }));
  const first = closedStoryPage(cards);
  assert.deepEqual([first.items.length, first.nextCursor, first.totalCount], [20, '2019', 60]);
  const second = closedStoryPage(cards, { cursor: '2019' });
  assert.deepEqual([second.items[0].contractId, second.items.length, second.nextCursor], [2020, 20, '2039']);
  const last = closedStoryPage(cards, { cursor: '2039' });
  assert.deepEqual([last.items.at(-1)?.contractId, last.items.length, last.nextCursor], [2059, 20, null]);
  assert.equal(closedStoryPage(cards, { size: 100 }).items.length, 50);
  assert.throws(() => closedStoryPage(cards, { cursor: '9' }), { code: 'VALIDATION_FAILED', status: 400 });
  assert.deepEqual(closedStoryPage([]), { items: [], nextCursor: null, totalCount: 0 });
});
