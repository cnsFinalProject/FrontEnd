// 알림을 누르면 갈 곳, 주인 탁유진(16번)
// 알림은 지난 일이라, 누른 순간 새로 읽은 약속(API-CTR-02), 송금(API-TR-05), 회차(API-TR-03)를 보고 고른다. 총괄 결정 표는 docs/frontend.md 「알림함 기준」.
// 서버 link 로 주소를 만들지 않는다. TRANSFER_RESULT 의 transferId 와 약속 번호만 쓰고, 모르는 종류는 약속 상세로 보낸다.
// 약속 번호가 없는 알림은 도우미(ASSISTANT_*)와 내 계정(PIN 잠김, 다른 휴대폰 로그인)만 열린다.
// 이 파일은 node --test 로 바로 돌리므로 '@/' 경로 별칭을 쓰지 않는다.

import type { ContractDetail, InstallmentList, Notice, TransferStatus } from '../types/index.ts';
import { doneScreen } from './closed.ts';
import { detailElsewhere, isOneShot, visibleInstallments } from './contractDetail.ts';
import { cardDestination, cardHref } from './homeCards.ts';
import { accountNotice, isHelperNotice, type AccountNotice } from './inbox.ts';
import { moneyTight } from './money.ts';
import { latestPaid, moneyInShown } from './moneyIn.ts';
import { repayAlertText } from './repay.ts';
import { transferOutcome } from './repayFlow.ts';

const page = {
  detail: (id: number) => ({ pathname: '/contract/[id]', params: { id: String(id) } }) as const,
  negotiate: (id: number) => ({ pathname: '/contract/[id]/negotiate', params: { id: String(id) } }) as const,
  /** 끝난 협상(F3c, F3d, F3f, 내가 멈췄으면 F4b, F4m). from 이 있으면 그 화면의 뒤로가 알림함이다 */
  negotiateEnded: (id: number) => ({ pathname: '/contract/[id]/negotiate', params: { id: String(id), from: 'inbox' } }) as const,
  sign: (id: number) => ({ pathname: '/contract/[id]/sign', params: { id: String(id) } }) as const,
  fund: (id: number) => ({ pathname: '/contract/[id]/fund', params: { id: String(id) } }) as const,
  done: (id: number) => ({ pathname: '/contract/[id]/done', params: { id: String(id) } }) as const,
  /** 다 갚은 약속의 완납(F9c). 한 번에 갚은 약속이면 그 주소가 F9e 를 그린다 */
  paidOff: (id: number) => ({ pathname: '/contract/[id]/done', params: { id: String(id), view: 'paid' } }) as const,
  receipt: (id: number, no: string) => ({ pathname: '/contract/[id]/receipt/[no]', params: { id: String(id), no, from: 'inbox' } }) as const,
  received: (id: number) => ({ pathname: '/contract/[id]/received', params: { id: String(id) } }) as const,
  overdue: (id: number) => ({ pathname: '/contract/[id]/overdue', params: { id: String(id) } }) as const,
  /** 갚기(F6a, F6g s2). 화면만 열고, 보내는 것은 그 화면에서 사람이 한다 */
  repay: (id: number) => ({ pathname: '/contract/[id]/repay', params: { id: String(id) } }) as const,
  change: (id: number) => ({ pathname: '/contract/[id]/change', params: { id: String(id) } }) as const,
  review: (id: number, requestId: number) => ({ pathname: '/contract/[id]/change/review', params: { id: String(id), requestId: String(requestId) } }) as const,
  /** 묶음의 새 차용증 여러 장에 이어서 서명(27번) */
  batchSign: (batchId: number) => ({ pathname: '/change-batch/[batchId]/sign', params: { batchId: String(batchId) } }) as const,
  /** 도우미(F5d, 7k). from 이 있으면 「닫기」와 앱바 뒤로가 알림함이다. 서버의 도우미 알림에는 약속 번호가 없어, 도우미의 약속 고르기에서 미리 체크되는 약속이 없다 */
  helper: (id: number | null) => ({ pathname: '/(tabs)/helper', params: { ...(id !== null && { contractId: String(id) }), from: 'inbox' } }) as const,
};

export type NoticeHref = ReturnType<(typeof page)[keyof typeof page]> | ReturnType<typeof cardHref>;

export type NoticeTarget =
  | { kind: 'open'; href: NoticeHref }
  /** 끝난 약속의 지난 알림(F9b b4 「이 약속은 끝났어요」) */
  | { kind: 'ended'; contractId: number; body: string }
  /**
   * 보내지 못한 송금: 실패 이유 알림창 + 「약속 보기」.
   * again 은 은행이 돌려보낸 갚기(F6a a6)이고 그 회차를 지금 갚을 수 있을 때만 있는 버튼 이름: 「다시 갚기」 → 갚기 s2, 「나중에 갚기」 → 약속 상세
   */
  | { kind: 'failed'; contractId: number; title: string; body: string; again: { primary: string; secondary: string } | null }
  /** 내 계정 알림의 알림창. pin 은 PIN 이 아직 잠겨 있을 때만 */
  | { kind: 'account'; account: AccountNotice }
  /** PIN 잠김 알림인데 이미 풀렸다 */
  | { kind: 'pinFree' }
  /** 연결 단계에서 끊겨 끝난 약속 기록도 없다(done 주소가 홈으로 보내는 약속) */
  | { kind: 'disconnected' }
  /** 갈 곳이 없거나, PIN 이 잠겼는지 읽지 못한 알림 */
  | { kind: 'stay' };

const isId = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value > 0;

/** 결과를 볼 송금 번호(보낸 사람의 송금 결과 알림). 없으면 null */
export function transferIdOf(notice: Pick<Notice, 'link'>): number | null {
  const id = notice.link?.screen === 'TRANSFER_RESULT' ? notice.link.params?.transferId : null;
  return isId(id) ? id : null;
}

/** 새로 읽을 약속. 도우미와 내 계정 알림은 약속을 읽지 않는다 */
export function contractIdOf(notice: Pick<Notice, 'contractId' | 'link'>, transfer: TransferStatus | null = null): number | null {
  return [notice.contractId, notice.link?.params?.contractId, transfer?.contractId].find(isId) ?? null;
}

/** 회차(API-TR-03)까지 봐야 갈 곳을 아는 알림: 갚기 결과(회차 이름), 들어온 돈(마지막에 받은 회차인지) */
export function needsInstallments(notice: Pick<Notice, 'type'>, contract: Pick<ContractDetail, 'myRole' | 'status'> | null, transfer: TransferStatus | null): boolean {
  if (transfer) return transfer.kind === 'REPAY' && (transfer.status === 'COMPLETED' || transfer.status === 'FAILED');
  return notice.type === 'REPAID' && contract?.myRole === 'LENDER' && moneyInShown(contract.status);
}

/**
 * 갚은 때(trade)와 알림 때(notification)는 다른 서버가 적어, 이만큼은 어긋나도 같은 입금으로 본다.
 * 여유가 없으면 알림 서버 시계가 조금 늦은 것만으로 맞는 알림이 들어옴 화면을 못 연다
 */
const CLOCK_GAP_MS = 60_000;

/**
 * 들어온 돈 알림(REPAID)이 마지막에 받은 회차의 것인지. 들어옴 화면(F5b, F6e)은 늘 그 회차(latestPaid)를 보여, 다른 돈을 보일 수 있으면 열지 않는다.
 * 알림 뒤에 받은 회차가 없고, 받은 회차가 하나뿐이거나 알림 앞뒤 1분 안에 받은 것이 그 회차 하나일 때만 맞다고 본다(알림이 늦게 만들어지면 때로는 어느 회차인지 모른다)
 */
function isLastPaid(notice: Notice, installments: InstallmentList | null): boolean {
  const paid = visibleInstallments(installments?.installments ?? []).filter((item) => item.status === 'PAID');
  const last = latestPaid(paid);
  if (!last?.paidAt) return false;
  /** 알림보다 얼마나 뒤에 받았는지 */
  const after = (paidAt: string) => Date.parse(paidAt) - Date.parse(notice.createdAt);
  const near = paid.filter((item) => item.paidAt && Math.abs(after(item.paidAt)) <= CLOCK_GAP_MS);
  return after(last.paidAt) <= CLOCK_GAP_MS && (paid.length === 1 || (near.length === 1 && near[0] === last));
}

/** 약속이 끝났다고 알리는 알림. 「이 약속은 끝났어요」를 다시 묻지 않고 바로 끝난 약속으로 간다 */
const ENDING_TYPES: ReadonlySet<string> = new Set(['FULLY_PAID', 'ENDED', 'CONTRACT_CANCELLED', 'CANCEL_ANSWERED', 'UNSENT_24H']);

/** 누른 순간 새로 읽은 값. 읽지 못한 것은 null */
export type NoticeFacts = {
  contract: ContractDetail | null;
  transfer: TransferStatus | null;
  installments: InstallmentList | null;
  /** 내 정보(API-USR-19)의 PIN 잠김. PIN 잠김 알림일 때만 읽는다 */
  pinLocked?: boolean | null;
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
    return { kind: 'failed', contractId: id, title, body: message?.trim() || '약속에서 다시 확인해 주세요.', again: null };
  }
  const retrying = installments?.pendingRepayment?.installmentId === transfer.installmentId;
  if (contract.status !== 'REPAYING' || !turn || turn.status === 'PAID' || retrying) return null;
  // 갚기 화면(F6a)의 글과 버튼 이름을 그대로 쓴다. 다시 갚을 수 있는지는 서버 payable 로만 본다
  const { title, body, primary, secondary } = repayAlertText(outcome.alert, { amount: transfer.amount, peerName: contract.peer?.name, label: turn.label, message, oneShot: isOneShot(turns) });
  const again = outcome.alert === 'a6' && turn.payable && secondary ? { primary, secondary } : null;
  return { kind: 'failed', contractId: id, title, body, again };
}

const isOver = (contract: Pick<ContractDetail, 'status'>): boolean =>
  contract.status === 'COMPLETED' || contract.status === 'CANCELLED' || contract.status === 'ENDED';

function endedTarget(notice: Notice, contract: ContractDetail, installments: InstallmentList | null): NoticeTarget {
  const id = contract.contractId;
  if (doneScreen(undefined, contract.status, contract.endReason, undefined) === 'home') return { kind: 'disconnected' };
  const paidOff = contract.status === 'COMPLETED';
  if (paidOff && notice.type === 'REPAID' && contract.myRole === 'LENDER' && isLastPaid(notice, installments)) return open(page.received(id));
  if (paidOff && notice.type === 'FULLY_PAID') return open(page.paidOff(id));
  // 협상이 왜 끝났는지는 협상 종료 화면(F3c, F3d, F3f)이 보인다(F-CTR-14). 끝난 약속(done)에는 까닭이 없다
  if (contract.status === 'ENDED' && notice.type === 'ENDED') return open(page.negotiateEnded(id));
  if (ENDING_TYPES.has(notice.type)) return open(page.done(id));
  const why = paidOff ? '다 갚아서 끝난 약속이에요.' : '취소되거나 그만둔 약속이에요.';
  return { kind: 'ended', contractId: id, body: `${why}\n기록은 끝난 약속에서 볼 수 있어요.` };
}

/** 상환 중인 약속. 연체 알림(OVERDUE)은 두 사람 모두 약속 상세(F-NTF-03-2: 빌린 사람 F5c, 빌려준 사람 F5a). 연체 안내 F8b 는 F5c 의 연체 타일에서 연다 */
function repayingTarget(notice: Notice, contract: ContractDetail, { installments }: NoticeFacts): NoticeTarget {
  const id = contract.contractId;
  const lender = contract.myRole === 'LENDER';
  const change = contract.pendingChange;
  if (notice.type.startsWith('CHANGE_') && change) {
    // 받은 쪽은 답하기부터 새 차용증 서명까지 review, 보낸 쪽은 change 주소 하나가 단계를 그린다(docs/structure.md 7번).
    // 여러 약속을 묶어 보낸 요청은 도우미(7k)가 모두의 답을 보인다. 묶음을 받은 쪽은 review 로 가고 거기서 7m 을 고른다(ReceivedChangeRoute)
    if (change.requesterRole !== contract.myRole) return open(page.review(id, change.changeId));
    return open(change.batchId ? page.helper(id) : page.change(id));
  }
  // 상대가 새 차용증에 서명했다는 알림. 지금도 내가 서명할 차례일 때만 서명 화면으로(F-NTF-06). 요청과 묶음 번호는 새로 읽은 약속의 것만 쓴다
  if (notice.type === 'PEER_SIGNED' && contract.myAction === 'SIGN_CHANGE' && change) {
    // 받은 쪽은 review(7b, 7e, 7h, 묶음이면 7m), 보낸 쪽은 change(7a, 7p). 두 주소 모두 내 차례면 서명부터 그린다
    if (change.requesterRole !== contract.myRole) return open(page.review(id, change.changeId));
    if (change.batchId == null) return open(page.change(id));
    // 묶음은 빌린 사람만 보낸다. 여러 장에 이어서 서명한다
    if (!lender && isId(change.batchId)) return open(page.batchSign(change.batchId));
  }
  if (notice.type === 'REPAID' && lender && isLastPaid(notice, installments)) return open(page.received(id));
  if (notice.type === 'OVERDUE_NOTE' && lender) return open(page.overdue(id));
  return open(page.detail(id));
}

export function noticeTarget(notice: Notice, facts: NoticeFacts): NoticeTarget {
  const { contract, transfer, pinLocked } = facts;
  const account = accountNotice(notice);
  if (account === 'pin' && !pinLocked) return { kind: pinLocked === false ? 'pinFree' : 'stay' };
  if (account) return { kind: 'account', account };
  const id = contractIdOf(notice, transfer);
  if (isHelperNotice(notice)) return open(page.helper(id));
  if (id === null) return { kind: 'stay' };
  const result = transfer && transferTarget(id, transfer, facts);
  if (result) return result;
  // 초대는 받기 전에는 당사자가 아니라 약속을 볼 수 없다(NOT_PARTY). 초대 열기(F2c)가 초대를 직접 읽어 만료, 거둠, 내 초대 아님을 알린다.
  // 통신이 끊겨 못 읽은 때도 같다: 그 화면에 다시 불러오기가 있고, 이미 받은 초대면 스스로 지금 화면으로 넘긴다
  if (!contract && notice.type === 'CONNECT_INVITED') return open(cardHref({ open: 'connectOpen', contractId: id }));
  // 그 밖에 약속을 읽지 못했으면 약속 상세가 불러오지 못함, 볼 수 없음을 알린다
  if (!contract) return open(page.detail(id));
  if (isOver(contract)) return endedTarget(notice, contract, facts.installments);
  if (contract.status === 'REPAYING') return repayingTarget(notice, contract, facts);
  const connecting = cardDestination({ ...contract, peerName: contract.peer?.name ?? null });
  if (connecting !== 'contract') return open(cardHref({ open: connecting, contractId: id }));
  const stage = detailElsewhere(contract.status);
  return open(page[stage ?? 'detail'](id));
}

/** 알림창 버튼이 여는 곳 */
export const endedHref = page.done;
export const contractPageHref = page.detail;
export const repayPageHref = page.repay;
