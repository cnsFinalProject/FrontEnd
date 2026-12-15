// 약속(contract) 목업 데이터 · 주인: 진성민
// 모양: API 명세 초안 v0.6.15 ContractDetail(API-CTR-02), InstallmentList(API-TR-03), ChangeRequest.
// 시안 v2 기본 이야기: 이하린(빌린 사람) ↔ 박도윤(빌려준 사람)
// 30만원 3회(1/31, 2/28, 3/31 각 10만원). 1회차 완납.
// 2회차를 2-1회차(7만원 2/5), 2-2회차(3만원 2/26)로 나눔(변경 1번 씀, 남은 2번). 2-1회차 완납.
// 오늘 = 2027-02-19
// 번호와 시각은 시안 v2 데이터(12.07 v2/data) 값: 차용증 L-20261119-0042 → 새 차용증 L-20261119-0042-2,
// 영수증 R-20270131-0001(1회차, 2027.01.31 14:07:22), R-20270205-0002(2-1회차, 2027.02.05 09:31:40).
// 시각은 UTC ISO(Z)로 적는다(한국 시각 - 9시간). 날짜만 쓰는 dueDate 는 'YYYY-MM-DD'.
// 목업에는 로그인한 사람이 없어서, 같은 약속을 두 번호로 둔다: 42 = 이하린 쪽, 1042 = 박도윤 쪽.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import type { ChangeLimits, ChangeRequest, ContractDetail, Installment, InstallmentList, Peer, ScheduleItem } from '../../../types/index.ts';

/** 목업 기준 오늘(한국 날짜) */
export const MOCK_TODAY = '2027-02-19';

/** 「연체」 스위치용 이번 회차 기한: MOCK_TODAY 하루 전 */
export const OVERDUE_DUE_DATE = new Date(Date.parse(`${MOCK_TODAY}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);

/** 이하린 쪽에서 본 약속 번호 */
export const BORROWER_CONTRACT_ID = 42;
/** 같은 약속을 박도윤 쪽에서 본 번호 */
export const LENDER_CONTRACT_ID = 1042;

export const doyunAsPeer: Peer = {
  name: '박도윤',
  loginId: 'doyun_park',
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
    dueDate: '2027-02-05',
    amount: 70_000,
    status: 'PAID',
    overdueDays: 0,
    paidAt: '2027-02-05T00:31:40Z',
    payable: false,
    receiptDocumentId: 9002,
  },
  {
    installmentId: 4205,
    label: '2-2',
    dueDate: '2027-02-26',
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
    { label: '2-1', dueDate: '2027-02-05', amount: 70_000 },
    { label: '2-2', dueDate: '2027-02-26', amount: 30_000 },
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

/** 2-2회차를 2/26 → 3/12 로 미루자는, 보낸 지 얼마 안 된 요청. 「변경 요청 답 기다림」 스위치에서 pendingChange 로 쓴다 */
export const postponeRequest: ChangeRequest = {
  changeId: 2,
  changeGroupId: 2,
  requestNo: 1,
  type: 'POSTPONE',
  requesterRole: 'BORROWER',
  before: unfinishedNow,
  after: unfinishedNow.map((item) => (item.label === '2-2' ? { ...item, dueDate: '2027-03-12' } : item)),
  message: '이번 달 병원비가 생겨서 2주만 미루고 싶어요.',
  status: 'PENDING',
  expiresAt: '2027-02-20T01:00:00Z',
  rejectReasonCode: null,
  rejectMessage: null,
  source: 'MANUAL',
  createdAt: '2027-02-19T01:00:00Z',
  answeredAt: null,
  appliedAt: null,
  batchId: null,
};

/** 「거절됨」 스위치(7c): 위 미루기 요청을 박도윤이 날짜가 안 맞는다며 거절. API-CTR-33 변경 이력에서 돌려줄 값 */
export const rejectedRequest: ChangeRequest = {
  ...postponeRequest,
  status: 'REJECTED',
  rejectReasonCode: 'DATE',
  rejectMessage: '3월 초는 저도 빠듯해요. 2월 말까지는 어려울까요?',
  answeredAt: '2027-02-19T03:00:00Z',
};

/** 「만료됨」 스위치: 위 미루기 요청이 24시간 답 없이 지남. API-CTR-33 변경 이력에서 돌려줄 값 */
export const expiredRequest: ChangeRequest = {
  ...postponeRequest,
  createdAt: '2027-02-18T00:00:00Z',
  expiresAt: '2027-02-19T00:00:00Z',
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

export const contractFixtures: ContractDetail[] = [baseContract, baseContractAsLender];
