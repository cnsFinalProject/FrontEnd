// 협상(F3a, F3b) 상태 → 구역, 다시 읽기 간격, 도착 띠 (순수 함수), 주인 진성민
// 계약 상세(API-CTR-02)의 status, myRole, myAction, latestOffer, counterRemaining 으로만 고른다. 화면은 계산하지 않고 서버 값을 따른다.
// 구역 이름은 두 역할이 같이 쓴다:
//   write    = 내가 쓸 차례(PROPOSE). F3a s1 첫 제안, 또는 내 제안을 거둔 뒤나 합의를 푼 뒤(API-CTR-21) 다시 쓰기
//   sent     = 내 제안이 답을 기다림(WAIT_OFFER + 내 PROPOSED). F3a s2(1차), s5(역제안), F3b s3
//   received = 상대 제안에 답할 차례(RESPOND_OFFER). F3a s3, F3b s1(1차), s4(3차 이상)
//   waiting  = 상대 차례인데 열린 내 제안이 없음. F3b 첫 제안 전(F2a s5 와 같은 기다림), 상대가 제안을 거둔 뒤(MISSING.md M7)
// F3a s4, F3b s2(역제안 쓰기)는 주소나 서버 상태가 아니라 received 위의 화면 안 상태다(useNegotiateFlow 의 writingCounter).
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import type { ContractDetail, Offer } from '../../../../types/index.ts';
import { emptyView, followArrival, type SectionView } from '../../../connect/shared/arrival.ts';

export type NegotiateSection = 'write' | 'sent' | 'received' | 'waiting';

export type NegotiateStage =
  /**
   * 구역을 그린다. counter = 이 구역의 제안이 역제안인지(write: 보낼 제안, sent: 보낸 제안, received: 늘 상대 제안이라 round > 1 인지),
   * peerWithdrew = 상대가 제안을 거둬 기다리는 중(waiting)
   */
  | { kind: 'section'; section: NegotiateSection; counter: boolean; peerWithdrew: boolean }
  /** 합의됨(SIGNING) → 서명 /contract/[id]/sign */
  | { kind: 'signing' }
  /** 협상 종료(ENDED). mySafetyStop 이면 서명 쪽 멈춤 화면(F4b, F4m)으로 */
  | { kind: 'ended'; mySafetyStop: boolean }
  /** 아직 연결 단계 → qr(F2a), scan(F2d), invite(초대를 보낸 쪽 F2b. 받기 전인 쪽은 상세를 볼 수 없어 여기까지 오지 않는다) */
  | { kind: 'connecting'; to: 'qr' | 'scan' | 'invite' }
  /** 서명 뒤 단계(송금 대기, 상환 중, 취소 등) → 약속 상세 /contract/[id] */
  | { kind: 'elsewhere' };

type StageInput = Pick<ContractDetail, 'status' | 'myRole' | 'myAction' | 'method'> &
  Partial<Pick<ContractDetail, 'latestOffer' | 'endReason' | 'endedByRole'>>;

export function negotiateStage(detail: StageInput): NegotiateStage {
  switch (detail.status) {
    case 'NEGOTIATING':
      return { kind: 'section', ...negotiatingSection(detail) };
    case 'SIGNING':
      return { kind: 'signing' };
    case 'ENDED':
      return { kind: 'ended', mySafetyStop: detail.endReason === 'SAFETY_STOP' && detail.endedByRole === detail.myRole };
    case 'WAITING_PEER':
    case 'PEER_JOINED':
    case 'PEER_CONFIRMED':
      if (detail.method !== 'QR') return { kind: 'connecting', to: 'invite' };
      return { kind: 'connecting', to: detail.myRole === 'LENDER' ? 'qr' : 'scan' };
    default:
      return { kind: 'elsewhere' };
  }
}

function negotiatingSection(detail: StageInput): { section: NegotiateSection; counter: boolean; peerWithdrew: boolean } {
  const latest = detail.latestOffer ?? null;
  const mine = latest !== null && latest.proposerRole === detail.myRole;
  const live = latest !== null && latest.status === 'PROPOSED';
  if (detail.myAction === 'PROPOSE') {
    // 상대 제안이 있었거나(역제안을 거둠) 2차 이상이거나, 내 1차가 합의된 뒤 풀렸으면(API-CTR-21) 다음 제안은 역제안
    const counter = latest !== null && (!mine || latest.round > 1 || latest.status === 'ACCEPTED');
    return { section: 'write', counter, peerWithdrew: false };
  }
  if (detail.myAction === 'RESPOND_OFFER' && latest && live && !mine) {
    return { section: 'received', counter: latest.round > 1, peerWithdrew: false };
  }
  if (latest && live && mine) return { section: 'sent', counter: latest.round > 1, peerWithdrew: false };
  return { section: 'waiting', counter: false, peerWithdrew: latest !== null && !mine && latest.status === 'WITHDRAWN' };
}

/** 내 제안을 기다리는 동안(WAIT_OFFER) 다시 읽기 5초. F2a 조건 기다림과 같음(실시간 RT-06, 07 전, src/api/MISSING.md) */
export const WAIT_OFFER_REFETCH_MS = 5_000;

/** 지금 상세를 보고 다시 읽기 간격. 협상 중 WAIT_OFFER 만 5초, 그 밖(내 차례, 끝남, 아직 못 읽음)은 멈춤 */
export function negotiateRefetchInterval(detail: Pick<ContractDetail, 'status' | 'myAction'> | undefined): number | false {
  if (detail?.status === 'NEGOTIATING' && detail.myAction === 'WAIT_OFFER') return WAIT_OFFER_REFETCH_MS;
  return false;
}

/** 화면에 보이는 구역. agreed = 상대가 합의해 서명으로 넘어가기 직전(띠 「도윤님이 합의했어요」 뒤 /sign) */
export type ShownSection = NegotiateSection | 'agreed';

/** 상대가 한 일로 넘어갈 때 띄우는 도착 띠. offer = 제안이 옴, agreed = 상대가 합의함 */
export type NegotiateArrival = 'offer' | 'agreed';

export type NegotiateView = SectionView<ShownSection, NegotiateArrival>;

export const EMPTY_NEGOTIATE_VIEW: NegotiateView = emptyView();

/** 서버 상태 → 보일 구역. 구역이 없으면(끝남, 다른 단계) null */
export function shownSectionOf(stage: NegotiateStage | null): ShownSection | null {
  if (!stage) return null;
  if (stage.kind === 'section') return stage.section;
  if (stage.kind === 'signing') return 'agreed';
  return null;
}

/**
 * 띠가 필요한 이동: 기다리던 구역(sent, waiting)에서 상대 제안이 옴(received) → offer, 보낸 제안에 상대가 합의(agreed) → agreed.
 * 내가 한 일(보내기, 거두기)로 바뀌는 이동과 뒤로 가는 이동은 바로 넘긴다
 */
export function negotiateArrivalBetween(shown: ShownSection, next: ShownSection): NegotiateArrival | null {
  if ((shown === 'sent' || shown === 'waiting') && next === 'received') return 'offer';
  if (shown === 'sent' && next === 'agreed') return 'agreed';
  return null;
}

/** 서버 구역이 바뀌었을 때 다음 화면 상태(연결 공통 규칙 followArrival, 띠 3초) */
export function followNegotiate(view: NegotiateView, next: ShownSection, now: number): NegotiateView {
  return followArrival(view, next, now, negotiateArrivalBetween);
}

/**
 * 받은 제안이 거둬졌다는 토스트를 띄울지(MISSING.md M7, 추천안). 답하던 중(received)에 상대가 거둬 기다림(waiting)이 됐을 때만.
 * 처음 열었을 때 이미 거둬져 있으면 띄우지 않는다(기다림 글이 대신 알림)
 */
export function peerWithdrewWhileAnswering(previous: ShownSection | null, stage: NegotiateStage | null): boolean {
  return previous === 'received' && stage?.kind === 'section' && stage.section === 'waiting' && stage.peerWithdrew;
}

/** 역제안을 더 보낼 수 없는지. 서버 값이 0 일 때만(null 은 모름이라 막지 않음). 사용자 12.17 결정 1 */
export function counterUsedUp(counterRemaining: number | null | undefined): boolean {
  return counterRemaining === 0;
}

/**
 * 쓰기 구역(내가 거둔 뒤 다시 내 차례)에서 역제안을 더 보낼 수 없는지. 이 구역에는 답할 상대 제안이 없어 a1(합의하거나 거절만)을 띄울 수 없으므로
 * 화면은 보내기를 막고 그 자리에 안내와 「홈으로」를 둔다. 받은 제안 구역(역제안 쓰는 중 포함)은 a1 로 간다
 */
export function writeBlockedByCounter(stage: NegotiateStage, counterRemaining: number | null | undefined): boolean {
  return stage.kind === 'section' && stage.section === 'write' && stage.counter && counterUsedUp(counterRemaining);
}

/**
 * 내가 거둬서 다시 내 차례인 제안(F3f s3 「다시 내 차례예요」). 첫 제안 전이거나, 역제안을 다 써서 다시 보낼 수 없으면 null(쓰기 구역이 막고 안내).
 * 서버 상세로만 정한다. 그래서 거둔 직후와 나갔다 돌아온 뒤가 같다
 */
export function withdrawnByMe(detail: StageInput & Partial<Pick<ContractDetail, 'counterRemaining'>>): Offer | null {
  const stage = negotiateStage(detail);
  const latest = detail.latestOffer ?? null;
  if (stage.kind !== 'section' || stage.section !== 'write') return null;
  if (!latest || latest.proposerRole !== detail.myRole || latest.status !== 'WITHDRAWN') return null;
  return writeBlockedByCounter(stage, detail.counterRemaining) ? null : latest;
}
