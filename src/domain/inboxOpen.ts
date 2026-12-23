// 알림을 누르면 갈 곳, 주인 탁유진(16번)
// 알림은 지난 일이라, 누른 순간 새로 읽은 약속(API-CTR-02), 송금(API-TR-05), 회차(API-TR-03)를 보고 고른다. 총괄 결정 표는 docs/frontend.md 「알림함 기준」.
// 서버 link 로 주소를 만들지 않는다. TRANSFER_RESULT 의 transferId 와 약속 번호만 쓰고, 모르는 종류는 약속 상세로 보낸다.
// 이 파일은 node --test 로 바로 돌리므로 '@/' 경로 별칭을 쓰지 않는다.

import type { ContractDetail, InstallmentList, Notice, TransferStatus } from '../types/index.ts';
import { doneScreen } from './closed.ts';
import { detailElsewhere, isOneShot, visibleInstallments } from './contractDetail.ts';
import { cardDestination, cardHref } from './homeCards.ts';
import { isHelperNotice } from './inbox.ts';
import { moneyTight } from './money.ts';
import { repayAlertText } from './repay.ts';
import { transferOutcome } from './repayFlow.ts';

const page = {
  detail: (id: number) => ({ pathname: '/contract/[id]', params: { id: String(id) } }) as const,
  negotiate: (id: number) => ({ pathname: '/contract/[id]/negotiate', params: { id: String(id) } }) as const,
  sign: (id: number) => ({ pathname: '/contract/[id]/sign', params: { id: String(id) } }) as const,
  fund: (id: number) => ({ pathname: '/contract/[id]/fund', params: { id: String(id) } }) as const,
  done: (id: number) => ({ pathname: '/contract/[id]/done', params: { id: String(id) } }) as const,
  /** 다 갚은 약속의 완납(F9c). 한 번에 갚은 약속이면 그 주소가 F9e 를 그린다 */
  paidOff: (id: number) => ({ pathname: '/contract/[id]/done', params: { id: String(id), view: 'paid' } }) as const,
  receipt: (id: number, no: string) => ({ pathname: '/contract/[id]/receipt/[no]', params: { id: String(id), no, from: 'inbox' } }) as const,
  received: (id: number) => ({ pathname: '/contract/[id]/received', params: { id: String(id) } }) as const,
  overdue: (id: number) => ({ pathname: '/contract/[id]/overdue', params: { id: String(id) } }) as const,
  change: (id: number) => ({ pathname: '/contract/[id]/change', params: { id: String(id) } }) as const,
  review: (id: number, requestId: number) => ({ pathname: '/contract/[id]/change/review', params: { id: String(id), requestId: String(requestId) } }) as const,
  helper: (id: number) => ({ pathname: '/(tabs)/helper', params: { contractId: String(id) } }) as const,
};

export type NoticeHref = ReturnType<(typeof page)[keyof typeof page]> | ReturnType<typeof cardHref>;

export type NoticeTarget =
  | { kind: 'open'; href: NoticeHref }
  /** 끝난 약속의 지난 알림(F9b b4 「이 약속은 끝났어요」) */
  | { kind: 'ended'; contractId: number; body: string }
  /** 보내지 못한 송금: 실패 이유 알림창 + 「약속 보기」 */
  | { kind: 'failed'; contractId: number; title: string; body: string }
  /** 연결 단계에서 끊겨 끝난 약속 기록도 없다(done 주소가 홈으로 보내는 약속) */
  | { kind: 'disconnected' }
  /** 갈 곳이 없는 알림. 읽음만 */
  | { kind: 'stay' };

const isId = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value > 0;

/** 결과를 볼 송금 번호(보낸 사람의 송금 결과 알림). 없으면 null */
export function transferIdOf(notice: Pick<Notice, 'link'>): number | null {
  const id = notice.link?.screen === 'TRANSFER_RESULT' ? notice.link.params?.transferId : null;
  return isId(id) ? id : null;
}

/** 새로 읽을 약속. 도우미는 약속을 읽지 않고 바로 연다 */
export function contractIdOf(notice: Pick<Notice, 'contractId' | 'link'>, transfer: TransferStatus | null = null): number | null {
  return [notice.contractId, notice.link?.params?.contractId, transfer?.contractId].find(isId) ?? null;
}

/** 회차(API-TR-03)까지 봐야 갈 곳을 아는 알림: 갚기 결과(회차 이름), 빌린 사람 연체(아직 밀렸는지) */
export function needsInstallments(notice: Pick<Notice, 'type'>, contract: Pick<ContractDetail, 'myRole' | 'status'> | null, transfer: TransferStatus | null): boolean {
  if (transfer) return transfer.kind === 'REPAY' && (transfer.status === 'COMPLETED' || transfer.status === 'FAILED');
  return notice.type === 'OVERDUE' && contract?.myRole === 'BORROWER' && contract.status === 'REPAYING';
}

/** 이 알림보다 새로 들어온 돈 알림(REPAID)이 같은 약속에 없는지. 들어옴 화면은 늘 마지막에 들어온 돈을 보인다 */
export function isNewestRepaid(notice: Notice, loaded: readonly Notice[]): boolean {
  const at = Date.parse(notice.createdAt);
  return !loaded.some((other) => other.type === 'REPAID' && other.tab === notice.tab && other.contractId === notice.contractId && Date.parse(other.createdAt) > at);
}

/** 약속이 끝났다고 알리는 알림. 「이 약속은 끝났어요」를 다시 묻지 않고 바로 끝난 약속으로 간다 */
const ENDING_TYPES: ReadonlySet<string> = new Set(['FULLY_PAID', 'ENDED', 'CONTRACT_CANCELLED', 'CANCEL_ANSWERED', 'UNSENT_24H']);

/** 누른 순간 새로 읽은 값. 읽지 못한 것은 null */
export type NoticeFacts = {
  contract: ContractDetail | null;
  transfer: TransferStatus | null;
  installments: InstallmentList | null;
  /** 같은 약속의 가장 새 REPAID 인지(isNewestRepaid) */
  newestRepaid: boolean;
};

const open = (href: NoticeHref): NoticeTarget => ({ kind: 'open', href });

/**
 * 보낸 사람의 송금 결과. null 이면 약속 상태로 고른다.
 * 실패는 지난 일이라, 지금도 그대로라고 확실히 알 때만 이유를 말한다: 대여 송금은 약속이 아직 다시 보내야 하는 때(CONCLUDED),
 * 갚기는 그 회차가 아직 안 갚은 채이고 다시 갚는 중도 아닐 때. 약속이나 회차를 못 읽었으면 말하지 않는다
 */
function transferTarget(id: number, transfer: TransferStatus, { contract, installments }: NoticeFacts): NoticeTarget | null {
  const turns = visibleInstallments(installments?.installments ?? []);
  const turn = turns.find((item) => item.installmentId === transfer.installmentId);
  if (transfer.status === 'COMPLETED') return transfer.kind === 'REPAY' && turn ? open(page.receipt(id, turn.label)) : null;
  const outcome = transferOutcome(transfer);
  if (outcome?.kind !== 'alert' || !contract) return null;
  const { message } = outcome;
  if (transfer.kind === 'DISBURSE') {
    if (contract.status !== 'CONCLUDED') return null;
    const title = transfer.failureCode === 'DEPOSIT_REJECTED_RETURNED' ? `${moneyTight(transfer.amount)}을 돌려드렸어요` : '돈을 보내지 못했어요';
    return { kind: 'failed', contractId: id, title, body: message?.trim() || '약속에서 다시 확인해 주세요.' };
  }
  const retrying = installments?.pendingRepayment?.installmentId === transfer.installmentId;
  if (contract.status !== 'REPAYING' || !turn || turn.status === 'PAID' || retrying) return null;
  // 갚기 화면(F6a)의 글을 그대로 쓴다
  const { title, body } = repayAlertText(outcome.alert, { amount: transfer.amount, peerName: contract.peer?.name, label: turn.label, message, oneShot: isOneShot(turns) });
  return { kind: 'failed', contractId: id, title, body };
}

const isOver = (contract: Pick<ContractDetail, 'status'>): boolean =>
  contract.status === 'COMPLETED' || contract.status === 'CANCELLED' || contract.status === 'ENDED';

function endedTarget(notice: Notice, contract: ContractDetail, newestRepaid: boolean): NoticeTarget {
  const id = contract.contractId;
  if (doneScreen(undefined, contract.status, contract.endReason, undefined) === 'home') return { kind: 'disconnected' };
  const paidOff = contract.status === 'COMPLETED';
  if (paidOff && notice.type === 'REPAID' && notice.tab === 'LEND' && newestRepaid) return open(page.received(id));
  if (paidOff && notice.type === 'FULLY_PAID') return open(page.paidOff(id));
  if (ENDING_TYPES.has(notice.type)) return open(page.done(id));
  const why = paidOff ? '다 갚아서 끝난 약속이에요.' : '취소되거나 그만둔 약속이에요.';
  return { kind: 'ended', contractId: id, body: `${why}\n기록은 끝난 약속에서 볼 수 있어요.` };
}

/** 상환 중인 약속 */
function repayingTarget(notice: Notice, contract: ContractDetail, { installments, newestRepaid }: NoticeFacts): NoticeTarget {
  const id = contract.contractId;
  const lender = contract.myRole === 'LENDER';
  const change = contract.pendingChange;
  if (notice.type.startsWith('CHANGE_') && change) {
    // 받은 쪽은 답하기부터 새 차용증 서명까지 review, 보낸 쪽은 change 주소 하나가 단계를 그린다(docs/structure.md 7번)
    return open(change.requesterRole === contract.myRole ? page.change(id) : page.review(id, change.changeId));
  }
  if (notice.type === 'REPAID' && lender && newestRepaid) return open(page.received(id));
  if (notice.type === 'OVERDUE_NOTE' && lender) return open(page.overdue(id));
  if (notice.type === 'OVERDUE' && !lender && installments && visibleInstallments(installments.installments).some((item) => item.status === 'OVERDUE')) {
    return open(page.overdue(id));
  }
  return open(page.detail(id));
}

export function noticeTarget(notice: Notice, facts: NoticeFacts): NoticeTarget {
  const { contract, transfer } = facts;
  const id = contractIdOf(notice, transfer);
  if (id === null) return { kind: 'stay' };
  if (isHelperNotice(notice)) return open(page.helper(id));
  const result = transfer && transferTarget(id, transfer, facts);
  if (result) return result;
  // 약속을 읽지 못했으면 약속 상세가 불러오지 못함, 볼 수 없음을 알린다
  if (!contract) return open(page.detail(id));
  if (isOver(contract)) return endedTarget(notice, contract, facts.newestRepaid);
  if (contract.status === 'REPAYING') return repayingTarget(notice, contract, facts);
  const connecting = cardDestination({ ...contract, peerName: contract.peer?.name ?? null });
  if (connecting !== 'contract') return open(cardHref({ open: connecting, contractId: id }));
  const stage = detailElsewhere(contract.status);
  return open(page[stage ?? 'detail'](id));
}

/** 알림창 버튼이 여는 곳 */
export const endedHref = page.done;
export const contractPageHref = page.detail;
