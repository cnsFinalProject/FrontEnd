// 서명(F4) 화면을 주소로 바로 여는 시작 번호, 주인 진성민. 상태는 협상 목업 저장소(negotiate.ts)가 들고 있고 여기서는 처음 모습만 만든다.
// 사람과 조건은 피그마 F4a, F4b, F4h 와 같게: 빌려주는 박도윤(4001~4007)과 빌리는 이하린(4011~4015), 30만 원, 3차 제안에 합의.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import type { ContractDetail, Offer, PartyRole } from '../../../types/index.ts';

export const SIGN_SEED_IDS = {
  /** F4a 처음 맺는 약속: 질문 3개 */
  safetyFirst: 4001,
  /** F4a 전에 맺은 적 있는 상대: 질문 없음 */
  safetyAgain: 4002,
  /** F4a s4 에서 앱이 확인하지 못한 것이 있음 */
  safetyUnchecked: 4003,
  /** F4b 이미 안전 확인에서 멈춘 협상을 다시 엶 */
  safetyStopped: 4004,
  /** F4c 안전 확인을 이미 통과함: 원문 읽고 서명(요약부터) */
  signReady: 4005,
  /** F4e s1 비대면 계약에서 내 서명을 마치고 상대 서명을 기다림 */
  remoteWait: 4006,
  /** 비대면 계약, 안전 확인 통과: F4c 에서 서명하면 F4e */
  remoteReady: 4007,
  /** F4h s1 처음 맺는 약속: 질문 3개 */
  borrowerFirst: 4011,
  /** F4h 전에 맺은 적 있는 상대: 질문 없음 */
  borrowerAgain: 4012,
  /** F4m 이미 안전 확인에서 멈춘 협상을 다시 엶 */
  borrowerStopped: 4014,
  /** F4h s2 안전 확인을 이미 통과함: 원문 읽고 서명(요약부터) */
  borrowerReady: 4015,
} as const;

/** 시작 번호에서 나는 누구인지. 4011 부터는 빌리는 사람 */
export const signSeedRole = (contractId: number): PartyRole => (contractId >= SIGN_SEED_IDS.borrowerFirst ? 'BORROWER' : 'LENDER');

export const ALL_CHECKED: ContractDetail['checks'] = { bothIdentityVerified: true, bothPrimaryAccount: true, documentMatchesOffer: true };

const PURGE_MS = 30 * 24 * 60 * 60_000;

/** base = 내 역할(signSeedRole) 쪽 빈 상세, offers = 오간 제안 3개(마지막에 합의). 서명 번호가 아니면 null */
export function signSeed(contractId: number, base: ContractDetail, offers: Offer[], now: number): { detail: ContractDetail; offers: Offer[] } | null {
  const ids = SIGN_SEED_IDS;
  if (!Object.values<number>(ids).includes(contractId)) return null;
  const waiting = contractId === ids.remoteWait;
  const remote = waiting || contractId === ids.remoteReady;
  const ready = remote || contractId === ids.signReady || contractId === ids.borrowerReady;
  const agreedAt = new Date(now - 60_000).toISOString();
  const last = offers.length - 1;
  const settled = offers.map((offer, i): Offer => ({ ...offer, status: i === last ? 'ACCEPTED' : 'COUNTERED', respondedAt: offers[i + 1]?.createdAt ?? agreedAt }));
  const signing: ContractDetail = {
    ...base,
    method: remote ? 'INVITE' : base.method,
    status: 'SIGNING',
    contractNo: 'L-20261119-0042',
    myAction: waiting ? 'WAIT_PEER_SIGN' : ready ? 'SIGN' : 'SAFETY_CHECK',
    version: 7,
    turnRole: null,
    turnExpiresAt: null,
    latestOffer: settled[last],
    counterRemaining: 3,
    firstWithPeer: contractId !== ids.safetyAgain && contractId !== ids.borrowerAgain,
    mySafetyCheck: ready ? 'PASS' : 'NONE',
    checks: contractId === ids.safetyUnchecked ? { bothIdentityVerified: true, bothPrimaryAccount: false, documentMatchesOffer: true } : ALL_CHECKED,
    document: { version: 1, signatures: waiting ? [{ role: base.myRole, signedAt: agreedAt }] : [] },
  };
  if (contractId !== ids.safetyStopped && contractId !== ids.borrowerStopped) return { offers: settled, detail: signing };
  return {
    offers: settled,
    detail: {
      ...signing,
      status: 'ENDED',
      endReason: 'SAFETY_STOP',
      endedByRole: base.myRole,
      myAction: 'NONE',
      mySafetyCheck: 'STOPPED',
      endedAt: agreedAt,
      closedAt: agreedAt,
      offersPurgeAt: new Date(now - 60_000 + PURGE_MS).toISOString(),
    },
  };
}
