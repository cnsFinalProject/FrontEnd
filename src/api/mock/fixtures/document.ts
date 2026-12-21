// 문서(차용증, 영수증) 목업 데이터, 주인 진성민(fixtures), 4.5.1 에서 탁유진이 더함
// 모양: API 명세 v0.6.41 DocumentItem(API-DOC-02), API-DOC-03 영수증 content.
// 기본 이야기(contract.ts)와 같은 번호: 차용증 L-20261119-0042(1판, 대체됨) → L-20261119-0042-2(2회차 나누기 새 차용증),
// 영수증 9001(1회차 R-20270131-0001), 9002(2-1회차 R-20270228-0002), 홈 이야기 최민재 1회차 9101.
// 영수증에는 계좌와 이자 칸이 없다(1차, 12-20 결정). 은행 거래번호는 목업 값이다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import type { DocumentItem, DocumentList, ReceiptContent, ReceiptParty } from '../../../types/index.ts';
import { BORROWER_CONTRACT_ID, doyunAsPeer, harinAsPeer, LENDER_CONTRACT_ID, MINJAE_CONTRACT_ID } from './contract.ts';

/** 목업 PDF 주소. 실제 서버는 5분짜리 presigned 주소를 준다. 주소에 문서번호나 이름을 넣지 않는다 */
export const mockDocumentUrl = (documentId: number) => `https://example.invalid/mock-documents/${documentId}.pdf`;

/** 영수증에 적는 사람(이름 + 아이디). contract.ts doyunAsPeer, harinAsPeer 와 같은 사람(Peer 의 아이디는 선택 값이라 따로 적음) */
const doyun: ReceiptParty = { name: doyunAsPeer.name, loginId: 'doyun_park' };
const harin: ReceiptParty = { name: harinAsPeer.name, loginId: 'harin_lee' };

const signedV1: DocumentItem = {
  documentId: 8001,
  docNo: 'L-20261119-0042',
  verifyCode: 'BR-2026-MOCK-0001',
  signedAt: '2026-11-19T09:40:00Z',
  kind: 'SIGNED',
  version: 1,
  changeId: null,
  changeType: null,
  superseded: true,
  installmentLabel: null,
  status: 'READY',
  createdAt: '2026-11-19T09:40:05Z',
};

const signedV2: DocumentItem = {
  documentId: 8002,
  docNo: 'L-20261119-0042-2',
  verifyCode: 'BR-2027-MOCK-0002',
  signedAt: '2027-02-01T04:00:00Z',
  kind: 'SIGNED',
  version: 2,
  changeId: 1,
  changeType: 'SPLIT',
  superseded: false,
  installmentLabel: null,
  status: 'READY',
  createdAt: '2027-02-01T04:00:05Z',
};

const receiptItem = (documentId: number, docNo: string, installmentLabel: string, createdAt: string): DocumentItem => ({
  documentId,
  docNo,
  verifyCode: null,
  signedAt: null,
  kind: 'RECEIPT',
  version: null,
  changeId: null,
  changeType: null,
  superseded: false,
  installmentLabel,
  status: 'READY',
  createdAt,
});

const receipt1 = receiptItem(9001, 'R-20270131-0001', '1', '2027-01-31T05:07:30Z');
const receipt21 = receiptItem(9002, 'R-20270228-0002', '2-1', '2027-02-28T11:05:48Z');

/** 기본 이야기 약속(42, 1042)의 문서 목록. 두 사람이 같은 문서를 본다 */
const storyDocuments: DocumentList = {
  items: [signedV1, signedV2, receipt1, receipt21],
  signatureRecord: {
    contractNo: signedV2.docNo,
    signatures: [
      { role: 'LENDER', name: doyun.name, signedAt: '2027-02-01T03:10:00Z' },
      { role: 'BORROWER', name: harin.name, signedAt: '2027-02-01T04:00:00Z' },
    ],
  },
};

const minjaeSigned: DocumentItem = {
  ...signedV1,
  documentId: 8101,
  docNo: 'L-20261207-0043',
  verifyCode: 'BR-2026-MOCK-0101',
  signedAt: '2026-12-07T05:00:00Z',
  superseded: false,
  createdAt: '2026-12-07T05:00:05Z',
};
const minjaeReceipt = receiptItem(9101, 'R-20270117-0001', '1', '2027-01-17T02:10:08Z');

/** 약속 번호 → 문서 목록. 없는 번호는 CONTRACT_NOT_FOUND */
export const documentLists: Record<number, DocumentList> = {
  [BORROWER_CONTRACT_ID]: storyDocuments,
  [LENDER_CONTRACT_ID]: storyDocuments,
  [MINJAE_CONTRACT_ID]: {
    items: [minjaeSigned, minjaeReceipt],
    signatureRecord: {
      contractNo: minjaeSigned.docNo,
      signatures: [
        { role: 'LENDER', name: doyun.name, signedAt: '2026-12-07T04:55:00Z' },
        { role: 'BORROWER', name: '최민재', signedAt: '2026-12-07T05:00:00Z' },
      ],
    },
  },
};

/** 영수증 문서 번호 → 문서와 내용 */
export const receiptDocuments: Record<number, { document: DocumentItem; content: ReceiptContent }> = {
  [receipt1.documentId]: {
    document: receipt1,
    content: {
      installmentLabel: '1',
      dueDate: '2027-01-31',
      amount: 100_000,
      principal: 100_000,
      remainingAfter: 200_000,
      remainingInstallments: 2,
      paidAt: '2027-01-31T05:07:22Z',
      transferNo: 'T-20270131-0193',
      withdrawTranId: 'MOCK-WD-20270131-0193',
      depositTranId: 'MOCK-DP-20270131-0193',
      contractNo: signedV1.docNo,
      lender: doyun,
      borrower: harin,
    },
  },
  [receipt21.documentId]: {
    document: receipt21,
    content: {
      installmentLabel: '2-1',
      dueDate: '2027-02-28',
      amount: 70_000,
      principal: 70_000,
      remainingAfter: 130_000,
      remainingInstallments: 2,
      paidAt: '2027-02-28T11:05:40Z',
      transferNo: 'T-20270228-0158',
      withdrawTranId: 'MOCK-WD-20270228-0158',
      depositTranId: 'MOCK-DP-20270228-0158',
      contractNo: signedV2.docNo,
      lender: doyun,
      borrower: harin,
    },
  },
  [minjaeReceipt.documentId]: {
    document: minjaeReceipt,
    content: {
      installmentLabel: '1',
      dueDate: '2027-01-17',
      amount: 30_000,
      principal: 30_000,
      remainingAfter: 90_000,
      remainingInstallments: 3,
      paidAt: '2027-01-17T02:10:00Z',
      transferNo: 'T-20270117-0088',
      withdrawTranId: 'MOCK-WD-20270117-0088',
      depositTranId: 'MOCK-DP-20270117-0088',
      contractNo: minjaeSigned.docNo,
      lender: doyun,
      borrower: { name: '최민재', loginId: 'minjae_choi' },
    },
  },
};

/** 영수증이 어느 약속 것인지(당사자 확인용). 기본 이야기 영수증은 두 번호 모두 당사자 */
export const receiptContracts: Record<number, readonly number[]> = {
  [receipt1.documentId]: [BORROWER_CONTRACT_ID, LENDER_CONTRACT_ID],
  [receipt21.documentId]: [BORROWER_CONTRACT_ID, LENDER_CONTRACT_ID],
  [minjaeReceipt.documentId]: [MINJAE_CONTRACT_ID],
};
