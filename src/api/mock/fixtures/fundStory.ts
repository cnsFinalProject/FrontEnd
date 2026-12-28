// 대여 송금(F4f, F4i, F4j) 목업의 시작 번호와 은행 흉내, 주인 진성민(4.4.5, 4.4.7). 약속 상태는 협상 목업 저장소(negotiate.ts)가 들고 있고,
// 이 파일은 처음 모습(fundSeed)과 시간이 지나 바뀌는 것(advanceFund)만 만든다. 요청 처리는 fund.ts.
// 시각은 실제 시계로 잰다. 상태를 읽는 순간 송금 결과와 24시간 자동 취소(F-CTR-23)를 반영한다.
// 이 파일은 node --test 로도 읽고 negotiate.ts 가 불러오므로 '@/' 별칭을 쓰지 않고 negotiate.ts 를 불러오지 않는다.

import type { CancelRequest, ContractDetail, InstallmentList, Offer, PartyRole, TransferRecord, TransferStatus } from '../../../types/index.ts';
import { ALL_CHECKED } from './signSeeds.ts';

/** 박도윤 → 이하린 30만 원. 주소 /contract/4021/fund 처럼 연다. 4021~ 은 보내는 박도윤(F4f), 4041~ 은 받는 이하린(F4i, F4j) 쪽. 4021 은 끝까지 잘 되는 송금 */
export const FUND_SEED_IDS = {
  /** s1 → s4 */
  ready: 4021,
  /** s1b 내가 취소를 요청함 */
  cancelAsked: 4022,
  /** a7 하린이 취소를 요청함 */
  cancelReceived: 4023,
  /** 앞서 보낸 송금이 처리 중(반환 보류도 이 모습). 결과가 오지 않는다. DEV 패널로 도착, 반환을 고른다 */
  sending: 4024,
  /** 기한 40초 전. 보는 도중 자동 취소 */
  expiring: 4025,
  /** 이미 자동 취소됨 → 끝난 약속 */
  cancelled: 4026,
  /** a11: 은행 답이 12초 걸림 → s4 */
  slow: 4027,
  /** a6: 하린 은행이 입금을 거절해 돌려받음 */
  returned: 4028,
  /** a13 */
  sameAccount: 4029,
  /** 받는 계좌가 정지됨(피그마에 없는 실패) */
  suspended: 4030,
  /** 접수됐는데 응답만 못 받음 → s4 */
  replyLost: 4031,
  /** 요청도, 다시 보낸 것도 서버에 닿지 않음. 승인 토큰이 끝난 뒤(3분 20초) 못 보냄 안내 */
  requestLost: 4032,
  /** 첫 요청만 닿지 않음. 같은 번호로 다시 보내 s4 */
  resendArrives: 4033,
  /** 접수됐는데 Gateway 가 503 으로 답함 → 확인 중 → s4 */
  gatewayLost: 4034,
  /** F4i s1. DEV 패널 「보내기」를 누르면 보내는 중 → F4j */
  waiting: 4041,
  /** F4i s2 하린이 취소를 요청함 */
  waitAsked: 4042,
  /** F4i a3 도윤이 취소를 요청함 */
  waitReceived: 4043,
  /** F4i 보내는 중. 결과가 오지 않는다. DEV 패널로 도착, 반환을 고른다 */
  waitSending: 4044,
  /** F4i 기한 40초 전. 보는 도중 자동 취소(a9) */
  waitExpiring: 4045,
  /** 이미 도착함 → 약속 상세 F5c */
  waitArrived: 4046,
} as const;

/** 시작 번호에서 나는 누구인지 */
export const fundSeedRole = (contractId: number): PartyRole => (contractId >= FUND_SEED_IDS.waiting ? 'BORROWER' : 'LENDER');

const HOUR = 60 * 60_000;
const DAY = 24 * HOUR;

/** 취소 요청 */
export function openCancel(requestId: number, requesterRole: CancelRequest['requesterRole'], at: number): CancelRequest {
  return { requestId, requesterRole, status: 'REQUESTED', createdAt: new Date(at).toISOString(), answeredAt: null };
}

/** 송금 하나. settleAt 에 result 로 끝난다. settleAt null 이면 끝나지 않는다 */
type MockTransfer = {
  requestNo: string;
  contractId: number;
  amount: number;
  requestedAt: number;
  /** 이때까지는 결과 조회가 TRANSFER_NOT_FOUND(만들어지기 전) */
  visibleAt: number;
  settleAt: number | null;
  /** null = 도착, 아니면 실패 이유 */
  failure: { code: string; message: string } | null;
};

let transfers = new Map<string, MockTransfer>();
let nextNo = 193;

export function resetFundStory(): void {
  transfers = new Map();
  nextNo = 193;
}

const RETURNED = { code: 'DEPOSIT_REJECTED_RETURNED', message: '받는 계좌에 들어가지 않아 내 주계좌로 돌려드렸어요.' };

const FAILURES: Partial<Record<number, NonNullable<MockTransfer['failure']>>> = {
  [FUND_SEED_IDS.returned]: RETURNED,
  [FUND_SEED_IDS.sameAccount]: { code: 'SAME_ACCOUNT', message: '보내는 계좌와 받는 계좌가 같아요.' },
  [FUND_SEED_IDS.suspended]: { code: 'ACCOUNT_SUSPENDED', message: '받는 계좌가 정지돼 보내지 못했어요. 빠져나간 돈은 없어요.' },
};

/** 접수(202). 결과가 오는 때와 이유는 시작 번호로 고른다 */
export function startTransfer(contractId: number, amount: number, now: number): string {
  const requestNo = `T-20261119-${String(nextNo).padStart(4, '0')}`;
  nextNo += 1;
  transfers.set(requestNo, {
    requestNo,
    contractId,
    amount,
    requestedAt: now,
    visibleAt: now + 700,
    settleAt: contractId === FUND_SEED_IDS.sending || contractId === FUND_SEED_IDS.waitSending ? null : now + (contractId === FUND_SEED_IDS.slow ? 12_000 : 1_500),
    failure: FAILURES[contractId] ?? null,
  });
  return requestNo;
}

const lastTransfer = (contractId: number) => [...transfers.values()].filter((item) => item.contractId === contractId).at(-1);

/** DEV 패널: 처리 중인 송금을 지금 끝낸다. 처리 중인 것이 없으면 false */
export function settleTransferNow(contractId: number, arrived: boolean, now: number): boolean {
  const transfer = lastTransfer(contractId);
  if (!transfer || (transfer.settleAt !== null && transfer.settleAt <= now)) return false;
  transfer.settleAt = now;
  transfer.visibleAt = Math.min(transfer.visibleAt, now);
  transfer.failure = arrived ? null : RETURNED;
  return true;
}

/** API-TR-13 응답. 없는 번호이거나 아직 만들어지기 전이면 null */
export function transferStatusOf(requestNo: string, now: number): TransferStatus | null {
  const item = transfers.get(requestNo);
  if (!item || now < item.visibleAt) return null;
  const at = (ms: number) => new Date(ms).toISOString();
  const ended = item.settleAt !== null && now >= item.settleAt;
  const failed = ended && item.failure !== null;
  return {
    transferId: 9_000 + Number(requestNo.slice(-4)),
    transferNo: requestNo,
    kind: 'DISBURSE',
    contractId: item.contractId,
    installmentId: null,
    amount: item.amount,
    status: failed ? 'FAILED' : ended ? 'COMPLETED' : 'CONFIRMING',
    failureCode: failed ? item.failure!.code : null,
    failureMessage: failed ? item.failure!.message : null,
    nextAction: failed ? 'RETRY' : ended ? 'NONE' : 'WAIT',
    requestedAt: at(item.requestedAt),
    withdrawnAt: failed ? null : at(item.requestedAt),
    depositedAt: ended && !failed ? at(item.settleAt as number) : null,
  };
}

/** API-TR-06 에 나올 이 약속의 송금 모두(계좌 이름표는 transferLog.ts 가 붙인다). 돌려받은 송금은 나간 시각이 있다 */
export function transferRecordsOf(contractId: number, now: number): Omit<TransferRecord, 'fromLabel' | 'toLabel'>[] {
  return [...transfers.values()].flatMap((item) => {
    const status = item.contractId === contractId ? transferStatusOf(item.requestNo, now) : null;
    if (!status) return [];
    const returned = status.failureCode === RETURNED.code;
    return {
      transferId: status.transferId,
      transferNo: status.transferNo,
      kind: status.kind,
      amount: status.amount,
      status: status.status,
      requestedAt: status.requestedAt,
      withdrawnAt: returned ? status.requestedAt : (status.withdrawnAt ?? null),
      depositedAt: status.depositedAt ?? null,
      returned,
    };
  });
}

/** 취소된 상세로. 열린 취소 요청은 닫힌다 */
export function cancelledDetail(detail: ContractDetail, endReason: 'CANCEL_AGREED' | 'UNSENT_24H', at: string): ContractDetail {
  return { ...detail, status: 'CANCELLED', endReason, myAction: 'NONE', pendingCancel: null, endedAt: at, closedAt: at };
}

/** 지금 시각의 상태: 송금이 끝났으면 도착이나 되돌아옴, 보내지 않은 채 기한이 지났으면 자동 취소. 처리 중에는 기한이 지나도 취소하지 않는다 */
export function advanceFund(detail: ContractDetail, now: number): ContractDetail {
  let next = detail;
  const transfer = detail.status === 'DISBURSING' ? lastTransfer(detail.contractId) : undefined;
  if (transfer && transfer.settleAt !== null && now >= transfer.settleAt) {
    const lender = detail.myRole === 'LENDER';
    if (!transfer.failure) return { ...detail, status: 'REPAYING', myAction: 'WAIT_REPAYMENT' };
    next = { ...detail, status: 'CONCLUDED', myAction: lender ? 'SEND_MONEY' : 'WAIT_MONEY' };
  }
  const due = next.status === 'CONCLUDED' && next.disburseDueAt ? Date.parse(next.disburseDueAt) : NaN;
  return now >= due ? cancelledDetail(next, 'UNSENT_24H', next.disburseDueAt as string) : next;
}

/** 도착한 약속의 회차(API-TR-03). 도착 전이면 null */
export function fundedInstallments(detail: ContractDetail | null, now: number): InstallmentList | null {
  const terms = detail?.latestOffer?.terms;
  if (!detail || !terms || detail.status !== 'REPAYING') return null;
  const transfer = lastTransfer(detail.contractId);
  return {
    principal: terms.amount,
    paid: 0,
    remaining: terms.amount,
    installments: terms.installments.map((item) => ({
      installmentId: detail.contractId * 100 + item.seq,
      label: String(item.seq),
      dueDate: item.dueDate,
      amount: item.amount,
      status: 'SCHEDULED',
      overdueDays: 0,
      paidAt: null,
      payable: false,
      receiptDocumentId: null,
    })),
    pendingRepayment: null,
    disbursedAt: new Date(transfer?.settleAt ?? now).toISOString(),
  };
}

/** base = 내 역할(fundSeedRole) 쪽 빈 상세, offers = 오간 제안 3개(마지막에 합의). 송금 번호가 아니면 null */
export function fundSeed(contractId: number, base: ContractDetail, offers: Offer[], now: number): { detail: ContractDetail; offers: Offer[] } | null {
  const ids = FUND_SEED_IDS;
  if (!Object.values<number>(ids).includes(contractId)) return null;
  const at = (ms: number) => new Date(ms).toISOString();
  // 남은 시간 「23시간 55분」(피그마 s1). 기한이 다른 번호만 앞당긴다
  const left = contractId === ids.expiring || contractId === ids.waitExpiring ? 40_000 : contractId === ids.cancelled ? -HOUR : DAY - 4 * 60_000;
  const due = now + left;
  const concluded = due - DAY;
  const peerRole: PartyRole = base.myRole === 'LENDER' ? 'BORROWER' : 'LENDER';
  const last = offers.length - 1;
  const settled = offers.map((offer, i): Offer => ({ ...offer, status: i === last ? 'ACCEPTED' : 'COUNTERED', respondedAt: offers[i + 1]?.createdAt ?? at(concluded) }));
  const detail: ContractDetail = {
    ...base,
    status: 'CONCLUDED',
    contractNo: 'L-20261119-0042',
    myAction: base.myRole === 'LENDER' ? 'SEND_MONEY' : 'WAIT_MONEY',
    version: 9,
    turnRole: null,
    turnExpiresAt: null,
    latestOffer: settled[last],
    counterRemaining: 3,
    firstWithPeer: true,
    mySafetyCheck: 'PASS',
    checks: ALL_CHECKED,
    document: { version: 1, signatures: [{ role: 'LENDER', signedAt: at(concluded - 60_000) }, { role: 'BORROWER', signedAt: at(concluded) }] },
    concludedAt: at(concluded),
    disburseDueAt: at(due),
  };
  if (contractId === ids.cancelAsked || contractId === ids.waitAsked) return { offers: settled, detail: { ...detail, pendingCancel: openCancel(1, base.myRole, now - 60_000) } };
  if (contractId === ids.cancelReceived || contractId === ids.waitReceived) return { offers: settled, detail: { ...detail, myAction: 'RESPOND_CANCEL', pendingCancel: openCancel(2, peerRole, now - 60_000) } };
  if (contractId === ids.waitArrived) {
    startTransfer(contractId, settled[last].terms.amount, now - 30_000);
    return { offers: settled, detail: { ...detail, status: 'REPAYING', myAction: 'WAIT_REPAYMENT' } };
  }
  if (contractId === ids.sending || contractId === ids.waitSending) {
    startTransfer(contractId, settled[last].terms.amount, now - 30_000);
    return { offers: settled, detail: { ...detail, status: 'DISBURSING', myAction: 'WAIT_MONEY' } };
  }
  return { offers: settled, detail };
}
