// 끝난 약속 목업(F9c 완납, F9d 끝난 약속 보기, F9e 끝난 약속 상세), 주인 탁유진(13번)
// 피그마 12.20 F9c 2362:51, F9d 2366:52, F9e 2370:52. 박도윤이 보는 끝난 약속 5건, 오늘 2027.03.31(수) 하린님 30만원 약속이 막 완납된 뒤.
// 모양은 API 명세 v0.6.41 그대로다: 계약 상세(API-CTR-02), 회차(API-TR-03), 문서 목록(API-DOC-02), 문서(API-DOC-03),
// 서명한 차용증(API-DOC-01 type=SIGNED), 끝난 약속 목록(API-CTR-01 scope=CLOSED). 홈 목록에는 넣지 않는다(끝난 약속이라).
//   1301 이하린 30만원 완납, 박도윤이 빌려줌(F9c 빌려준 사람 2362:54, F9e s1 2370:55). 회차 1, 2-1, 2-2, 3(2회차를 나눔)
//   1302 같은 약속을 이하린 쪽에서 봄(F9c 빌린 사람 2362:361). 문서는 1301 과 같다
//   1303 정유나 5만원 완납, 박도윤이 빌림, 한 번에 갚음(F9e b1 2370:556)
//   1304 김서준 20만원 협상 종료(서명 전에 끝남, F9e b2 2370:783). 끝난 지 30일이 지나 원문을 지웠다
//   1305 최민재 5만원 취소(서명한 뒤 보내기 전에 취소, F9e s2)
//   1306 이하린 10만원 옛 완납(2026.08.30, F9d 마지막 줄). 피그마에 상세가 없어 번호, 날짜, 회차(5만원 2번)는 목업 값이다
//   1307 연결 단계에서 끊긴 약속(CONNECT_EXPIRED). 끝난 약속 목록에 없고, 상세 주소로 열면 홈으로 보낸다(13번 결정 18)
// 금액, 날짜, 문서 번호, 거래번호는 피그마 값이다(13번 결정 16). 은행 거래번호 칸은 피그마 거래 내역 증명서 값을 그대로 쓴다.
// 목업 상황(개발 모드 ?devState=, src/api/contract.ts setClosedDevState)은 아래 ClosedScenario. 페이지를 새로 열면 처음으로 돌아간다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { apiError } from '../../client.ts';
import type {
  CertificateContent,
  CertificateDocumentDetail,
  ClosedType,
  ContractCard,
  ContractDetail,
  ContractListResponse,
  DocumentItem,
  DocumentKind,
  DocumentList,
  DocumentStatus,
  Installment,
  InstallmentList,
  PayoffContent,
  PayoffDocumentDetail,
  Peer,
  ReceiptContent,
  ReceiptParty,
  SignedDocument,
} from '../../../types/index.ts';
import { baseContract, doyunAsPeer, harinAsPeer } from './contract.ts';

/** 끝난 약속 목업의 오늘(피그마 2027.03.31(수)). F9d 기간 칩은 이날을 끝 날짜로 채운다 */
export const CLOSED_TODAY = '2027-03-31';

export const CLOSED_HARIN_LENDER_ID = 1301;
export const CLOSED_HARIN_BORROWER_ID = 1302;
export const CLOSED_YUNA_ID = 1303;
export const CLOSED_SEOJUN_ID = 1304;
export const CLOSED_MINJAE_ID = 1305;
export const CLOSED_HARIN_OLD_ID = 1306;
export const CLOSED_CONNECT_ID = 1307;

/** 목업 PDF 주소 유효 시간(명세 presigned 5분) */
const URL_TTL_MS = 5 * 60_000;
/** b2 「확인서를 만들고 있어요」: 상황을 켠 뒤 이만큼 지나야 문서 목록에 완납 확인서와 증명서가 생긴다 */
export const DOCS_MAKING_MS = 6_000;

// ─── 목업 상황 ──────────────────────────────────────────

/**
 * 끝난 약속 목업 상황. normal 은 피그마 정본(s1).
 * pdfGenerating = 완납 확인서 PDF 를 만드는 중(F9c b1, F9e b4, 피그마처럼 확인서만), pdfFailed = PDF 주소를 받지 못함(F9c a1, F9e b5),
 * docsMaking = 막 완납되어 문서 목록에 완납 확인서와 증명서가 아직 없음(F9c b2), loadFail = 불러오기 실패(F9c a2, F9d a1, F9e a1),
 * docFail = 문서 목록은 읽히는데 완납 확인서와 증명서 내용(API-DOC-03)만 읽지 못함(13번 고침, 피그마에 없는 상태),
 * notParty = 볼 수 없는 약속(F9e a2), endedRecent = 김서준 약속이 끝난 지 30일이 안 됨(원문을 아직 안 지움), empty = 끝난 약속 0건(F9d b3).
 * 13번 두 번째 고침(피그마에 없는 상태): certMaking = 증명서만 DOCS_MAKING_MS 동안 없음, docsLate = 확인서와 증명서가 끝내 안 나옴
 * (30초 뒤 「확인서가 아직 안 나왔어요」), receiptLate = 마지막 회차 영수증 번호가 DOCS_MAKING_MS 동안 없음
 */
export type ClosedScenario =
  | 'normal'
  | 'pdfGenerating'
  | 'pdfFailed'
  | 'docsMaking'
  | 'certMaking'
  | 'docsLate'
  | 'receiptLate'
  | 'docFail'
  | 'loadFail'
  | 'notParty'
  | 'endedRecent'
  | 'empty';

/** 상황을 켠 뒤 DOCS_MAKING_MS 동안만 늦는 상황 */
const LATE_FOR_A_WHILE: readonly ClosedScenario[] = ['docsMaking', 'certMaking', 'receiptLate'];

const state: { scenario: ClosedScenario; docsReadyAt: number } = { scenario: 'normal', docsReadyAt: 0 };

export function setClosedScenario(next: ClosedScenario, now = Date.now()): void {
  state.scenario = next;
  state.docsReadyAt = LATE_FOR_A_WHILE.includes(next) ? now + DOCS_MAKING_MS : 0;
}

export function closedScenario(): ClosedScenario {
  return state.scenario;
}

/** 불러오기 실패, 볼 수 없는 약속 상황이면 그 오류로 던진다 */
function failByScenario(): void {
  if (state.scenario === 'loadFail') throw apiError('NETWORK_ERROR', '인터넷 연결을 확인해 주세요.', 0);
  if (state.scenario === 'notParty') throw apiError('NOT_PARTY', '약속을 맺은 두 사람만 볼 수 있어요.', 403);
}

// ─── 사람 ───────────────────────────────────────────────

const yunaPeer: Peer = { name: '정유나', loginId: 'yuna_jung', birthDateMasked: '1997.11.**', birthDate: null, phoneMasked: '010-****-3391' };
const seojunPeer: Peer = { name: '김서준', loginId: 'seojun_kim', birthDateMasked: '1993.02.**', birthDate: null, phoneMasked: '010-****-5521' };
const minjaePeer: Peer = { name: '최민재', loginId: 'minjae_choi', birthDateMasked: '1995.08.**', birthDate: null, phoneMasked: '010-****-2048' };

const party = (peer: Peer): ReceiptParty => ({ name: peer.name, loginId: peer.loginId ?? '' });
const doyun = party(doyunAsPeer);
const harin = party(harinAsPeer);
const yuna = party(yunaPeer);

// ─── 약속 상세 ──────────────────────────────────────────

/** 끝난 약속 공통: 할 일 없음, 열린 요청 없음, 남은 변경 횟수 없음 */
const closedBase: ContractDetail = {
  ...baseContract,
  myAction: 'NONE',
  version: 20,
  pendingCancel: null,
  pendingChange: null,
  changeLimits: null,
  expiresAt: null,
  endedAt: null,
  endedByRole: null,
  offersPurgeAt: null,
};

/** 하린님 30만원(나눈 약속). 2027.03.31 19:10 마지막 회차가 들어와 완납 */
const HARIN_PAID_OFF_AT = '2027-03-31T10:10:00Z';

const harinLender: ContractDetail = {
  ...closedBase,
  contractId: CLOSED_HARIN_LENDER_ID,
  contractNo: 'L-20261119-0042-2',
  status: 'COMPLETED',
  endReason: null,
  myRole: 'LENDER',
  peer: harinAsPeer,
  closedAt: HARIN_PAID_OFF_AT,
};

const harinBorrower: ContractDetail = { ...harinLender, contractId: CLOSED_HARIN_BORROWER_ID, myRole: 'BORROWER', peer: doyunAsPeer };

const yunaSignedAt = '2026-12-03T05:00:00Z';
const yunaDone: ContractDetail = {
  ...closedBase,
  contractId: CLOSED_YUNA_ID,
  contractNo: 'L-20261203-0021',
  status: 'COMPLETED',
  endReason: null,
  myRole: 'BORROWER',
  peer: yunaPeer,
  document: {
    version: 1,
    signatures: [
      { role: 'LENDER', signedAt: yunaSignedAt },
      { role: 'BORROWER', signedAt: yunaSignedAt },
    ],
    signOrder: ['LENDER', 'BORROWER'],
  },
  concludedAt: yunaSignedAt,
  disburseDueAt: '2026-12-04T05:00:00Z',
  joinedAt: '2026-12-03T04:30:00Z',
  connectedAt: '2026-12-03T04:30:00Z',
  closedAt: '2026-12-17T10:20:00Z',
};

/** 김서준 20만원: 서명 전에 끝남(협상 종료). 끝난 날 2026.11.24, 원문은 30일 뒤 지움(offersPurgeAt) */
const seojunEnded: ContractDetail = {
  ...closedBase,
  contractId: CLOSED_SEOJUN_ID,
  contractNo: null,
  method: 'INVITE',
  status: 'ENDED',
  endReason: 'EXPIRED',
  myRole: 'LENDER',
  peer: seojunPeer,
  latestOffer: {
    offerId: 13401,
    round: 2,
    proposerRole: 'BORROWER',
    terms: {
      amount: 200_000,
      dueDate: '2027-01-24',
      installments: [
        { seq: 1, dueDate: '2026-12-24', amount: 100_000 },
        { seq: 2, dueDate: '2027-01-24', amount: 100_000 },
      ],
    },
    changedFields: [],
    status: 'EXPIRED',
    createdAt: '2026-11-23T03:00:00Z',
    respondedAt: null,
  },
  mySafetyCheck: 'NONE',
  document: null,
  concludedAt: null,
  disburseDueAt: null,
  joinedAt: '2026-11-20T04:00:00Z',
  connectedAt: '2026-11-20T04:00:00Z',
  endedAt: '2026-11-24T03:00:00Z',
  closedAt: '2026-11-24T03:00:00Z',
  offersPurgeAt: '2026-12-24T03:00:00Z',
};

/** endedRecent 상황: 끝난 지 열흘(2027.03.21), 원문은 2027.04.20 에 지운다 */
const seojunEndedRecent: ContractDetail = {
  ...seojunEnded,
  endedAt: '2027-03-21T03:00:00Z',
  closedAt: '2027-03-21T03:00:00Z',
  offersPurgeAt: '2027-04-20T03:00:00Z',
};

/** 최민재 5만원: 두 사람이 서명한 뒤 보내기 전에 취소(CANCEL_AGREED). 피그마 「2026.10.03(토) 취소」 */
const minjaeSignedAt = '2026-10-02T05:00:00Z';
const minjaeCancelled: ContractDetail = {
  ...closedBase,
  contractId: CLOSED_MINJAE_ID,
  contractNo: 'L-20261002-0031',
  status: 'CANCELLED',
  endReason: 'CANCEL_AGREED',
  myRole: 'LENDER',
  peer: minjaePeer,
  latestOffer: {
    offerId: 13501,
    round: 1,
    proposerRole: 'BORROWER',
    terms: { amount: 50_000, dueDate: '2026-11-02', installments: [{ seq: 1, dueDate: '2026-11-02', amount: 50_000 }] },
    changedFields: [],
    status: 'ACCEPTED',
    createdAt: '2026-10-02T03:00:00Z',
    respondedAt: '2026-10-02T04:00:00Z',
  },
  document: {
    version: 1,
    signatures: [
      { role: 'LENDER', signedAt: minjaeSignedAt },
      { role: 'BORROWER', signedAt: minjaeSignedAt },
    ],
    signOrder: ['BORROWER', 'LENDER'],
  },
  concludedAt: minjaeSignedAt,
  disburseDueAt: '2026-10-03T05:00:00Z',
  joinedAt: '2026-10-02T02:30:00Z',
  connectedAt: '2026-10-02T02:30:00Z',
  endedAt: '2026-10-03T05:00:00Z',
  endedByRole: 'LENDER',
  closedAt: '2026-10-03T05:00:00Z',
};

/** 하린님 10만원 옛 약속(목업 값: 2026.06.30 빌려줌, 7/30 과 8/30 에 5만원씩) */
const harinOld: ContractDetail = {
  ...closedBase,
  contractId: CLOSED_HARIN_OLD_ID,
  contractNo: 'L-20260630-0012',
  status: 'COMPLETED',
  endReason: null,
  myRole: 'LENDER',
  peer: harinAsPeer,
  document: {
    version: 1,
    signatures: [
      { role: 'LENDER', signedAt: '2026-06-30T04:00:00Z' },
      { role: 'BORROWER', signedAt: '2026-06-30T04:10:00Z' },
    ],
    signOrder: ['LENDER', 'BORROWER'],
  },
  concludedAt: '2026-06-30T04:10:00Z',
  disburseDueAt: '2026-07-01T04:10:00Z',
  joinedAt: '2026-06-30T03:40:00Z',
  connectedAt: '2026-06-30T03:42:00Z',
  closedAt: '2026-08-30T06:00:00Z',
};

/** 연결 단계에서 끊긴 약속(QR 을 아무도 안 찍음). 끝난 약속이 아니다(명세 CTR-01 CLOSED) */
const connectExpired: ContractDetail = {
  ...closedBase,
  contractId: CLOSED_CONNECT_ID,
  contractNo: null,
  status: 'CANCELLED',
  endReason: 'CONNECT_EXPIRED',
  myRole: 'LENDER',
  peer: null,
  document: null,
  concludedAt: null,
  disburseDueAt: null,
  joinedAt: null,
  connectedAt: null,
  endedAt: '2027-03-20T05:10:00Z',
  closedAt: '2027-03-20T05:10:00Z',
};

const CONTRACTS: Readonly<Record<number, ContractDetail>> = {
  [CLOSED_HARIN_LENDER_ID]: harinLender,
  [CLOSED_HARIN_BORROWER_ID]: harinBorrower,
  [CLOSED_YUNA_ID]: yunaDone,
  [CLOSED_SEOJUN_ID]: seojunEnded,
  [CLOSED_MINJAE_ID]: minjaeCancelled,
  [CLOSED_HARIN_OLD_ID]: harinOld,
  [CLOSED_CONNECT_ID]: connectExpired,
};

export function isClosedStoryContract(contractId: number): boolean {
  return contractId in CONTRACTS;
}

/** API-CTR-02 끝난 약속 상세. 끝난 약속 목업이 아니면 null */
export function closedStoryContract(contractId: number): ContractDetail | null {
  const found = CONTRACTS[contractId];
  if (!found) return null;
  failByScenario();
  if (contractId === CLOSED_SEOJUN_ID && state.scenario === 'endedRecent') return seojunEndedRecent;
  return found;
}

// ─── 회차 ───────────────────────────────────────────────

const paid = (installmentId: number, label: string, dueDate: string, amount: number, paidAt: string, receiptDocumentId: number): Installment => ({
  installmentId,
  label,
  dueDate,
  amount,
  status: 'PAID',
  overdueDays: 0,
  paidAt,
  payable: false,
  receiptDocumentId,
});

/** 피그마 회차별 영수증: 1/31 14:07, 2/28 20:05, 3/5 18:40, 3/31 19:10 (한국 시각). 대체된 2회차는 서버가 빼고 준다 */
const harinInstallments: InstallmentList = {
  principal: 300_000,
  paid: 300_000,
  remaining: 0,
  installments: [
    paid(13011, '1', '2027-01-31', 100_000, '2027-01-31T05:07:00Z', 13101),
    paid(13012, '2-1', '2027-02-28', 70_000, '2027-02-28T11:05:00Z', 13102),
    paid(13013, '2-2', '2027-03-05', 30_000, '2027-03-05T09:40:00Z', 13103),
    paid(13014, '3', '2027-03-31', 100_000, HARIN_PAID_OFF_AT, 13104),
  ],
  pendingRepayment: null,
  disbursedAt: '2026-11-19T09:53:00Z',
};

const yunaInstallments: InstallmentList = {
  principal: 50_000,
  paid: 50_000,
  remaining: 0,
  installments: [paid(13031, '1', '2026-12-17', 50_000, '2026-12-17T10:20:00Z', 13201)],
  pendingRepayment: null,
  disbursedAt: '2026-12-03T06:00:00Z',
};

const harinOldInstallments: InstallmentList = {
  principal: 100_000,
  paid: 100_000,
  remaining: 0,
  installments: [
    paid(13061, '1', '2026-07-30', 50_000, '2026-07-30T05:00:00Z', 13401),
    paid(13062, '2', '2026-08-30', 50_000, '2026-08-30T06:00:00Z', 13402),
  ],
  pendingRepayment: null,
  disbursedAt: '2026-06-30T05:00:00Z',
};

/** 돈이 오가지 않은 약속(협상 종료, 취소)은 빈 회차 */
const noInstallments: InstallmentList = { principal: 0, paid: 0, remaining: 0, installments: [], pendingRepayment: null, disbursedAt: null };

const INSTALLMENTS: Readonly<Record<number, InstallmentList>> = {
  [CLOSED_HARIN_LENDER_ID]: harinInstallments,
  [CLOSED_HARIN_BORROWER_ID]: harinInstallments,
  [CLOSED_YUNA_ID]: yunaInstallments,
  [CLOSED_SEOJUN_ID]: noInstallments,
  [CLOSED_MINJAE_ID]: noInstallments,
  [CLOSED_HARIN_OLD_ID]: harinOldInstallments,
  [CLOSED_CONNECT_ID]: noInstallments,
};

/** API-TR-03 끝난 약속 회차. 끝난 약속 목업이 아니면 null */
export function closedStoryInstallments(contractId: number): InstallmentList | null {
  const found = INSTALLMENTS[contractId];
  if (!found) return null;
  failByScenario();
  // receiptLate: 마지막 회차(가장 늦은 다 낸 회차)의 영수증 번호가 잠시 비어 있음
  if (state.scenario === 'receiptLate' && Date.now() < state.docsReadyAt) {
    const last = found.installments.filter((item) => item.status === 'PAID').map((item) => item.label).pop();
    return { ...found, installments: found.installments.map((item) => (item.label === last ? { ...item, receiptDocumentId: null } : item)) };
  }
  return found;
}

// ─── 문서 ───────────────────────────────────────────────

const docItem = (documentId: number, docNo: string, kind: DocumentKind, createdAt: string, more: Partial<DocumentItem> = {}): DocumentItem => ({
  documentId,
  docNo,
  verifyCode: null,
  signedAt: null,
  kind,
  version: null,
  changeId: null,
  changeType: null,
  superseded: false,
  installmentLabel: null,
  status: 'READY',
  createdAt,
  ...more,
});

const signed = (documentId: number, docNo: string, version: number, signedAt: string, more: Partial<DocumentItem> = {}) =>
  docItem(documentId, docNo, 'SIGNED', signedAt, { version, signedAt, verifyCode: `BR-MOCK-${documentId}`, ...more });

const receipt = (documentId: number, docNo: string, label: string, createdAt: string) => docItem(documentId, docNo, 'RECEIPT', createdAt, { installmentLabel: label });

// 하린님 30만원(1301, 1302 같은 문서)
const harinSignedV1 = signed(13107, 'L-20261119-0042', 1, '2026-11-19T09:40:00Z', { superseded: true });
const harinSignedV2 = signed(13108, 'L-20261119-0042-2', 2, '2027-02-01T04:00:00Z', { changeId: 1, changeType: 'SPLIT' });
const harinReceipts = [
  receipt(13101, 'R-20270131-0001', '1', '2027-01-31T05:07:05Z'),
  receipt(13102, 'R-20270228-0002', '2-1', '2027-02-28T11:05:05Z'),
  receipt(13103, 'R-20270305-0003', '2-2', '2027-03-05T09:40:05Z'),
  receipt(13104, 'R-20270331-0004', '3', '2027-03-31T10:10:05Z'),
];
const harinPayoff = docItem(13105, 'P-20261119-0042', 'PAYOFF_CONFIRMATION', '2027-03-31T10:10:30Z');
const harinCertificate = docItem(13106, 'H-20261119-0042', 'TRANSACTION_CERTIFICATE', '2027-03-31T10:10:30Z');

// 유나님 5만원(1303)
const yunaSigned = signed(13200, 'L-20261203-0021', 1, yunaSignedAt);
const yunaReceipt = receipt(13201, 'R-20261217-0005', '1', '2026-12-17T10:20:05Z');
const yunaPayoff = docItem(13202, 'P-20261203-0021', 'PAYOFF_CONFIRMATION', '2026-12-17T10:20:30Z');
const yunaCertificate = docItem(13203, 'H-20261203-0021', 'TRANSACTION_CERTIFICATE', '2026-12-17T10:20:30Z');

// 민재님 5만원 취소(1305): 서명한 차용증만
const minjaeSigned = signed(13300, 'L-20261002-0031', 1, minjaeSignedAt);

// 하린님 10만원 옛 약속(1306, 목업 값)
const harinOldSigned = signed(13400, 'L-20260630-0012', 1, '2026-06-30T04:10:00Z');
const harinOldReceipts = [receipt(13401, 'R-20260730-0001', '1', '2026-07-30T05:00:05Z'), receipt(13402, 'R-20260830-0002', '2', '2026-08-30T06:00:05Z')];
const harinOldPayoff = docItem(13403, 'P-20260630-0012', 'PAYOFF_CONFIRMATION', '2026-08-30T06:00:30Z');
const harinOldCertificate = docItem(13404, 'H-20260630-0012', 'TRANSACTION_CERTIFICATE', '2026-08-30T06:00:30Z');

const record = (contractNo: string, lender: string, borrower: string, signedAt: string): DocumentList['signatureRecord'] => ({
  contractNo,
  signatures: [
    { role: 'LENDER', name: lender, signedAt },
    { role: 'BORROWER', name: borrower, signedAt },
  ],
});

const harinDocuments: DocumentList = {
  items: [harinSignedV1, harinSignedV2, ...harinReceipts, harinPayoff, harinCertificate],
  signatureRecord: record(harinSignedV2.docNo, doyun.name, harin.name, '2027-02-01T04:00:00Z'),
};

const DOCUMENTS: Readonly<Record<number, DocumentList>> = {
  [CLOSED_HARIN_LENDER_ID]: harinDocuments,
  [CLOSED_HARIN_BORROWER_ID]: harinDocuments,
  [CLOSED_YUNA_ID]: {
    items: [yunaSigned, yunaReceipt, yunaPayoff, yunaCertificate],
    signatureRecord: record(yunaSigned.docNo, yuna.name, doyun.name, yunaSignedAt),
  },
  // 서명 전에 끝나 원문을 지웠다(서명한 차용증이 없다)
  [CLOSED_SEOJUN_ID]: { items: [], signatureRecord: null },
  [CLOSED_MINJAE_ID]: { items: [minjaeSigned], signatureRecord: record(minjaeSigned.docNo, doyun.name, minjaePeer.name, minjaeSignedAt) },
  [CLOSED_HARIN_OLD_ID]: {
    items: [harinOldSigned, ...harinOldReceipts, harinOldPayoff, harinOldCertificate],
    signatureRecord: record(harinOldSigned.docNo, doyun.name, harin.name, '2026-06-30T04:10:00Z'),
  },
  [CLOSED_CONNECT_ID]: { items: [], signatureRecord: null },
};

const WAITING_KINDS: readonly DocumentKind[] = ['PAYOFF_CONFIRMATION', 'TRANSACTION_CERTIFICATE'];

/** API-DOC-02 끝난 약속 문서 목록. docsMaking 상황이면 DOCS_MAKING_MS 가 지나기 전까지 완납 확인서와 증명서가 없다 */
export function closedStoryDocuments(contractId: number, now = Date.now()): DocumentList | null {
  const found = DOCUMENTS[contractId];
  if (!found) return null;
  failByScenario();
  if ((state.scenario === 'docsMaking' && now < state.docsReadyAt) || state.scenario === 'docsLate') {
    return { ...found, items: found.items.filter((item) => !WAITING_KINDS.includes(item.kind)) };
  }
  if (state.scenario === 'certMaking' && now < state.docsReadyAt) {
    return { ...found, items: found.items.filter((item) => item.kind !== 'TRANSACTION_CERTIFICATE') };
  }
  return found;
}

/** 확인서, 증명서 내용 읽기만 실패하는 상황(docFail) */
function failDocByScenario(): void {
  if (state.scenario === 'docFail') throw apiError('NETWORK_ERROR', '인터넷 연결을 확인해 주세요.', 0);
}

/**
 * 지금 상황의 PDF 상태(만드는 중, 실패, 준비됨). 만드는 중(pdfGenerating, F9c b1, F9e b4)은 피그마처럼 완납 확인서만이고
 * 거래 내역 증명서와 서명한 차용증은 준비됨
 */
function pdfStatus(kind: DocumentKind): DocumentStatus {
  if (state.scenario === 'pdfGenerating') return kind === 'PAYOFF_CONFIRMATION' ? 'GENERATING' : 'READY';
  return state.scenario === 'pdfFailed' ? 'FAILED' : 'READY';
}

function withUrl<T extends { document: DocumentItem }>(found: T, url: (documentId: number) => string, now: number) {
  const status = pdfStatus(found.document.kind);
  const ready = status === 'READY';
  return {
    ...found,
    document: { ...found.document, status },
    url: ready ? url(found.document.documentId) : null,
    urlExpiresAt: ready ? new Date(now + URL_TTL_MS).toISOString() : null,
  };
}

// 영수증 내용(API-DOC-03). 남은 돈과 남은 회차는 그 회차를 갚은 뒤 값
const receiptContent = (
  label: string,
  dueDate: string,
  amount: number,
  remainingAfter: number,
  remainingInstallments: number,
  paidAt: string,
  transferNo: string,
  contractNo: string,
  lender: ReceiptParty,
  borrower: ReceiptParty,
): ReceiptContent => ({
  installmentLabel: label,
  dueDate,
  amount,
  principal: amount,
  remainingAfter,
  remainingInstallments,
  paidAt,
  transferNo,
  // 은행 거래번호는 피그마 거래 내역 증명서 값(출금 = 송금 번호, 입금 = 그 다음 번호). 증명서가 이 값을 그대로 쓴다(bankNos)
  withdrawTranId: transferNo,
  depositTranId: `${transferNo.slice(0, -4)}${String(Number(transferNo.slice(-4)) + 1).padStart(4, '0')}`,
  contractNo,
  lender,
  borrower,
});

const RECEIPTS: Readonly<Record<number, { document: DocumentItem; content: ReceiptContent; contractIds: readonly number[] }>> = {
  13101: {
    document: harinReceipts[0],
    content: receiptContent('1', '2027-01-31', 100_000, 200_000, 2, '2027-01-31T05:07:00Z', 'T-20270131-0193', harinSignedV1.docNo, doyun, harin),
    contractIds: [CLOSED_HARIN_LENDER_ID, CLOSED_HARIN_BORROWER_ID],
  },
  13102: {
    document: harinReceipts[1],
    content: receiptContent('2-1', '2027-02-28', 70_000, 130_000, 2, '2027-02-28T11:05:00Z', 'T-20270228-0158', harinSignedV2.docNo, doyun, harin),
    contractIds: [CLOSED_HARIN_LENDER_ID, CLOSED_HARIN_BORROWER_ID],
  },
  13103: {
    document: harinReceipts[2],
    content: receiptContent('2-2', '2027-03-05', 30_000, 100_000, 1, '2027-03-05T09:40:00Z', 'T-20270305-0371', harinSignedV2.docNo, doyun, harin),
    contractIds: [CLOSED_HARIN_LENDER_ID, CLOSED_HARIN_BORROWER_ID],
  },
  13104: {
    document: harinReceipts[3],
    content: receiptContent('3', '2027-03-31', 100_000, 0, 0, HARIN_PAID_OFF_AT, 'T-20270331-0226', harinSignedV2.docNo, doyun, harin),
    contractIds: [CLOSED_HARIN_LENDER_ID, CLOSED_HARIN_BORROWER_ID],
  },
  13201: {
    document: yunaReceipt,
    content: receiptContent('1', '2026-12-17', 50_000, 0, 0, '2026-12-17T10:20:00Z', 'T-20261217-0214', yunaSigned.docNo, yuna, doyun),
    contractIds: [CLOSED_YUNA_ID],
  },
  13401: {
    document: harinOldReceipts[0],
    content: receiptContent('1', '2026-07-30', 50_000, 50_000, 1, '2026-07-30T05:00:00Z', 'T-20260730-0101', harinOldSigned.docNo, doyun, harin),
    contractIds: [CLOSED_HARIN_OLD_ID],
  },
  13402: {
    document: harinOldReceipts[1],
    content: receiptContent('2', '2026-08-30', 50_000, 0, 0, '2026-08-30T06:00:00Z', 'T-20260830-0102', harinOldSigned.docNo, doyun, harin),
    contractIds: [CLOSED_HARIN_OLD_ID],
  },
};

/** API-DOC-03 끝난 약속 영수증. 영수증 PDF 상태는 목업 스위치(src/api/document.ts)를 따르므로 여기서는 내용만 준다 */
export function closedStoryReceipt(documentId: number): { document: DocumentItem; content: ReceiptContent } | null {
  const found = RECEIPTS[documentId];
  if (!found) return null;
  failByScenario();
  return { document: found.document, content: found.content };
}

// 완납 확인서(피그마 F9c 2362:183): 회차 표와 영수증 번호
const harinPayoffContent: PayoffContent = {
  baseContractNo: 'L-20261119-0042',
  lastContractNo: 'L-20261119-0042-2',
  disbursedAt: '2026-11-19T09:53:00Z',
  paidOffAt: HARIN_PAID_OFF_AT,
  principal: 300_000,
  paidTotal: 300_000,
  remaining: 0,
  installments: harinInstallments.installments.map((item, index) => ({
    label: item.label,
    paidAt: item.paidAt ?? '',
    amount: item.amount,
    receiptDocNo: harinReceipts[index].docNo,
    receiptDocumentId: harinReceipts[index].documentId,
  })),
  lender: doyun,
  borrower: harin,
};

const yunaPayoffContent: PayoffContent = {
  baseContractNo: 'L-20261203-0021',
  lastContractNo: 'L-20261203-0021',
  disbursedAt: '2026-12-03T06:00:00Z',
  paidOffAt: '2026-12-17T10:20:00Z',
  principal: 50_000,
  paidTotal: 50_000,
  remaining: 0,
  installments: [{ label: '1', paidAt: '2026-12-17T10:20:00Z', amount: 50_000, receiptDocNo: yunaReceipt.docNo, receiptDocumentId: yunaReceipt.documentId }],
  lender: yuna,
  borrower: doyun,
};

const harinOldPayoffContent: PayoffContent = {
  baseContractNo: 'L-20260630-0012',
  lastContractNo: 'L-20260630-0012',
  disbursedAt: '2026-06-30T05:00:00Z',
  paidOffAt: '2026-08-30T06:00:00Z',
  principal: 100_000,
  paidTotal: 100_000,
  remaining: 0,
  installments: harinOldInstallments.installments.map((item, index) => ({
    label: item.label,
    paidAt: item.paidAt ?? '',
    amount: item.amount,
    receiptDocNo: harinOldReceipts[index].docNo,
    receiptDocumentId: harinOldReceipts[index].documentId,
  })),
  lender: doyun,
  borrower: harin,
};

const PAYOFFS: Readonly<Record<number, { document: DocumentItem; content: PayoffContent }>> = {
  [harinPayoff.documentId]: { document: harinPayoff, content: harinPayoffContent },
  [yunaPayoff.documentId]: { document: yunaPayoff, content: yunaPayoffContent },
  [harinOldPayoff.documentId]: { document: harinOldPayoff, content: harinOldPayoffContent },
};

/** 송금 한 건. 시각은 한국 시각 'YYYY-MM-DD HH:MM' 으로 받아 UTC 로 바꾼다 */
const kst = (at: string) => new Date(`${at.replace(' ', 'T')}:00+09:00`).toISOString();
const transfer = (
  kind: 'DISBURSE' | 'REPAY',
  installmentLabel: string | null,
  from: string,
  to: string,
  amount: number,
  withdrawnAt: string,
  depositedAt: string,
  withdrawTranId: string,
  depositTranId: string,
) => ({ kind, installmentLabel, fromName: from, toName: to, amount, withdrawnAt: kst(withdrawnAt), depositedAt: kst(depositedAt), withdrawTranId, depositTranId });

/** 그 회차 영수증의 은행 거래번호(출금, 입금). 영수증과 증명서가 다르지 않게 영수증에서 가져온다(PR #83 코드래빗) */
const bankNos = (receiptId: number): [string, string] => [RECEIPTS[receiptId].content.withdrawTranId, RECEIPTS[receiptId].content.depositTranId];

// 거래 내역 증명서(피그마 F9c 3/3): 빌려준 돈 1건 + 갚은 돈 4건
const harinCertificateContent: CertificateContent = {
  baseContractNo: 'L-20261119-0042',
  lastContractNo: 'L-20261119-0042-2',
  items: [
    transfer('DISBURSE', null, doyun.name, harin.name, 300_000, '2026-11-19 18:52', '2026-11-19 18:53', 'T-20261119-0087', 'T-20261119-0088'),
    transfer('REPAY', '1', harin.name, doyun.name, 100_000, '2027-01-31 14:07', '2027-01-31 14:07', ...bankNos(13101)),
    transfer('REPAY', '2-1', harin.name, doyun.name, 70_000, '2027-02-28 20:05', '2027-02-28 20:05', ...bankNos(13102)),
    transfer('REPAY', '2-2', harin.name, doyun.name, 30_000, '2027-03-05 18:40', '2027-03-05 18:40', ...bankNos(13103)),
    transfer('REPAY', '3', harin.name, doyun.name, 100_000, '2027-03-31 19:10', '2027-03-31 19:10', ...bankNos(13104)),
  ],
  disbursedTotal: 300_000,
  repaidTotal: 300_000,
  remaining: 0,
};

const yunaCertificateContent: CertificateContent = {
  baseContractNo: 'L-20261203-0021',
  lastContractNo: 'L-20261203-0021',
  items: [
    transfer('DISBURSE', null, yuna.name, doyun.name, 50_000, '2026-12-03 15:00', '2026-12-03 15:00', 'T-20261203-0061', 'T-20261203-0062'),
    transfer('REPAY', '1', doyun.name, yuna.name, 50_000, '2026-12-17 19:20', '2026-12-17 19:20', ...bankNos(13201)),
  ],
  disbursedTotal: 50_000,
  repaidTotal: 50_000,
  remaining: 0,
};

const harinOldCertificateContent: CertificateContent = {
  baseContractNo: 'L-20260630-0012',
  lastContractNo: 'L-20260630-0012',
  items: [
    transfer('DISBURSE', null, doyun.name, harin.name, 100_000, '2026-06-30 14:00', '2026-06-30 14:00', 'T-20260630-0031', 'T-20260630-0032'),
    transfer('REPAY', '1', harin.name, doyun.name, 50_000, '2026-07-30 14:00', '2026-07-30 14:00', ...bankNos(13401)),
    transfer('REPAY', '2', harin.name, doyun.name, 50_000, '2026-08-30 15:00', '2026-08-30 15:00', ...bankNos(13402)),
  ],
  disbursedTotal: 100_000,
  repaidTotal: 100_000,
  remaining: 0,
};

const CERTIFICATES: Readonly<Record<number, { document: DocumentItem; content: CertificateContent }>> = {
  [harinCertificate.documentId]: { document: harinCertificate, content: harinCertificateContent },
  [yunaCertificate.documentId]: { document: yunaCertificate, content: yunaCertificateContent },
  [harinOldCertificate.documentId]: { document: harinOldCertificate, content: harinOldCertificateContent },
};

/** 끝난 약속 목업의 문서 번호(영수증, 완납 확인서, 거래 내역 증명서) */
export function isClosedStoryDocument(documentId: number): boolean {
  return documentId in RECEIPTS || documentId in PAYOFFS || documentId in CERTIFICATES;
}

/** API-DOC-03 완납 확인서. 없는 번호는 null */
export function closedStoryPayoff(documentId: number, url: (documentId: number) => string, now = Date.now()): PayoffDocumentDetail | null {
  const found = PAYOFFS[documentId];
  if (!found) return null;
  failByScenario();
  failDocByScenario();
  return withUrl(found, url, now);
}

/** API-DOC-03 거래 내역 증명서. 없는 번호는 null */
export function closedStoryCertificate(documentId: number, url: (documentId: number) => string, now = Date.now()): CertificateDocumentDetail | null {
  const found = CERTIFICATES[documentId];
  if (!found) return null;
  failByScenario();
  failDocByScenario();
  return withUrl(found, url, now);
}

/**
 * API-DOC-01 type=SIGNED 서명한 차용증 한 판. 약속이나 판이 없으면 null(DOCUMENT_NOT_FOUND 는 부르는 쪽).
 * 송금 전에 취소된 약속(민재님)은 downloadable false(보기만). terms 는 그 판 차용증에 적힌 조건
 */
export function closedStorySigned(contractId: number, version: number, url: (documentId: number) => string, now = Date.now()): SignedDocument | null {
  const list = DOCUMENTS[contractId];
  if (!list) return null;
  failByScenario();
  const item = list.items.find((doc) => doc.kind === 'SIGNED' && doc.version === version);
  if (!item) return null;
  const detail = CONTRACTS[contractId];
  const live = (INSTALLMENTS[contractId]?.installments ?? []).map(({ label, dueDate, amount }) => ({ label, dueDate, amount }));
  // 처음 차용증(나누기 전)은 회차 1, 2, 3 을 10만원씩. 그 뒤 판과 다른 약속은 지금 회차 그대로
  const terms =
    item.superseded && contractId !== CLOSED_HARIN_OLD_ID
      ? {
          amount: 300_000,
          installments: [
            { label: '1', dueDate: '2027-01-31', amount: 100_000 },
            { label: '2', dueDate: '2027-02-28', amount: 100_000 },
            { label: '3', dueDate: '2027-03-31', amount: 100_000 },
          ],
        }
      : {
          amount: detail?.latestOffer?.terms.amount ?? INSTALLMENTS[contractId]?.principal ?? 0,
          installments: live.length > 0 ? live : (detail?.latestOffer?.terms.installments ?? []).map((row) => ({ label: String(row.seq), dueDate: row.dueDate, amount: row.amount })),
        };
  // 서명한 차용증은 만드는 중 상황(pdfGenerating)에도 준비됨(만드는 중은 완납 확인서만, 피그마 F9e b4)
  const status = 'READY';
  // pdfFailed 는 주소를 받지 못한 모습(url 없음). 명세 DOC-01 status 에는 FAILED 가 없다
  const ready = state.scenario !== 'pdfFailed';
  return {
    documentId: item.documentId,
    contractNo: item.docNo,
    docHash: null,
    url: ready ? url(item.documentId) : null,
    urlExpiresAt: ready ? new Date(now + URL_TTL_MS).toISOString() : null,
    status,
    downloadable: detail?.status !== 'CANCELLED',
    terms,
  };
}

// ─── 끝난 약속 목록 (API-CTR-01 scope=CLOSED) ────────────

/** 목록에 나오는 끝난 약속(박도윤 쪽). 1302 는 이하린 쪽 보기라 빼고, 1307 은 연결 단계에서 끊겨 끝난 약속이 아니다 */
const LISTED: readonly number[] = [CLOSED_HARIN_LENDER_ID, CLOSED_YUNA_ID, CLOSED_SEOJUN_ID, CLOSED_MINJAE_ID, CLOSED_HARIN_OLD_ID];

function toClosedCard(detail: ContractDetail, list: InstallmentList | undefined = INSTALLMENTS[detail.contractId]): ContractCard {
  const completed = detail.status === 'COMPLETED';
  const offer = detail.latestOffer?.terms ?? null;
  return {
    contractId: detail.contractId,
    contractNo: detail.contractNo,
    status: detail.status,
    endReason: detail.endReason,
    myRole: detail.myRole,
    peerName: detail.peer?.name ?? null,
    peerLoginId: detail.peer?.loginId ?? null,
    amount: completed ? (list?.principal ?? null) : (offer?.amount ?? null),
    paidTotal: completed ? (list?.paid ?? null) : null,
    installmentCount: completed ? (list?.installments.length ?? null) : (offer?.installments.length ?? null),
    myAction: 'NONE',
    changePending: false,
    updatedAt: detail.closedAt ?? '',
    closedAt: detail.closedAt ?? null,
  };
}

/** API-CTR-01 CLOSED 조건. 앱 ContractListQuery 의 CLOSED 칸과 같다 */
export type ClosedListQuery = { closedType?: ClosedType; peerLoginId?: string; from?: string; to?: string };

const kstDay = (at: string) => new Date(Date.parse(at) + 9 * 3_600_000).toISOString().slice(0, 10);

/**
 * 끝난 약속 목록. 끝난 날(closedAt) 최신부터, 조건(완납 / 취소와 협상 종료, 상대 아이디 같음, 끝난 날 from~to 한국 날짜)으로 거른다.
 * 아이디는 목업이라 앞뒤 빈칸만 빼고 똑같아야 찾는다(13번 결정 11)
 */
export function closedStoryCards(query: ClosedListQuery = {}, paidOff: readonly { contract: ContractDetail; list: InstallmentList }[] = []): ContractCard[] {
  if (state.scenario === 'loadFail') throw apiError('NETWORK_ERROR', '인터넷 연결을 확인해 주세요.', 0);
  if (state.scenario === 'empty') return [];
  const peerId = query.peerLoginId?.trim();
  return LISTED.map((id) => toClosedCard(id === CLOSED_SEOJUN_ID && state.scenario === 'endedRecent' ? seojunEndedRecent : CONTRACTS[id]))
    .concat(paidOff.map(({ contract, list }) => toClosedCard(contract, list)))
    .filter((card) => {
      if (query.closedType === 'PAID_OFF' && card.status !== 'COMPLETED') return false;
      if (query.closedType === 'CANCELLED_OR_ENDED' && card.status === 'COMPLETED') return false;
      if (peerId && card.peerLoginId !== peerId) return false;
      const day = card.closedAt ? kstDay(card.closedAt) : '';
      if (query.from && day < query.from) return false;
      if (query.to && day > query.to) return false;
      return true;
    })
    .sort((a, b) => Date.parse(b.closedAt ?? '') - Date.parse(a.closedAt ?? ''));
}

/** 위 목록의 한 쪽. size 는 기본 20, 50 을 넘으면 50. cursor 는 앞 쪽 마지막 약속 번호이고, 모르는 값이면 400(명세 API-CTR-01) */
export function closedStoryPage(cards: readonly ContractCard[], { cursor, size = 20 }: { cursor?: string; size?: number } = {}): ContractListResponse {
  const last = cursor === undefined ? -1 : cards.findIndex((card) => String(card.contractId) === cursor);
  if (cursor !== undefined && last < 0) throw apiError('VALIDATION_FAILED', '목록을 처음부터 다시 불러와 주세요.', 400);
  const end = last + 1 + Math.min(size, 50);
  const items = cards.slice(last + 1, end);
  return { items, nextCursor: end < cards.length ? String(items.at(-1)?.contractId) : null, totalCount: cards.length };
}
