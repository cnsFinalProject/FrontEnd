// 앱으로 갚기(F6a, F6g, F6b) 목업: 갚기 이야기 약속과 갚기 처리(API-TR-04 갚기 요청, API-TR-05 송금 상태), 주인 탁유진(10번, 11번)
// 백엔드에는 아직 TR-04, TR-05 가 없어 목업을 먼저 만들었다(src/api/MISSING.md).
//
// 갚기 이야기 약속(이하린이 빌린 쪽, 상대 박도윤). 홈 목록에는 넣지 않고 주소로만 연다. 날짜와 금액은 피그마 12.20 그대로다.
//   1046 F6a  나눈 약속(42 와 같은 회차), 오늘 2027-03-05: 2-2회차 3만원 갚는 날(2308:26)
//   1047 F6g  나누지 않은 약속, 오늘 2027-02-28: 2회차 10만원 갚는 날(2339:43)
//   1048 F6g b1 같은 약속, 오늘 2027-02-26: 2회차 상환일 전(2339:1051)
//   1049 F6g b2 같은 약속, 오늘 2027-03-01: 2회차 연체 1일(2339:1236)
// 한 번에 갚는 약속(F6b, 박도윤이 빌린 쪽, 상대 정유나 yuna_jung, 차용증 L-20261203-0021, 12/17 한 번에 5만원. 피그마 12.20 F6b 2316:31):
//   1050 F6b  오늘 2026-12-17: 한 번에 갚는 날(2316:34). 갚으면 회차가 PAID 가 되고 1.5초 뒤 약속이 완납(COMPLETED, EVT-09 가 늦는 모습)
//   1051 F6b b1 오늘 2026-12-14: 상환일 전 D-3(2316:1050)
//   1052 F6b b2 오늘 2026-12-18: 연체 1일(2316:1236)
//   보낸 시각은 한국 19:20, 거래번호 T-20261217-0214, 영수증 R-20261217-0005(피그마 가안 값)
// 기본 이야기 약속 42(devState 「오늘 갚는 날」, 「연체」를 켜면 갚을 수 있음)도 같은 갚기 처리를 쓴다. 갚기를 마치기 전에는 42 모습이 그대로다.
//
// 갚기 처리(API 명세 TR-04 처리 순서): 요청번호 확인 → 금액, 상환일, 진행 중 갚기 → 잔액, 한도, 점검 → 승인 토큰 사용 → REQUESTED 저장 → 202.
//   같은 요청번호에 회차와 금액이 같으면 첫 송금의 번호와 지금 상태를 202 로, 다르면 422 IDEMPOTENCY_KEY_REUSED(승인 토큰은 견주지 않음).
//   거절된 요청은 저장하지 않아 같은 번호로 다시 오면 새로 검사한다(명세 v0.6.91).
//   승인 토큰을 쓰기 전에 거절되면 토큰은 남는다(fixtures/pin.ts spendMockApproval).
// 송금은 실제 시계로 나아간다: REQUESTED → 1.2초 뒤 CONFIRMING → 2.4초 뒤 COMPLETED(목업 상황마다 다름, 아래 PLANS).
//   COMPLETED 가 되면 그 회차를 PAID 로 바꾸고 영수증 문서를 만든다(확실히 끝난 뒤에만, 명세 TR-04).
//   마지막 회차까지 갚아 약속이 완납(COMPLETED)이 되면 문서 목록에 완납 확인서와 거래 내역 증명서가 생긴다(F9e, PR #83 코드래빗).
//   내용은 그 약속의 회차, 영수증, 송금에서 만들어 서로 맞고, 완납 전에는 없다. 서명한 차용증(API-DOC-01 SIGNED)도 문서 목록의 판마다 연다.
// 목업 상황(개발 모드 갚기 주소의 ?devState=, src/api/repay.ts setRepayDevState): 다음 갚기 요청이 어떻게 끝날지 고른다. 목록은 REPAY_SCENARIOS.
// 시각은 이야기 날짜 한국 18:40(피그마 「2027.03.05 18:40」, F6b 는 19:20)에서 시작한다. 페이지를 새로 열면 처음으로 돌아간다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { apiError, isApiError } from '../../client.ts';
import type { DevFlags } from '../../../store/devState.ts';
import type {
  ApiError,
  CertificateContent,
  CertificateDocumentDetail,
  CertificateItem,
  ContractDetail,
  DocumentItem,
  DocumentList,
  Installment,
  InstallmentList,
  OriginalTerms,
  PayoffContent,
  PayoffDocumentDetail,
  ReceiptContent,
  ReceiptParty,
  RepayAccepted,
  RepayRequest,
  SignedDocument,
  TransferStatus,
} from '../../../types/index.ts';
import {
  baseContract,
  baseInstallmentList,
  BORROWER_CONTRACT_ID,
  confirmingRepayment,
  currentInstallments,
  doyunAsPeer,
  harinAsPeer,
  homeInstallmentLists,
  isStoryContract,
  LENDER_CONTRACT_ID,
  MOCK_TODAY,
  yunaContract,
} from './contract.ts';
import { documentLists, receiptDocuments } from './document.ts';
import { spendMockApproval } from './pin.ts';

/** F6a 나눈 약속(2-2회차 3만원 갚는 날 3/5) */
export const F6A_CONTRACT_ID = 1046;
/** F6g 나누지 않은 약속(2회차 10만원 갚는 날 2/28) */
export const F6G_CONTRACT_ID = 1047;
/** F6g b1 상환일 전(2/26) */
export const F6G_BEFORE_CONTRACT_ID = 1048;
/** F6g b2 연체 1일(3/1) */
export const F6G_LATE_CONTRACT_ID = 1049;
/** F6b 한 번에 갚는 약속(정유나에게 5만원, 갚는 날 12/17) */
export const F6B_CONTRACT_ID = 1050;
/** F6b b1 상환일 전(12/14, D-3) */
export const F6B_BEFORE_CONTRACT_ID = 1051;
/** F6b b2 연체 1일(12/18) */
export const F6B_LATE_CONTRACT_ID = 1052;

// ─── 이야기 약속 ───────────────────────────────────────

type Story = {
  contract: ContractDetail;
  /** 이 약속의 「오늘」(한국 날짜). 목업에서 appToday(contractId) 가 쓴다 */
  today: string;
  installments: Installment[];
  documents: DocumentList;
  /** 거래번호, 영수증 번호 뒤 순번의 시작(피그마 T-20270305-0371, R-20270305-0003) */
  transferNoFrom: number;
  receiptNoFrom: number;
  /** 첫 송금 시각(UTC 시:분). 없으면 09:40(한국 18:40) */
  sendClock?: string;
  /** 영수증에 적는 두 사람. 없으면 박도윤(빌려줌), 이하린(빌림) */
  parties?: { lender: ReceiptParty; borrower: ReceiptParty };
  /** 대여금을 보낸 시각. 없으면 기본 이야기 값 */
  disbursedAt?: string;
  /** 대여금 송금의 거래번호. 없으면 기본 이야기 값 */
  disburseNo?: string;
};

/** 42 의 회차를 F6a 번호로(4201 → 4601). 2-2회차는 오늘(3/5) 갚을 수 있다 */
const splitInstallments: Installment[] = currentInstallments.map((item) => ({
  ...item,
  installmentId: item.installmentId + 400,
  payable: item.label === '2-2',
}));

/** 나누지 않은 약속의 회차. 2회차 모습만 다르다 */
function wholeInstallments(idFrom: number, second: Partial<Installment>): Installment[] {
  const first = currentInstallments[0];
  return [
    { ...first, installmentId: idFrom + 1 },
    { installmentId: idFrom + 2, label: '2', dueDate: '2027-02-28', amount: 100_000, status: 'SCHEDULED', overdueDays: 0, paidAt: null, payable: true, receiptDocumentId: null, ...second },
    { installmentId: idFrom + 3, label: '3', dueDate: '2027-03-31', amount: 100_000, status: 'SCHEDULED', overdueDays: 0, paidAt: null, payable: false, receiptDocumentId: null },
  ];
}

const storyDocs = documentLists[BORROWER_CONTRACT_ID];
const signedFirst = storyDocs.items.find((item) => item.kind === 'SIGNED' && item.version === 1) as DocumentItem;
const receiptFirst = storyDocs.items.find((item) => item.kind === 'RECEIPT' && item.installmentLabel === '1') as DocumentItem;

/** 나누지 않은 약속: 1판 차용증이 지금 차용증, 변경은 쓰지 않음 */
const wholeContract = (contractId: number): ContractDetail => ({
  ...baseContract,
  contractId,
  contractNo: signedFirst.docNo,
  document: {
    version: 1,
    signatures: [
      { role: 'LENDER', signedAt: '2026-11-19T09:35:00Z' },
      { role: 'BORROWER', signedAt: '2026-11-19T09:40:00Z' },
    ],
    signOrder: ['LENDER', 'BORROWER'],
  },
  changeLimits: { changesUsed: 0, changesMax: 3, requestsInCurrent: 0, requestsMax: 3, splitsUsed: 0, splitsMax: 3 },
});

const wholeDocuments: DocumentList = {
  items: [{ ...signedFirst, superseded: false }, receiptFirst],
  signatureRecord: {
    contractNo: signedFirst.docNo,
    signatures: [
      { role: 'LENDER', name: doyunAsPeer.name, signedAt: '2026-11-19T09:35:00Z' },
      { role: 'BORROWER', name: harinAsPeer.name, signedAt: '2026-11-19T09:40:00Z' },
    ],
  },
};

/** 나누지 않은 약속 하나(상세, 회차, 문서). 도우미 이야기(fixtures/helper.ts 1071)도 같은 모양을 쓴다 */
export function wholeStory(contractId: number, idFrom: number, second: Partial<Installment>): { contract: ContractDetail; installments: Installment[]; documents: DocumentList } {
  return { contract: { ...wholeContract(contractId), myAction: 'WAIT_REPAYMENT' }, installments: wholeInstallments(idFrom, second), documents: wholeDocuments };
}

// ─── 한 번에 갚는 약속(F6b) ─────────────────────────────

/** 차용증 L-20261203-0021(12월 3일에 두 사람이 서명) */
const ONE_SHOT_SIGNED_AT = '2026-12-03T05:00:00Z';
const yunaPeer = yunaContract.peer as NonNullable<ContractDetail['peer']>;

const oneShotContract = (contractId: number): ContractDetail => ({
  ...yunaContract,
  contractId,
  contractNo: 'L-20261203-0021',
  version: 4,
  myAction: 'WAIT_REPAYMENT',
  document: {
    version: 1,
    signatures: [
      { role: 'LENDER', signedAt: ONE_SHOT_SIGNED_AT },
      { role: 'BORROWER', signedAt: ONE_SHOT_SIGNED_AT },
    ],
    signOrder: ['LENDER', 'BORROWER'],
  },
  concludedAt: ONE_SHOT_SIGNED_AT,
  disburseDueAt: '2026-12-04T05:00:00Z',
  joinedAt: '2026-12-03T04:30:00Z',
  connectedAt: '2026-12-03T04:30:00Z',
});

/** 회차 하나(한 번에 5만원, 12/17) */
const oneShotInstallments = (installmentId: number, item: Partial<Installment>): Installment[] => [
  { installmentId, label: '1', dueDate: '2026-12-17', amount: 50_000, status: 'SCHEDULED', overdueDays: 0, paidAt: null, payable: true, receiptDocumentId: null, ...item },
];

const oneShotSigned: DocumentItem = {
  documentId: 8501,
  docNo: 'L-20261203-0021',
  verifyCode: 'BR-2026-MOCK-0021',
  signedAt: ONE_SHOT_SIGNED_AT,
  kind: 'SIGNED',
  version: 1,
  changeId: null,
  changeType: null,
  superseded: false,
  installmentLabel: null,
  status: 'READY',
  createdAt: '2026-12-03T05:00:05Z',
};

const oneShotDocuments: DocumentList = {
  items: [oneShotSigned],
  signatureRecord: {
    contractNo: oneShotSigned.docNo,
    signatures: [
      { role: 'LENDER', name: yunaPeer.name, signedAt: ONE_SHOT_SIGNED_AT },
      { role: 'BORROWER', name: doyunAsPeer.name, signedAt: ONE_SHOT_SIGNED_AT },
    ],
  },
};

const oneShotStory = (contractId: number, today: string, installments: Installment[]): Story => ({
  contract: oneShotContract(contractId),
  today,
  installments,
  documents: oneShotDocuments,
  transferNoFrom: 214,
  receiptNoFrom: 5,
  sendClock: '10:20',
  parties: { lender: { name: yunaPeer.name, loginId: yunaPeer.loginId ?? '' }, borrower: { name: doyunAsPeer.name, loginId: doyunAsPeer.loginId ?? '' } },
  disbursedAt: '2026-12-03T06:00:00Z',
  // 같은 약속이 끝난 모습인 끝난 약속 목업 1303(closedStory.ts)과 같은 번호
  disburseNo: 'T-20261203-0061',
});

const STORIES: Readonly<Record<number, Story>> = {
  [F6A_CONTRACT_ID]: {
    contract: { ...baseContract, contractId: F6A_CONTRACT_ID },
    today: '2027-03-05',
    installments: splitInstallments,
    documents: storyDocs,
    transferNoFrom: 371,
    receiptNoFrom: 3,
  },
  [F6G_CONTRACT_ID]: {
    contract: wholeContract(F6G_CONTRACT_ID),
    today: '2027-02-28',
    installments: wholeInstallments(4700, {}),
    documents: wholeDocuments,
    transferNoFrom: 142,
    receiptNoFrom: 2,
  },
  [F6G_BEFORE_CONTRACT_ID]: {
    contract: wholeContract(F6G_BEFORE_CONTRACT_ID),
    today: '2027-02-26',
    installments: wholeInstallments(4800, { payable: false }),
    documents: wholeDocuments,
    transferNoFrom: 142,
    receiptNoFrom: 2,
  },
  [F6G_LATE_CONTRACT_ID]: {
    contract: wholeContract(F6G_LATE_CONTRACT_ID),
    today: '2027-03-01',
    installments: wholeInstallments(4900, { status: 'OVERDUE', overdueDays: 1 }),
    documents: wholeDocuments,
    transferNoFrom: 142,
    receiptNoFrom: 2,
  },
  [F6B_CONTRACT_ID]: oneShotStory(F6B_CONTRACT_ID, '2026-12-17', oneShotInstallments(5501, {})),
  [F6B_BEFORE_CONTRACT_ID]: oneShotStory(F6B_BEFORE_CONTRACT_ID, '2026-12-14', oneShotInstallments(5511, { payable: false })),
  [F6B_LATE_CONTRACT_ID]: oneShotStory(F6B_LATE_CONTRACT_ID, '2026-12-18', oneShotInstallments(5521, { status: 'OVERDUE', overdueDays: 1 })),
};

/** 갚기 이야기 약속 번호(1046~1052) */
export const REPAY_STORY_IDS: readonly number[] = Object.keys(STORIES).map(Number);

export function isRepayStory(contractId: number): boolean {
  return STORIES[contractId] !== undefined;
}

/** 이 약속의 목업 「오늘」. 갚기 이야기 약속이 아니면 null(부른 쪽이 MOCK_TODAY) */
export function repayStoryToday(contractId: number): string | null {
  return STORIES[contractId]?.today ?? null;
}

// ─── 목업 상황(다음 갚기 요청이 어떻게 끝날지) ───────────────

/**
 * done 정상(2.4초 뒤 완료), a3 잔액 부족, a4 은행 점검, a5 앞의 갚기 처리 중(먼저 누른 갚기가 10초 뒤 끝남), a6 돈이 돌아옴,
 * a7 5초 넘게 확인 중이다가 11초 뒤 완료, a7-returned 11초 뒤 돌려보냄, held 반환 보류(확인 중 계속), a8 같은 계좌,
 * a9 서버가 받지 않고 503 UPSTREAM_UNAVAILABLE(같은 번호로 다시 보내도 503. a7 에서 조회하다 1분쯤 뒤 공통 알림창, #112),
 * common 하루 이체 한도(공통 알림창), suspended 계좌 정지(202 뒤 실패, 공통 알림창), paid 이미 갚은 회차(약속은 그대로),
 * a10 다른 기기에서 먼저 다 갚음(그 갚기를 끝난 송금으로 만들어 회차는 PAID, 약속은 완납. 이번 요청은 INSTALLMENT_NOT_PAYABLE, F6b a10),
 * lost 서버는 받았는데 응답을 잃음(조회로 이어 감), lost-503 서버는 받았는데 첫 답이 503 UPSTREAM_UNAVAILABLE(조회로 이어 감, #112),
 * unsent 서버에 닿지 않음(조회 뒤 같은 번호로 다시 보냄)
 */
export const REPAY_SCENARIOS = ['done', 'a3', 'a4', 'a5', 'a6', 'a7', 'a7-returned', 'held', 'a8', 'a9', 'a10', 'common', 'suspended', 'paid', 'lost', 'lost-503', 'unsent'] as const;
export type RepayScenario = (typeof REPAY_SCENARIOS)[number];

export function isRepayScenario(value: unknown): value is RepayScenario {
  return typeof value === 'string' && (REPAY_SCENARIOS as readonly string[]).includes(value);
}

/** 송금이 나아가는 모습. 밀리초는 송금을 만든 때부터 */
type Plan = { confirmMs: number; endMs: number | null; failure: { code: string; message: string } | null };

const RETURNED = { code: 'DEPOSIT_REJECTED_RETURNED', message: '받는 계좌에 들어가지 않아 내 주계좌로 돌려드렸어요.' };

const PLANS = {
  done: { confirmMs: 1_200, endMs: 2_400, failure: null },
  returned: { confirmMs: 1_200, endMs: 3_000, failure: RETURNED },
  slowDone: { confirmMs: 1_200, endMs: 11_000, failure: null },
  slowReturned: { confirmMs: 1_200, endMs: 11_000, failure: RETURNED },
  held: { confirmMs: 1_200, endMs: null, failure: null },
  suspended: { confirmMs: 1_200, endMs: 2_000, failure: { code: 'ACCOUNT_SUSPENDED', message: '내 주계좌가 거래 정지 상태라 보내지 못했어요.\n빠져나간 돈은 없어요.' } },
  earlier: { confirmMs: 0, endMs: 10_000, failure: null },
} as const satisfies Record<string, Plan>;

const PLAN_OF: Partial<Record<RepayScenario, Plan>> = {
  a6: PLANS.returned,
  a7: PLANS.slowDone,
  'a7-returned': PLANS.slowReturned,
  held: PLANS.held,
  suspended: PLANS.suspended,
};

// ─── 바뀌는 상태 ───────────────────────────────────────

type MockTransfer = {
  base: TransferStatus;
  createdAt: number;
  plan: Plan;
  settled: boolean;
  /** 영수증에 쓸 회차와 그때의 회차 목록 */
  item: Installment;
  list: InstallmentList;
};

type MockReceipt = { contracts: readonly number[]; document: DocumentItem; content: ReceiptContent };

const repayMock = {
  scenario: 'done' as RepayScenario,
  transferSeq: 0,
  documentSeq: 0,
  transfers: new Map<number, MockTransfer>(),
  /** 약속(묶음)마다 만든 송금 수(거래번호, 요청 시각에 씀) */
  perContract: new Map<number, number>(),
  /** 요청번호 → 접수한 내용(회차, 금액)과 그 송금. 거절된 요청은 넣지 않는다 */
  keys: new Map<string, { fingerprint: string; transferId: number }>(),
  /** 응답을 한 번 잃은 요청번호(lost, lost-503, unsent) */
  dropped: new Set<string>(),
  /** 다 갚은 회차 → 갚은 시각, 영수증, 목업 시계로 끝난 때(완납을 늦게 바꾸는 데 씀) */
  paid: new Map<number, { paidAt: string; receiptDocumentId: number; doneAtMs: number }>(),
  receipts: new Map<number, MockReceipt>(),
};

/** 처음으로(테스트) */
export function resetRepayMock(): void {
  repayMock.scenario = 'done';
  repayMock.transferSeq = 0;
  repayMock.documentSeq = 0;
  repayMock.transfers.clear();
  repayMock.perContract.clear();
  repayMock.keys.clear();
  repayMock.dropped.clear();
  repayMock.paid.clear();
  repayMock.receipts.clear();
}

/** 다음 갚기 요청의 상황. 모르는 값이면 정상(done) */
export function setMockRepayScenario(value: unknown): void {
  repayMock.scenario = isRepayScenario(value) ? value : 'done';
}

/** 같은 약속을 두 번호로 본다(42 이하린 쪽, 1042 박도윤 쪽) */
const groupOf = (contractId: number) => (contractId === LENDER_CONTRACT_ID ? BORROWER_CONTRACT_ID : contractId);

const membersOf = (contractId: number): readonly number[] =>
  groupOf(contractId) === BORROWER_CONTRACT_ID ? [BORROWER_CONTRACT_ID, LENDER_CONTRACT_ID] : [contractId];

const todayOf = (contractId: number) => repayStoryToday(contractId) ?? MOCK_TODAY;

const at = (iso: string, ms: number) => new Date(Date.parse(iso) + ms).toISOString();

const compactDate = (date: string) => date.replace(/-/g, '');

const pad4 = (value: number) => String(value).padStart(4, '0');

function statusAt(transfer: MockTransfer, now: number): TransferStatus {
  const { base, plan } = transfer;
  const passed = now - transfer.createdAt;
  if (passed < plan.confirmMs) return { ...base, status: 'REQUESTED', nextAction: 'WAIT' };
  const withdrawnAt = at(base.requestedAt, plan.confirmMs);
  if (plan.endMs === null || passed < plan.endMs) return { ...base, status: 'CONFIRMING', withdrawnAt, nextAction: 'WAIT' };
  if (plan.failure) {
    // 돌려보냄은 나간 뒤 들어가지 못한 것, 나머지 실패는 나가기 전에 멈춘 것
    const returned = plan.failure.code === RETURNED.code;
    return {
      ...base,
      status: 'FAILED',
      failureCode: plan.failure.code,
      failureMessage: plan.failure.message,
      withdrawnAt: returned ? withdrawnAt : null,
      nextAction: 'RETRY',
    };
  }
  return { ...base, status: 'COMPLETED', withdrawnAt, depositedAt: at(base.requestedAt, plan.endMs), nextAction: 'NONE' };
}

const finished = (status: TransferStatus) => status.status === 'COMPLETED' || status.status === 'FAILED';

/** 그 회차를 갚은 뒤 남은 돈과 남은 회차(이미 갚은 회차와 이 회차를 뺀다) */
function leftAfter(transfer: MockTransfer): { money: number; count: number } {
  const left = transfer.list.installments.filter(
    (item) => item.installmentId !== transfer.item.installmentId && item.status !== 'PAID' && item.status !== 'SUPERSEDED' && !repayMock.paid.has(item.installmentId),
  );
  return { money: left.reduce((sum, item) => sum + item.amount, 0), count: left.length };
}

/** 완료된 송금의 영수증 문서를 만든다(두 사람이 같은 영수증, 계좌와 이자 칸 없음) */
function makeReceipt(transfer: MockTransfer, paidAt: string): number {
  const contractId = groupOf(transfer.base.contractId);
  const story = STORIES[contractId];
  repayMock.documentSeq += 1;
  const documentId = 9600 + repayMock.documentSeq;
  const sameContract = [...repayMock.receipts.values()].filter((receipt) => receipt.contracts.includes(contractId)).length;
  const docNo = `R-${compactDate(todayOf(contractId))}-${pad4((story?.receiptNoFrom ?? 3) + sameContract)}`;
  const document: DocumentItem = {
    documentId,
    docNo,
    verifyCode: null,
    signedAt: null,
    kind: 'RECEIPT',
    version: null,
    changeId: null,
    changeType: null,
    superseded: false,
    installmentLabel: transfer.item.label,
    status: 'READY',
    createdAt: at(paidAt, 8_000),
  };
  const left = leftAfter(transfer);
  const contract = story?.contract ?? baseContract;
  repayMock.receipts.set(documentId, {
    contracts: membersOf(contractId),
    document,
    content: {
      installmentLabel: transfer.item.label,
      dueDate: transfer.item.dueDate,
      amount: transfer.item.amount,
      principal: transfer.item.amount,
      remainingAfter: left.money,
      remainingInstallments: left.count,
      paidAt,
      transferNo: transfer.base.transferNo,
      // 거래 내역 증명서도 이 두 번호를 그대로 쓴다(mockRepayCertificate)
      withdrawTranId: transfer.base.transferNo,
      depositTranId: nextNo(transfer.base.transferNo),
      contractNo: contract.contractNo ?? '',
      ...partiesOf(story),
    },
  });
  return documentId;
}

/** 끝난 송금의 결과를 반영한다(완료면 회차 PAID 와 영수증). 읽을 때마다 부른다 */
function settle(now: number): void {
  for (const transfer of repayMock.transfers.values()) {
    if (transfer.settled) continue;
    const status = statusAt(transfer, now);
    if (!finished(status)) continue;
    transfer.settled = true;
    if (status.status === 'COMPLETED' && status.depositedAt) {
      const receiptDocumentId = makeReceipt(transfer, status.depositedAt);
      const doneAtMs = transfer.createdAt + (transfer.plan.endMs ?? 0);
      repayMock.paid.set(transfer.base.installmentId as number, { paidAt: status.depositedAt, receiptDocumentId, doneAtMs });
    }
  }
}

/** 이 약속(묶음)의 결과를 모르는 갚기 */
function pendingOf(contractId: number, now: number): TransferStatus | null {
  const group = groupOf(contractId);
  for (const transfer of repayMock.transfers.values()) {
    if (groupOf(transfer.base.contractId) !== group) continue;
    const status = statusAt(transfer, now);
    if (!finished(status)) return { ...status, contractId };
  }
  return null;
}

/** 회차 목록에 갚기 결과를 얹는다: 다 갚은 회차는 PAID, 결과를 모르는 갚기가 있으면 아무 회차도 갚을 수 없다 */
function withRepays(contractId: number, list: InstallmentList, now: number): InstallmentList {
  settle(now);
  const pending = pendingOf(contractId, now);
  const newlyPaid = list.installments.filter((item) => item.status !== 'PAID' && repayMock.paid.has(item.installmentId));
  // 이 약속에 이번 세션 갚기가 없으면 목록을 그대로 둔다(다른 약속 모습이 바뀌지 않게)
  if (!pending && newlyPaid.length === 0) return list;
  const installments = list.installments.map((item) => {
    const done = item.status === 'PAID' ? undefined : repayMock.paid.get(item.installmentId);
    if (done) return { ...item, status: 'PAID' as const, paidAt: done.paidAt, overdueDays: 0, payable: false, receiptDocumentId: done.receiptDocumentId };
    return pending ? { ...item, payable: false } : item;
  });
  const paid = list.paid + newlyPaid.reduce((sum, item) => sum + item.amount, 0);
  return { ...list, installments, paid, remaining: list.principal - paid, pendingRepayment: pending ?? list.pendingRepayment ?? null };
}

/** 갚기 이야기 약속의 회차(API-TR-03). 이야기 약속이 아니면 null */
export function repayStoryList(contractId: number, now = Date.now()): InstallmentList | null {
  const story = STORIES[contractId];
  if (!story) return null;
  const principal = story.installments.reduce((sum, item) => sum + item.amount, 0);
  const paid = story.installments.filter((item) => item.status === 'PAID').reduce((sum, item) => sum + item.amount, 0);
  const base: InstallmentList = {
    principal,
    paid,
    remaining: principal - paid,
    installments: story.installments,
    pendingRepayment: null,
    disbursedAt: story.disbursedAt ?? '2026-11-19T10:05:00Z',
  };
  return withRepays(contractId, base, now);
}

/**
 * 이번 세션에 앱으로 다 갚아 완납된 박도윤 쪽 약속(F6b 1050~1052)과 그 회차. 끝난 약속 목록(API-CTR-01 CLOSED)에 더한다(PR #83 리뷰:
 * 방금 끝난 약속이 목록에 나오는지 목업으로 보게). 갚기 전에는 없다. 1046~1049 는 이하린 쪽 보기라 로그인한 박도윤의 목록에 넣지 않는다
 */
export function mockPaidOffStories(now = Date.now()): { contract: ContractDetail; list: InstallmentList }[] {
  return [F6B_CONTRACT_ID, F6B_BEFORE_CONTRACT_ID, F6B_LATE_CONTRACT_ID].flatMap((id) => {
    const contract = repayStoryContract(id, now);
    const list = repayStoryList(id, now);
    return contract?.status === 'COMPLETED' && list ? [{ contract, list }] : [];
  });
}

/** 다른 목업 회차(42, 1042)에 이번 세션의 갚기 결과를 얹는다. 이야기 약속과 null 은 그대로 */
export function withMockRepays(contractId: number, list: InstallmentList | null, now = Date.now()): InstallmentList | null {
  if (!list || isRepayStory(contractId)) return list;
  return withRepays(contractId, list, now);
}

/** 마지막 회차를 갚은 뒤 약속이 완납(COMPLETED)으로 바뀌기까지(EVT-09 가 회차 PAID 보다 늦게 오는 모습) */
export const COMPLETE_DELAY_MS = 1_500;

/**
 * 갚기 이야기 약속의 상세(API-CTR-02). 갚을 수 있는 회차가 있으면 할 일 REPAY. 이야기 약속이 아니면 null.
 * 이번 세션의 갚기로 남은 회차가 모두 PAID 가 되면 COMPLETE_DELAY_MS 뒤 완납(COMPLETED, 할 일 NONE, 끝난 날은 마지막으로 갚은 시각)
 */
export function repayStoryContract(contractId: number, now = Date.now()): ContractDetail | null {
  const story = STORIES[contractId];
  if (!story) return null;
  const list = repayStoryList(contractId, now);
  const live = list?.installments.filter((item) => item.status !== 'SUPERSEDED') ?? [];
  const done = live.map((item) => repayMock.paid.get(item.installmentId));
  const endedAt = live.length > 0 && live.every((item) => item.status === 'PAID') && done.some(Boolean)
    ? done.reduce<{ paidAt: string; doneAtMs: number } | null>((last, one) => (one && (!last || one.doneAtMs > last.doneAtMs) ? one : last), null)
    : null;
  if (endedAt && now - endedAt.doneAtMs >= COMPLETE_DELAY_MS) {
    return { ...story.contract, status: 'COMPLETED', myAction: 'NONE', closedAt: endedAt.paidAt };
  }
  const due = list?.installments.some((item) => item.payable) ?? false;
  return { ...story.contract, myAction: due ? 'REPAY' : 'WAIT_REPAYMENT' };
}

/** 문서 목록(API-DOC-02)에 이번 세션에 만든 영수증과, 완납된 이야기 약속이면 완납 확인서와 거래 내역 증명서를 더한다. 갚기 이야기 약속이면 그 약속의 문서 */
export function mockDocumentsWithRepays(contractId: number, base: DocumentList | undefined, now = Date.now()): DocumentList | undefined {
  settle(now);
  const list = STORIES[contractId]?.documents ?? base;
  if (!list) return undefined;
  const made = [...repayMock.receipts.values()].filter((receipt) => receipt.contracts.includes(contractId)).map((receipt) => receipt.document);
  const ended = paidOffItems(contractId, now);
  return made.length > 0 || ended.length > 0 ? { ...list, items: [...list.items, ...made, ...ended] } : list;
}

// ─── 완납 확인서, 거래 내역 증명서, 서명한 차용증 (F9e, 13번) ────────────

/** 완납 문서 번호: 약속 번호 x 100 + 1(완납 확인서), + 2(거래 내역 증명서). 다른 목업 문서 번호(5자리까지)와 겹치지 않는다 */
const PAYOFF_SEQ = 1;
const CERTIFICATE_SEQ = 2;
/** 완납 확인서와 증명서가 만들어진 때(완납 뒤 30초, closedStory.ts 와 같음) */
const PAID_OFF_DOC_MS = 30_000;
/** 목업 PDF 주소 유효 시간(명세 presigned 5분) */
const URL_TTL_MS = 5 * 60_000;

/** 기본 이야기 약속의 대여금 거래번호(closedStory.ts 1301 과 같음) */
const BASE_DISBURSE_NO = 'T-20261119-0087';

/** 입금 거래번호는 출금 다음 번호(closedStory.ts 와 같은 꼴) */
const nextNo = (transferNo: string) => `${transferNo.slice(0, -4)}${pad4(Number(transferNo.slice(-4)) + 1)}`;

/** 완납된 갚기 이야기 약속. 완납 전이거나 이야기 약속이 아니면 null */
function paidOffStory(contractId: number, now: number): { story: Story; contract: ContractDetail; list: InstallmentList; closedAt: string; baseNo: string } | null {
  const story = STORIES[contractId];
  const contract = repayStoryContract(contractId, now);
  const list = repayStoryList(contractId, now);
  if (!story || !list || contract?.status !== 'COMPLETED' || !contract.closedAt) return null;
  const baseNo = story.documents.items.find((item) => item.kind === 'SIGNED' && item.version === 1)?.docNo ?? contract.contractNo ?? '';
  return { story, contract, list, closedAt: contract.closedAt, baseNo };
}

/** 문서 목록에 더하는 완납 확인서와 거래 내역 증명서. 완납 전에는 빈 목록 */
function paidOffItems(contractId: number, now: number): DocumentItem[] {
  const done = paidOffStory(contractId, now);
  if (!done) return [];
  const item = (seq: number, mark: 'P' | 'H', kind: DocumentItem['kind']): DocumentItem => ({
    documentId: contractId * 100 + seq,
    // 차용증 번호의 앞 글자만 다르다(L-20261203-0021 → P-20261203-0021, H-20261203-0021)
    docNo: `${mark}${done.baseNo.slice(1)}`,
    verifyCode: null,
    signedAt: null,
    kind,
    version: null,
    changeId: null,
    changeType: null,
    superseded: false,
    installmentLabel: null,
    status: 'READY',
    createdAt: at(done.closedAt, PAID_OFF_DOC_MS),
  });
  return [item(PAYOFF_SEQ, 'P', 'PAYOFF_CONFIRMATION'), item(CERTIFICATE_SEQ, 'H', 'TRANSACTION_CERTIFICATE')];
}

/** 다 낸 회차의 영수증(이번 세션에 만든 것이나 기본 목업) */
const receiptOfItem = (item: Installment) => {
  const id = item.receiptDocumentId ?? 0;
  return repayMock.receipts.get(id) ?? receiptDocuments[id];
};

/** 그 회차의 끝난 송금(이번 세션에 앱으로 갚은 것). 없으면 갚은 시각으로 */
function repayTimes(item: Installment, now: number): { withdrawnAt: string; depositedAt: string } {
  for (const transfer of repayMock.transfers.values()) {
    if (transfer.base.installmentId !== item.installmentId) continue;
    const status = statusAt(transfer, now);
    if (status.status === 'COMPLETED' && status.withdrawnAt && status.depositedAt) return { withdrawnAt: status.withdrawnAt, depositedAt: status.depositedAt };
  }
  return { withdrawnAt: item.paidAt ?? '', depositedAt: item.paidAt ?? '' };
}

/** 문서에 적는 두 사람 */
const partiesOf = (story: Story | undefined): { lender: ReceiptParty; borrower: ReceiptParty } =>
  story?.parties ?? {
    lender: { name: doyunAsPeer.name, loginId: doyunAsPeer.loginId ?? '' },
    borrower: { name: harinAsPeer.name, loginId: harinAsPeer.loginId ?? '' },
  };

/** 문서 번호로 완납된 이야기 약속과 그 문서를 찾는다 */
function findPaidOff(documentId: number, seq: number, now: number) {
  const contractId = (documentId - seq) / 100;
  const done = Number.isInteger(contractId) ? paidOffStory(contractId, now) : null;
  const document = done ? paidOffItems(contractId, now).find((item) => item.documentId === documentId) : undefined;
  return done && document ? { ...done, document } : null;
}

const readyUrl = (documentId: number, url: (documentId: number) => string, now: number) => ({ url: url(documentId), urlExpiresAt: new Date(now + URL_TTL_MS).toISOString() });

/** API-DOC-03 완납된 갚기 이야기 약속의 완납 확인서. 없는 번호와 완납 전은 null */
export function mockRepayPayoff(documentId: number, url: (documentId: number) => string, now = Date.now()): PayoffDocumentDetail | null {
  const found = findPaidOff(documentId, PAYOFF_SEQ, now);
  if (!found) return null;
  const { story, contract, list, closedAt, baseNo, document } = found;
  const content: PayoffContent = {
    baseContractNo: baseNo,
    lastContractNo: contract.contractNo ?? baseNo,
    disbursedAt: list.disbursedAt ?? '',
    paidOffAt: closedAt,
    principal: list.principal,
    paidTotal: list.paid,
    remaining: list.remaining,
    installments: list.installments
      .filter((item) => item.status === 'PAID')
      .map((item) => ({
        label: item.label,
        paidAt: item.paidAt ?? '',
        amount: item.amount,
        receiptDocNo: receiptOfItem(item)?.document.docNo ?? '',
        receiptDocumentId: item.receiptDocumentId ?? 0,
      })),
    ...partiesOf(story),
  };
  return { document, content, ...readyUrl(documentId, url, now) };
}

/** API-DOC-03 완납된 갚기 이야기 약속의 거래 내역 증명서: 빌려준 돈 1건 + 갚은 돈(회차마다). 없는 번호와 완납 전은 null */
export function mockRepayCertificate(documentId: number, url: (documentId: number) => string, now = Date.now()): CertificateDocumentDetail | null {
  const found = findPaidOff(documentId, CERTIFICATE_SEQ, now);
  if (!found) return null;
  const { story, contract, list, baseNo, document } = found;
  const { lender, borrower } = partiesOf(story);
  const disbursedAt = list.disbursedAt ?? '';
  const disburseNo = story.disburseNo ?? BASE_DISBURSE_NO;
  const items: CertificateItem[] = [
    {
      kind: 'DISBURSE',
      installmentLabel: null,
      fromName: lender.name,
      toName: borrower.name,
      amount: list.principal,
      withdrawnAt: disbursedAt,
      depositedAt: disbursedAt,
      withdrawTranId: disburseNo,
      depositTranId: nextNo(disburseNo),
    },
    ...list.installments
      .filter((item) => item.status === 'PAID')
      .map((item): CertificateItem => {
        // 은행 거래번호는 그 회차 영수증의 것 그대로(PR #83 코드래빗)
        const receipt = receiptOfItem(item)?.content;
        return {
          kind: 'REPAY',
          installmentLabel: item.label,
          fromName: borrower.name,
          toName: lender.name,
          amount: item.amount,
          ...repayTimes(item, now),
          withdrawTranId: receipt?.withdrawTranId ?? '',
          depositTranId: receipt?.depositTranId ?? '',
        };
      }),
  ];
  const content: CertificateContent = {
    baseContractNo: baseNo,
    lastContractNo: contract.contractNo ?? baseNo,
    items,
    disbursedTotal: list.principal,
    repaidTotal: list.paid,
    remaining: list.remaining,
  };
  return { document, content, ...readyUrl(documentId, url, now) };
}

/** 회차를 나누기 전 처음 차용증의 조건: 나눈 회차(2-1, 2-2)를 한 회차로 합치고 기한은 첫 칸의 것(2회차 2/28) */
function termsBeforeSplit(rows: OriginalTerms['installments']): OriginalTerms['installments'] {
  const merged = new Map<string, OriginalTerms['installments'][number]>();
  for (const row of rows) {
    const label = row.label.split('-')[0];
    const seen = merged.get(label);
    merged.set(label, seen ? { ...seen, amount: seen.amount + row.amount } : { ...row, label });
  }
  return [...merged.values()];
}

/**
 * API-DOC-01 type=SIGNED 서명한 차용증 한 판: 갚기 이야기 약속(1046~1052)과 기본 이야기 약속의 문서 목록에 있는 판.
 * 목록에 없는 약속이나 판이면 null(DOCUMENT_NOT_FOUND 는 부르는 쪽)
 */
export function mockStorySigned(contractId: number, version: number, url: (documentId: number) => string, now = Date.now()): SignedDocument | null {
  const documents = STORIES[contractId]?.documents ?? documentLists[contractId];
  const item = documents?.items.find((doc) => doc.kind === 'SIGNED' && doc.version === version);
  if (!item) return null;
  const list = STORIES[contractId]?.installments ?? (homeInstallmentLists[contractId] ?? (isStoryContract(contractId) ? baseInstallmentList : null))?.installments ?? [];
  const rows = list.filter((row) => row.status !== 'SUPERSEDED').map(({ label, dueDate, amount }) => ({ label, dueDate, amount }));
  return {
    documentId: item.documentId,
    contractNo: item.docNo,
    docHash: null,
    ...readyUrl(item.documentId, url, now),
    status: 'READY',
    downloadable: true,
    terms: { amount: rows.reduce((sum, row) => sum + row.amount, 0), installments: item.superseded ? termsBeforeSplit(rows) : rows },
  };
}

/** 이번 세션에 만든 영수증 문서(API-DOC-03) */
export function mockRepayReceipt(documentId: number): { document: DocumentItem; content: ReceiptContent } | undefined {
  const found = repayMock.receipts.get(documentId);
  return found ? { document: found.document, content: found.content } : undefined;
}

/** 그 영수증이 어느 약속 것인지(당사자 확인용) */
export function mockRepayReceiptContracts(documentId: number): readonly number[] | undefined {
  return repayMock.receipts.get(documentId)?.contracts;
}

// ─── API-TR-04, API-TR-05 ──────────────────────────────

/** 회차 번호로 약속과 그 회차 목록을 찾는다(이야기 약속, 그리고 baseList 가 주는 42). 갚기 결과를 얹은 목록 */
function findInstallment(
  installmentId: number,
  baseList: (contractId: number) => InstallmentList | null,
  now: number,
): { contractId: number; list: InstallmentList; item: Installment } | null {
  for (const contractId of [...REPAY_STORY_IDS, BORROWER_CONTRACT_ID]) {
    const list = isRepayStory(contractId) ? repayStoryList(contractId, now) : withMockRepays(contractId, baseList(contractId), now);
    const item = list?.installments.find((one) => one.installmentId === installmentId);
    if (list && item) return { contractId, list, item };
  }
  return null;
}

function makeTransfer(contractId: number, list: InstallmentList, item: Installment, plan: Plan, now: number): MockTransfer {
  const group = groupOf(contractId);
  const count = repayMock.perContract.get(group) ?? 0;
  repayMock.perContract.set(group, count + 1);
  repayMock.transferSeq += 1;
  const transferId = 7300 + repayMock.transferSeq;
  const today = todayOf(contractId);
  // 이야기 날짜 한국 18:40(F6b 19:20)에서 시작(송금마다 1분씩 뒤로)
  const requestedAt = at(`${today}T${STORIES[group]?.sendClock ?? '09:40'}:00.000Z`, count * 60_000);
  const transfer: MockTransfer = {
    base: {
      transferId,
      transferNo: `T-${compactDate(today)}-${pad4((STORIES[group]?.transferNoFrom ?? 300) + count)}`,
      kind: 'REPAY',
      contractId,
      installmentId: item.installmentId,
      amount: item.amount,
      status: 'REQUESTED',
      failureCode: null,
      failureMessage: null,
      nextAction: 'WAIT',
      requestedAt,
      withdrawnAt: null,
      depositedAt: null,
    },
    createdAt: now,
    plan,
    settled: false,
    item,
    list,
  };
  repayMock.transfers.set(transferId, transfer);
  return transfer;
}

function inProgress(transferId: number): ApiError {
  const error = apiError('REPAYMENT_IN_PROGRESS', '먼저 누른 갚기를 처리하고 있어요.', 409);
  error.details = { transferId };
  return error;
}

/** 요청번호 확인을 지난 갚기 처리. 거절은 ApiError 를 던진다 */
function processRepay(
  flags: DevFlags,
  installmentId: number,
  body: RepayRequest,
  baseList: (contractId: number) => InstallmentList | null,
  now: number,
): RepayAccepted {
  const scenario = repayMock.scenario;
  const found = findInstallment(installmentId, baseList, now);
  if (!found) throw apiError('CONTRACT_NOT_FOUND', '약속을 찾을 수 없어요.', 404);
  const { contractId, list, item } = found;
  if (scenario === 'a10' && item.status !== 'PAID' && item.status !== 'SUPERSEDED' && !list.pendingRepayment) {
    // 다른 기기에서 먼저 갚아 이미 끝난 모습: 그 갚기를 완납까지 지난 송금으로 만들고 이번 요청은 받지 않는다(돈은 빠지지 않음)
    makeTransfer(contractId, list, item, PLANS.done, now - PLANS.done.endMs - COMPLETE_DELAY_MS);
    settle(now);
    throw apiError('INSTALLMENT_NOT_PAYABLE', '이미 갚은 회차예요.', 409);
  }
  // 금액, 상환일, 진행 중 갚기
  if (scenario === 'paid' || item.status === 'PAID' || item.status === 'SUPERSEDED') throw apiError('INSTALLMENT_NOT_PAYABLE', '이미 갚은 회차예요.', 409);
  if (body.amount !== item.amount) throw apiError('INVALID_STATE', '보낸 금액이 회차 금액과 달라요.', 409);
  if (item.dueDate > todayOf(contractId)) {
    const early = apiError('INSTALLMENT_NOT_DUE', '상환일 전이라 아직 갚을 수 없어요.', 422);
    early.details = { dueDate: item.dueDate };
    throw early;
  }
  if (list.pendingRepayment) throw inProgress(list.pendingRepayment.transferId);
  if (scenario === 'a5') {
    // 먼저 누른 갚기가 은행에서 처리 중인 모습: 그 송금을 만들어 두고(10초 뒤 끝남) 이번 요청은 받지 않는다
    throw inProgress(makeTransfer(contractId, list, item, PLANS.earlier, now).base.transferId);
  }
  // 잔액, 한도, 점검(돈이 빠지기 전에 막음)
  if (scenario === 'a3' || flags.insufficientBalance) throw apiError('INSUFFICIENT_BALANCE', '주계좌 잔액이 모자라요.', 422);
  if (scenario === 'common') throw apiError('DAILY_LIMIT_EXCEEDED', '오늘 보낼 수 있는 돈(1,000만원)을 넘었어요.\n내일 다시 갚아 주세요.', 422);
  if (scenario === 'a4') throw apiError('BANK_MAINTENANCE', '은행 점검 중이에요.', 503);
  if (scenario === 'a8') throw apiError('SAME_ACCOUNT', '보내는 계좌와 받는 계좌가 같아요.', 422);
  if (scenario === 'a9') throw upstreamUnavailable();
  // 승인 토큰 사용(한 번만, 그 회차의 REPAY 용도만)
  if (!spendMockApproval(body.approvalToken, 'REPAY', installmentId, now)) throw apiError('PIN_APPROVAL_INVALID', 'PIN 확인 시간이 지났어요. PIN을 다시 눌러 주세요.', 403);
  const transfer = makeTransfer(contractId, list, item, PLAN_OF[scenario] ?? PLANS.done, now);
  return { transferId: transfer.base.transferId, status: 'REQUESTED' };
}

/** 게이트웨이의 503. 서버가 처리했는지는 이 답으로 알 수 없다 */
const upstreamUnavailable = () => apiError('UPSTREAM_UNAVAILABLE', '은행과 연결이 잠시 끊겼어요.', 503);

const lostConnection = () => apiError('NETWORK_ERROR', '인터넷 연결을 확인해 주세요.', 0);

/**
 * API-TR-04 갚기 요청. key 는 Idempotency-Key 헤더 값. baseList 는 이야기 약속이 아닌 목업 회차(42)를 주는 함수(api/repay.ts 가 넘김).
 * 같은 요청번호에 회차와 금액이 같으면 첫 송금의 번호와 지금 상태, 다르면 IDEMPOTENCY_KEY_REUSED(422). 거절은 저장하지 않는다
 */
export function mockRepay(
  flags: DevFlags,
  installmentId: number,
  body: RepayRequest,
  key: string | undefined,
  baseList: (contractId: number) => InstallmentList | null,
  now = Date.now(),
): RepayAccepted {
  if (!key) throw apiError('VALIDATION_ERROR', '요청번호가 없어요.', 400);
  const scenario = repayMock.scenario;
  // 서버에 닿지 않음: 이 번호의 처음 한 번은 아무것도 하지 않고 연결이 끊긴다
  if (scenario === 'unsent' && !repayMock.dropped.has(key)) {
    repayMock.dropped.add(key);
    throw lostConnection();
  }
  const fingerprint = `${installmentId}|${body.amount}`;
  const seen = repayMock.keys.get(key);
  if (seen) {
    if (seen.fingerprint !== fingerprint) throw apiError('IDEMPOTENCY_KEY_REUSED', '같은 요청번호로 다른 내용을 보냈어요.', 422);
    return { transferId: seen.transferId, status: mockTransfer(flags, seen.transferId, now).status };
  }
  let result: RepayAccepted | ApiError;
  try {
    result = processRepay(flags, installmentId, body, baseList, now);
    repayMock.keys.set(key, { fingerprint, transferId: result.transferId });
  } catch (error) {
    if (!isApiError(error)) throw error;
    result = error;
  }
  // 서버는 받았는데 응답을 잃음: 이 번호의 처음 한 번
  if ((scenario === 'lost' || scenario === 'lost-503') && !repayMock.dropped.has(key)) {
    repayMock.dropped.add(key);
    throw scenario === 'lost' ? lostConnection() : upstreamUnavailable();
  }
  if (isApiError(result)) throw result;
  return result;
}

/** API-TR-05 송금 상태. 「갚기 확인 중」 스위치의 송금(7212)은 스위치가 켜져 있는 동안 확인 중 그대로 */
export function mockTransfer(flags: DevFlags, transferId: number, now = Date.now()): TransferStatus {
  settle(now);
  const transfer = repayMock.transfers.get(transferId);
  if (transfer) return statusAt(transfer, now);
  if (transferId === confirmingRepayment.transferId && flags.repayConfirming) return { ...confirmingRepayment };
  throw apiError('TRANSFER_NOT_FOUND', '송금을 찾을 수 없어요.', 404);
}
