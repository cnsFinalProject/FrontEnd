// F2c 로그인한 뒤 상태 → 구역, 알림창, 갈 곳 (순수 함수), 주인 진성민
// 받기 전에는 초대 조회(API-CTR-12)로, 받거나 거절한 뒤(또는 INVALID_STATE)에는 계약 상세(API-CTR-02)로 고른다.
// 서버는 받기 전과 거절한 뒤에는 초대받은 사람을 당사자로 보지 않아 상세를 주지 않는다(NOT_PARTY, src/api/MISSING.md). 그래서 상세는 그때만 읽고,
// 초대는 이미 처리됐다는데(INVALID_STATE) 상세가 NOT_PARTY 면 거절한 초대로 본다.
// 시간이 다 됐는지도 서버 답(INVITE_EXPIRED)으로만 정한다(폰 시계로 끝내지 않음).
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import type { ContractDetail, PartyRole } from '../../../../../types/index.ts';
import { inviteStage } from '../../../starter/F2bInviteById/hooks/inviteStage.ts';

type Detail = Parameters<typeof inviteStage>[0];

/** expired a1 시간 지남, notMine a2 내게 온 초대가 아님, withdrawn a4 보낸 사람이 거둠 */
export type ClosedInvite = 'expired' | 'notMine' | 'withdrawn';

export type OpenStage =
  /** 초대나 상세를 읽는 중 */
  | { kind: 'loading' }
  /** 읽지 못함 → 「불러오지 못했어요」 */
  | { kind: 'failed' }
  /** s2 초대 확인 */
  | { kind: 'confirm' }
  /** s3 연결됨. write = 내가 조건을 쓸 차례(빌리는 사람), offerArrived = 상대가 조건을 보냄(빌려주는 사람) */
  | { kind: 'connected'; write: boolean; offerArrived: boolean }
  /** a1, a2, a4 */
  | { kind: 'closed'; reason: ClosedInvite }
  /** 내가 거절한 초대 → 홈 */
  | { kind: 'declined' }
  /** 없는 약속 */
  | { kind: 'missing' }
  /** 로그인이 풀림. replaced = 다른 기기 로그인으로 끊김 */
  | { kind: 'signedOut'; replaced: boolean }
  /** 이 화면 것이 아님: invite = 내가 보낸 초대(F2b), qr(F2a), scan(F2d), negotiate = 협상이 더 진행됨, contract = 그 뒤 단계 */
  | { kind: 'elsewhere'; to: 'invite' | 'qr' | 'scan' | 'negotiate' | 'contract' };

export type Failure = { code: string | undefined; status: number | undefined } | null;

type Input = {
  /** 이 기기에서 이미 받거나 거절한 초대(받아 둔 초대 값은 그 전의 것이라 쓰지 않는다) */
  handled: boolean;
  /** 초대 조회(API-CTR-12)에서 받은 값이 있는지, 마지막 실패 */
  hasInvite: boolean;
  inviteFailure: Failure;
  /** 받기, 거절이 받은 실패 중 서버가 답을 정한 것. 그 뒤 다시 읽기에 실패해도 끝난 초대로 그린다 */
  actionFailure: Failure;
  /** 계약 상세(API-CTR-02). needsDetail 이 참일 때만 읽는다 */
  detail: Detail | undefined;
  detailFailure: Failure;
  /** 이번 방문에서 받기가 성공했으면 초대에 적힌 내 역할. 상세를 아직 못 읽어도 s3 을 그린다 */
  acceptedAs: PartyRole | null;
};

const CLOSED = new Map<string, ClosedInvite>([
  ['INVITE_EXPIRED', 'expired'],
  ['NOT_INVITEE', 'notMine'],
  ['INVITE_WITHDRAWN', 'withdrawn'],
]);
const MISSING = new Set(['CONTRACT_NOT_FOUND', 'NOT_PARTY']);

/** 초대 조회로는 알 수 없어 계약 상세를 읽어야 하는지: 이미 받거나 거절했거나, 서버가 지금 상태가 아니라고 함 */
export function needsDetail(handled: boolean, inviteFailure: Failure): boolean {
  return handled || inviteFailure?.code === 'INVALID_STATE';
}

/** 서버가 답을 정한 실패(끝난 초대, 로그인 풀림, 상태 바뀜). 이때는 초대를 다시 읽지 않는다 */
export function settledFailure(failure: Failure): boolean {
  if (!failure) return false;
  const code = failure.code ?? '';
  return CLOSED.has(code) || MISSING.has(code) || code === 'INVALID_STATE' || signedOut(failure) !== null;
}

function signedOut(failure: Failure): OpenStage | null {
  if (failure?.code === 'SESSION_REPLACED') return { kind: 'signedOut', replaced: true };
  if (failure?.code === 'UNAUTHENTICATED' || failure?.status === 401) return { kind: 'signedOut', replaced: false };
  return null;
}

export function openStage(input: Input): OpenStage {
  const { handled, hasInvite, inviteFailure, actionFailure, detail, detailFailure, acceptedAs } = input;
  const out = signedOut(actionFailure) ?? signedOut(inviteFailure) ?? signedOut(detailFailure);
  if (out) return out;

  if (needsDetail(handled, inviteFailure)) {
    const stage = detail ? detailStage(detail) : null;
    // 받은 적이 없으면(상세를 읽은 적도, 이번에 받은 적도 없음) 당사자가 아니라는 답은 내가 거절했다는 뜻이다
    const joined = acceptedAs !== null || (stage !== null && stage.kind !== 'loading');
    if (detailFailure?.code === 'NOT_PARTY' && !joined) return { kind: 'declined' };
    // 서버가 볼 수 없는 약속이라고 했으면, 남아 있는 상세나 방금 받은 것으로 연결됨을 그리지 않는다
    if (MISSING.has(detailFailure?.code ?? '')) return { kind: 'missing' };
    // 받기 전에 읽어 둔 옛 상세면 새로 읽을 때까지 기다린다
    if (stage && stage.kind !== 'loading') return stage;
    if (acceptedAs) return { kind: 'connected', write: acceptedAs === 'BORROWER', offerArrived: false };
    if (detailFailure) return { kind: 'failed' };
    return { kind: 'loading' };
  }

  const code = inviteFailure?.code ?? '';
  const closed = CLOSED.get(actionFailure?.code ?? '') ?? CLOSED.get(code);
  if (closed) return { kind: 'closed', reason: closed };
  if (MISSING.has(actionFailure?.code ?? '') || MISSING.has(code)) return { kind: 'missing' };
  // 보는 도중 다시 읽기가 잠깐 실패한 것은 알리지 않는다
  if (hasInvite) return { kind: 'confirm' };
  return { kind: inviteFailure ? 'failed' : 'loading' };
}

function detailStage(detail: Detail): OpenStage {
  if (detail.method === 'INVITE') {
    if (detail.status === 'WAITING_PEER') return detail.myAction === 'CONFIRM_PEER' ? { kind: 'loading' } : { kind: 'elsewhere', to: 'invite' };
    if (detail.status === 'CANCELLED') {
      if (detail.endReason === 'INVITE_EXPIRED') return { kind: 'closed', reason: 'expired' };
      if (detail.endReason === 'INVITE_WITHDRAWN') return { kind: 'closed', reason: 'withdrawn' };
      if (detail.endReason === 'INVITE_DECLINED') return { kind: 'declined' };
    }
  }
  // 받은 뒤의 구역과 갈 곳은 보낸 쪽(F2b s3)과 같은 규칙
  const stage = inviteStage(detail);
  if (stage.kind === 'section') return { kind: 'connected', write: stage.write, offerArrived: stage.offerArrived };
  if (stage.kind === 'elsewhere') return { kind: 'elsewhere', to: stage.to === 'open' ? 'invite' : stage.to };
  return { kind: 'elsewhere', to: 'contract' };
}

/** s2 의 「내 역할」 글 */
export function roleText(role: ContractDetail['myRole']): string {
  return role === 'LENDER' ? '빌려주는 사람' : '빌리는 사람';
}
