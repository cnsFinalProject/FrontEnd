// 약속(contract) 목업 데이터 · 주인: 진성민
// 시안 v2 기본 이야기: 이하린(빌린 사람, 나) ↔ 박도윤(빌려준 사람)
// 30만원 3회(1/31, 2/28, 3/31 각 10만원). 1회차 완납.
// 2회차를 2-1회차(7만원 2/5), 2-2회차(3만원 2/26)로 나눔(변경 1번 씀, 남은 2번). 2-1회차 완납.
// 오늘 = 2027-02-19
// 번호·시각은 시안 v2 데이터(12.07 v2/data) 값: 차용증 L-20261119-0042 → 새 차용증 L-20261119-0042-2,
// 영수증 R-20270131-0001(1회차, 2027.01.31 14:07:22), R-20270205-0002(2-1회차, 2027.02.05 09:31:40).
// 시각은 UTC ISO(Z)로 적는다(한국 시각 - 9시간). 날짜만 쓰는 dueDate 는 'YYYY-MM-DD'.

import type { ChangeRequest, Contract, Installment } from '@/types';

/** 목업 기준 오늘(한국 날짜) */
export const MOCK_TODAY = '2027-02-19';

/** 「연체」 스위치용 이번 회차 기한: MOCK_TODAY 하루 전 */
export const OVERDUE_DUE_DATE = new Date(Date.parse(`${MOCK_TODAY}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);

const firstPaid: Installment = {
  no: '1',
  amount: 100_000,
  dueDate: '2027-01-31',
  status: 'paid',
  paidAt: '2027-01-31T05:07:22Z',
  receiptNo: 'R-20270131-0001',
};

/** 나누기 전 일정(첫 차용증 L-20261119-0042). 나누자고 한 때 2회차가 이번 회차였다 */
const originalInstallments: Installment[] = [
  firstPaid,
  { no: '2', amount: 100_000, dueDate: '2027-02-28', status: 'due' },
  { no: '3', amount: 100_000, dueDate: '2027-03-31', status: 'upcoming' },
];

const currentInstallments: Installment[] = [
  firstPaid,
  {
    no: '2-1',
    amount: 70_000,
    dueDate: '2027-02-05',
    status: 'paid',
    paidAt: '2027-02-05T00:31:40Z',
    receiptNo: 'R-20270205-0002',
  },
  { no: '2-2', amount: 30_000, dueDate: '2027-02-26', status: 'due' },
  { no: '3', amount: 100_000, dueDate: '2027-03-31', status: 'upcoming' },
];

/** 이미 끝난 첫 번째 변경(2회차 나누기). 이력·새 차용증 화면용 */
export const doneSplitRequest: ChangeRequest = {
  id: 'cr-0042-1',
  kind: 'split',
  from: 'borrower',
  before: originalInstallments,
  // 새 차용증에 서명한 시점: 2-1회차가 이번 회차, 2-2회차는 그다음
  after: [
    firstPaid,
    { no: '2-1', amount: 70_000, dueDate: '2027-02-05', status: 'due' },
    { no: '2-2', amount: 30_000, dueDate: '2027-02-26', status: 'upcoming' },
    { no: '3', amount: 100_000, dueDate: '2027-03-31', status: 'upcoming' },
  ],
  reason: '월급날이 바뀌어서 2회차를 나눠 갚고 싶어요.',
  expiresAt: '2027-02-02T00:00:00Z',
  status: 'done',
};

/** 기본 약속. me 는 빌린 사람(이하린) 쪽 */
export const baseContract: Contract = {
  id: 'c-0042',
  docNo: 'L-20261119-0042-2',
  replacedDocNos: ['L-20261119-0042'],
  status: 'repaying',
  principal: 300_000,
  me: 'borrower',
  peer: { name: '박도윤' },
  installments: currentInstallments,
  change: { used: 1, limit: 3 },
};

/** 같은 약속을 빌려준 사람(박도윤) 쪽에서 본 것 */
export const baseContractAsLender: Contract = {
  ...baseContract,
  id: 'c-0042-lender',
  me: 'lender',
  peer: { name: '이하린' },
};

/** 2-2회차를 2/26 → 3/12 로 미루자는, 보낸 지 얼마 안 된 요청. 거절됨·만료됨 스위치에서 status 만 바꿔 쓴다 */
export const postponeRequest: ChangeRequest = {
  id: 'cr-0042-2',
  kind: 'postpone',
  from: 'borrower',
  before: currentInstallments,
  after: currentInstallments.map((item) => (item.no === '2-2' ? { ...item, dueDate: '2027-03-12' } : item)),
  reason: '이번 달 병원비가 생겨서 2주만 미루고 싶어요.',
  expiresAt: '2027-02-20T01:00:00Z',
  status: 'pending',
};

export const contractFixtures: Contract[] = [baseContract, baseContractAsLender];
