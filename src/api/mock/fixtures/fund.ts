// 대여 송금(API-CTR-23, API-TR-13)과 송금 전 취소(API-CTR-24~27) 목업, 주인 진성민(4.4.5 F4f)
// 약속 상태는 협상 목업 저장소(negotiate.ts)를 읽고 바꾼다. 은행 결과가 오는 때와 시작 번호는 fundStory.ts.
// API-CTR-23 처리 순서(명세): 같은 요청번호면 첫 결과 → 약속 상태 → 잔액, 한도, 점검(막히면 승인 토큰을 쓰지 않음) → 승인 토큰 → DISBURSING.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { apiError } from '../../client.ts';
import type { DevFlags } from '../../../store/devState.ts';
import type { CancelAccepted, CancelRequest, CancelRequestResult, ContractDetail, DisburseAccepted, DisburseRequest, PartyRole, TransferStatus } from '../../../types/index.ts';
import { mockCurrentLoginId } from './auth.ts';
import { advanceFund, cancelledDetail, FUND_SEED_IDS, openCancel, settleTransferNow, startTransfer, transferStatusOf } from './fundStory.ts';
import { changeStoredContract } from './negotiate.ts';
import { spendMockApproval } from './pin.ts';

const otherRole = (role: PartyRole): PartyRole => (role === 'LENDER' ? 'BORROWER' : 'LENDER');

function invalidState(detail: ContractDetail): never {
  throw { ...apiError('INVALID_STATE', '지금 상태에서는 할 수 없어요.', 409), details: { status: detail.status } };
}

const timeout = () => apiError('TIMEOUT', '응답이 늦어요. 잠시 뒤 다시 시도해 주세요.', 0);

/** 요청번호마다 첫 결과. 같은 번호가 다시 오면 그대로 준다 */
let accepted = new Map<string, DisburseAccepted>();
/** 서버에 닿은 송금 요청 수(시험) */
let received = 0;
let nextRequestId = 10;
/** 첫 요청이 닿지 않은 번호(resendArrives) */
let unreached = new Set<string>();

/** 처음으로(「협상 목업 처음으로」, 시험) */
export function resetFundMock(): void {
  accepted = new Map();
  received = 0;
  nextRequestId = 10;
  unreached = new Set();
}

export const mockDisburseCount = () => received;

/** API-CTR-23 POST /contracts/{contractId}/disburse */
export function disburse(contractId: number, body: DisburseRequest, key: string, flags: DevFlags, now = Date.now(), owner = mockCurrentLoginId()): DisburseAccepted {
  received += 1;
  if (contractId === FUND_SEED_IDS.requestLost) throw timeout();
  if (contractId === FUND_SEED_IDS.resendArrives && !unreached.has(key)) {
    unreached.add(key);
    throw timeout();
  }
  const first = accepted.get(`${owner}:${key}`);
  if (first) return first;
  let result: DisburseAccepted | null = null;
  changeStoredContract(contractId, flags, now, (detail) => {
    if (detail.myRole !== 'LENDER') throw apiError('ROLE_NOT_ALLOWED', '빌려주는 사람만 보낼 수 있어요.', 403);
    if (detail.status !== 'CONCLUDED') return invalidState(detail);
    if (detail.pendingCancel?.status === 'REQUESTED') throw apiError('CANCEL_PENDING', '취소 요청에 답한 뒤 보낼 수 있어요.', 409);
    if (flags.insufficientBalance) throw apiError('INSUFFICIENT_BALANCE', '주계좌 잔액이 모자라요.', 422);
    if (flags.fundDailyLimit) throw apiError('DAILY_LIMIT_EXCEEDED', '하루에 보낼 수 있는 한도를 넘었어요.', 422);
    if (flags.fundMaintenance) throw apiError('BANK_MAINTENANCE', '모의은행 점검 중이에요.', 503);
    if (flags.fundUnavailable) throw apiError('UPSTREAM_UNAVAILABLE', '은행에 연결하지 못했어요.', 503);
    if (!spendMockApproval(body.approvalToken, 'DISBURSE', contractId, now, owner)) throw apiError('PIN_APPROVAL_INVALID', '확인 시간이 지났어요. PIN을 다시 눌러 주세요.', 403);
    result = { requestNo: startTransfer(contractId, detail.latestOffer?.terms.amount ?? 0, now), status: 'DISBURSING' };
    return { ...detail, status: 'DISBURSING', myAction: 'WAIT_MONEY' };
  });
  accepted.set(`${owner}:${key}`, result!);
  if (contractId === FUND_SEED_IDS.replyLost) throw timeout();
  if (contractId === FUND_SEED_IDS.gatewayLost) throw apiError('UPSTREAM_UNAVAILABLE', '잠시 뒤 다시 시도해 주세요.', 503);
  return result!;
}

/** API-TR-13 GET /transfer-requests/{requestNo} */
export function transferByRequestNo(requestNo: string, now = Date.now()): TransferStatus {
  const found = transferStatusOf(requestNo, now);
  if (!found) throw apiError('TRANSFER_NOT_FOUND', '송금을 찾을 수 없어요.', 404);
  return found;
}

/** 열린 요청에 상대가 답할 때(동의, 거절)와 요청한 사람이 거둘 때(거두기) 공통 검사 */
function answerCancel(contractId: number, requestId: number, by: 'requester' | 'receiver', flags: DevFlags, now: number, next: (detail: ContractDetail) => ContractDetail): CancelRequest {
  let open: CancelRequest | null = null;
  changeStoredContract(contractId, flags, now, (detail) => {
    open = detail.pendingCancel;
    if (detail.status !== 'CONCLUDED' || !open || open.requestId !== requestId) return invalidState(detail);
    const mine = open.requesterRole === detail.myRole;
    if (mine !== (by === 'requester')) throw apiError('NOT_REQUEST_RECEIVER', '요청을 받은 사람만 답할 수 있어요.', 403);
    return next(detail);
  });
  if (flags.cancelReplyLost) throw timeout();
  return open!;
}

const backToReady = (detail: ContractDetail): ContractDetail => ({ ...detail, pendingCancel: null, myAction: detail.myRole === 'LENDER' ? 'SEND_MONEY' : 'WAIT_MONEY' });

/** API-CTR-24 POST /contracts/{contractId}/cancel-requests */
export function requestCancel(contractId: number, flags: DevFlags, now = Date.now()): CancelRequestResult {
  const next = changeStoredContract(contractId, flags, now, (detail) => {
    if (detail.status === 'DISBURSING') throw apiError('FUNDING_IN_PROGRESS', '돈을 보내는 중이라 취소할 수 없어요.', 409);
    if (detail.status !== 'CONCLUDED') return invalidState(detail);
    if (detail.pendingCancel) throw apiError('CANCEL_ALREADY_OPEN', '이미 취소 요청이 있어요.', 409);
    nextRequestId += 1;
    return { ...detail, pendingCancel: openCancel(nextRequestId, detail.myRole, now) };
  });
  if (flags.cancelReplyLost) throw timeout();
  return { cancelRequest: next.pendingCancel! };
}

/** API-CTR-25 POST /cancel-requests/{requestId}/accept */
export function acceptCancel(contractId: number, requestId: number, flags: DevFlags, now = Date.now()): CancelAccepted {
  answerCancel(contractId, requestId, 'receiver', flags, now, (detail) => cancelledDetail(detail, 'CANCEL_AGREED', new Date(now).toISOString()));
  return { status: 'CANCELLED' };
}

/** API-CTR-26 POST /cancel-requests/{requestId}/reject */
export function rejectCancel(contractId: number, requestId: number, flags: DevFlags, now = Date.now()): CancelRequestResult {
  const open = answerCancel(contractId, requestId, 'receiver', flags, now, backToReady);
  return { cancelRequest: { ...open, status: 'REJECTED', answeredAt: new Date(now).toISOString() } };
}

/** API-CTR-27 POST /cancel-requests/{requestId}/withdraw */
export function withdrawCancel(contractId: number, requestId: number, flags: DevFlags, now = Date.now()): CancelRequestResult {
  const open = answerCancel(contractId, requestId, 'requester', flags, now, backToReady);
  return { cancelRequest: { ...open, status: 'WITHDRAWN', answeredAt: new Date(now).toISOString() } };
}

export type PeerFundAction = 'ask' | 'agree' | 'reject' | 'withdraw' | 'send' | 'expire' | 'arrive' | 'return';

/**
 * 송금 단계에서 상대와 은행이 할 일. 실제 API 에는 없는 개발용이다(DEV 패널).
 * ask 취소 요청, withdraw 그 요청 거두기, agree와 reject 내 요청에 답하기, send 빌려주는 상대가 보내기 시작(내가 빌리는 사람일 때), expire 24시간 지남, arrive와 return 처리 중인 송금 끝내기
 */
export function simulateFundPeer(contractId: number, action: PeerFundAction, flags: DevFlags, now = Date.now()): ContractDetail {
  return changeStoredContract(contractId, flags, now, (detail) => {
    if (action === 'arrive' || action === 'return') {
      if (detail.status !== 'DISBURSING' || !settleTransferNow(contractId, action === 'arrive', now)) return invalidState(detail);
      return advanceFund(detail, now);
    }
    // 처리 중이면 기한이 지나도 취소하지 않고, 실패해 돌아왔을 때 취소한다(F-CTR-23)
    if (action === 'expire' && (detail.status === 'CONCLUDED' || detail.status === 'DISBURSING')) return advanceFund({ ...detail, disburseDueAt: new Date(now).toISOString() }, now);
    if (detail.status !== 'CONCLUDED') return invalidState(detail);
    const peer = otherRole(detail.myRole);
    const open = detail.pendingCancel;
    if (action === 'send') {
      if (open || peer !== 'LENDER') return invalidState(detail);
      startTransfer(contractId, detail.latestOffer?.terms.amount ?? 0, now);
      return { ...detail, status: 'DISBURSING' };
    }
    if (action === 'ask') {
      if (open) return invalidState(detail);
      nextRequestId += 1;
      return { ...detail, pendingCancel: openCancel(nextRequestId, peer, now), myAction: 'RESPOND_CANCEL' };
    }
    if (!open || (open.requesterRole === peer) !== (action === 'withdraw')) return invalidState(detail);
    return action === 'agree' ? cancelledDetail(detail, 'CANCEL_AGREED', new Date(now).toISOString()) : backToReady(detail);
  });
}
