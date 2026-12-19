// F2a s2~s5 상태 → 구역, 알림창, 다시 읽기 간격 (순수 함수), 주인 진성민
// 계약 상세(API-CTR-02)의 status, myAction, endReason, endedByRole 로만 고른다. 화면은 계산하지 않고 서버 값을 따른다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import type { ContractDetail } from '../../../../../types/index.ts';
import { emptyView, followArrival, type SectionView as ArrivalView } from '../../../shared/arrival.ts';

/** 피그마 F2a 구역. s1(방식 고르기)은 다른 주소(/connect) */
export type ConnectSection = 's2' | 's3' | 's4' | 's5';

export type ConnectStage =
  /** 구역을 그린다. offerArrived = s5 에서 상대가 조건을 보냄(띠 「하린님이 조건을 보냈어요」) */
  | { kind: 'section'; section: ConnectSection; offerArrived: boolean }
  /** 3분이 지남 → 찍기 전(s2)을 보는 도중이면 a1, 찍힌 뒤(s3, s4)이거나 열었을 때 이미 지났으면 F2e s3 (expiredBeforeScan) */
  | { kind: 'expired' }
  /** 상대가 끝냄(아니라고 함, 끊음) → 보는 도중이면 a2, 열었을 때 이미 끝났으면 F2e s2 */
  | { kind: 'peerEnded'; reason: 'CONNECT_REJECTED' | 'CONNECT_CANCELLED' }
  /** 내가 끝냄(다른 기기, 새로고침 뒤 다시 연 경우 포함) → /connect/failed (F2e s1, reason 과 by=ME 를 넘김) */
  | { kind: 'iEnded'; reason: 'CONNECT_REJECTED' | 'CONNECT_CANCELLED' }
  /** 연결 단계를 지났거나 연결 단계가 아닌 이유로 끝남(SIGNING, CANCEL_AGREED, UNSENT_24H, 초대 종료 등) → /contract/[id] */
  | { kind: 'elsewhere' }
  /** QR 을 띄운 빌려주는 사람 화면이 아님 → scan = QR 을 찍은 쪽(F2d), invite = 아직 연결 단계인 초대(F2b), contract = 그 밖(/contract/[id]) */
  | { kind: 'otherFlow'; to: 'scan' | 'invite' | 'contract' };

type StageInput = Pick<ContractDetail, 'status' | 'myAction' | 'endReason' | 'myRole'> &
  Partial<Pick<ContractDetail, 'endedByRole' | 'method'>>;

export function connectStage(detail: StageInput): ConnectStage {
  // 이 화면(/connect/qr)은 QR 을 띄운 빌려주는 사람 것이다(F-CTR-05). 다른 흐름의 계약 번호로 열리면 맞는 곳으로
  const connecting = detail.status === 'WAITING_PEER' || detail.status === 'PEER_JOINED' || detail.status === 'PEER_CONFIRMED';
  if (detail.method !== undefined && detail.method !== 'QR') return { kind: 'otherFlow', to: connecting ? 'invite' : 'contract' };
  if (detail.myRole !== 'LENDER') {
    // 빌리는 사람은 연결 단계일 때만 찍는 쪽 화면(F2d), 그 밖은 약속 상세
    return { kind: 'otherFlow', to: connecting ? 'scan' : 'contract' };
  }
  switch (detail.status) {
    case 'WAITING_PEER':
      return { kind: 'section', section: 's2', offerArrived: false };
    case 'PEER_JOINED':
      return { kind: 'section', section: 's3', offerArrived: false };
    case 'PEER_CONFIRMED':
      return { kind: 'section', section: 's4', offerArrived: false };
    case 'NEGOTIATING':
      return { kind: 'section', section: 's5', offerArrived: detail.myAction === 'RESPOND_OFFER' };
    case 'CANCELLED': {
      if (detail.endReason === 'CONNECT_EXPIRED') return { kind: 'expired' };
      if (detail.endReason === 'CONNECT_REJECTED' || detail.endReason === 'CONNECT_CANCELLED') {
        const byPeer = detail.endedByRole != null && detail.endedByRole !== detail.myRole;
        return byPeer ? { kind: 'peerEnded', reason: detail.endReason } : { kind: 'iEnded', reason: detail.endReason };
      }
      // 연결 단계가 아닌 이유(서명 뒤 합의 취소, 24시간 미송금, 초대 종료 등)는 F2e 가 아니라 약속 상세가 보여 준다
      return { kind: 'elsewhere' };
    }
    default:
      return { kind: 'elsewhere' };
  }
}

/** 연결 중 다시 읽기 3초, 연결 뒤 조건 기다림 5초 (실시간 4.1.5 전, src/api/MISSING.md) */
export const CONNECTING_REFETCH_MS = 3_000;
export const WAIT_OFFER_REFETCH_MS = 5_000;

/** 지금 상세를 보고 다시 읽기 간격. 아직 없으면(첫 조회 전) 3초, 끝났거나 다음 단계로 갔으면 멈춤(false) */
export function connectRefetchInterval(detail: Pick<ContractDetail, 'status' | 'myAction'> | undefined): number | false {
  if (!detail) return CONNECTING_REFETCH_MS;
  if (detail.status === 'WAITING_PEER' || detail.status === 'PEER_JOINED' || detail.status === 'PEER_CONFIRMED') {
    return CONNECTING_REFETCH_MS;
  }
  if (detail.status === 'NEGOTIATING' && detail.myAction === 'WAIT_OFFER') return WAIT_OFFER_REFETCH_MS;
  return false;
}

/** 상대 행동 도착(피그마 하단 고정 영역 띠). peerJoined = 구역 2 「QR을 찍었어요」, peerConfirmed = 구역 3 「「맞아요」를 눌렀어요」 */
export type Arrival = 'peerJoined' | 'peerConfirmed';

const RANK: Record<ConnectSection, number> = { s2: 2, s3: 3, s4: 4, s5: 5 };

/**
 * 보이는 구역(shown)에서 서버 구역(next)으로 넘어갈 때 띠가 필요한지.
 * 상대가 한 일로 넘어갈 때만 띠를 띄운다(s2 → s3, s4 / s3 → s4). 내가 누른 맞아요(s4 → s5)와 뒤로 가는 경우(INVALID_STATE 뒤 다시 고름)는 바로 넘긴다
 */
export function arrivalBetween(shown: ConnectSection, next: ConnectSection): Arrival | null {
  if (shown === 's2' && (next === 's3' || next === 's4')) return 'peerJoined';
  if (shown === 's3' && next === 's4') return 'peerConfirmed';
  return null;
}

/** next 가 shown 보다 앞 구역인지 */
export function isAhead(shown: ConnectSection, next: ConnectSection): boolean {
  return RANK[next] > RANK[shown];
}

/** F2a 화면 상태(보이는 구역, 띠, 마지막 서버 구역). 규칙은 연결 공통(../../../shared/arrival.ts) */
export type SectionView = ArrivalView<ConnectSection, Arrival>;

export const EMPTY_VIEW: SectionView = emptyView();

/** 서버 구역이 바뀌었을 때 다음 화면 상태(F2a 구역 규칙으로 followArrival) */
export function followSection(view: SectionView, next: ConnectSection, now: number): SectionView {
  return followArrival(view, next, now, (shown, to) => (isAhead(shown, to) ? arrivalBetween(shown, to) : null));
}

/**
 * 3분 지남(CONNECT_EXPIRED)을 그 자리 a1 「QR은 3분 안에 찍어야 해요」로 받을지. seen = 끝나기 전 마지막으로 본 서버 구역.
 * 명세상 연결은 QR 을 처음 연 때부터 3분 뒤 만료이고(API-CTR-05) 상대가 찍은 뒤(PEER_JOINED, PEER_CONFIRMED)에도 expiresAt 이 있다
 * (v0.6.30 ContractDetail.expiresAt). a1 글은 찍기 전 만료에만 맞으므로 s2(QR 기다림)를 보던 중일 때만 a1, 찍힌 뒤면 F2e s3.
 * 상대가 만료 직전에 찍으면 다시 읽기(3초) 사이에 PEER_JOINED 를 건너뛰고 끝난 상세가 올 수 있어, 마지막 구역이 s2 여도
 * 끝난 상세에 joinedAt(상대가 찍은 시각)이 있으면 찍힌 뒤로 본다
 */
export function expiredBeforeScan(seen: ConnectSection | null, joinedAt: string | null | undefined): boolean {
  return seen === 's2' && !joinedAt;
}

/**
 * 3분 지남을 F2e 로 보낼 때 QR 이 찍힌 뒤였는지(F2e 라벨 줄 「연결을 마치기 전에 3분이 지났어요」, 주소 값 scanned=1).
 * 상세에 joinedAt(상대가 찍은 시각)이 있으면 찍힌 뒤(마지막 구역이 s2 여도, expiredBeforeScan 과 같은 이유).
 * 없으면 보는 도중일 때 마지막으로 본 서버 구역(s3, s4 면 찍힌 뒤), 열었을 때 이미 끝나 있었으면(seen null) 찍기 전
 */
export function expiredAfterScan(seen: ConnectSection | null, joinedAt: string | null | undefined): boolean {
  if (joinedAt) return true;
  return seen !== null && seen !== 's2';
}

/**
 * 열어 둔 QR 을 닫으려 할 때(뒤로, 「비대면 계약으로 바꾸기」) 방금 다시 읽은 상세로 정한다.
 * 서버가 아직 기다리는 중(WAITING_PEER)이면 끊기(API-CTR-10)를 보내고, 상대가 그새 찍었으면(PEER_JOINED 등) 확인 없이 끊지 않고
 * 서버 구역으로 넘긴다(끊기는 s3 「연결 끊기」 a4 로만). 상세를 못 읽었으면 그대로 둔다
 */
export function closeQrDecision(fresh: Pick<ContractDetail, 'status'> | undefined): 'cancel' | 'advance' | 'stay' {
  if (!fresh) return 'stay';
  return fresh.status === 'WAITING_PEER' ? 'cancel' : 'advance';
}
