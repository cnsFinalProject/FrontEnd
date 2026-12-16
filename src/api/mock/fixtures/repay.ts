// 상환(trade) 목업 데이터, 주인 탁유진
// 홈 금액 요약(API-TR-01 GET /me/summary)을 약속 목업 회차(InstallmentList)에서 만든다.
// 회차 원본은 약속 목업(fixtures/contract.ts)에 있고, 여기서는 모양만 바꾼다(같은 숫자를 두 곳에 적지 않게).
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import type { ContractStatus, InstallmentList, MeSummary, PartyRole, SummaryContract, SummaryInstallment } from '../../../types/index.ts';

/** 요약에 넣을 약속 하나 */
export type SummarySource = {
  contractId: number;
  myRole: PartyRole;
  status: ContractStatus;
  list: InstallmentList;
};

/** 회차 목록 하나를 요약 한 줄로. 다음 상환 = 아직 안 낸 회차 중 기한이 가장 이른 것 */
export function toSummaryContract({ contractId, myRole, list }: SummarySource): SummaryContract {
  const live = list.installments.filter((item) => item.status !== 'SUPERSEDED');
  const unpaid = live.filter((item) => item.status !== 'PAID').sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const overdueDays = Math.max(0, ...live.filter((item) => item.status === 'OVERDUE').map((item) => item.overdueDays));
  const installments: SummaryInstallment[] = live.map(({ installmentId, label, dueDate, amount, status }) => ({
    installmentId,
    label,
    dueDate,
    amount,
    status: status as SummaryInstallment['status'],
  }));
  return {
    contractId,
    myRole,
    remaining: list.remaining,
    nextDueDate: unpaid[0]?.dueDate ?? null,
    nextAmount: unpaid[0]?.amount ?? null,
    overdue: live.some((item) => item.status === 'OVERDUE'),
    overdueDays,
    installments,
  };
}

/**
 * 요약 응답. 상환 중 약속만 넣고, includeCompleted 면 완납 약속도 넣는다(남은 돈 0).
 * 받을 돈, 갚을 돈 합계는 남은 원금 합계
 */
export function buildSummary(sources: readonly SummarySource[], includeCompleted = false): MeSummary {
  const contracts = sources
    .filter(({ status }) => status === 'REPAYING' || (includeCompleted && status === 'COMPLETED'))
    .map(toSummaryContract);
  const total = (role: PartyRole) => contracts.filter((item) => item.myRole === role).reduce((sum, item) => sum + item.remaining, 0);
  return { toReceive: total('LENDER'), toRepay: total('BORROWER'), contracts };
}
