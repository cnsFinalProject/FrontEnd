// F2b s2, s3 상태 → 구역, 알림창, 갈 곳, 남은 시간 (순수 함수), 주인 진성민
// 계약 상세(API-CTR-02)로만 고른다. 시간이 다 됐는지도 서버 답(INVITE_EXPIRED)으로만 정한다(폰 시계로 끝내지 않음).
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import type { ContractDetail } from '../../../../../types/index.ts';
import { emptyView, followArrival, type SectionView } from '../../../shared/arrival.ts';

/** 피그마 F2b 구역. s1(아이디로 찾기)은 주소에 계약 번호가 없을 때 */
export type InviteSection = 's2' | 's3';

export type InviteStage =
  /** 구역을 그린다. write = s3 에서 내가 조건을 쓸 차례(빌리는 사람이 보낸 초대), offerArrived = s3 에서 상대가 조건을 보냄 */
  | { kind: 'section'; section: InviteSection; write: boolean; offerArrived: boolean }
  /** 3분 지남(INVITE_EXPIRED), 상대가 거절(INVITE_DECLINED) → 보는 도중이면 a4, a5, 열었을 때 이미 끝났으면 F2e */
  | { kind: 'ended'; reason: 'INVITE_EXPIRED' | 'INVITE_DECLINED' }
  /** 거둔 초대 → 홈. F2e 에 이 경우의 그림이 없고, 확인창에서 이미 설명을 읽었다 */
  | { kind: 'withdrawn' }
  /** 이 화면 것이 아님: open = 내가 받은 초대(F2c), qr = 띄운 QR(F2a), scan = 찍은 QR(F2d), negotiate = 협상이 더 진행됨, contract = 그 뒤 단계 */
  | { kind: 'elsewhere'; to: 'open' | 'qr' | 'scan' | 'negotiate' | 'contract' };

type StageInput = Pick<ContractDetail, 'status' | 'myAction' | 'endReason' | 'myRole' | 'method'> &
  Partial<Pick<ContractDetail, 'endedByRole' | 'latestOffer'>>;

export function inviteStage(detail: StageInput): InviteStage {
  if (detail.method === 'QR') return { kind: 'elsewhere', to: detail.myRole === 'LENDER' ? 'qr' : 'scan' };
  switch (detail.status) {
    case 'WAITING_PEER':
    case 'PEER_JOINED':
    case 'PEER_CONFIRMED':
      // 초대받은 쪽은 보낸 사람을 확인할 차례(CONFIRM_PEER, src/api/MISSING.md 「초대받은 사람의 연결 대기 할 일」)
      if (detail.myAction === 'CONFIRM_PEER') return { kind: 'elsewhere', to: 'open' };
      return { kind: 'section', section: 's2', write: false, offerArrived: false };
    case 'NEGOTIATING': {
      const first = detail.latestOffer == null;
      if (detail.myRole === 'BORROWER') {
        return detail.myAction === 'PROPOSE' && first
          ? { kind: 'section', section: 's3', write: true, offerArrived: false }
          : { kind: 'elsewhere', to: 'negotiate' };
      }
      if (detail.myAction === 'RESPOND_OFFER') return { kind: 'section', section: 's3', write: false, offerArrived: true };
      return first ? { kind: 'section', section: 's3', write: false, offerArrived: false } : { kind: 'elsewhere', to: 'negotiate' };
    }
    case 'SIGNING':
    case 'ENDED':
      return { kind: 'elsewhere', to: 'negotiate' };
    case 'CANCELLED':
      if (detail.endReason === 'INVITE_EXPIRED') return { kind: 'ended', reason: 'INVITE_EXPIRED' };
      if (detail.endReason === 'INVITE_DECLINED') {
        // 내가 거절한 초대(받은 쪽)면 다시 초대하기를 보이지 않는다
        return detail.endedByRole === detail.myRole ? { kind: 'withdrawn' } : { kind: 'ended', reason: 'INVITE_DECLINED' };
      }
      if (detail.endReason === 'INVITE_WITHDRAWN') return { kind: 'withdrawn' };
      return { kind: 'elsewhere', to: 'contract' };
    default:
      return { kind: 'elsewhere', to: 'contract' };
  }
}

/** 도착 띠. accepted = 「하린님이 「맞아요, 시작할게요」를 눌렀어요」 */
export type InviteArrival = 'accepted';
export type InviteView = SectionView<InviteSection, InviteArrival>;
export const EMPTY_INVITE_VIEW: InviteView = emptyView();

/** 서버 구역이 바뀌었을 때 다음 화면 상태. 기다리다(s2) 상대가 받으면(s3) 띠를 3초 띄운다. 열었을 때 이미 받았으면 바로 s3 */
export function followInvite(view: InviteView, next: InviteSection, now: number): InviteView {
  return followArrival(view, next, now, (shown, to) => (shown === 's2' && to === 's3' ? 'accepted' : null));
}

/** 초대 유효 시간 3분(API-CTR-04) */
export const INVITE_TTL_MS = 3 * 60_000;

/**
 * 화면에 보일 남은 시간. 서버가 준 만료 시각(expiresAt)을 폰 시계로 잰다. 폰 시계가 느려도 3분을 넘겨 보이지 않고, 빨라도 0 아래로 가지 않는다.
 * 0 이어도 끝난 것으로 보지 않는다(화면은 상세를 한 번 바로 다시 읽고, 끝남은 서버 답으로만). 시각이 없으면 null(줄 숨김)
 */
export function inviteRemaining(expiresAt: number | null, now: number): number | null {
  return expiresAt === null ? null : Math.min(INVITE_TTL_MS, Math.max(0, expiresAt - now));
}

/**
 * 거두기(API-CTR-10)가 실패한 뒤. fresh 는 훅이 다시 읽은 상세.
 * - close: 서버 상태가 이미 바뀌었음(상대가 받음, 거절함, 만료, 실은 거둬짐). 확인창만 닫고 새 상태가 말하게 한다(오류 토스트 없음)
 * - notice: 아직 기다리는 중이거나 다시 읽지 못함. 확인창을 닫고 실패를 알린다
 */
export function afterWithdrawFailure(fresh: StageInput | undefined): 'close' | 'notice' {
  if (!fresh) return 'notice';
  const stage = inviteStage(fresh);
  return stage.kind === 'section' && stage.section === 's2' ? 'notice' : 'close';
}
