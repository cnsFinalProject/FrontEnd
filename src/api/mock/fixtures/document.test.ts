import assert from 'node:assert/strict';
import { test } from 'node:test';

import { baseInstallmentList, BORROWER_CONTRACT_ID, homeInstallmentLists, LENDER_CONTRACT_ID, MINJAE_CONTRACT_ID } from './contract.ts';
import { documentLists, mockDocumentUrl, receiptContracts, receiptDocuments } from './document.ts';

test('회차의 영수증 번호는 모두 영수증 목업에 있고, 금액, 상환일, 낸 시각이 회차와 같다', () => {
  const lists = [baseInstallmentList, homeInstallmentLists[MINJAE_CONTRACT_ID]];
  for (const list of lists) {
    for (const item of list.installments.filter((each) => each.receiptDocumentId)) {
      const receipt = receiptDocuments[item.receiptDocumentId as number];
      assert.ok(receipt, `영수증 ${item.receiptDocumentId}`);
      assert.equal(receipt.content.installmentLabel, item.label);
      assert.equal(receipt.content.amount, item.amount);
      assert.equal(receipt.content.dueDate, item.dueDate);
      assert.equal(receipt.content.paidAt, item.paidAt);
      assert.equal(receipt.document.installmentLabel, item.label);
    }
  }
});

test('기본 이야기 영수증: 갚은 뒤 남은 돈은 그 뒤 회차 합(1회차 뒤 20만원, 2-1회차 뒤 13만원)', () => {
  assert.equal(receiptDocuments[9001].content.remainingAfter, 200_000);
  assert.equal(receiptDocuments[9002].content.remainingAfter, baseInstallmentList.remaining);
  assert.equal(receiptDocuments[9002].content.remainingInstallments, 2);
  assert.equal(receiptDocuments[9001].content.contractNo, 'L-20261119-0042');
  assert.equal(receiptDocuments[9002].content.contractNo, 'L-20261119-0042-2');
});

test('문서 목록: 두 사람이 같은 목록을 보고, 지금 차용증은 대체되지 않은 2판 하나', () => {
  assert.equal(documentLists[BORROWER_CONTRACT_ID], documentLists[LENDER_CONTRACT_ID]);
  const live = documentLists[BORROWER_CONTRACT_ID].items.filter((item) => item.kind === 'SIGNED' && !item.superseded);
  assert.deepEqual(
    live.map((item) => [item.docNo, item.version, item.changeType]),
    [['L-20261119-0042-2', 2, 'SPLIT']],
  );
  for (const id of Object.keys(receiptDocuments).map(Number)) assert.ok(receiptContracts[id]?.length);
});

test('영수증에는 계좌와 이자 칸이 없고, PDF 주소에 문서번호를 넣지 않는다', () => {
  for (const { document, content } of Object.values(receiptDocuments)) {
    const keys = Object.keys(content).join(',');
    assert.doesNotMatch(keys, /account|interest|late/i);
    assert.doesNotMatch(mockDocumentUrl(document.documentId), new RegExp(document.docNo));
  }
});
