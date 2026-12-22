// 약속(contract) 목업 데이터 · 주인: 진성민
// 모양: API 명세 초안 v0.6.15 ContractDetail(API-CTR-02), InstallmentList(API-TR-03), ChangeRequest.
// 시안 v2 기본 이야기: 이하린(빌린 사람) ↔ 박도윤(빌려준 사람)
// 30만원 3회(1/31, 2/28, 3/31 각 10만원). 1회차 완납.
// 2회차를 2-1회차(7만원 2/28), 2-2회차(3만원 3/5)로 나눔(변경 1번 씀, 남은 2번). 2-1회차 완납.
// 오늘 = 2027-03-01 (2-2회차 3/5 전, D-4)
// 날짜와 번호는 피그마 1208 새 판(F5a 12.18, F5c 12.19, F6f 12.20, 4.5.1 에서 맞춤): 차용증 L-20261119-0042 → 새 차용증 L-20261119-0042-2,
// 영수증 R-20270131-0001(1회차, 2027.01.31 14:07:22), R-20270228-0002(2-1회차, 2027.02.28 20:05:40).
// 시각은 UTC ISO(Z)로 적는다(한국 시각 - 9시간). 날짜만 쓰는 dueDate 는 'YYYY-MM-DD'.
// 목업에는 로그인한 사람이 없어서, 같은 약속을 두 번호로 둔다: 42 = 이하린 쪽, 1042 = 박도윤 쪽.
// 홈(F1f) 목록은 로그인한 박도윤 쪽 약속만 보여서 42 는 빼고, 피그마 홈의 최민재, 정유나, 김서준(1043~1045)을 더했다(아래 「홈 이야기」).
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import type { ChangeLimits, ChangeRequest, ContractDetail, Installment, InstallmentList, Offer, Peer, ScheduleItem, TransferStatus } from '../../../types/index.ts';

/** 목업 기준 오늘(한국 날짜) */
export const MOCK_TODAY = '2027-03-01';

/** 「연체」 스위치용 이번 회차 기한: MOCK_TODAY 하루 전 */
export const OVERDUE_DUE_DATE = new Date(Date.parse(`${MOCK_TODAY}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);

/** 이하린 쪽에서 본 약속 번호 */
export const BORROWER_CONTRACT_ID = 42;
/** 같은 약속을 박도윤 쪽에서 본 번호 */
export const LENDER_CONTRACT_ID = 1042;

/**
 * 상대로 보이는 박도윤. 화면에 보이는 아이디는 피그마대로 doyun99(12.20 F6a s2 「박도윤 (doyun99)」).
 * 목업 로그인 키(people.ts DOYUN.loginId 'doyun_park')와는 따로다: 로그인, PIN, 내 정보 목업은 그 키를 쓴다
 */
export const doyunAsPeer: Peer = {
  name: '박도윤',
  loginId: 'doyun99',
  birthDateMasked: '1990.05.**',
  birthDate: null,
  phoneMasked: '010-****-1234',
};

export const harinAsPeer: Peer = {
  name: '이하린',
  loginId: 'harin_lee',
  birthDateMasked: '1999.03.**',
  birthDate: null,
  phoneMasked: '010-****-7730',
};

const PRINCIPAL = 300_000;

/** 지금 일정(대체된 회차 빼고). 2회차(4202)는 나누기로 대체돼 SUPERSEDED 라 기본 조회에 없다 */
export const currentInstallments: Installment[] = [
  {
    installmentId: 4201,
    label: '1',
    dueDate: '2027-01-31',
    amount: 100_000,
    status: 'PAID',
    overdueDays: 0,
    paidAt: '2027-01-31T05:07:22Z',
    payable: false,
    receiptDocumentId: 9001,
  },
  {
    installmentId: 4204,
    label: '2-1',
    dueDate: '2027-02-28',
    amount: 70_000,
    status: 'PAID',
    overdueDays: 0,
    paidAt: '2027-02-28T11:05:40Z',
    payable: false,
    receiptDocumentId: 9002,
  },
  {
    installmentId: 4205,
    label: '2-2',
    dueDate: '2027-03-05',
    amount: 30_000,
    status: 'SCHEDULED',
    overdueDays: 0,
    paidAt: null,
    payable: false,
    receiptDocumentId: null,
  },
  {
    installmentId: 4203,
    label: '3',
    dueDate: '2027-03-31',
    amount: 100_000,
    status: 'SCHEDULED',
    overdueDays: 0,
    paidAt: null,
    payable: false,
    receiptDocumentId: null,
  },
];

const paidTotal = currentInstallments.filter((item) => item.status === 'PAID').reduce((sum, item) => sum + item.amount, 0);

export const baseInstallmentList: InstallmentList = {
  principal: PRINCIPAL,
  paid: paidTotal,
  remaining: PRINCIPAL - paidTotal,
  installments: currentInstallments,
  pendingRepayment: null,
  disbursedAt: '2026-11-19T10:05:00Z',
};

const toItem = ({ label, dueDate, amount }: ScheduleItem): ScheduleItem => ({ label, dueDate, amount });

/** 지금 안 끝난 회차(변경 요청의 before) */
const unfinishedNow: ScheduleItem[] = currentInstallments.filter((item) => item.status !== 'PAID').map(toItem);

/** 이미 끝난 첫 번째 변경(2회차 나누기). 변경 이력, 새 차용증 화면용 */
export const doneSplitRequest: ChangeRequest = {
  changeId: 1,
  changeGroupId: 1,
  requestNo: 1,
  type: 'SPLIT',
  requesterRole: 'BORROWER',
  // 요청 때 안 끝난 회차 전부(API-CTR-29 newSchedule 규칙)
  before: [
    { label: '2', dueDate: '2027-02-28', amount: 100_000 },
    { label: '3', dueDate: '2027-03-31', amount: 100_000 },
  ],
  after: [
    { label: '2-1', dueDate: '2027-02-28', amount: 70_000 },
    { label: '2-2', dueDate: '2027-03-05', amount: 30_000 },
    { label: '3', dueDate: '2027-03-31', amount: 100_000 },
  ],
  message: '월급날이 바뀌어서 2회차를 나눠 갚고 싶어요.',
  status: 'APPLIED',
  expiresAt: '2027-02-02T00:00:00Z',
  rejectReasonCode: null,
  rejectMessage: null,
  source: 'MANUAL',
  createdAt: '2027-02-01T00:00:00Z',
  answeredAt: '2027-02-01T03:00:00Z',
  appliedAt: '2027-02-01T04:00:00Z',
  batchId: null,
};

/** 2-2회차를 3/5 → 3/12 로 미루자는, 보낸 지 얼마 안 된 요청. 「변경 요청 답 기다림」 스위치에서 pendingChange 로 쓴다 */
export const postponeRequest: ChangeRequest = {
  changeId: 2,
  changeGroupId: 2,
  requestNo: 1,
  type: 'POSTPONE',
  requesterRole: 'BORROWER',
  before: unfinishedNow,
  after: unfinishedNow.map((item) => (item.label === '2-2' ? { ...item, dueDate: '2027-03-12' } : item)),
  message: '이번 달 병원비가 생겨서 1주만 미루고 싶어요.',
  status: 'PENDING',
  expiresAt: '2027-03-02T01:00:00Z',
  rejectReasonCode: null,
  rejectMessage: null,
  source: 'MANUAL',
  createdAt: '2027-03-01T01:00:00Z',
  answeredAt: null,
  appliedAt: null,
  batchId: null,
};

/**
 * 기본 이야기 2-2회차 모습(devState 스위치): 어제가 기한(연체) > 오늘이 기한(오늘 갚는 날, 갚기 확인 중) > 3/5 예정.
 * 회차 목록(API-TR-03 목업)과 변경 요청의 「바꾸기 전」이 이 값 하나로 같은 날짜를 쓴다
 */
export type StoryDue = 'overdue' | 'today' | 'none';

/** 그 모습의 2-2회차 기한(예정이면 피그마 3/5 그대로라 따로 없음) */
export function storyDueDate(due: Exclude<StoryDue, 'none'>): string {
  return due === 'overdue' ? OVERDUE_DUE_DATE : MOCK_TODAY;
}

/** 「변경 요청 답 기다림」 요청(postponeRequest)의 바꾸기 전 2-2회차 기한을 회차 목록과 같게 맞춘다 */
export function postponeRequestFor(due: StoryDue): ChangeRequest {
  if (due === 'none') return postponeRequest;
  const dueDate = storyDueDate(due);
  return { ...postponeRequest, before: postponeRequest.before.map((item) => (item.label === '2-2' ? { ...item, dueDate } : item)) };
}

/** 「거절됨」 스위치(7c): 위 미루기 요청을 박도윤이 날짜가 안 맞는다며 거절. API-CTR-33 변경 이력에서 돌려줄 값 */
export const rejectedRequest: ChangeRequest = {
  ...postponeRequest,
  status: 'REJECTED',
  rejectReasonCode: 'DATE',
  rejectMessage: '3월 중순은 저도 빠듯해요. 3월 8일까지는 어려울까요?',
  answeredAt: '2027-03-01T03:00:00Z',
};

/** 「만료됨」 스위치: 위 미루기 요청이 24시간 답 없이 지남. API-CTR-33 변경 이력에서 돌려줄 값 */
export const expiredRequest: ChangeRequest = {
  ...postponeRequest,
  createdAt: '2027-02-28T00:00:00Z',
  expiresAt: '2027-03-01T00:00:00Z',
  status: 'EXPIRED',
};

const baseLimits: ChangeLimits = {
  changesUsed: 1,
  changesMax: 3,
  requestsInCurrent: 0,
  requestsMax: 3,
  splitsUsed: 1,
  splitsMax: 3,
};

/** 기본 약속. 이하린(빌린 사람) 쪽. 다음 회차(2-2) 상환일 전이라 할 일은 WAIT_REPAYMENT */
export const baseContract: ContractDetail = {
  contractId: BORROWER_CONTRACT_ID,
  contractNo: 'L-20261119-0042-2',
  method: 'QR',
  status: 'REPAYING',
  endReason: null,
  myRole: 'BORROWER',
  myAction: 'WAIT_REPAYMENT',
  version: 12,
  peer: doyunAsPeer,
  turnRole: null,
  turnExpiresAt: null,
  latestOffer: null,
  counterRemaining: null,
  checks: null,
  firstWithPeer: false,
  mySafetyCheck: 'PASS',
  // 나누기 새 차용증(2판). 수락한 박도윤이 먼저 서명
  document: {
    version: 2,
    signatures: [
      { role: 'LENDER', signedAt: '2027-02-01T03:10:00Z' },
      { role: 'BORROWER', signedAt: '2027-02-01T04:00:00Z' },
    ],
    signOrder: ['LENDER', 'BORROWER'],
  },
  concludedAt: '2026-11-19T09:40:00Z',
  disburseDueAt: '2026-11-20T09:40:00Z',
  joinedAt: '2026-11-19T09:20:00Z',
  // 연결 단계가 끝나 만료 시각은 null, 두 사람 확인이 끝난 시각(API v0.6.30)
  expiresAt: null,
  connectedAt: '2026-11-19T09:22:00Z',
  endedAt: null,
  endedByRole: null,
  closedAt: null,
  offersPurgeAt: null,
  pendingCancel: null,
  pendingChange: null,
  changeLimits: baseLimits,
};

/** 같은 약속을 박도윤(빌려준 사람) 쪽에서 본 것 */
export const baseContractAsLender: ContractDetail = {
  ...baseContract,
  contractId: LENDER_CONTRACT_ID,
  myRole: 'LENDER',
  myAction: 'WAIT_REPAYMENT',
  peer: harinAsPeer,
};

// ─── 홈 이야기 (F1f, 12.16 탁유진) ─────────────────────
// 피그마 F1f(1649:209) 홈 카드 4장 중 이하린(1042)을 뺀 3장. 박도윤 쪽에서 본 약속이다.
// 날짜는 피그마(11, 12월)를 목업 오늘(2027-03-01)에 맞춰 옮겼다(4.5.1 에서 오늘을 2/19 → 3/1 로 바꾸며 10일씩 뒤로). 금액과 상태는 피그마 그대로.
//   최민재 1043 = 받을 약속, 2회차 12일 연체, 9만 원 남음 (4회 x 3만 원)
//   정유나 1044 = 갚을 약속, 3/18 한 번에 5만 원 (D-17)
//   김서준 1045 = 받을 약속, 서명 대기, 20만 원 빌려줄 돈
// devState 스위치(연체, 변경 요청 등)는 위 기본 약속(42, 1042)에만 걸린다.

/** 최민재와의 약속(박도윤이 빌려줌, 2회차 연체) */
export const MINJAE_CONTRACT_ID = 1043;
/** 정유나와의 약속(박도윤이 빌림) */
export const YUNA_CONTRACT_ID = 1044;
/** 김서준과의 약속(박도윤이 빌려줌, 서명 대기) */
export const SEOJUN_CONTRACT_ID = 1045;

const freshLimits: ChangeLimits = {
  changesUsed: 0,
  changesMax: 3,
  requestsInCurrent: 0,
  requestsMax: 3,
  splitsUsed: 0,
  splitsMax: 3,
};

const bothSigned = (signedAt: string): ContractDetail['document'] => ({
  version: 1,
  signatures: [
    { role: 'LENDER', signedAt },
    { role: 'BORROWER', signedAt },
  ],
  signOrder: ['LENDER', 'BORROWER'],
});

/** 최민재 쪽 회차. 1회차 냄, 2회차 2/17 기한 지나 12일 연체, 3회차가 다음 차례 */
const minjaeInstallments: Installment[] = [
  { installmentId: 4301, label: '1', dueDate: '2027-01-17', amount: 30_000, status: 'PAID', overdueDays: 0, paidAt: '2027-01-17T02:10:00Z', payable: false, receiptDocumentId: 9101 },
  { installmentId: 4302, label: '2', dueDate: '2027-02-17', amount: 30_000, status: 'OVERDUE', overdueDays: 12, paidAt: null, payable: false, receiptDocumentId: null },
  { installmentId: 4303, label: '3', dueDate: '2027-03-17', amount: 30_000, status: 'SCHEDULED', overdueDays: 0, paidAt: null, payable: false, receiptDocumentId: null },
  { installmentId: 4304, label: '4', dueDate: '2027-04-17', amount: 30_000, status: 'SCHEDULED', overdueDays: 0, paidAt: null, payable: false, receiptDocumentId: null },
];

/** 정유나 쪽 회차. 한 번에 갚는 약속, 상환일 전 */
const yunaInstallments: Installment[] = [
  { installmentId: 4401, label: '1', dueDate: '2027-03-18', amount: 50_000, status: 'SCHEDULED', overdueDays: 0, paidAt: null, payable: false, receiptDocumentId: null },
];

const listOf = (installments: Installment[], disbursedAt: string): InstallmentList => {
  const principal = installments.reduce((sum, item) => sum + item.amount, 0);
  const paid = installments.filter((item) => item.status === 'PAID').reduce((sum, item) => sum + item.amount, 0);
  return { principal, paid, remaining: principal - paid, installments, pendingRepayment: null, disbursedAt };
};

const repayingBase: ContractDetail = {
  ...baseContractAsLender,
  method: 'INVITE',
  version: 6,
  document: bothSigned('2026-12-07T05:00:00Z'),
  concludedAt: '2026-12-07T05:00:00Z',
  disburseDueAt: '2026-12-08T05:00:00Z',
  joinedAt: '2026-12-07T04:40:00Z',
  // 초대는 수락 시각이라 joinedAt 과 같다(API v0.6.30)
  connectedAt: '2026-12-07T04:40:00Z',
  changeLimits: freshLimits,
};

export const minjaeContract: ContractDetail = {
  ...repayingBase,
  contractId: MINJAE_CONTRACT_ID,
  contractNo: 'L-20261207-0043',
  myRole: 'LENDER',
  myAction: 'WAIT_REPAYMENT',
  peer: { name: '최민재', loginId: 'minjae_choi', birthDateMasked: '1995.08.**', birthDate: null, phoneMasked: '010-****-2048' },
};

export const yunaContract: ContractDetail = {
  ...repayingBase,
  contractId: YUNA_CONTRACT_ID,
  contractNo: 'L-20270220-0044',
  myRole: 'BORROWER',
  myAction: 'WAIT_REPAYMENT',
  peer: { name: '정유나', loginId: 'yuna_jung', birthDateMasked: '1997.11.**', birthDate: null, phoneMasked: '010-****-3391' },
  document: bothSigned('2027-02-20T03:00:00Z'),
  concludedAt: '2027-02-20T03:00:00Z',
  disburseDueAt: '2027-02-21T03:00:00Z',
  joinedAt: '2027-02-20T02:30:00Z',
  connectedAt: '2027-02-20T02:30:00Z',
};

/** 김서준이 받아들인 마지막 제안. 20만 원, 2회 */
const seojunOffer: Offer = {
  offerId: 4501,
  round: 2,
  proposerRole: 'BORROWER',
  terms: {
    amount: 200_000,
    dueDate: '2027-04-30',
    installments: [
      { seq: 1, dueDate: '2027-03-31', amount: 100_000 },
      { seq: 2, dueDate: '2027-04-30', amount: 100_000 },
    ],
  },
  changedFields: [],
  status: 'ACCEPTED',
  createdAt: '2027-02-28T05:00:00Z',
  respondedAt: '2027-02-28T06:00:00Z',
};

export const seojunContract: ContractDetail = {
  ...baseContractAsLender,
  contractId: SEOJUN_CONTRACT_ID,
  contractNo: 'L-20270228-0045',
  method: 'INVITE',
  status: 'SIGNING',
  myRole: 'LENDER',
  // 박도윤은 서명했고 김서준 서명을 기다린다
  myAction: 'WAIT_PEER_SIGN',
  version: 9,
  peer: { name: '김서준', loginId: 'seojun_kim', birthDateMasked: '1993.02.**', birthDate: null, phoneMasked: '010-****-5521' },
  latestOffer: seojunOffer,
  checks: { bothIdentityVerified: true, bothPrimaryAccount: true, documentMatchesOffer: true },
  firstWithPeer: true,
  mySafetyCheck: 'PASS',
  document: { version: 1, signatures: [{ role: 'LENDER', signedAt: '2027-02-28T07:00:00Z' }], signOrder: ['LENDER', 'BORROWER'] },
  concludedAt: null,
  disburseDueAt: null,
  joinedAt: '2027-02-28T04:00:00Z',
  connectedAt: '2027-02-28T04:00:00Z',
  changeLimits: null,
};

/** 홈 목록 순서는 피그마 F1f 카드 순서(최민재, 정유나, 이하린, 김서준). 실제 순서는 서버가 정한다 */
export const contractFixtures: ContractDetail[] = [baseContract, minjaeContract, yunaContract, baseContractAsLender, seojunContract];

/** 기본 약속(42, 1042) 말고 회차가 있는 약속. devState 스위치가 걸리지 않는다 */
export const homeInstallmentLists: Readonly<Record<number, InstallmentList>> = {
  [MINJAE_CONTRACT_ID]: listOf(minjaeInstallments, '2026-12-07T06:00:00Z'),
  [YUNA_CONTRACT_ID]: listOf(yunaInstallments, '2027-02-20T04:00:00Z'),
};

/**
 * 갚기 확인 중(devState repayConfirming): 오늘 낸 2-2회차 3만원을 은행이 확인하는 중. 결과를 모르므로 다시 보내지 않고 기다린다
 * (명세 TransferStatus, nextAction WAIT). 받는 사람도 같은 송금을 본다
 */
export const confirmingRepayment: TransferStatus = {
  transferId: 7212,
  transferNo: 'T-20270301-0212',
  kind: 'REPAY',
  contractId: BORROWER_CONTRACT_ID,
  installmentId: 4205,
  amount: 30_000,
  status: 'CONFIRMING',
  failureCode: null,
  failureMessage: null,
  nextAction: 'WAIT',
  requestedAt: `${MOCK_TODAY}T05:00:00Z`,
  withdrawnAt: `${MOCK_TODAY}T05:00:02Z`,
  depositedAt: null,
};

/** devState 스위치가 걸리는 기본 이야기 약속인지 */
export function isStoryContract(contractId: number): boolean {
  return contractId === BORROWER_CONTRACT_ID || contractId === LENDER_CONTRACT_ID;
}
