// 협상(F3a~F3f) 목업 데이터와 상태, 주인 진성민
// API-CTR-15~19 를 흉내 내는 메모리 저장소. 앱을 새로 열거나 DEV 패널 「협상 목업 처음으로」(resetNegotiateMock)를 누르면 처음으로 돌아간다.
// 연결 목업(connect.ts)이 NEGOTIATING 으로 만든 계약은 협상 요청이나 상대 흉내가 처음 닿을 때 이 저장소로 옮겨 오고(adopt),
// 그 뒤로는 이 저장소가 그 계약의 상세(API-CTR-02)를 준다. 옮기기 전에는 연결 목업 값을 그대로 보여 준다(남은 역제안 수만 5 로 채움, MISSING.md M6).
// 바로 열어 보는 시작 번호(NEGOTIATE_SEED_IDS)도 둔다: /contract/3001/negotiate 처럼 주소로 연다. 사람은 피그마와 같게 이하린(빌리는 사람) ↔ 박도윤(빌려주는 사람).
// 시각은 실제 시계(Date.now)로 잰다(연결 목업과 같음). 상대가 할 일은 simulateNegotiatePeer 로 한다(DEV 패널).
// devState 스위치는 저장된 상태를 바꾸지 않고 요청이나 읽기 때만 덮어써서, 끄면 원래대로 돌아간다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { apiError } from '../../client.ts';
import { kstDateOf } from '../../../domain/dates.ts';
import { monthlyDate, offerTermsProblem, scheduleFromDue } from '../../../domain/schedule.ts';
import type { DevFlags } from '../../../store/devState.ts';
import type {
  AgreeRequest,
  AgreeResult,
  ApiError,
  ContractDetail,
  EndNegotiationRequest,
  EndNegotiationResult,
  EndReason,
  InstallmentList,
  Offer,
  OfferHistory,
  OfferRequest,
  OfferResult,
  OfferTerms,
  PartyRole,
  WithdrawOfferResult,
} from '../../../types/index.ts';
import { getConnectContract, harinFirstOffer, OFFER_TTL_MS, resetConnectMock } from './connect.ts';
import { contractFixtures, doyunAsPeer, harinAsPeer, homeInstallmentLists, isStoryContract } from './contract.ts';
import { advanceFund, FUND_SEED_IDS, fundedInstallments, fundSeed, fundSeedRole, resetFundStory } from './fundStory.ts';
import { ALL_CHECKED, SIGN_SEED_IDS, signSeed, signSeedRole } from './signSeeds.ts';

/** 두 사람 합쳐 역제안 5번 (API-CTR-15, F-CTR-12) */
export const COUNTER_MAX = 5;
/** 협상 기록을 지우는 날 = 끝난 때 + 30일 (ContractDetail.offersPurgeAt) */
const PURGE_MS = 30 * 24 * 60 * 60_000;
/** 보낼 말 100자 (API-CTR-15) */
const MESSAGE_MAX = 100;

/**
 * 주소로 바로 여는 시작 번호. 화면 구역 확인용이고 홈 목록에는 올리지 않는다.
 * 3001~3006 은 협상 중(3005, 3006 은 내가 제안을 거둔 뒤), 3101~3109 는 끝난 협상(3106 은 비움, F3c = 3101, 3103 / F3d d1 = 3109 / 나머지는 F3f),
 * 3201~3207 은 협상 기록 F3e 확인용(맺은 약속, 거둔 역제안, 기록 지워짐, 회차마다 다른 금액, 오간 제안 없음, 12회차, 내가 거둔 제안만)
 */
export const NEGOTIATE_SEED_IDS = {
  /** F3a s1 이하린, 첫 제안 쓰기 */
  borrowerWrite: 3001,
  /** F3b s1 박도윤, 1차 제안 받음 */
  lenderFirstOffer: 3002,
  /** F3a s3 이하린, 도윤님 역제안 받음 */
  borrowerCountered: 3003,
  /** F3b s4 박도윤, 3차 제안 받음 */
  lenderThirdOffer: 3004,
  /** F3f s3 박도윤, 역제안을 거둔 뒤 다시 내 차례 */
  lenderWithdrawn: 3005,
  /** F3f s3 이하린, 첫 제안을 거둔 뒤 다시 내 차례 */
  borrowerWithdrawn: 3006,
  /** F3c r1 이하린이 거절 */
  endedRejectedByMe: 3101,
  /** F3f 이하린이 서명 전 그만둠 */
  endedQuitByMe: 3102,
  /** F3c r3 이하린 차례에 24시간 지남 */
  endedExpiredMyTurn: 3103,
  /** F3f 박도윤 쪽, 하린님이 거절(이유 보임 「하린님이 거절했어요」) */
  endedRejectedByPeer: 3104,
  /** F3f s1 박도윤 쪽, 하린님 차례에 24시간 지남 */
  endedExpiredPeerTurn: 3105,
  /** F3f 박도윤 쪽, 하린님이 「모르는 사람이에요」로 끊음 */
  endedPeerDeniedByPeer: 3108,
  /** F3d d1 박도윤 쪽, 하린님이 서명 전에 그만둠. 안전 확인에서 멈춘 것도 서버가 상대에게는 QUIT 으로 준다(API v0.6.46) */
  endedQuitByPeer: 3109,
  /** 이하린이 「모르는 사람이에요」로 끊음(F3f 변형 글) */
  endedPeerDeniedByMe: 3107,
  /** F3e 맺은 약속: 박도윤 쪽, 하린님이 2차에 합의하고 서명까지 끝남 */
  recordAgreed: 3201,
  /** F3e 거둔 역제안: 박도윤 쪽, 내 역제안 하나를 거둠. 하린님이 거둔 3차 제안도 있음(화면에는 안 보임) */
  recordWithdrawn: 3202,
  /** F3e a1: 끝난 지 30일이 지나 기록이 지워짐 */
  recordPurged: 3203,
  /** F3e 이하린 쪽, 빌릴 돈과 회차 금액이 바뀐 역제안, 다음 날 끝남 */
  recordUneven: 3204,
  /** F3e 첫 제안 전에 끝남(오간 제안 없음) */
  recordEmpty: 3205,
  /** F3e 12번으로 나눈 역제안(똑같이 나누고 나머지 원은 마지막 회차) */
  recordMany: 3206,
  /** F3e 이하린 쪽, 첫 제안을 거두고 끝남 */
  recordOnlyWithdrawn: 3207,
} as const;

const SEED_IDS = new Set<number>([...Object.values(NEGOTIATE_SEED_IDS), ...Object.values(SIGN_SEED_IDS), ...Object.values(FUND_SEED_IDS)]);

type NegotiateRecord = { detail: ContractDetail; offers: Offer[] };

let records = new Map<number, NegotiateRecord>();
let nextOfferId = 100;
/** 마지막으로 상세를 읽은 협상 계약. DEV 패널 「상대 한 단계(협상)」가 이 번호를 넘긴다 */
let lastViewedId: number | null = null;

/** 목업 상태를 처음으로 되돌린다(테스트, 개발용) */
export function resetNegotiateMock(): void {
  records = new Map();
  nextOfferId = 100;
  lastViewedId = null;
  resetFundStory();
}

/**
 * 연결 목업을 처음으로 되돌릴 때 옮겨 온 협상 기록도 함께 지운다(시작 번호 3001~ 은 그대로).
 * 연결 번호는 5001 부터 다시 매겨지므로, 남겨 두면 새로 만든 연결 계약을 같은 번호의 옛 협상이 가린다. DEV 패널 「연결 목업 처음으로」
 */
export function resetConnectAndAdopted(): void {
  resetConnectMock();
  for (const contractId of [...records.keys()]) if (!SEED_IDS.has(contractId)) records.delete(contractId);
  if (lastViewedId !== null && !SEED_IDS.has(lastViewedId)) lastViewedId = null;
}

const iso = (ms: number) => new Date(ms).toISOString();
const otherRole = (role: PartyRole): PartyRole => (role === 'LENDER' ? 'BORROWER' : 'LENDER');

function fail(code: string, message: string, status: number, extra?: Pick<ApiError, 'details' | 'fieldErrors'>): never {
  const error: ApiError = apiError(code, message, status);
  if (extra?.details) error.details = extra.details;
  if (extra?.fieldErrors) error.fieldErrors = extra.fieldErrors;
  throw error;
}

const conflict = (): never => fail('VERSION_CONFLICT', '내용이 바뀌었어요. 다시 확인해 주세요.', 409);
const notYourTurn = (): never => fail('INVALID_STATE', '지금은 내 차례가 아니에요.', 409);
const invalidState = (detail: ContractDetail): never =>
  fail('INVALID_STATE', '지금 상태에서는 할 수 없어요.', 409, { details: { status: detail.status } });

// ─── 시작 번호 만들기 ───────────────────────────────────

function terms(amount: number, dueDate: string, count: number): OfferTerms {
  return { amount, dueDate, installments: scheduleFromDue(amount, dueDate, count) };
}

/** 피그마 F3a s3, F3b s1 의 도윤 역제안: 3월 31일까지 3회(1/31, 2/28, 3/31) */
function doyunCounter(offerId: number, at: string): Offer {
  return {
    offerId,
    round: 2,
    proposerRole: 'LENDER',
    terms: terms(300_000, '2027-03-31', 3),
    message: '3월 말까지 갚아 주면 좋겠어요',
    changedFields: ['dueDate', 'installments'],
    status: 'PROPOSED',
    createdAt: at,
    respondedAt: null,
  };
}

/** 피그마 F3a s4, F3b s4 의 하린 3차 제안: 4월 15일까지 3회(2/15, 3/15, 4/15) */
function harinThird(offerId: number, at: string): Offer {
  return {
    offerId,
    round: 3,
    proposerRole: 'BORROWER',
    terms: terms(300_000, '2027-04-15', 3),
    message: '월급날이 15일이라 4월 15일까지 갚을게요',
    changedFields: ['dueDate', 'installments'],
    status: 'PROPOSED',
    createdAt: at,
    respondedAt: null,
  };
}

const answered = (offer: Offer, status: Offer['status'], at: string): Offer => ({ ...offer, status, respondedAt: at });

function seedDetail(contractId: number, myRole: PartyRole, now: number): ContractDetail {
  const connected = iso(now - 20 * 60_000);
  return {
    contractId,
    contractNo: null,
    method: 'QR',
    status: 'NEGOTIATING',
    endReason: null,
    myRole,
    myAction: 'WAIT_OFFER',
    version: 3,
    peer: myRole === 'BORROWER' ? doyunAsPeer : harinAsPeer,
    turnRole: 'BORROWER',
    turnExpiresAt: null,
    latestOffer: null,
    counterRemaining: COUNTER_MAX,
    joinedAt: connected,
    expiresAt: null,
    connectedAt: connected,
    endedAt: null,
    endedByRole: null,
    closedAt: null,
    offersPurgeAt: null,
    pendingCancel: null,
    pendingChange: null,
  };
}

/** 24시간 지나 끝난 협상: 마지막 제안을 끝난 때보다 24시간 먼저 보낸 것으로(「11월 18일 18:40에 보낸 역제안」) */
function expiredSeed(contractId: number, myRole: PartyRole, now: number): NegotiateRecord {
  const { detail } = endedSeed(contractId, myRole, 'EXPIRED', null, 'BORROWER', [], now, COUNTER_MAX - 1);
  const end = detail.endedAt as string;
  const sent = Date.parse(end) - OFFER_TTL_MS;
  const last = answered(doyunCounter(2, iso(sent)), 'EXPIRED', end);
  return { offers: [answered(harinFirstOffer(iso(sent - 3 * 60_000), 1), 'COUNTERED', iso(sent)), last], detail: { ...detail, latestOffer: last } };
}

function endedSeed(
  contractId: number,
  myRole: PartyRole,
  endReason: EndReason,
  endedByRole: PartyRole | null,
  turnRole: PartyRole,
  offers: Offer[],
  now: number,
  counterRemaining: number,
): NegotiateRecord {
  // 마지막 답(2분 전)보다 뒤에 끝난 것으로
  const at = iso(now - 60_000);
  return {
    offers,
    detail: {
      ...seedDetail(contractId, myRole, now),
      status: 'ENDED',
      endReason,
      myAction: 'NONE',
      turnRole,
      latestOffer: offers[offers.length - 1] ?? null,
      counterRemaining,
      endedAt: at,
      endedByRole,
      closedAt: at,
      offersPurgeAt: iso(Date.parse(at) + PURGE_MS),
    },
  };
}

/** F3e 확인용 끝난 협상, 맺은 약속 */
function recordSeed(contractId: number, now: number): NegotiateRecord | null {
  const at = (minutes: number) => iso(now - minutes * 60_000);
  const ids = NEGOTIATE_SEED_IDS;
  const first = answered(harinFirstOffer(at(9), 1), 'COUNTERED', at(6));
  const second = doyunCounter(2, at(6));
  switch (contractId) {
    case ids.recordAgreed: {
      const accepted = answered(second, 'ACCEPTED', at(4));
      return {
        offers: [first, accepted],
        detail: {
          ...seedDetail(contractId, 'LENDER', now),
          status: 'CONCLUDED',
          contractNo: contractNoOf(contractId, now),
          myAction: 'NONE',
          turnRole: null,
          latestOffer: accepted,
          counterRemaining: COUNTER_MAX - 1,
        },
      };
    }
    case ids.recordWithdrawn: {
      const mine: Offer = { ...doyunCounter(4, at(7)), terms: terms(300_000, '2027-02-28', 2), message: null };
      const theirs = answered(harinThird(3, at(5.5)), 'WITHDRAWN', at(5.2));
      const offers = [first, answered(mine, 'WITHDRAWN', at(6.5)), answered(second, 'COUNTERED', at(5.5)), theirs];
      return endedSeed(contractId, 'LENDER', 'PEER_DENIED', 'BORROWER', 'BORROWER', offers, now, COUNTER_MAX - 1);
    }
    case ids.recordPurged: {
      const past = now - PURGE_MS - 24 * 60 * 60_000;
      return endedSeed(contractId, 'LENDER', 'REJECTED', 'BORROWER', 'BORROWER', [], past, 4);
    }
    case ids.recordUneven: {
      const day = 24 * 60;
      const uneven: Offer = {
        ...doyunCounter(2, at(day + 20)),
        terms: {
          amount: 200_000,
          dueDate: '2027-04-30',
          installments: [
            { seq: 1, dueDate: '2027-02-28', amount: 50_000 },
            { seq: 2, dueDate: '2027-03-31', amount: 50_000 },
            { seq: 3, dueDate: '2027-04-30', amount: 100_000 },
          ],
        },
        message: '지금은 20만 원까지 빌려줄 수 있어요. 처음 두 번은 5만 원씩만 갚고, 마지막 4월에 남은 10만 원을 한꺼번에 갚아 주면 좋겠어요. 괜찮으면 합의해 주세요',
      };
      const offers = [answered(harinFirstOffer(at(day + 60), 1), 'COUNTERED', at(day + 20)), answered(uneven, 'EXPIRED', at(5))];
      return endedSeed(contractId, 'BORROWER', 'EXPIRED', null, 'BORROWER', offers, now, 4);
    }
    case ids.recordMany: {
      const many = { ...doyunCounter(2, at(6)), terms: terms(1_000_000, '2028-01-31', 12), message: null, status: 'REJECTED' as const, respondedAt: at(4) };
      return endedSeed(contractId, 'LENDER', 'REJECTED', 'BORROWER', 'BORROWER', [first, many], now, 4);
    }
    case ids.recordOnlyWithdrawn: {
      const withdrawn = answered(harinFirstOffer(at(9), 1), 'WITHDRAWN', at(8));
      return endedSeed(contractId, 'BORROWER', 'PEER_DENIED', 'BORROWER', 'BORROWER', [withdrawn], now, COUNTER_MAX);
    }
    case ids.recordEmpty:
      return endedSeed(contractId, 'LENDER', 'PEER_DENIED', 'LENDER', 'BORROWER', [], now, COUNTER_MAX);
    default:
      return null;
  }
}

/** 시작 번호를 처음 읽을 때 만든다. 시각은 그때 기준(남은 시간 23:58 근처) */
function seed(contractId: number, now: number): NegotiateRecord | null {
  const t1 = iso(now - 9 * 60_000);
  const t2 = iso(now - 6 * 60_000);
  const t3 = iso(now - 2 * 60_000);
  const turnEnd = (from: string) => iso(Date.parse(from) + OFFER_TTL_MS);
  const o1 = harinFirstOffer(t1, 1);
  const o2 = doyunCounter(2, t2);
  const o3 = harinThird(3, t3);
  const ids = NEGOTIATE_SEED_IDS;
  switch (contractId) {
    case ids.borrowerWrite:
      return { offers: [], detail: { ...seedDetail(contractId, 'BORROWER', now), myAction: 'PROPOSE', version: 2 } };
    case ids.lenderFirstOffer:
      return {
        offers: [o1],
        detail: { ...seedDetail(contractId, 'LENDER', now), myAction: 'RESPOND_OFFER', turnRole: 'LENDER', turnExpiresAt: turnEnd(t1), latestOffer: o1 },
      };
    case ids.borrowerCountered: {
      const offers = [answered(o1, 'COUNTERED', t2), o2];
      return {
        offers,
        detail: {
          ...seedDetail(contractId, 'BORROWER', now),
          myAction: 'RESPOND_OFFER',
          turnRole: 'BORROWER',
          turnExpiresAt: turnEnd(t2),
          latestOffer: o2,
          counterRemaining: COUNTER_MAX - 1,
          version: 5,
        },
      };
    }
    case ids.lenderThirdOffer: {
      const offers = [answered(o1, 'COUNTERED', t2), answered(o2, 'COUNTERED', t3), o3];
      return {
        offers,
        detail: {
          ...seedDetail(contractId, 'LENDER', now),
          myAction: 'RESPOND_OFFER',
          turnRole: 'LENDER',
          turnExpiresAt: turnEnd(t3),
          latestOffer: o3,
          counterRemaining: COUNTER_MAX - 2,
          version: 6,
        },
      };
    }
    case ids.lenderWithdrawn: {
      const withdrawn = answered(o2, 'WITHDRAWN', t3);
      return {
        offers: [answered(o1, 'COUNTERED', t2), withdrawn],
        detail: {
          ...seedDetail(contractId, 'LENDER', now),
          myAction: 'PROPOSE',
          turnRole: 'LENDER',
          turnExpiresAt: turnEnd(t3),
          latestOffer: withdrawn,
          version: 6,
        },
      };
    }
    case ids.borrowerWithdrawn: {
      const withdrawn = answered(o1, 'WITHDRAWN', t2);
      return {
        offers: [withdrawn],
        detail: { ...seedDetail(contractId, 'BORROWER', now), myAction: 'PROPOSE', turnExpiresAt: turnEnd(t2), latestOffer: withdrawn, version: 4 },
      };
    }
    case ids.endedRejectedByMe:
      return endedSeed(contractId, 'BORROWER', 'REJECTED', 'BORROWER', 'BORROWER', [answered(o1, 'COUNTERED', t2), answered(o2, 'REJECTED', t3)], now, 4);
    case ids.endedQuitByMe:
      return endedSeed(contractId, 'BORROWER', 'QUIT', 'BORROWER', 'BORROWER', [answered(o1, 'COUNTERED', t2), answered(o2, 'ACCEPTED', t3)], now, 4);
    case ids.endedExpiredMyTurn:
      return expiredSeed(contractId, 'BORROWER', now);
    case ids.endedRejectedByPeer:
      return endedSeed(contractId, 'LENDER', 'REJECTED', 'BORROWER', 'BORROWER', [answered(o1, 'COUNTERED', t2), answered(o2, 'REJECTED', t3)], now, 4);
    case ids.endedExpiredPeerTurn:
      return expiredSeed(contractId, 'LENDER', now);
    case ids.endedPeerDeniedByPeer:
      return endedSeed(contractId, 'LENDER', 'PEER_DENIED', 'BORROWER', 'BORROWER', [answered(o1, 'COUNTERED', t2), o2], now, 4);
    case ids.endedQuitByPeer:
      return endedSeed(contractId, 'LENDER', 'QUIT', 'BORROWER', 'BORROWER', [answered(o1, 'COUNTERED', t2), answered(o2, 'ACCEPTED', t3)], now, 4);
    case ids.endedPeerDeniedByMe:
      return endedSeed(contractId, 'BORROWER', 'PEER_DENIED', 'BORROWER', 'BORROWER', [answered(o1, 'COUNTERED', t2), o2], now, 4);
    default:
      return recordSeed(contractId, now) ?? fundSeed(contractId, seedDetail(contractId, fundSeedRole(contractId), now), [o1, o2, o3], now) ?? signSeed(contractId, seedDetail(contractId, signSeedRole(contractId), now), [o1, o2, o3], now);
  }
}

// ─── 상태 읽기 ──────────────────────────────────────────

/** 끝난 상세로. 서명 목업(sign.ts)도 안전 멈춤과 상대가 그만둔 때에 쓴다 */
export function ended(detail: ContractDetail, endReason: EndReason, endedByRole: PartyRole | null, at: string): ContractDetail {
  return {
    ...detail,
    status: 'ENDED',
    endReason,
    myAction: 'NONE',
    endedAt: at,
    endedByRole,
    closedAt: at,
    offersPurgeAt: iso(Date.parse(at) + PURGE_MS),
  };
}

/**
 * 스위치와 시계를 반영한 지금 상태. 답 기한(turnExpiresAt)이 지나면 EXPIRED 로 끝난다. 저장된 값은 바꾸지 않는다.
 * 「역제안 5번 다 씀」은 서명 단계에도 건다(마지막 역제안에 합의해 남은 수가 0 인 서명 단계, F4c 「다시 협상」 막힘)
 * 두 사람 서명 뒤에는 송금 결과와 24시간 자동 취소를 반영한다(fundStory.ts advanceFund)
 */
function view({ detail }: Pick<NegotiateRecord, 'detail'>, flags: DevFlags, now: number): ContractDetail {
  if (detail.status === 'SIGNING') return flags.counterUsedUp ? { ...detail, counterRemaining: 0 } : detail;
  if (detail.status !== 'NEGOTIATING') return advanceFund(detail, now);
  const end = detail.turnExpiresAt ? Date.parse(detail.turnExpiresAt) : NaN;
  if (!Number.isNaN(end) && now >= end) return ended(detail, 'EXPIRED', null, detail.turnExpiresAt as string);
  if (flags.counterUsedUp) return { ...detail, counterRemaining: 0 };
  return detail;
}

/** 연결 목업에서 넘어온 협상 중 계약(아직 옮기기 전). 남은 역제안 수만 채운다. 협상 스위치는 옮길 원본에 섞이지 않게 여기서 덮어쓰지 않는다(view 가 함) */
function fromConnect(contractId: number, flags: DevFlags, now: number): ContractDetail | null {
  const detail = getConnectContract(contractId, flags, now);
  if (!detail || detail.status !== 'NEGOTIATING') return null;
  return { ...detail, counterRemaining: detail.counterRemaining ?? COUNTER_MAX, offersPurgeAt: null };
}

function recordOf(contractId: number, now: number): NegotiateRecord | null {
  const found = records.get(contractId);
  if (found) return found;
  if (!SEED_IDS.has(contractId)) return null;
  const made = seed(contractId, now);
  if (made) records.set(contractId, made);
  return made;
}

/**
 * API-CTR-02 의 협상 계약(시작 번호, 옮겨 온 계약, 연결 목업의 협상 중 계약). 없으면 null(다른 목업을 찾게).
 * 읽은 번호를 DEV 패널 「상대 한 단계(협상)」에 넘긴다
 */
export function getNegotiateContract(contractId: number, flags: DevFlags, now = Date.now()): ContractDetail | null {
  const record = recordOf(contractId, now);
  // 옮기기 전(연결 목업 값)에도 같은 규칙으로 보인다(「역제안 5번 다 씀」 스위치, 답 기한)
  const stored = record?.detail ?? fromConnect(contractId, flags, now);
  const detail = stored ? view({ detail: stored }, flags, now) : null;
  if (detail && (detail.status === 'NEGOTIATING' || detail.status === 'ENDED' || record)) lastViewedId = contractId;
  return detail;
}

/** 홈 목록용: 이 저장소로 옮겨 온 계약이면 지금 상태, 아니면 null. 읽은 번호로 치지 않는다 */
export function peekNegotiateContract(contractId: number, flags: DevFlags, now = Date.now()): ContractDetail | null {
  const record = records.get(contractId);
  return record ? view(record, flags, now) : null;
}

/** 협상 목업이 가진 계약인지(회차 조회 목업이 빈 회차를 줄 때) */
export function isNegotiateContract(contractId: number): boolean {
  return records.has(contractId) || SEED_IDS.has(contractId);
}

/** 대여 송금이 도착한 계약의 회차(API-TR-03 목업). 도착 전이면 null */
export function negotiatedInstallments(contractId: number, flags: DevFlags, now = Date.now()): InstallmentList | null {
  return fundedInstallments(peekNegotiateContract(contractId, flags, now), now);
}

/** 마지막으로 읽은 협상 계약 번호. 없으면 null */
export function latestNegotiateId(): number | null {
  return lastViewedId;
}

/** 연결 목업의 협상 중 계약을 이 저장소로 옮겨 온다. 이미 있으면 그대로. 없는 번호는 404 */
function adopt(contractId: number, flags: DevFlags, now: number): NegotiateRecord {
  const found = recordOf(contractId, now);
  if (found) return found;
  const detail = fromConnect(contractId, flags, now);
  if (!detail) {
    const connect = getConnectContract(contractId, flags, now);
    if (connect) return invalidState(connect);
    return fail('CONTRACT_NOT_FOUND', '약속을 찾을 수 없어요.', 404);
  }
  const record: NegotiateRecord = { detail, offers: detail.latestOffer ? [detail.latestOffer] : [] };
  records.set(contractId, record);
  return record;
}

/**
 * 바뀐 상세를 저장한다. 남은 역제안 수는 저장된 값을 그대로 두고, 바꿀 때만 counterRemaining 으로 넘긴다
 * (detail 은 스위치를 덮어쓴 값이라 그대로 저장하면 「역제안 5번 다 씀」을 꺼도 0 이 남는다)
 */
function save(record: NegotiateRecord, detail: ContractDetail, counterRemaining = record.detail.counterRemaining): ContractDetail {
  record.detail = { ...detail, counterRemaining, version: record.detail.version + 1 };
  return record.detail;
}

/** offers 안의 같은 번호 제안을 바꾼다 */
function replaceOffer(record: NegotiateRecord, offer: Offer): void {
  record.offers = record.offers.map((item) => (item.offerId === offer.offerId ? offer : item));
}

/** 열린 마지막 제안을 거절됨으로. 협상 기록(API-CTR-17)과 상세의 latestOffer(API-CTR-02)를 같이 바꾼다 */
function rejectLatest(record: NegotiateRecord, detail: ContractDetail, at: string): ContractDetail {
  const latest = detail.latestOffer;
  if (latest?.status !== 'PROPOSED') return detail;
  const rejected = answered(latest, 'REJECTED', at);
  replaceOffer(record, rejected);
  return { ...detail, latestOffer: rejected };
}

/** 제안을 거둔 뒤 남은 역제안 수. 거둔 역제안은 5번에 세지 않아 하나 돌아온다(F-CTR-12). 첫 제안(1차)은 처음부터 세지 않았다 */
function remainingAfterWithdraw(record: NegotiateRecord, withdrawn: Offer): number {
  const remaining = record.detail.counterRemaining ?? COUNTER_MAX;
  return withdrawn.round > 1 ? Math.min(COUNTER_MAX, remaining + 1) : remaining;
}

/** proposer 의 다음 제안이 역제안인지: 상대가 보낸 제안이 하나라도 있는 뒤 */
function isCounterBy(record: NegotiateRecord, proposerRole: PartyRole): boolean {
  return record.offers.some((item) => item.proposerRole !== proposerRole);
}

/** 거둔 제안을 빼고 마지막 제안 */
function lastLiveOffer(offers: readonly Offer[]): Offer | null {
  for (let i = offers.length - 1; i >= 0; i -= 1) if (offers[i].status !== 'WITHDRAWN') return offers[i];
  return null;
}

/** 직전 제안과 달라진 칸(명세 예 「amount, dueDate, installments[2].amount」). 회차 수가 바뀌면 installments 하나로 */
export function changedFieldsOf(previous: OfferTerms | null, next: OfferTerms): string[] {
  if (!previous) return [];
  const fields: string[] = [];
  if (previous.amount !== next.amount) fields.push('amount');
  if (previous.dueDate !== next.dueDate) fields.push('dueDate');
  if (previous.installments.length !== next.installments.length) {
    fields.push('installments');
    return fields;
  }
  next.installments.forEach((item, i) => {
    const before = previous.installments[i];
    if (before.amount !== item.amount) fields.push(`installments[${i}].amount`);
    if (before.dueDate !== item.dueDate) fields.push(`installments[${i}].dueDate`);
  });
  return fields;
}

function newOffer(record: NegotiateRecord, proposerRole: PartyRole, offerTerms: OfferTerms, message: string | null, at: string): Offer {
  const offer: Offer = {
    offerId: nextOfferId,
    // 차수는 거둔 제안을 빼고 센다(첫 제안을 거두고 다시 보내면 다시 1차). 명세에 규칙이 없어 목업 가정
    round: (lastLiveOffer(record.offers)?.round ?? 0) + 1,
    proposerRole,
    terms: offerTerms,
    message,
    changedFields: changedFieldsOf(lastLiveOffer(record.offers)?.terms ?? null, offerTerms),
    status: 'PROPOSED',
    createdAt: at,
    respondedAt: null,
  };
  nextOfferId += 1;
  return offer;
}

/**
 * proposer 가 제안을 보낸 뒤 상태. 상대의 열린 제안은 COUNTERED, 차례와 답 기한은 상대에게, 역제안이면 남은 수 하나 줄임.
 * 역제안 = 상대가 보낸 제안이 하나라도 있는 뒤의 제안(처음 제안을 거두고 다시 보낸 것은 역제안이 아님)
 */
function applyOffer(record: NegotiateRecord, detail: ContractDetail, proposerRole: PartyRole, offer: Offer, now: number): ContractDetail {
  const at = iso(now);
  const isCounter = isCounterBy(record, proposerRole);
  const open = detail.latestOffer?.status === 'PROPOSED' && detail.latestOffer.proposerRole !== proposerRole ? detail.latestOffer : null;
  if (open) replaceOffer(record, answered(open, 'COUNTERED', at));
  record.offers = [...record.offers, offer];
  const remaining = record.detail.counterRemaining ?? COUNTER_MAX;
  const peerOfProposer = otherRole(proposerRole);
  return save(
    record,
    {
      ...detail,
      latestOffer: offer,
      turnRole: peerOfProposer,
      turnExpiresAt: iso(now + OFFER_TTL_MS),
      myAction: detail.myRole === proposerRole ? 'WAIT_OFFER' : 'RESPOND_OFFER',
    },
    isCounter ? remaining - 1 : remaining,
  );
}

/** 협상 화면 스위치: 내용 바뀜 */
function checkConflict(flags: DevFlags): void {
  if (flags.negotiateConflict) conflict();
}

// ─── API ────────────────────────────────────────────────

/** API-CTR-15 POST /contracts/{contractId}/offers */
export function sendOffer(contractId: number, body: OfferRequest, flags: DevFlags, now = Date.now()): OfferResult {
  const record = adopt(contractId, flags, now);
  const detail = view(record, flags, now);
  checkConflict(flags);
  if (detail.status !== 'NEGOTIATING') invalidState(detail);
  if (body.version !== detail.version) conflict();
  if (detail.myAction !== 'PROPOSE' && detail.myAction !== 'RESPOND_OFFER') notYourTurn();
  const offerTerms: OfferTerms = { amount: body.amount, dueDate: body.dueDate, installments: body.installments };
  const problem = offerTermsProblem(offerTerms, kstDateOf(now));
  const message = body.message?.trim() ? body.message.trim() : null;
  if (problem || (message !== null && Array.from(message).length > MESSAGE_MAX)) {
    fail('TERMS_INVALID', '조건을 다시 확인해 주세요.', 422, { fieldErrors: [{ field: problem ?? 'message', reason: problem ?? 'TOO_LONG' }] });
  }
  if (isCounterBy(record, detail.myRole) && (detail.counterRemaining ?? COUNTER_MAX) <= 0) {
    // 거절만 하고 협상은 그대로 둔다(F-CTR-12). 받은 제안에 합의하거나 거절할 수 있다
    fail('COUNTER_LIMIT_EXCEEDED', '역제안 5번을 모두 썼어요. 받은 제안에 합의하거나 거절해 주세요.', 409);
  }
  const offer = newOffer(record, detail.myRole, offerTerms, message, iso(now));
  applyOffer(record, detail, detail.myRole, offer, now);
  const next = view(record, flags, now);
  return { offer, counterRemaining: next.counterRemaining ?? 0, turnExpiresAt: next.turnExpiresAt ?? iso(now + OFFER_TTL_MS) };
}

/** API-CTR-16 POST /contracts/{contractId}/offers/{offerId}/withdraw. body version 은 앱 가정(MISSING.md M1) */
export function withdrawOffer(contractId: number, offerId: number, version: number | undefined, flags: DevFlags, now = Date.now()): WithdrawOfferResult {
  const record = adopt(contractId, flags, now);
  const detail = view(record, flags, now);
  checkConflict(flags);
  const latest = detail.latestOffer;
  const mine = latest && latest.offerId === offerId && latest.proposerRole === detail.myRole && latest.status === 'PROPOSED';
  if (flags.offerNotWithdrawable || detail.status !== 'NEGOTIATING' || !mine || !latest) {
    return fail('INVALID_STATE', '상대가 이미 답했어요.', 409);
  }
  if (version !== undefined && version !== detail.version) conflict();
  const withdrawn = answered(latest, 'WITHDRAWN', iso(now));
  replaceOffer(record, withdrawn);
  // 앞서 역제안했던 상대 제안은 COUNTERED 그대로 두고, 차례는 다시 나에게(쓰기). MISSING.md 「내 제안을 거둔 뒤 차례」
  save(record, { ...detail, latestOffer: withdrawn, myAction: 'PROPOSE', turnRole: detail.myRole, turnExpiresAt: iso(now + OFFER_TTL_MS) }, remainingAfterWithdraw(record, withdrawn));
  return { offer: withdrawn };
}

/** 기본 이야기 약속(42, 1042)의 협상: 2026-11-19 이하린 18:31 → 박도윤 18:34 → 18:36 합의(피그마 F3e 2032:23) */
function storyHistory(): OfferHistory {
  const at = (clock: string) => `2026-11-19T${clock}:00+09:00`;
  const accepted = answered(doyunCounter(2, at('18:34')), 'ACCEPTED', at('18:36'));
  return { items: [answered(harinFirstOffer(at('18:31'), 1), 'COUNTERED', at('18:34')), accepted], finalTerms: accepted.terms };
}

/** 홈 이야기 약속(최민재 1043, 정유나 1044)의 협상: 빌리는 사람의 첫 제안에 바로 합의. 조건은 회차 목업과 같다. 아니면 null */
function homeHistory(contractId: number): OfferHistory | null {
  const connectedAt = contractFixtures.find((contract) => contract.contractId === contractId)?.connectedAt;
  const list = homeInstallmentLists[contractId];
  if (!connectedAt || !list) return null;
  const at = (minutes: number) => iso(Date.parse(connectedAt) + minutes * 60_000);
  const installments = list.installments.map((item, i) => ({ seq: i + 1, dueDate: item.dueDate, amount: item.amount }));
  const offerTerms: OfferTerms = { amount: list.principal, dueDate: installments[installments.length - 1].dueDate, installments };
  const first: Offer = { ...harinFirstOffer(at(5), 1), terms: offerTerms, message: null };
  return { items: [answered(first, 'ACCEPTED', at(10))], finalTerms: offerTerms };
}

/** API-CTR-17 GET /contracts/{contractId}/offers */
export function getOfferHistory(contractId: number, flags: DevFlags, now = Date.now()): OfferHistory {
  if (isStoryContract(contractId)) return storyHistory();
  const home = homeHistory(contractId);
  if (home) return home;
  const record = recordOf(contractId, now);
  if (record) {
    const detail = view(record, flags, now);
    const finalTerms = detail.status === 'NEGOTIATING' ? null : (lastLiveOffer(record.offers)?.terms ?? null);
    return { items: record.offers, finalTerms };
  }
  const detail = fromConnect(contractId, flags, now);
  if (!detail) {
    if (getConnectContract(contractId, flags, now)) return { items: [], finalTerms: null };
    return fail('CONTRACT_NOT_FOUND', '약속을 찾을 수 없어요.', 404);
  }
  return { items: detail.latestOffer ? [detail.latestOffer] : [], finalTerms: null };
}

/** 목업 문서번호. 예: L-20261217-3002 */
function contractNoOf(contractId: number, now: number): string {
  return `L-${kstDateOf(now).replace(/-/g, '')}-${String(contractId).padStart(4, '0')}`;
}

function toSigning(record: NegotiateRecord, detail: ContractDetail, offer: Offer, now: number): ContractDetail {
  replaceOffer(record, answered(offer, 'ACCEPTED', iso(now)));
  return save(record, {
    ...detail,
    status: 'SIGNING',
    contractNo: contractNoOf(detail.contractId, now),
    latestOffer: { ...offer, status: 'ACCEPTED', respondedAt: iso(now) },
    myAction: 'SAFETY_CHECK',
    turnRole: null,
    turnExpiresAt: null,
    // 합의를 풀고 다시 합의한 계약은 앞 값을 지킨다(4002 는 처음 맺는 약속이 아님)
    firstWithPeer: detail.firstWithPeer ?? true,
    mySafetyCheck: 'NONE',
    checks: ALL_CHECKED,
    document: { version: 1, signatures: [] },
  });
}

/** 서명 목업(sign.ts)과 송금 목업(fund.ts)이 이 저장소의 계약을 읽고 바꾼다. change 가 던지면 저장하지 않는다 */
export function changeStoredContract(contractId: number, flags: DevFlags, now: number, change: (detail: ContractDetail) => ContractDetail): ContractDetail {
  const record = adopt(contractId, flags, now);
  return save(record, change(view(record, flags, now)));
}

/**
 * 서명 단계에서 합의를 풀고 갚을 기한을 바꾼 새 제안에 다시 합의한 것까지 한 번에(상대 흉내, 실제 API 에는 없음).
 * 앱이 모르는 사이 합의안(latestOffer.offerId)이 바뀐 때를 만든다. 안전 확인과 서명은 무효이고 남은 역제안 수는 그대로 둔다. 서명 단계가 아니면 INVALID_STATE
 */
export function reagree(contractId: number, flags: DevFlags, now = Date.now()): ContractDetail {
  const record = adopt(contractId, flags, now);
  const { detail } = record;
  if (detail.status !== 'SIGNING' || !detail.latestOffer) return invalidState(detail);
  const peerRole = otherRole(detail.myRole);
  const before = detail.latestOffer.terms;
  const offer = newOffer(record, peerRole, peerRole === 'LENDER' ? lenderCounterTerms(before, kstDateOf(now)) : borrowerCounterTerms(before), null, iso(now));
  record.offers = [...record.offers, offer];
  return toSigning(record, detail, offer, now);
}

/** API-CTR-18 POST /contracts/{contractId}/agree. 「합의 못 마침」 스위치면 503 UPSTREAM_UNAVAILABLE(NEGOTIATING 그대로) */
export function agree(contractId: number, body: AgreeRequest, flags: DevFlags, now = Date.now()): AgreeResult {
  const record = adopt(contractId, flags, now);
  const detail = view(record, flags, now);
  checkConflict(flags);
  if (detail.status !== 'NEGOTIATING') invalidState(detail);
  if (body.version !== detail.version) conflict();
  const latest = detail.latestOffer;
  if (detail.myAction !== 'RESPOND_OFFER' || !latest || latest.proposerRole === detail.myRole || latest.status !== 'PROPOSED') return notYourTurn();
  if (latest.offerId !== body.offerId) conflict();
  if (flags.agreeUnavailable) fail('UPSTREAM_UNAVAILABLE', '지금 합의를 마치지 못했어요.', 503);
  const next = toSigning(record, detail, latest, now);
  return { status: 'SIGNING', contractNo: next.contractNo as string, summary: latest.terms };
}

/** API-CTR-19 POST /contracts/{contractId}/end. 요청 reason 이 그대로 끝난 이유(endReason)가 된다. REJECTED 는 받은 제안에 답할 차례일 때만, version 을 대조한다 */
export function endNegotiation(contractId: number, body: EndNegotiationRequest, flags: DevFlags, now = Date.now()): EndNegotiationResult {
  const record = adopt(contractId, flags, now);
  let detail = view(record, flags, now);
  if (detail.status !== 'NEGOTIATING' && detail.status !== 'SIGNING') invalidState(detail);
  if (body.reason === 'REJECTED') {
    checkConflict(flags);
    if (body.version !== detail.version) conflict();
    if (detail.status !== 'NEGOTIATING' || detail.myAction !== 'RESPOND_OFFER') invalidState(detail);
    detail = rejectLatest(record, detail, iso(now));
  }
  const endReason = body.reason;
  save(record, ended(detail, endReason, detail.myRole, iso(now)));
  return { status: 'ENDED', endReason };
}

// ─── 상대 흉내 (개발용) ─────────────────────────────────

export type PeerNegotiateAction = 'auto' | 'agree' | 'reject' | 'withdraw' | 'expire';

/** 상대(빌려주는 박도윤)의 역제안: 갚을 기한을 한 달 당김(회차 수가 그 사이에 안 들어가면 하나 줄임) */
function lenderCounterTerms(previous: OfferTerms, today: string): OfferTerms {
  const due = monthlyDate(previous.dueDate, -1);
  if (due <= today) return terms(previous.amount, previous.dueDate, previous.installments.length);
  let count = previous.installments.length;
  while (count > 1 && monthlyDate(due, -(count - 1)) <= today) count -= 1;
  return terms(previous.amount, due, count);
}

/** 상대(빌리는 이하린)의 다시 제안: 다음 달 15일까지(피그마 F3b s4 「월급날이 15일이라」) */
function borrowerCounterTerms(previous: OfferTerms): OfferTerms {
  const [year, month] = previous.dueDate.split('-').map(Number);
  const next = new Date(Date.UTC(year, month, 15)).toISOString().slice(0, 10);
  return terms(previous.amount, next, previous.installments.length);
}

const monthDay = (date: string) => `${Number(date.slice(5, 7))}월 ${Number(date.slice(8, 10))}일`;

/**
 * 상대가 할 일을 한다. 실제 API 에는 없는 개발용 함수다(DEV 패널).
 * - auto: 내 제안을 기다리는 중이면 상대가 역제안(남은 수가 0 이면 합의), 상대 첫 제안 전이거나 상대가 거둔 뒤면 상대가 제안
 *   (보낼 것이 역제안인데 남은 수가 0 이면 할 일 없음)
 * - agree: 상대가 내 제안에 합의(SIGNING) / reject: 상대가 거절(ENDED REJECTED)
 * - withdraw: 내가 답할 차례인 상대 제안을 상대가 거둠 / expire: 24시간 지남(ENDED EXPIRED)
 * 할 일이 없으면 INVALID_STATE
 */
export function simulateNegotiatePeer(contractId: number, action: PeerNegotiateAction, flags: DevFlags, now = Date.now()): ContractDetail {
  const record = adopt(contractId, flags, now);
  const detail = view(record, flags, now);
  if (detail.status !== 'NEGOTIATING') return invalidState(detail);
  const peerRole = otherRole(detail.myRole);
  const at = iso(now);
  const latest = detail.latestOffer;
  const myOpen = latest && latest.proposerRole === detail.myRole && latest.status === 'PROPOSED' ? latest : null;
  const peerOpen = latest && latest.proposerRole === peerRole && latest.status === 'PROPOSED' ? latest : null;

  if (action === 'expire') return save(record, ended(detail, 'EXPIRED', null, at));
  if (action === 'agree') {
    if (!myOpen) return invalidState(detail);
    return toSigning(record, detail, myOpen, now);
  }
  if (action === 'reject') {
    if (!myOpen) return invalidState(detail);
    return save(record, ended(rejectLatest(record, detail, at), 'REJECTED', peerRole, at));
  }
  if (action === 'withdraw') {
    if (!peerOpen || detail.myAction !== 'RESPOND_OFFER') return invalidState(detail);
    const withdrawn = answered(peerOpen, 'WITHDRAWN', at);
    replaceOffer(record, withdrawn);
    return save(record, { ...detail, latestOffer: withdrawn, myAction: 'WAIT_OFFER', turnRole: peerRole, turnExpiresAt: iso(now + OFFER_TTL_MS) }, remainingAfterWithdraw(record, withdrawn));
  }
  // auto
  if (detail.myAction !== 'WAIT_OFFER') return invalidState(detail);
  if (myOpen) {
    if ((detail.counterRemaining ?? COUNTER_MAX) <= 0) return toSigning(record, detail, myOpen, now);
    const today = kstDateOf(now);
    const counter = peerRole === 'LENDER' ? lenderCounterTerms(myOpen.terms, today) : borrowerCounterTerms(myOpen.terms);
    const message =
      peerRole === 'LENDER' ? `${monthDay(counter.dueDate)}까지 갚아 주면 좋겠어요` : `월급날이 15일이라 ${monthDay(counter.dueDate)}까지 갚을게요`;
    return applyOffer(record, detail, peerRole, newOffer(record, peerRole, counter, message, at), now);
  }
  // 상대 첫 제안(빌리는 하린) 또는 상대가 거둔 뒤 다시 보냄. 남은 역제안이 있어야 보낸다(거둔 것은 세지 않아 「역제안 5번 다 씀」 스위치를 켠 때만 0)
  if (isCounterBy(record, peerRole) && (detail.counterRemaining ?? COUNTER_MAX) <= 0) return invalidState(detail);
  const base = latest && latest.proposerRole === peerRole ? latest.terms : harinFirstOffer(at).terms;
  const message = record.offers.length === 0 ? harinFirstOffer(at).message ?? null : null;
  return applyOffer(record, detail, peerRole, newOffer(record, peerRole, base, message, at), now);
}
