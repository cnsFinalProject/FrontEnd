// 연결(F2) 목업 데이터와 상태 · 주인: 진성민
// API-CTR-04~14 를 흉내 내는 메모리 저장소. 앱을 새로 열거나 DEV 패널 「연결 목업 처음으로」(negotiate.ts resetConnectAndAdopted 가 resetConnectMock 을 부름)를 누르면 처음으로 돌아간다.
// 시각은 실제 시계(Date.now)로 잰다. 남은 시간 표시와 3분 만료를 화면에서 그대로 확인하기 위해서다.
// 그래서 상환 중 목업(contract.ts, 오늘 2027-03-01 고정)과 날짜가 다르다. 홈 목록은 서버 순서 그대로 쓰고 updatedAt 으로 다시 줄 세우지 않는다.
//
// 목업에는 로그인한 사람이 없어서, 화면 기준 사람을 피그마 그림과 같게 둔다.
// - 시작하는 흐름(F2a QR 띄우기, F2b 아이디로 초대): 나 = 박도윤(doyun_park), 상대 = 이하린
// - 받는 흐름(F2d QR 찍기, F2c 초대 열기): 나 = 이하린(harin_lee), 상대 = 박도윤
// 상대가 할 일(QR 찍기, 맞아요, 초대 받기)은 simulatePeer 로 한 단계씩 넘긴다.
// devState 스위치는 저장된 상태를 바꾸지 않고 읽을 때만 덮어써서, 끄면 원래대로 돌아간다.
// 주계좌가 있는지는 내 정보 목업(user.ts mockMe)과 같은 값으로 본다. 「주계좌 없음」을 켠 채 가입을 마치거나(F1d), 새로 가입한 아이디가 가입을 마치면 약속을 시작할 수 있다(PR #37).
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { apiError } from '../../client.ts';
import type { DevFlags } from '../../../store/devState.ts';
import type {
  ApiError,
  CancelConnectResult,
  ConnectedResult,
  ConnectEndReason,
  ContractDetail,
  DeclineInviteResult,
  Invite,
  Invitee,
  JoinRequest,
  JoinResponse,
  Offer,
  PartyRole,
  Peer,
  PeerConfirmResult,
  QrToken,
  RejectConnectResult,
  ScanResult,
} from '../../../types/index.ts';
import { doyunAsPeer, harinAsPeer } from './contract.ts';
import { mockMe } from './user.ts';

/** 연결 유효 시간 3분, QR 값 30초 (API-CTR-04, 05) */
export const CONNECT_TTL_MS = 3 * 60_000;
export const QR_TTL_MS = 30_000;
/**
 * 찍은 쪽(F2d) 목업에서 박도윤이 QR 을 연 시각 = 찍기 30초 전으로 둔다(QR 값 하나의 유효 시간).
 * 연결 만료는 QR 을 처음 연 때부터 3분이라(API-CTR-05, v0.6.30 ContractDetail.expiresAt) 찍은 쪽도 찍은 때가 아니라 이 시각부터 센다
 */
export const MOCK_PEER_QR_AGE_MS = 30_000;

/** 받은 초대(F2c). 박도윤 → 이하린, 나 = 빌리는 사람 */
export const MOCK_INVITE_CONTRACT_ID = 7001;
/** 내가 빌려주는 사람인 받은 초대(F2c s3 조건 기다림). 이하린 → 박도윤. 주소로 열기 전에는 홈 목록에 없다 */
export const MOCK_LENDER_INVITE_CONTRACT_ID = 7002;

/** 시작하는 흐름의 내 아이디. 이 아이디로 초대하면 SELF_INVITE */
export const MOCK_STARTER_LOGIN_ID = 'doyun_park';

/** 찾을 수 있는 아이디 (API-CTR-11) */
const INVITEES: Record<string, Invitee> = {
  harin_lee: { nameMasked: '이하*', phoneLast4: '7730' },
};

/** QR 을 찍은 사람이 받는 띄운 사람(API-CTR-06 peer, 타입 Peer). 이 응답은 이름, 생년월일 일부, 휴대폰 일부만 채움 */
const doyunScanPeer: ScanResult['peer'] = { name: '박도윤', birthDateMasked: '1990.05.**', phoneMasked: '010-****-1234' };

/** 받은 초대마다 내 역할, 상세(API-CTR-02)의 상대, 초대 조회(API-CTR-12)의 보낸 사람(creator, 이름과 휴대폰 일부만 채움) */
const INCOMING_INVITES = new Map<number, { myRole: PartyRole; peer: Peer; creator: Invite['creator'] }>([
  [MOCK_INVITE_CONTRACT_ID, { myRole: 'BORROWER', peer: doyunAsPeer, creator: { name: '박도윤', phoneMasked: '010-****-1234' } }],
  [MOCK_LENDER_INVITE_CONTRACT_ID, { myRole: 'LENDER', peer: harinAsPeer, creator: { name: '이하린', phoneMasked: '010-****-7730' } }],
]);

type Side = 'starter' | 'joiner';

type ConnectRecord = {
  side: Side;
  detail: ContractDetail;
  /** QR 만, 띄운 쪽 */
  token: string | null;
  tokenExpiresAt: string | null;
  /** 연결 만료(3분) */
  expiresAt: string;
  /** 마지막으로 바뀐 시각(홈 카드 updatedAt) */
  updatedAt: string;
};

let records = new Map<number, ConnectRecord>();
let nextId = 5001;
let tokenSeq = 0;
/** 가장 최근에 만들거나 받은 연결 계약(QR 띄우기, 초대 보내기, QR 찍기, 초대 받기). DEV 패널 「상대 한 단계(연결)」가 이 번호를 넘긴다 */
let lastCreatedId: number | null = null;
/** 이 목업이 띄운 QR 값과 그 계약. 지난 값, 끝난 연결의 값을 찍으면 JOIN_EXPIRED 로 막는다 */
let issuedTokens = new Map<string, number>();
/** 상대가 찍어서 연결이 붙은 QR 값. 다시 찍으면 JOIN_EXPIRED */
let joinedTokens = new Set<string>();
/** 목업이 띄우지 않은 QR 값을 처음 찍어 만든 계약. 다시 찍을 때는 scanQr */
let scannedTokens = new Map<string, number>();

/** 목업 상태를 처음으로 되돌린다(테스트, 개발용) */
export function resetConnectMock(): void {
  records = new Map();
  nextId = 5001;
  tokenSeq = 0;
  lastCreatedId = null;
  issuedTokens = new Map();
  joinedTokens = new Set();
  scannedTokens = new Map();
}

const iso = (ms: number) => new Date(ms).toISOString();

function fail(code: string, message: string, status: number, details?: Record<string, unknown>): never {
  const error: ApiError = apiError(code, message, status);
  if (details) error.details = details;
  throw error;
}

const otherRole = (role: PartyRole): PartyRole => (role === 'LENDER' ? 'BORROWER' : 'LENDER');

/**
 * 연결 대기(WAITING_PEER)의 지금 할 일. 시작한 쪽은 상대를 기다리고(WAIT_PEER),
 * 초대받은 쪽은 보낸 사람을 확인한다(CONFIRM_PEER. F-CTR-06 「떨어져서 연결할 때는 초대를 연 사람이 보낸 사람을 확인한다」)
 */
function newDetail(contractId: number, base: Pick<ContractDetail, 'method' | 'myRole' | 'peer'>, side: Side): ContractDetail {
  return {
    contractId,
    contractNo: null,
    method: base.method,
    status: 'WAITING_PEER',
    endReason: null,
    myRole: base.myRole,
    myAction: side === 'joiner' ? 'CONFIRM_PEER' : 'WAIT_PEER',
    version: 1,
    peer: base.peer,
    turnRole: null,
    turnExpiresAt: null,
    latestOffer: null,
    counterRemaining: null,
    joinedAt: null,
    expiresAt: null,
    connectedAt: null,
    endedAt: null,
    endedByRole: null,
    closedAt: null,
    pendingCancel: null,
    pendingChange: null,
  };
}

/** QR 연결이 끊긴 상세의 상대는 이름만 준다(명세 v0.6.74 ContractDetail.peer) */
const nameOnly = (peer: Peer): Peer => ({ name: peer.name, loginId: null, birthDateMasked: null, birthDate: null, phoneMasked: null });

function ended(detail: ContractDetail, endReason: ConnectEndReason, endedByRole: PartyRole | null, at: string): ContractDetail {
  return {
    ...detail,
    peer: detail.peer && detail.method === 'QR' ? nameOnly(detail.peer) : detail.peer,
    status: 'CANCELLED',
    endReason,
    myAction: 'NONE',
    endedAt: detail.endedAt ?? at,
    endedByRole,
    closedAt: detail.closedAt ?? at,
  };
}

/** 받은 초대(F2c)를 목업이 처음 읽힐 때(홈 목록, 계약 상세, 초대 열기 중 먼저) 만든다. 만료는 그때부터 3분(src/api/MISSING.md) */
function ensureIncomingInvite(contractId: number, now: number): void {
  const invite = INCOMING_INVITES.get(contractId);
  if (!invite || records.has(contractId)) return;
  records.set(contractId, {
    side: 'joiner',
    detail: newDetail(contractId, { method: 'INVITE', myRole: invite.myRole, peer: invite.peer }, 'joiner'),
    token: null,
    tokenExpiresAt: null,
    expiresAt: iso(now + CONNECT_TTL_MS),
    updatedAt: iso(now),
  });
}

/**
 * 스위치와 시계를 반영한 지금 상태. 저장된 값은 바꾸지 않는다.
 * 보낸 초대와 받은 초대, 띄운 QR 모두 같은 규칙(3분, 스위치)으로 끝난다
 */
function view(record: ConnectRecord, flags: DevFlags, now: number): ContractDetail {
  return withExpiry(record, rawView(record, flags, now));
}

const CONNECTING = new Set<ContractDetail['status']>(['WAITING_PEER', 'PEER_JOINED', 'PEER_CONFIRMED']);

/** 연결 만료 시각은 연결 단계에만 싣고 그 밖에는 null (API v0.6.30 ContractDetail.expiresAt) */
function withExpiry(record: ConnectRecord, detail: ContractDetail): ContractDetail {
  return { ...detail, expiresAt: CONNECTING.has(detail.status) ? record.expiresAt : null };
}

function rawView(record: ConnectRecord, flags: DevFlags, now: number): ContractDetail {
  const { detail } = record;
  const at = iso(now);
  const expired = now >= Date.parse(record.expiresAt);
  // 3분이 지나 끝났으면 끝난 시각은 만료 시각, 스위치로 끝냈으면 지금 시각
  const expiredAt = expired ? record.expiresAt : at;
  const peerRole = otherRole(detail.myRole);
  if (detail.status === 'WAITING_PEER') {
    if (detail.method === 'QR') {
      if (flags.qrExpired || expired) return ended(detail, 'CONNECT_EXPIRED', null, expiredAt);
    } else if (record.side === 'starter') {
      if (flags.inviteDeclined) return ended(detail, 'INVITE_DECLINED', peerRole, at);
      if (flags.inviteExpired || expired) return ended(detail, 'INVITE_EXPIRED', null, expiredAt);
    } else {
      if (flags.inviteWithdrawn) return ended(detail, 'INVITE_WITHDRAWN', peerRole, at);
      if (flags.inviteExpired || expired) return ended(detail, 'INVITE_EXPIRED', null, expiredAt);
    }
  }
  // 찍은 뒤(PEER_JOINED, PEER_CONFIRMED)에도 expiresAt 을 싣고(API v0.6.30 ContractDetail.expiresAt) 그 시각이 지나면 CONNECT_EXPIRED 로 끝낸다.
  // 기준은 두 쪽 모두 QR 을 처음 연 때부터 3분(API-CTR-05 「연결은 처음 연 때부터 3분 뒤 만료」). 찍어도 늘어나지 않는다.
  // 띄운 쪽은 createJoin 시각, 찍은 쪽은 박도윤이 연 시각(MOCK_PEER_QR_AGE_MS).
  if (detail.method === 'QR' && expired && (detail.status === 'PEER_JOINED' || detail.status === 'PEER_CONFIRMED')) {
    return ended(detail, 'CONNECT_EXPIRED', null, expiredAt);
  }
  if (flags.connectRejected && (detail.status === 'PEER_JOINED' || detail.status === 'PEER_CONFIRMED')) {
    return ended(detail, 'CONNECT_REJECTED', peerRole, at);
  }
  return detail;
}

function find(contractId: number): ConnectRecord {
  const record = records.get(contractId);
  if (!record) fail('CONTRACT_NOT_FOUND', '약속을 찾을 수 없어요.', 404);
  return record;
}

function invalidState(detail: ContractDetail): never {
  return fail('INVALID_STATE', '지금 상태에서는 할 수 없어요.', 409, { status: detail.status });
}

function save(record: ConnectRecord, detail: ContractDetail, now: number): ContractDetail {
  record.detail = { ...detail, version: record.detail.version + 1 };
  record.updatedAt = iso(now);
  return record.detail;
}

/** 주계좌가 없으면(가입 대기) ONBOARDING_INCOMPLETE. 스위치만 보지 않고 내 정보 목업의 주계좌를 본다(가입을 마치면 풀림) */
function requireAccount(flags: DevFlags): void {
  if (mockMe(flags).primaryAccount === null) {
    fail('ONBOARDING_INCOMPLETE', '주계좌를 먼저 등록해 주세요.', 403, { nextStep: 'ACCOUNT' });
  }
}

/** 「초대 응답 못 받음」: 서버는 처리했고(저장한 뒤 부름) 응답만 늦어 끊긴 것. client.ts 의 시간 초과와 같은 오류 */
function loseReply(flags: DevFlags): void {
  if (flags.inviteReplyLost) fail('TIMEOUT', '응답이 늦어요. 잠시 뒤 다시 시도해 주세요.', 0);
}

function issueToken(record: ConnectRecord, now: number): QrToken {
  tokenSeq += 1;
  // 앞 값은 record.token 에서 빠져 바로 버려진다(API-CTR-05 「앞 값은 바로 버린다」)
  record.token = `mock-qr-${record.detail.contractId}-${tokenSeq}`;
  issuedTokens.set(record.token, record.detail.contractId);
  record.tokenExpiresAt = iso(Math.min(now + QR_TTL_MS, Date.parse(record.expiresAt)));
  return { token: record.token, tokenExpiresAt: record.tokenExpiresAt, expiresAt: record.expiresAt };
}

// ─── 읽기 ───────────────────────────────────────────────

/**
 * API-CTR-02 의 연결 단계 계약. 없으면 null (다른 목업을 찾게).
 * 「내 초대 아님」(notInvitee) 스위치는 읽지 않는다. API-CTR-02 오류는 NOT_PARTY, CONTRACT_NOT_FOUND 뿐이고
 * NOT_INVITEE 는 초대 조회, 수락, 거절(API-CTR-12~14)의 오류라서, 스위치는 그 셋만 바꾼다
 */
export function getConnectContract(contractId: number, flags: DevFlags, now = Date.now()): ContractDetail | null {
  ensureIncomingInvite(contractId, now);
  const record = records.get(contractId);
  return record ? view(record, flags, now) : null;
}

/** 내가 받지 않은 초대인지(받기 전, 거절, 만료, 거둠). 서버는 초대를 받은 뒤에야 당사자로 보아 상세(API-CTR-02)를 주지 않는다(NOT_PARTY) */
export function isUnjoinedInvite(contractId: number, now = Date.now()): boolean {
  ensureIncomingInvite(contractId, now);
  const record = records.get(contractId);
  if (record?.side !== 'joiner' || record.detail.method !== 'INVITE') return false;
  return record.detail.status === 'WAITING_PEER' || record.detail.status === 'CANCELLED';
}

/** 가장 최근에 만든 연결 계약 번호. 없으면 null (받은 초대는 만든 것이 아니라 받은 뒤에만 넣는다) */
export function latestConnectId(): number | null {
  return lastCreatedId;
}

/** 연결 목업이 가진 계약인지 (회차 조회 목업이 빈 회차를 줄 때 쓴다) */
export function isConnectContract(contractId: number): boolean {
  return INCOMING_INVITES.has(contractId) || records.has(contractId);
}

/**
 * 홈 카드에 올릴 연결 단계 계약(끊긴 것 빼고)과 마지막으로 바뀐 시각. 받은 초대 7001 도 처음부터 올린다.
 * 홈 목업은 박도윤 시점이라, 이하린 시점으로 만든 찍은 QR 연결(F2d)은 올리지 않는다(박도윤 홈에 「빌리는 사람」 카드로 잘못 보이지 않게)
 */
export function listConnectContracts(flags: DevFlags, now = Date.now()): { detail: ContractDetail; updatedAt: string }[] {
  ensureIncomingInvite(MOCK_INVITE_CONTRACT_ID, now);
  return [...records.values()]
    .filter((record) => !(record.side === 'joiner' && record.detail.method === 'QR'))
    .map((record) => ({ detail: view(record, flags, now), updatedAt: record.updatedAt }))
    .filter(({ detail }) => detail.status !== 'CANCELLED');
}

// ─── 시작하는 쪽 (F2a, F2b) ─────────────────────────────

/** API-CTR-11 GET /join/invitee */
export function findInvitee(loginId: string, flags: DevFlags): Invitee {
  if (flags.inviteeNotFound) fail('INVITEE_NOT_FOUND', '없는 아이디예요.', 404);
  if (loginId === MOCK_STARTER_LOGIN_ID) fail('SELF_INVITE', '내 아이디는 초대할 수 없어요.', 409);
  // Object.prototype 에 있는 이름('constructor', 'toString')이 아이디로 통과하지 않게 자기 키만 본다
  const found = Object.hasOwn(INVITEES, loginId) ? INVITEES[loginId] : undefined;
  if (!found) fail('INVITEE_NOT_FOUND', '없는 아이디예요.', 404);
  return found;
}

/** API-CTR-04 POST /join */
export function createJoin(request: JoinRequest, flags: DevFlags, now = Date.now()): JoinResponse {
  requireAccount(flags);
  if (request.method === 'QR' && request.myRole !== 'LENDER') {
    fail('ROLE_NOT_ALLOWED', 'QR은 빌려주는 사람이 띄워요.', 403);
  }
  let peer: Peer | null = null;
  if (request.method === 'INVITE') {
    const invitee = findInvitee(request.inviteeLoginId, flags);
    // 초대를 보낸 뒤 상대가 받기 전에는 이름 일부만 (공통 데이터 정의 Peer.name)
    peer = { name: invitee.nameMasked, loginId: request.inviteeLoginId };
  }
  const contractId = nextId;
  nextId += 1;
  const record: ConnectRecord = {
    side: 'starter',
    detail: newDetail(contractId, { method: request.method, myRole: request.myRole, peer }, 'starter'),
    token: null,
    tokenExpiresAt: null,
    expiresAt: iso(now + CONNECT_TTL_MS),
    updatedAt: iso(now),
  };
  records.set(contractId, record);
  lastCreatedId = contractId;
  if (request.method === 'QR') {
    const qr = issueToken(record, now);
    return { contractId, status: 'WAITING_PEER', token: qr.token, tokenExpiresAt: qr.tokenExpiresAt, expiresAt: qr.expiresAt };
  }
  loseReply(flags);
  return { contractId, status: 'WAITING_PEER', expiresAt: record.expiresAt };
}

/** API-CTR-05 POST /contracts/{contractId}/qr */
export function refreshQr(contractId: number, flags: DevFlags, now = Date.now()): QrToken {
  const record = find(contractId);
  const detail = view(record, flags, now);
  if (detail.endReason === 'CONNECT_EXPIRED') fail('JOIN_EXPIRED', 'QR 시간이 지났어요.', 409);
  if (record.side !== 'starter' || detail.method !== 'QR' || detail.status !== 'WAITING_PEER') invalidState(detail);
  return issueToken(record, now);
}

/** API-CTR-08 POST /contracts/{contractId}/approve. 찍은 사람이 먼저 맞아요를 누른 뒤에만 */
export function approveConnect(contractId: number, flags: DevFlags, now = Date.now()): ConnectedResult {
  const record = find(contractId);
  const detail = view(record, flags, now);
  if (record.side !== 'starter' || detail.status !== 'PEER_CONFIRMED') invalidState(detail);
  save(record, {
    ...detail,
    status: 'NEGOTIATING',
    turnRole: 'BORROWER',
    myAction: nextNegotiationAction(detail.myRole),
    connectedAt: iso(now),
  }, now);
  return { status: 'NEGOTIATING', turnRole: 'BORROWER' };
}

// ─── 받는 쪽 (F2d, F2c) ─────────────────────────────────

/**
 * API-CTR-06 POST /join/{token}.
 * 이 목업이 띄운 값(issuedTokens)은 지금 값이고 30초 안이며 연결이 기다리는 중일 때만 유효하다. 그때 찍으면 내 QR 이라 JOIN_EXPIRED.
 * 상대가 이미 찍어 붙은 연결의 값도 JOIN_EXPIRED(409, API-CTR-06).
 * 지난 값(갱신으로 버린 값, 30초 지난 값)이나 끝난 연결의 값은 JOIN_EXPIRED(409, 오류 코드 「지난 QR 값이거나 연결 3분이 지남」, API-CTR-05, 06).
 * 목업이 띄우지 않은 값은 박도윤이 띄운 QR 로 보고 받는다(실제로는 서버가 판단). 이 값도 한 번만 쓴다(F-CTR-05 일회용 QR):
 * 다시 찍으면 내가 확인하기 전(PEER_JOINED)에는 처음 연결을 그대로 다시 답하고(명세 v0.6.74, joinedAt 은 처음 값),
 * 그 뒤에는 이미 쓴 QR, 끊겼으면 지난 QR 로 거절한다(명세 v0.6.77 부터 모두 JOIN_EXPIRED). 다시 찍어 보려면 「연결 목업 처음으로」
 */
export function scanQr(token: string, flags: DevFlags, now = Date.now()): ScanResult {
  if (flags.qrExpired || !token) fail('JOIN_EXPIRED', 'QR 시간이 지났어요.', 409);
  if (flags.qrAlreadyUsed) fail('JOIN_EXPIRED', '이미 다른 사람이 찍은 QR이에요.', 409);
  if (flags.qrSelfScan) fail('JOIN_EXPIRED', '내 QR은 찍을 수 없어요.', 409);
  const ownerId = issuedTokens.get(token);
  if (ownerId !== undefined) {
    const owner = records.get(ownerId);
    if (owner !== undefined && joinedTokens.has(token) && view(owner, flags, now).status !== 'CANCELLED') {
      fail('JOIN_EXPIRED', '이미 다른 사람이 찍은 QR이에요.', 409);
    }
    const live = owner !== undefined
      && owner.token === token
      && now < Date.parse(owner.tokenExpiresAt ?? '')
      && view(owner, flags, now).status === 'WAITING_PEER';
    if (!live) fail('JOIN_EXPIRED', 'QR 시간이 지났어요.', 409);
    fail('JOIN_EXPIRED', '내 QR은 찍을 수 없어요.', 409);
  }
  const scannedId = scannedTokens.get(token);
  if (scannedId !== undefined) {
    const scanned = records.get(scannedId);
    const again = scanned && view(scanned, flags, now);
    if (again?.status === 'PEER_JOINED' && again.joinedAt) return { contractId: scannedId, peer: doyunScanPeer, joinedAt: again.joinedAt };
    if (again && again.status !== 'CANCELLED') {
      fail('JOIN_EXPIRED', '이미 다른 사람이 찍은 QR이에요.', 409);
    }
    fail('JOIN_EXPIRED', 'QR 시간이 지났어요.', 409);
  }
  requireAccount(flags);

  const contractId = nextId;
  nextId += 1;
  const joinedAt = iso(now);
  const detail: ContractDetail = {
    ...newDetail(contractId, { method: 'QR', myRole: 'BORROWER', peer: doyunAsPeer }, 'joiner'),
    status: 'PEER_JOINED',
    myAction: 'CONFIRM_PEER',
    joinedAt,
  };
  records.set(contractId, {
    side: 'joiner',
    detail,
    token: null,
    tokenExpiresAt: null,
    // 박도윤이 QR 을 연 때부터 3분(찍은 때부터가 아님, API-CTR-05)
    expiresAt: iso(now - MOCK_PEER_QR_AGE_MS + CONNECT_TTL_MS),
    updatedAt: joinedAt,
  });
  scannedTokens.set(token, contractId);
  lastCreatedId = contractId;
  return { contractId, peer: doyunScanPeer, joinedAt };
}

/** API-CTR-07 POST /contracts/{contractId}/confirm. 찍은 사람이 먼저 */
export function confirmPeer(contractId: number, flags: DevFlags, now = Date.now()): PeerConfirmResult {
  const record = find(contractId);
  const detail = view(record, flags, now);
  if (record.side !== 'joiner' || detail.method !== 'QR' || detail.status !== 'PEER_JOINED') invalidState(detail);
  save(record, { ...detail, status: 'PEER_CONFIRMED', myAction: 'WAIT_PEER' }, now);
  return { status: 'PEER_CONFIRMED', confirmedAt: iso(now) };
}

/**
 * 초대 열기 공통 검사 (API-CTR-12, 13, 14). 받는 사람인지 먼저 보고, 그다음 지금 상태(view)로 판단한다.
 * 만료되거나 거둔 초대는 410, 이미 받거나 거절한 초대는 INVALID_STATE
 */
function openInvite(contractId: number, flags: DevFlags, now: number): { record: ConnectRecord; detail: ContractDetail } {
  ensureIncomingInvite(contractId, now);
  const record = find(contractId);
  if (flags.notInvitee || record.side !== 'joiner' || record.detail.method !== 'INVITE') {
    fail('NOT_INVITEE', '내게 온 초대가 아니에요.', 403);
  }
  const detail = view(record, flags, now);
  if (detail.endReason === 'INVITE_WITHDRAWN') fail('INVITE_WITHDRAWN', '보낸 사람이 초대를 거뒀어요.', 410);
  if (detail.endReason === 'INVITE_EXPIRED') fail('INVITE_EXPIRED', '초대 시간이 지났어요.', 410);
  if (detail.status !== 'WAITING_PEER') invalidState(detail);
  return { record, detail };
}

/** API-CTR-12 GET /contracts/{contractId}/invite */
export function getInvite(contractId: number, flags: DevFlags, now = Date.now()): Invite {
  const { record, detail } = openInvite(contractId, flags, now);
  const { creator } = INCOMING_INVITES.get(contractId) as { creator: Invite['creator'] };
  return { creator, myRole: detail.myRole, expiresAt: record.expiresAt };
}

/** API-CTR-13 POST /contracts/{contractId}/invite/accept. 받으면 바로 협상, 차례는 빌리는 사람 */
export function acceptInvite(contractId: number, flags: DevFlags, now = Date.now()): ConnectedResult {
  const { record, detail } = openInvite(contractId, flags, now);
  requireAccount(flags);
  save(record, {
    ...detail,
    status: 'NEGOTIATING',
    turnRole: 'BORROWER',
    myAction: nextNegotiationAction(detail.myRole),
    joinedAt: iso(now),
    connectedAt: iso(now),
  }, now);
  // DEV 패널 「상대 한 단계(연결)」가 이 계약을 넘기게(내가 빌려주는 사람이면 하린이 조건을 보냄)
  lastCreatedId = contractId;
  loseReply(flags);
  return { status: 'NEGOTIATING', turnRole: 'BORROWER' };
}

/** API-CTR-14 POST /contracts/{contractId}/invite/decline */
export function declineInvite(contractId: number, flags: DevFlags, now = Date.now()): DeclineInviteResult {
  const { record, detail } = openInvite(contractId, flags, now);
  save(record, ended(detail, 'INVITE_DECLINED', detail.myRole, iso(now)), now);
  loseReply(flags);
  return { status: 'CANCELLED' };
}

// ─── 끊기 (양쪽) ────────────────────────────────────────

/**
 * API-CTR-09 POST /contracts/{contractId}/reject. 상대 확인 중 내 차례(CONFIRM_PEER)에 「아니에요」.
 * 찍은 사람은 PEER_JOINED 에서, 띄운 사람은 PEER_CONFIRMED 에서만 답한다. 기다리는 쪽은 연결 끊기(API-CTR-10)를 쓴다
 */
export function rejectConnect(contractId: number, flags: DevFlags, now = Date.now()): RejectConnectResult {
  const record = find(contractId);
  const detail = view(record, flags, now);
  const confirming = detail.status === 'PEER_JOINED' || detail.status === 'PEER_CONFIRMED';
  if (!confirming || detail.myAction !== 'CONFIRM_PEER') invalidState(detail);
  save(record, ended(detail, 'CONNECT_REJECTED', detail.myRole, iso(now)), now);
  return { status: 'CANCELLED', endReason: 'CONNECT_REJECTED' };
}

/**
 * API-CTR-10 POST /contracts/{contractId}/cancel. 확인을 기다리는 동안 연결 끊기(F-CTR-06), 또는 상대가 수락하기 전까지 보낸 초대 거두기(열어 본 것은 상관없음).
 * QR 연결은 연결 단계 내내 받는다: 띄운 사람이 기다리는 동안(WAITING_PEER), 상대가 찍은 뒤(PEER_JOINED), 찍은 사람이 맞아요를 누른 뒤(PEER_CONFIRMED).
 * 실서버도 이 세 단계에서 두 사람 모두 받고(내 차례 CONFIRM_PEER 여도) 끝난 이유는 CONNECT_CANCELLED(이우진 12.17 답, 명세 API-CTR-10 에 적힐 예정).
 * 그래서 화면이 확인 없이 끊기를 보내지 않게 막아야 하는 경우(F2a 도착 띠 중 뒤로 등)가 목업에서도 드러난다.
 * 다만 찍히기 전(WAITING_PEER)은 찍는 사람에게 아직 계약이 없어 띄운 사람만. 초대는 보낸 사람이 기다리는 동안(WAITING_PEER)만 거둔다.
 * version(API v0.6.30 필수)이 지금 값과 다르면 VERSION_CONFLICT(409, 그사이 상대가 QR 을 찍음 등).
 * 목업 테스트가 상태 규칙만 볼 때는 version 을 빼고 부른다(대조하지 않음). 앱(src/api/connect.ts)은 늘 싣는다
 */
export function cancelConnect(contractId: number, flags: DevFlags, now = Date.now(), version?: number): CancelConnectResult {
  const record = find(contractId);
  const detail = view(record, flags, now);
  const isInvite = detail.method === 'INVITE';
  const cancellable = isInvite
    ? record.side === 'starter' && detail.status === 'WAITING_PEER'
    : detail.status === 'PEER_JOINED' || detail.status === 'PEER_CONFIRMED' || (detail.status === 'WAITING_PEER' && record.side === 'starter');
  if (!cancellable) invalidState(detail);
  if (version !== undefined && version !== detail.version) {
    fail('VERSION_CONFLICT', '내용이 바뀌었어요. 다시 확인해 주세요.', 409, { version: detail.version });
  }
  const endReason: CancelConnectResult['endReason'] = isInvite ? 'INVITE_WITHDRAWN' : 'CONNECT_CANCELLED';
  save(record, ended(detail, endReason, detail.myRole, iso(now)), now);
  record.token = null;
  if (isInvite) loseReply(flags);
  return { status: 'CANCELLED', endReason };
}

// ─── 상대 흉내 (개발용) ─────────────────────────────────

function nextNegotiationAction(myRole: PartyRole) {
  // 첫 제안은 빌리는 사람(API-CTR-08, 13)
  return myRole === 'BORROWER' ? ('PROPOSE' as const) : ('WAIT_OFFER' as const);
}

/**
 * 하린이 처음 보내는 제안(F3a s1 → F3b s1). 피그마 F3b s1 그대로: 30만 원, 4월 30일까지 3회(2/28, 3/31, 4/30),
 * 보낸 말 「4월 말까지 3번에 나눠 갚을게요」. 협상 목업(negotiate.ts)의 상대 흉내도 이 값을 쓴다
 */
export function harinFirstOffer(at: string, offerId = 1): Offer {
  return {
    offerId,
    round: 1,
    proposerRole: 'BORROWER',
    terms: {
      amount: 300_000,
      dueDate: '2027-04-30',
      installments: [
        { seq: 1, dueDate: '2027-02-28', amount: 100_000 },
        { seq: 2, dueDate: '2027-03-31', amount: 100_000 },
        { seq: 3, dueDate: '2027-04-30', amount: 100_000 },
      ],
    },
    message: '4월 말까지 3번에 나눠 갚을게요',
    changedFields: [],
    status: 'PROPOSED',
    createdAt: at,
    respondedAt: null,
  };
}

/** 협상 답 기한 24시간 (F-CTR-14) */
export const OFFER_TTL_MS = 24 * 60 * 60_000;

/** 첫 제안 전에도 남은 역제안 수는 5 로 둔다(src/api/MISSING.md M6) */
const COUNTER_MAX = 5;

/**
 * 상대가 할 일을 한 단계 한다. 실제 API 에는 없는 개발용 함수다.
 * - 띄운 QR: 하린이 찍음(PEER_JOINED) → 하린이 맞아요(PEER_CONFIRMED, 내 차례) → (내가 맞아요 뒤) 하린이 조건 보냄(RESPOND_OFFER, F2a s5 띠).
 *   찍을 때 지금 QR 값이 30초를 넘겼으면 JOIN_EXPIRED 로 막고 WAITING_PEER 그대로(API-CTR-05, 06). refreshQr 로 새 값을 받으면 다시 찍는다
 * - 보낸 초대: 하린이 받음(NEGOTIATING)
 * - 받은 초대: 내가 빌려주는 사람으로 받은 뒤 하린이 조건 보냄(RESPOND_OFFER, F2c s3 띠)
 * - 찍은 QR: 도윤이 맞아요(NEGOTIATING)
 */
export function simulatePeer(contractId: number, flags: DevFlags, now = Date.now()): ContractDetail {
  const record = find(contractId);
  const detail = view(record, flags, now);
  const at = iso(now);
  if (record.side === 'starter' && detail.method === 'QR') {
    if (detail.status === 'WAITING_PEER') {
      if (!record.token || now >= Date.parse(record.tokenExpiresAt ?? '')) fail('JOIN_EXPIRED', 'QR 시간이 지났어요.', 409);
      joinedTokens.add(record.token);
      record.token = null;
      return save(record, { ...detail, status: 'PEER_JOINED', peer: harinAsPeer, joinedAt: at, myAction: 'WAIT_PEER' }, now);
    }
    if (detail.status === 'PEER_JOINED') return save(record, { ...detail, status: 'PEER_CONFIRMED', myAction: 'CONFIRM_PEER' }, now);
  }
  if (detail.status === 'NEGOTIATING' && detail.myRole === 'LENDER' && detail.myAction === 'WAIT_OFFER') {
    return save(record, {
      ...detail,
      turnRole: detail.myRole,
      turnExpiresAt: iso(now + OFFER_TTL_MS),
      latestOffer: harinFirstOffer(at),
      counterRemaining: detail.counterRemaining ?? COUNTER_MAX,
      myAction: 'RESPOND_OFFER',
    }, now);
  }
  if (record.side === 'starter' && detail.method === 'INVITE' && detail.status === 'WAITING_PEER') {
    return save(record, {
      ...detail,
      status: 'NEGOTIATING',
      peer: harinAsPeer,
      joinedAt: at,
      connectedAt: at,
      turnRole: 'BORROWER',
      myAction: nextNegotiationAction(detail.myRole),
    }, now);
  }
  if (record.side === 'joiner' && detail.method === 'QR' && detail.status === 'PEER_CONFIRMED') {
    return save(record, {
      ...detail,
      status: 'NEGOTIATING',
      turnRole: 'BORROWER',
      myAction: nextNegotiationAction(detail.myRole),
      connectedAt: at,
    }, now);
  }
  return invalidState(detail);
}
