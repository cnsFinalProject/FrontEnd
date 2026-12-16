// F2a s2~s5 상태 → 구역, 알림창, 다시 읽기 간격 (순수 함수), 주인 진성민
// 계약 상세(API-CTR-02)의 status, myAction, endReason, endedByRole 로만 고른다. 화면은 계산하지 않고 서버 값을 따른다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import type { ContractDetail } from '../../../../../types/index.ts';

/** 피그마 F2a 구역. s1(방식 고르기)은 다른 주소(/connect) */
export type ConnectSection = 's2' | 's3' | 's4' | 's5';

export type ConnectStage =
  /** 구역을 그린다. offerArrived = s5 에서 상대가 조건을 보냄(띠 「하린님이 조건을 보냈어요」) */
  | { kind: 'section'; section: ConnectSection; offerArrived: boolean }
  /** 3분이 지남 → a1 */
  | { kind: 'expired' }
  /** 상대가 끝냄(아니라고 함, 끊음) → a2 */
  | { kind: 'peerEnded'; reason: 'CONNECT_REJECTED' | 'CONNECT_CANCELLED' }
  /** 내가 끝냄(다른 기기, 새로고침 뒤 다시 연 경우 포함) → /connect/failed (F2e) */
  | { kind: 'iEnded' }
  /** 연결 단계를 지났거나 연결 단계가 아닌 이유로 끝남(SIGNING, CANCEL_AGREED, UNSENT_24H, 초대 종료 등) → /contract/[id] */
  | { kind: 'elsewhere' }
  /** QR 을 띄운 빌려주는 사람 화면이 아님 → scan = QR 을 찍은 쪽(F2d), contract = 초대 연결 등(/contract/[id]) */
  | { kind: 'otherFlow'; to: 'scan' | 'contract' };

type StageInput = Pick<ContractDetail, 'status' | 'myAction' | 'endReason' | 'myRole'> &
  Partial<Pick<ContractDetail, 'endedByRole' | 'method'>>;

export function connectStage(detail: StageInput): ConnectStage {
  // 이 화면(/connect/qr)은 QR 을 띄운 빌려주는 사람 것이다(F-CTR-05). 다른 흐름의 계약 번호로 열리면 맞는 곳으로
  if (detail.method !== undefined && detail.method !== 'QR') return { kind: 'otherFlow', to: 'contract' };
  if (detail.myRole !== 'LENDER') {
    // 빌리는 사람은 연결 단계일 때만 찍는 쪽 화면(F2d), 그 밖은 약속 상세
    const connecting = detail.status === 'WAITING_PEER' || detail.status === 'PEER_JOINED' || detail.status === 'PEER_CONFIRMED';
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
        return byPeer ? { kind: 'peerEnded', reason: detail.endReason } : { kind: 'iEnded' };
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

/** 도착 띠를 보여 주는 시간. 띠를 누르거나 이 시간이 지나면 다음 구역으로 넘긴다 */
export const ARRIVAL_MS = 3_000;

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

/** 화면에 보이는 구역(shown), 띄운 도착 띠(arrival), 마지막으로 본 서버 구역(seen) */
export type SectionView = {
  shown: ConnectSection | null;
  arrival: { kind: Arrival; at: number } | null;
  seen: ConnectSection | null;
};

export const EMPTY_VIEW: SectionView = { shown: null, arrival: null, seen: null };

/**
 * 서버 구역(next)이 바뀌었을 때 다음 화면 상태. 처음이면 바로 그 구역(새로고침하면 띠 없이 지금 구역).
 * 상대가 한 일로 앞 구역에 가면 지금 구역을 둔 채 띠를 띄우고(이미 띠가 있으면 그 시각 그대로), 그 밖은 바로 넘긴다
 */
export function followSection(view: SectionView, next: ConnectSection, now: number): SectionView {
  if (view.shown === null || next === view.shown) return { shown: next, arrival: null, seen: next };
  const kind = arrivalBetween(view.shown, next);
  if (kind && isAhead(view.shown, next)) return { shown: view.shown, arrival: view.arrival ?? { kind, at: now }, seen: next };
  return { shown: next, arrival: null, seen: next };
}

/** 띠를 누르거나 ARRIVAL_MS 가 지나면 마지막 서버 구역으로 넘긴다 */
export function advanceSection(view: SectionView): SectionView {
  return { shown: view.seen ?? view.shown, arrival: null, seen: view.seen };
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
