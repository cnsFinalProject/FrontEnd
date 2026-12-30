import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import type { DevFlags } from '../../../store/devState.ts';
import { resetAuthMock } from './auth.ts';
import {
  acceptInvite,
  approveConnect,
  cancelConnect,
  confirmPeer,
  CONNECT_TTL_MS,
  createJoin,
  declineInvite,
  findInvitee,
  getConnectContract,
  getInvite,
  isConnectContract,
  isUnjoinedInvite,
  latestConnectId,
  listConnectContracts,
  MOCK_INVITE_CONTRACT_ID,
  MOCK_LENDER_INVITE_CONTRACT_ID,
  MOCK_PEER_QR_AGE_MS,
  MOCK_STARTER_LOGIN_ID,
  refreshQr,
  rejectConnect,
  resetConnectMock,
  scanQr,
  simulatePeer,
} from './connect.ts';
import { MOCK_OPENBANKING_TERMS, MOCK_SIGNUP_TERMS, mockAgreeTerms, mockStartSignup, mockSubmitIdentity, resetSignupMock } from './signup.ts';
import { mockAccountCandidates, mockCompleteSignup, resetUserMock } from './user.ts';

// devState.ts 는 zustand 를 불러오므로 테스트는 같은 모양의 값을 직접 만든다
const off: DevFlags = {
  networkError: false,
  emptyList: false,
  overdue: false,
  changePending: false,
  rejected: false,
  expired: false,
  changeQuotaUsedUp: false,
  repayDueToday: false,
  repayConfirming: false,
  notParty: false,
  documentGenerating: false,
  documentFailed: false,
  helperOff: false,
  insufficientBalance: false,
  fundDailyLimit: false,
  fundMaintenance: false,
  fundUnavailable: false,
  cancelReplyLost: false,
  kakaoNotLinked: false,
  loginReplacedDevice: false,
  loginRateLimited: false,
  noMainAccount: false,
  qrExpired: false,
  qrAlreadyUsed: false,
  qrSelfScan: false,
  connectRejected: false,
  inviteeNotFound: false,
  inviteExpired: false,
  inviteWithdrawn: false,
  inviteDeclined: false,
  notInvitee: false,
  inviteReplyLost: false,
  noAccountCandidates: false,
  accountRegisterFail: false,
  kakaoAlreadyLinked: false,
  identityFailed: false,
  accountNotFound: false,
  negotiateConflict: false,
  agreeUnavailable: false,
  offerNotWithdrawable: false,
  counterUsedUp: false,
  safetyReplyLost: false,
  safetyAnswered: false,
  signOfferChanged: false,
  originalGenerating: false,
  originalHashMismatch: false,
  originalFetchFail: false,
  reopenReplyLost: false,
  signUnavailable: false,
  signHashMismatch: false,
  signIdentityMismatch: false,
  signReplyLost: false,
  signRequestLost: false,
  loginIdTaken: false,
  signupUnderage: false,
  signupDuplicate: false,
  signupResume: false,
  signupResultUnknown: false,
  signupExpired: false,
  bankSlow: false,
  signupFinishFail: false,
  pinLocked: false,
};
const on = (patch: Partial<DevFlags>): DevFlags => ({ ...off, ...patch });
const T0 = Date.parse('2027-02-19T09:40:00Z');

/** ApiError 의 code(와 HTTP 상태)를 확인한다 */
function rejectsWith(run: () => unknown, code: string, status?: number) {
  assert.throws(run, (error: { code: string; status: number }) => {
    assert.equal(error.code, code);
    if (status !== undefined) assert.equal(error.status, status);
    return true;
  });
}

beforeEach(() => resetConnectMock());

test('F2a QR: 열기 → 하린이 찍음 → 하린이 맞아요 → 내가 승인하면 협상, 차례는 빌리는 사람 (API-CTR-04, 05, 08)', () => {
  const join = createJoin({ method: 'QR', myRole: 'LENDER' }, off, T0);
  assert.equal(join.status, 'WAITING_PEER');
  assert.ok(join.token);
  assert.equal(Date.parse(join.expiresAt) - T0, CONNECT_TTL_MS);

  const next = refreshQr(join.contractId, off, T0 + 30_000);
  assert.notEqual(next.token, join.token);
  assert.equal(next.expiresAt, join.expiresAt);

  // 하린이 찍기 전에는 승인할 수 없다
  rejectsWith(() => approveConnect(join.contractId, off, T0), 'INVALID_STATE', 409);

  const joined = simulatePeer(join.contractId, off, T0 + 40_000);
  assert.equal(joined.status, 'PEER_JOINED');
  assert.equal(joined.peer?.name, '이하린');
  assert.equal(joined.myAction, 'WAIT_PEER');
  // 찍은 사람이 먼저 답해야 승인할 수 있다
  rejectsWith(() => approveConnect(join.contractId, off, T0), 'INVALID_STATE');

  const confirmed = simulatePeer(join.contractId, off, T0 + 50_000);
  assert.equal(confirmed.status, 'PEER_CONFIRMED');
  assert.equal(confirmed.myAction, 'CONFIRM_PEER');

  assert.deepEqual(approveConnect(join.contractId, off, T0 + 60_000), { status: 'NEGOTIATING', turnRole: 'BORROWER' });
  const detail = getConnectContract(join.contractId, off, T0 + 60_000);
  assert.equal(detail?.status, 'NEGOTIATING');
  assert.equal(detail?.myAction, 'WAIT_OFFER');
  assert.ok((detail?.version ?? 0) > joined.version);
});

test('F2a QR: 3분이 지나면 CONNECT_EXPIRED 로 끝나고 QR 갱신은 JOIN_EXPIRED (a1)', () => {
  const join = createJoin({ method: 'QR', myRole: 'LENDER' }, off, T0);
  const later = T0 + CONNECT_TTL_MS;
  rejectsWith(() => refreshQr(join.contractId, off, later), 'JOIN_EXPIRED', 409);
  const detail = getConnectContract(join.contractId, off, later);
  assert.equal(detail?.status, 'CANCELLED');
  assert.equal(detail?.endReason, 'CONNECT_EXPIRED');
  assert.equal(detail?.endedAt, join.expiresAt);
  // 끝난 QR 은 홈 목록에서 빠진다(남는 것은 받은 초대 7001 뿐)
  assert.deepEqual(
    listConnectContracts(off, later).map(({ detail: item }) => item.contractId),
    [MOCK_INVITE_CONTRACT_ID],
  );
});

test('QR 만료 스위치로 끝낸 연결은 끝난 시각이 지금 시각', () => {
  const join = createJoin({ method: 'QR', myRole: 'LENDER' }, off, T0);
  const now = T0 + 20_000;
  const detail = getConnectContract(join.contractId, on({ qrExpired: true }), now);
  assert.equal(detail?.endReason, 'CONNECT_EXPIRED');
  assert.equal(detail?.endedAt, new Date(now).toISOString());
  assert.equal(detail?.closedAt, new Date(now).toISOString());
});

test('F2a a0: 주계좌가 없으면 ONBOARDING_INCOMPLETE(details.nextStep=ACCOUNT)', () => {
  assert.throws(
    () => createJoin({ method: 'QR', myRole: 'LENDER' }, on({ noMainAccount: true }), T0),
    (error: { code: string; status: number; details?: Record<string, unknown> }) => {
      assert.equal(error.code, 'ONBOARDING_INCOMPLETE');
      assert.equal(error.status, 403);
      assert.deepEqual(error.details, { nextStep: 'ACCOUNT' });
      return true;
    },
  );
});

test('F2d QR 찍기: 찍음 → 내가 맞아요 → 도윤이 승인하면 협상, 첫 제안은 나 (API-CTR-06, 07)', () => {
  const scan = scanQr('qr-from-doyun', off, T0);
  assert.equal(scan.peer.name, '박도윤');
  // 명세 API-CTR-06 peer 는 이름, 생년월일 일부, 휴대폰 일부만
  assert.deepEqual(Object.keys(scan.peer).sort(), ['birthDateMasked', 'name', 'phoneMasked']);
  // 내 주계좌는 내 정보(API-USR-19)에만 있다(명세 v0.6.74)
  assert.deepEqual(Object.keys(scan).sort(), ['contractId', 'joinedAt', 'peer']);

  const before = getConnectContract(scan.contractId, off, T0);
  assert.equal(before?.status, 'PEER_JOINED');
  assert.equal(before?.myAction, 'CONFIRM_PEER');

  assert.equal(confirmPeer(scan.contractId, off, T0 + 6_000).status, 'PEER_CONFIRMED');
  assert.equal(getConnectContract(scan.contractId, off, T0 + 6_000)?.myAction, 'WAIT_PEER');

  const connected = simulatePeer(scan.contractId, off, T0 + 10_000);
  assert.equal(connected.status, 'NEGOTIATING');
  assert.equal(connected.myAction, 'PROPOSE');
});

test('F2d 주계좌 없음: 찍으면 ONBOARDING_INCOMPLETE(details.nextStep=ACCOUNT), 연결은 만들지 않는다(이슈 #26)', () => {
  assert.throws(
    () => scanQr('qr-from-doyun-no-account', on({ noMainAccount: true }), T0),
    (error: { code: string; status: number; details?: Record<string, unknown> }) => {
      assert.equal(error.code, 'ONBOARDING_INCOMPLETE');
      assert.equal(error.status, 403);
      assert.deepEqual(error.details, { nextStep: 'ACCOUNT' });
      return true;
    },
  );
  // 값을 쓰지 않았으므로 주계좌를 등록한 뒤(스위치 끔) 같은 값으로 다시 찍을 수 있다
  assert.equal(scanQr('qr-from-doyun-no-account', off, T0).peer.name, '박도윤');
});

/** 내 정보, 로그인, 가입 목업을 처음으로(테스트가 중간에 실패해도 뒤 테스트에 남지 않게 앞뒤로 부른다) */
function resetAccountMocks() {
  resetAuthMock();
  resetUserMock();
  resetSignupMock();
}

/** 가입 완료(API-USR-08, F1d)에 보낼 값. 후보 계좌와 은행 연결 동의 2개 */
function finishSignup(flags: DevFlags) {
  const candidateId = mockAccountCandidates(flags, 'SIGNUP').items[0].accountRef;
  const consents = MOCK_OPENBANKING_TERMS.map(({ termsId, version }) => ({ termsId, version, agreed: true as const }));
  return mockCompleteSignup(flags, { pin: '582917', pinConfirm: '582917', candidateId, consents });
}

test('F2a a0: 「주계좌 없음」을 켠 채 가입을 마치면(F1d) 약속을 시작할 수 있다(PR #37)', (t) => {
  resetAccountMocks();
  t.after(resetAccountMocks);
  const pending = on({ noMainAccount: true });
  // 가입 전에는 지금처럼 주계좌 알림창(F2a a0)
  rejectsWith(() => createJoin({ method: 'QR', myRole: 'LENDER' }, pending, T0), 'ONBOARDING_INCOMPLETE', 403);
  rejectsWith(() => scanQr('qr-from-doyun-no-account', pending, T0), 'ONBOARDING_INCOMPLETE', 403);
  assert.equal(finishSignup(pending).status, 'ACTIVE');
  // 스위치는 켠 채로 둬도 가입을 마쳤으니 약속이 시작된다
  assert.equal(createJoin({ method: 'QR', myRole: 'LENDER' }, pending, T0).status, 'WAITING_PEER');
  assert.equal(scanQr('qr-from-doyun-no-account', pending, T0).peer.name, '박도윤');
});

test('F2a a0: 새로 가입한 아이디도 가입 대기 동안은 막히고, 가입을 마치면 약속을 시작할 수 있다(PR #37)', (t) => {
  resetAccountMocks();
  t.after(resetAccountMocks);
  const password = 'barobaro2@';
  const { tokens } = mockStartSignup(off, { loginId: 'mina01', password, passwordConfirm: password });
  const agreements = MOCK_SIGNUP_TERMS.map(({ termsId, version }) => ({ termsId, version, agreed: true as const }));
  const { identityVerificationId } = mockAgreeTerms(off, tokens.accessToken, { agreements });
  mockSubmitIdentity(off, tokens.accessToken, { identityVerificationId });
  rejectsWith(() => createJoin({ method: 'QR', myRole: 'LENDER' }, off, T0), 'ONBOARDING_INCOMPLETE', 403);
  assert.equal(finishSignup(off).status, 'ACTIVE');
  assert.equal(createJoin({ method: 'QR', myRole: 'LENDER' }, off, T0).status, 'WAITING_PEER');
});

test('F2d a1: 지난 QR, 이미 쓴 QR, 내 QR 은 찍을 수 없다', () => {
  rejectsWith(() => scanQr('x', on({ qrExpired: true }), T0), 'JOIN_EXPIRED', 409);
  rejectsWith(() => scanQr('x', on({ qrAlreadyUsed: true }), T0), 'JOIN_EXPIRED', 409);
  rejectsWith(() => scanQr('x', on({ qrSelfScan: true }), T0), 'JOIN_EXPIRED', 409);
  // 같은 목업에서 띄운 QR 값을 찍어도 내 QR
  const join = createJoin({ method: 'QR', myRole: 'LENDER' }, off, T0);
  rejectsWith(() => scanQr(join.token ?? '', off, T0), 'JOIN_EXPIRED');
});

test('F2d a1: 갱신으로 버린 QR 값, 30초 지난 값, 끊긴 연결의 값은 JOIN_EXPIRED (API-CTR-05 「앞 값은 바로 버린다」)', () => {
  const join = createJoin({ method: 'QR', myRole: 'LENDER' }, off, T0);
  const first = join.token ?? '';
  const next = refreshQr(join.contractId, off, T0 + 10_000);
  rejectsWith(() => scanQr(first, off, T0 + 11_000), 'JOIN_EXPIRED', 409);
  // 지금 값은 아직 내 QR
  rejectsWith(() => scanQr(next.token, off, T0 + 11_000), 'JOIN_EXPIRED', 409);
  // 지금 값도 30초가 지나면 지난 값
  rejectsWith(() => scanQr(next.token, off, T0 + 10_000 + 30_000), 'JOIN_EXPIRED', 409);

  const other = createJoin({ method: 'QR', myRole: 'LENDER' }, off, T0);
  cancelConnect(other.contractId, off, T0 + 1_000);
  rejectsWith(() => scanQr(other.token ?? '', off, T0 + 2_000), 'JOIN_EXPIRED', 409);
});

test('F2d a1: 상대가 이미 찍어 붙은 연결의 QR 값은 그 연결이 끊긴 뒤에도 JOIN_EXPIRED (API-CTR-06, 오류 코드)', () => {
  const join = createJoin({ method: 'QR', myRole: 'LENDER' }, off, T0);
  const first = join.token ?? '';
  const next = refreshQr(join.contractId, off, T0 + 10_000);
  // 하린이 지금 값(next)을 찍어 연결이 붙음
  simulatePeer(join.contractId, off, T0 + 12_000);
  rejectsWith(() => scanQr(next.token, off, T0 + 13_000), 'JOIN_EXPIRED', 409);
  // 하린이 맞아요를 누른 뒤에도, 그 값의 30초가 지나도 이미 쓴 값
  simulatePeer(join.contractId, off, T0 + 14_000);
  rejectsWith(() => scanQr(next.token, off, T0 + 50_000), 'JOIN_EXPIRED', 409);
  // 갱신으로 버린 앞 값은 그대로 지난 값
  rejectsWith(() => scanQr(first, off, T0 + 13_000), 'JOIN_EXPIRED', 409);

  // 붙은 뒤 끊긴 연결의 값은 지난 값
  const other = createJoin({ method: 'QR', myRole: 'LENDER' }, off, T0);
  simulatePeer(other.contractId, off, T0 + 1_000);
  cancelConnect(other.contractId, off, T0 + 2_000);
  rejectsWith(() => scanQr(other.token ?? '', off, T0 + 3_000), 'JOIN_EXPIRED', 409);
});

test('F2d: 내가 확인하기 전에 같은 QR 을 다시 찍으면 처음 답 그대로, 확인한 뒤에는 이미 쓴 QR 로 거절하고 약속이 늘지 않는다 (API-CTR-06 v0.6.74)', () => {
  const scan = scanQr('qr-from-doyun', off, T0);
  const count = listConnectContracts(off, T0 + 1_000).length;
  assert.deepEqual(scanQr('qr-from-doyun', off, T0 + 1_000), scan);
  assert.equal(listConnectContracts(off, T0 + 1_000).length, count);
  // 맞아요를 누른 뒤에도 같은 값은 이미 쓴 값
  confirmPeer(scan.contractId, off, T0 + 2_000);
  rejectsWith(() => scanQr('qr-from-doyun', off, T0 + 3_000), 'JOIN_EXPIRED', 409);
  // 다른 값은 새 약속
  assert.notEqual(scanQr('qr-from-other', off, T0 + 4_000).contractId, scan.contractId);
});

test('F2d a1: 목업이 띄우지 않은 QR 값으로 붙은 연결이 끊기면 같은 값은 JOIN_EXPIRED (아니에요, 끊기)', () => {
  // 찍은 내가 「아니에요」
  const rejected = scanQr('qr-reject', off, T0);
  rejectConnect(rejected.contractId, off, T0 + 1_000);
  rejectsWith(() => scanQr('qr-reject', off, T0 + 2_000), 'JOIN_EXPIRED', 409);

  // 맞아요를 누르고 기다리다 연결 끊기
  const cancelled = scanQr('qr-cancel', off, T0);
  confirmPeer(cancelled.contractId, off, T0 + 1_000);
  cancelConnect(cancelled.contractId, off, T0 + 2_000);
  const count = listConnectContracts(off, T0 + 3_000).length;
  rejectsWith(() => scanQr('qr-cancel', off, T0 + 3_000), 'JOIN_EXPIRED', 409);
  assert.equal(listConnectContracts(off, T0 + 3_000).length, count);
});

test('QR 연결이 끊긴 상세의 상대는 이름만 남고 나머지는 null 이다 (명세 v0.6.74 ContractDetail.peer)', () => {
  const nameOnly = { name: '박도윤', loginId: null, birthDateMasked: null, birthDate: null, phoneMasked: null };
  const rejected = scanQr('qr-peer-reject', off, T0).contractId;
  assert.match(String(getConnectContract(rejected, off, T0)?.peer?.phoneMasked), /\*/);
  rejectConnect(rejected, off, T0 + 1_000);
  const cancelled = scanQr('qr-peer-cancel', off, T0).contractId;
  cancelConnect(cancelled, off, T0 + 1_000);
  const expired = scanQr('qr-peer-expire', off, T0).contractId;
  for (const [id, now, reason] of [[rejected, T0 + 2_000, 'CONNECT_REJECTED'], [cancelled, T0 + 2_000, 'CONNECT_CANCELLED'], [expired, T0 + 600_000, 'CONNECT_EXPIRED']] as const) {
    const detail = getConnectContract(id, off, now);
    assert.equal(detail?.endReason, reason);
    assert.deepEqual(detail?.peer, nameOnly, reason);
  }
  // 아무도 찍지 않은 QR 은 상대가 없다
  const alone = createJoin({ method: 'QR', myRole: 'LENDER' }, off, T0).contractId;
  cancelConnect(alone, off, T0 + 1_000);
  assert.equal(getConnectContract(alone, off, T0 + 2_000)?.peer, null);
});

test('F2a: 30초 지난 QR 값으로는 상대가 붙지 않고(JOIN_EXPIRED, WAITING_PEER 그대로) 새 값을 받으면 붙는다 (API-CTR-05, 06)', () => {
  const join = createJoin({ method: 'QR', myRole: 'LENDER' }, off, T0);
  rejectsWith(() => simulatePeer(join.contractId, off, T0 + 31_000), 'JOIN_EXPIRED', 409);
  // 딱 30초도 지난 값
  rejectsWith(() => simulatePeer(join.contractId, off, T0 + 30_000), 'JOIN_EXPIRED', 409);
  const waiting = getConnectContract(join.contractId, off, T0 + 31_000);
  assert.equal(waiting?.status, 'WAITING_PEER');
  assert.equal(waiting?.myAction, 'WAIT_PEER');

  const next = refreshQr(join.contractId, off, T0 + 31_000);
  const joined = simulatePeer(join.contractId, off, T0 + 32_000);
  assert.equal(joined.status, 'PEER_JOINED');
  // 붙은 값은 이미 쓴 값
  rejectsWith(() => scanQr(next.token, off, T0 + 33_000), 'JOIN_EXPIRED', 409);
});

test('연결 끊기(API-CTR-10)는 QR 연결 단계 내내 받는다(확인할 차례여도), 연결 뒤에는 INVALID_STATE', () => {
  // 찍은 사람: 찍은 직후(내가 확인할 차례)도 끊을 수 있다
  const scan = scanQr('qr', off, T0);
  assert.deepEqual(cancelConnect(scan.contractId, off, T0 + 1_000), { status: 'CANCELLED', endReason: 'CONNECT_CANCELLED' });

  // 띄운 사람: 하린이 찍은 뒤, 하린이 맞아요를 누른 뒤(내 차례) 모두 끊을 수 있다
  const waiting = createJoin({ method: 'QR', myRole: 'LENDER' }, off, T0);
  simulatePeer(waiting.contractId, off, T0 + 5_000);
  assert.deepEqual(cancelConnect(waiting.contractId, off, T0 + 6_000), { status: 'CANCELLED', endReason: 'CONNECT_CANCELLED' });
  const confirming = createJoin({ method: 'QR', myRole: 'LENDER' }, off, T0);
  simulatePeer(confirming.contractId, off, T0 + 5_000);
  simulatePeer(confirming.contractId, off, T0 + 6_000);
  assert.deepEqual(cancelConnect(confirming.contractId, off, T0 + 7_000), { status: 'CANCELLED', endReason: 'CONNECT_CANCELLED' });
  // 연결된 뒤(NEGOTIATING)는 끊기가 아니다
  const connected = createJoin({ method: 'QR', myRole: 'LENDER' }, off, T0);
  simulatePeer(connected.contractId, off, T0 + 5_000);
  simulatePeer(connected.contractId, off, T0 + 6_000);
  approveConnect(connected.contractId, off, T0 + 7_000);
  rejectsWith(() => cancelConnect(connected.contractId, off, T0 + 8_000), 'INVALID_STATE', 409);

  // 비대면: 보낸 사람이 기다리는 동안 거두기는 그대로, 받은 사람은 거둘 수 없다
  const invite = createJoin({ method: 'INVITE', myRole: 'LENDER', inviteeLoginId: 'harin_lee' }, off, T0);
  assert.deepEqual(cancelConnect(invite.contractId, off, T0 + 1_000), { status: 'CANCELLED', endReason: 'INVITE_WITHDRAWN' });
  assert.equal(getConnectContract(MOCK_INVITE_CONTRACT_ID, off, T0)?.status, 'WAITING_PEER');
  rejectsWith(() => cancelConnect(MOCK_INVITE_CONTRACT_ID, off, T0), 'INVALID_STATE', 409);
});

test('연결 끊기 version(API v0.6.30): 읽은 뒤 상대가 찍었으면 VERSION_CONFLICT, 같은 값이면 끊음', () => {
  const join = createJoin({ method: 'QR', myRole: 'LENDER' }, off, T0);
  const seen = getConnectContract(join.contractId, off, T0);
  assert.ok(seen);
  // 다시 읽은 뒤 끊기가 닿기 전에 하린이 찍음 → 앞서 읽은 version 으로는 막힌다(확인 없이 끊지 않음)
  simulatePeer(join.contractId, off, T0 + 1_000);
  rejectsWith(() => cancelConnect(join.contractId, off, T0 + 2_000, seen.version), 'VERSION_CONFLICT', 409);
  assert.equal(getConnectContract(join.contractId, off, T0 + 2_000)?.status, 'PEER_JOINED');
  // 새로 읽은 version 이면 끊긴다
  const fresh = getConnectContract(join.contractId, off, T0 + 3_000);
  assert.deepEqual(cancelConnect(join.contractId, off, T0 + 3_000, fresh?.version), { status: 'CANCELLED', endReason: 'CONNECT_CANCELLED' });
  // 끝난 뒤에는 version 과 상관없이 INVALID_STATE
  rejectsWith(() => cancelConnect(join.contractId, off, T0 + 4_000, 999), 'INVALID_STATE', 409);
});

test('expiresAt 은 연결 단계에만, connectedAt 은 협상이 시작된 시각 (API v0.6.30)', () => {
  const scan = scanQr('qr', off, T0);
  const joined = getConnectContract(scan.contractId, off, T0);
  // 찍은 때가 아니라 박도윤이 QR 을 연 때부터 3분(API-CTR-05)
  assert.equal(joined?.expiresAt, new Date(T0 - MOCK_PEER_QR_AGE_MS + CONNECT_TTL_MS).toISOString());
  assert.equal(joined?.connectedAt, null);
  confirmPeer(scan.contractId, off, T0 + 1_000);
  simulatePeer(scan.contractId, off, T0 + 2_000);
  const connected = getConnectContract(scan.contractId, off, T0 + 2_000);
  assert.equal(connected?.status, 'NEGOTIATING');
  assert.equal(connected?.expiresAt, null);
  assert.equal(connected?.connectedAt, new Date(T0 + 2_000).toISOString());
  assert.equal(connected?.joinedAt, new Date(T0).toISOString());
});

test('찍은 쪽: 찍은 뒤에도 QR 을 연 때부터 3분이 지나면 CONNECT_EXPIRED (F2d 는 F2e s3 으로)', () => {
  const scan = scanQr('qr', off, T0);
  const end = T0 - MOCK_PEER_QR_AGE_MS + CONNECT_TTL_MS;
  // 그 전에는 확인 중 그대로
  assert.equal(getConnectContract(scan.contractId, off, end - 1)?.status, 'PEER_JOINED');
  const expired = getConnectContract(scan.contractId, off, end);
  assert.equal(expired?.status, 'CANCELLED');
  assert.equal(expired?.endReason, 'CONNECT_EXPIRED');
  assert.equal(expired?.endedByRole, null);
  assert.equal(expired?.endedAt, new Date(end).toISOString());
  assert.equal(expired?.expiresAt, null);
  // 맞아요를 누른 뒤(PEER_CONFIRMED)도 같은 규칙. 끝난 뒤에는 맞아요, 승인 모두 INVALID_STATE
  const second = scanQr('qr-2', off, T0);
  confirmPeer(second.contractId, off, T0 + 1_000);
  assert.equal(getConnectContract(second.contractId, off, end)?.endReason, 'CONNECT_EXPIRED');
  rejectsWith(() => simulatePeer(second.contractId, off, end), 'INVALID_STATE', 409);
  rejectsWith(() => confirmPeer(scan.contractId, off, end), 'INVALID_STATE', 409);
});

test('띄운 쪽: 하린이 찍은 뒤에도 만료는 QR 을 처음 연 때부터 3분 그대로, 지나면 CONNECT_EXPIRED (F2a 는 a1 이 아니라 F2e s3)', () => {
  const join = createJoin({ method: 'QR', myRole: 'LENDER' }, off, T0);
  // 2분 50초쯤 새 QR 값으로 하린이 찍음 → PEER_JOINED, expiresAt 은 연 때 값 그대로(찍어도 늘지 않음)
  refreshQr(join.contractId, off, T0 + 165_000);
  simulatePeer(join.contractId, off, T0 + 170_000);
  const joined = getConnectContract(join.contractId, off, T0 + 170_000);
  assert.equal(joined?.status, 'PEER_JOINED');
  assert.equal(joined?.expiresAt, join.expiresAt);
  assert.equal(getConnectContract(join.contractId, off, T0 + CONNECT_TTL_MS - 1)?.status, 'PEER_JOINED');
  const expired = getConnectContract(join.contractId, off, T0 + CONNECT_TTL_MS);
  assert.equal(expired?.status, 'CANCELLED');
  assert.equal(expired?.endReason, 'CONNECT_EXPIRED');
  assert.equal(expired?.endedByRole, null);
  assert.equal(expired?.endedAt, join.expiresAt);
  // 하린이 맞아요를 누른 뒤(PEER_CONFIRMED, F2a s4)도 같다
  const second = createJoin({ method: 'QR', myRole: 'LENDER' }, off, T0);
  simulatePeer(second.contractId, off, T0 + 10_000);
  simulatePeer(second.contractId, off, T0 + 20_000);
  assert.equal(getConnectContract(second.contractId, off, T0 + CONNECT_TTL_MS - 1)?.status, 'PEER_CONFIRMED');
  assert.equal(getConnectContract(second.contractId, off, T0 + CONNECT_TTL_MS)?.endReason, 'CONNECT_EXPIRED');
  rejectsWith(() => approveConnect(second.contractId, off, T0 + CONNECT_TTL_MS), 'INVALID_STATE', 409);
});

test('F2a a2, F2d a3 「연결이 끊겼어요」: 상대가 아니라고 하면 CONNECT_REJECTED, 스위치를 끄면 원래대로', () => {
  const scan = scanQr('qr', off, T0);
  const rejected = getConnectContract(scan.contractId, on({ connectRejected: true }), T0);
  assert.equal(rejected?.status, 'CANCELLED');
  assert.equal(rejected?.endReason, 'CONNECT_REJECTED');
  assert.equal(rejected?.endedByRole, 'LENDER');
  assert.equal(getConnectContract(scan.contractId, off, T0)?.status, 'PEER_JOINED');
});

test('「아니에요」와 「연결 끊기」 (API-CTR-09, 10, 끊은 뒤 F2e)', () => {
  const scan = scanQr('qr', off, T0);
  assert.deepEqual(rejectConnect(scan.contractId, off, T0), { status: 'CANCELLED', endReason: 'CONNECT_REJECTED' });
  rejectsWith(() => rejectConnect(scan.contractId, off, T0), 'INVALID_STATE');

  const join = createJoin({ method: 'QR', myRole: 'LENDER' }, off, T0);
  assert.deepEqual(cancelConnect(join.contractId, off, T0), { status: 'CANCELLED', endReason: 'CONNECT_CANCELLED' });
});

test('F2b 아이디로 초대: 찾기 → 보냄(이름 일부) → 하린이 받으면 협상 (API-CTR-11, 04)', () => {
  assert.deepEqual(findInvitee('harin_lee', off), { nameMasked: '이하*', phoneLast4: '7730' });
  const join = createJoin({ method: 'INVITE', myRole: 'LENDER', inviteeLoginId: 'harin_lee' }, off, T0);
  assert.equal(join.token, undefined);

  const waiting = getConnectContract(join.contractId, off, T0);
  assert.equal(waiting?.status, 'WAITING_PEER');
  assert.equal(waiting?.peer?.name, '이하*');

  const connected = simulatePeer(join.contractId, off, T0 + 30_000);
  assert.equal(connected.status, 'NEGOTIATING');
  assert.equal(connected.peer?.name, '이하린');
  assert.equal(connected.myAction, 'WAIT_OFFER');
});

test('F2b a1, a1b, a3, a4, a5: 없는 아이디, 내 아이디, 거두기, 만료, 거절당함', () => {
  rejectsWith(() => findInvitee('harin_le', off), 'INVITEE_NOT_FOUND', 404);
  rejectsWith(() => findInvitee('harin_lee', on({ inviteeNotFound: true })), 'INVITEE_NOT_FOUND', 404);
  rejectsWith(() => findInvitee(MOCK_STARTER_LOGIN_ID, off), 'SELF_INVITE', 409);
  // Object.prototype 에 있는 이름은 아이디가 아니다
  rejectsWith(() => findInvitee('constructor', off), 'INVITEE_NOT_FOUND', 404);
  rejectsWith(() => findInvitee('toString', off), 'INVITEE_NOT_FOUND', 404);

  const join = createJoin({ method: 'INVITE', myRole: 'LENDER', inviteeLoginId: 'harin_lee' }, off, T0);
  assert.equal(getConnectContract(join.contractId, on({ inviteDeclined: true }), T0)?.endReason, 'INVITE_DECLINED');
  assert.equal(getConnectContract(join.contractId, off, T0 + CONNECT_TTL_MS)?.endReason, 'INVITE_EXPIRED');
  assert.deepEqual(cancelConnect(join.contractId, off, T0), { status: 'CANCELLED', endReason: 'INVITE_WITHDRAWN' });
});

test('F2b 빌리는 사람이 보낸 초대: 상대가 받으면 첫 제안은 나(PROPOSE)', () => {
  const join = createJoin({ method: 'INVITE', myRole: 'BORROWER', inviteeLoginId: 'harin_lee' }, off, T0);
  const accepted = simulatePeer(join.contractId, off, T0 + 30_000);
  assert.equal(accepted.status, 'NEGOTIATING');
  assert.equal(accepted.myAction, 'PROPOSE');
});

test('F2b 「초대 응답 못 받음」: 보내기와 거두기는 되고 응답만 TIMEOUT. QR 은 바꾸지 않는다', () => {
  const lost = on({ inviteReplyLost: true });
  rejectsWith(() => createJoin({ method: 'INVITE', myRole: 'LENDER', inviteeLoginId: 'harin_lee' }, lost, T0), 'TIMEOUT');
  const sent = listConnectContracts(off, T0).filter(({ detail }) => detail.peer?.loginId === 'harin_lee');
  assert.equal(sent.length, 1);
  const { contractId, version } = sent[0].detail;
  rejectsWith(() => cancelConnect(contractId, lost, T0, version), 'TIMEOUT');
  assert.equal(getConnectContract(contractId, off, T0)?.endReason, 'INVITE_WITHDRAWN');
  assert.ok(createJoin({ method: 'QR', myRole: 'LENDER' }, lost, T0).token);
});

test('F2b 거두기와 받기가 겹침: 그사이 상대가 받았으면 거두지 않는다', () => {
  const join = createJoin({ method: 'INVITE', myRole: 'LENDER', inviteeLoginId: 'harin_lee' }, off, T0);
  const version = getConnectContract(join.contractId, off, T0)?.version;
  simulatePeer(join.contractId, off, T0 + 1_000);
  rejectsWith(() => cancelConnect(join.contractId, off, T0 + 2_000, version), 'INVALID_STATE', 409);
  assert.equal(getConnectContract(join.contractId, off, T0 + 2_000)?.status, 'NEGOTIATING');
});

test('F2c 받은 초대: 열기 → 수락하면 바로 협상, 첫 제안은 나 (API-CTR-12, 13)', () => {
  const invite = getInvite(MOCK_INVITE_CONTRACT_ID, off, T0);
  assert.equal(invite.creator.name, '박도윤');
  // 명세 API-CTR-12 creator 는 이름, 휴대폰 일부만
  assert.deepEqual(Object.keys(invite.creator).sort(), ['name', 'phoneMasked']);
  assert.equal(invite.myRole, 'BORROWER');
  assert.equal(Date.parse(invite.expiresAt) - T0, CONNECT_TTL_MS);

  assert.deepEqual(acceptInvite(MOCK_INVITE_CONTRACT_ID, off, T0), { status: 'NEGOTIATING', turnRole: 'BORROWER' });
  const detail = getConnectContract(MOCK_INVITE_CONTRACT_ID, off, T0);
  assert.equal(detail?.myAction, 'PROPOSE');
  assert.ok(detail?.joinedAt);
});

test('F2c 내가 빌려주는 사람인 받은 초대: 주소로 열기 전에는 홈 목록에 없고, 받으면 조건 기다림 → 하린이 조건 보냄', () => {
  assert.equal(listConnectContracts(off, T0).some(({ detail }) => detail.contractId === MOCK_LENDER_INVITE_CONTRACT_ID), false);
  const invite = getInvite(MOCK_LENDER_INVITE_CONTRACT_ID, off, T0);
  assert.deepEqual([invite.creator.name, invite.myRole], ['이하린', 'LENDER']);
  acceptInvite(MOCK_LENDER_INVITE_CONTRACT_ID, off, T0);
  assert.equal(getConnectContract(MOCK_LENDER_INVITE_CONTRACT_ID, off, T0)?.myAction, 'WAIT_OFFER');
  assert.equal(latestConnectId(), MOCK_LENDER_INVITE_CONTRACT_ID);
  assert.equal(simulatePeer(MOCK_LENDER_INVITE_CONTRACT_ID, off, T0 + 1_000).myAction, 'RESPOND_OFFER');
});

test('F2c 초대 응답 못 받음: 받기와 거절은 서버에서 되고 응답만 TIMEOUT', () => {
  const lost = on({ inviteReplyLost: true });
  rejectsWith(() => acceptInvite(MOCK_INVITE_CONTRACT_ID, lost, T0), 'TIMEOUT', 0);
  assert.equal(getConnectContract(MOCK_INVITE_CONTRACT_ID, off, T0)?.status, 'NEGOTIATING');
  resetConnectMock();
  rejectsWith(() => declineInvite(MOCK_INVITE_CONTRACT_ID, lost, T0), 'TIMEOUT', 0);
  assert.equal(getConnectContract(MOCK_INVITE_CONTRACT_ID, off, T0)?.endReason, 'INVITE_DECLINED');
});

test('F2c a1, a2, a3: 만료, 거둠, 다른 계정, 거절', () => {
  rejectsWith(() => getInvite(MOCK_INVITE_CONTRACT_ID, on({ inviteExpired: true }), T0), 'INVITE_EXPIRED', 410);
  rejectsWith(() => getInvite(MOCK_INVITE_CONTRACT_ID, on({ inviteWithdrawn: true }), T0), 'INVITE_WITHDRAWN', 410);
  rejectsWith(() => getInvite(MOCK_INVITE_CONTRACT_ID, on({ notInvitee: true }), T0), 'NOT_INVITEE', 403);
  rejectsWith(() => getInvite(MOCK_INVITE_CONTRACT_ID, off, T0 + CONNECT_TTL_MS), 'INVITE_EXPIRED', 410);

  resetConnectMock();
  // API-CTR-14 응답은 status 만. 끊긴 이유는 상세(API-CTR-02)의 endReason
  assert.deepEqual(declineInvite(MOCK_INVITE_CONTRACT_ID, off, T0), { status: 'CANCELLED' });
  assert.equal(getConnectContract(MOCK_INVITE_CONTRACT_ID, off, T0)?.endReason, 'INVITE_DECLINED');
  // 거절한 초대는 다시 열 수 없다
  rejectsWith(() => getInvite(MOCK_INVITE_CONTRACT_ID, off, T0), 'INVALID_STATE');
});

test('받지 않은 초대(받기 전, 만료, 거절)는 상세를 볼 수 없는 약속. 받은 뒤와 내가 보낸 초대는 볼 수 있음', () => {
  assert.equal(isUnjoinedInvite(MOCK_INVITE_CONTRACT_ID, T0), true);
  assert.equal(isUnjoinedInvite(MOCK_INVITE_CONTRACT_ID, T0 + CONNECT_TTL_MS), true);
  acceptInvite(MOCK_INVITE_CONTRACT_ID, off, T0);
  assert.equal(isUnjoinedInvite(MOCK_INVITE_CONTRACT_ID, T0), false);
  declineInvite(MOCK_LENDER_INVITE_CONTRACT_ID, off, T0);
  assert.equal(isUnjoinedInvite(MOCK_LENDER_INVITE_CONTRACT_ID, T0), true);
  const sent = createJoin({ method: 'INVITE', myRole: 'LENDER', inviteeLoginId: 'harin_lee' }, off, T0);
  assert.equal(isUnjoinedInvite(sent.contractId, T0), false);
  assert.equal(isUnjoinedInvite(42, T0), false);
});

test('F2c 받은 초대도 보낸 초대와 같은 규칙: 초대받은 사람 할 일은 CONFIRM_PEER, 만료와 거둠은 상세에도 끝남으로', () => {
  const waiting = getConnectContract(MOCK_INVITE_CONTRACT_ID, off, T0);
  assert.equal(waiting?.status, 'WAITING_PEER');
  assert.equal(waiting?.myAction, 'CONFIRM_PEER');

  const expired = getConnectContract(MOCK_INVITE_CONTRACT_ID, off, T0 + CONNECT_TTL_MS);
  assert.equal(expired?.status, 'CANCELLED');
  assert.equal(expired?.endReason, 'INVITE_EXPIRED');
  assert.equal(getConnectContract(MOCK_INVITE_CONTRACT_ID, on({ inviteExpired: true }), T0)?.endReason, 'INVITE_EXPIRED');

  const withdrawn = getConnectContract(MOCK_INVITE_CONTRACT_ID, on({ inviteWithdrawn: true }), T0);
  assert.equal(withdrawn?.endReason, 'INVITE_WITHDRAWN');
  assert.equal(withdrawn?.endedByRole, 'LENDER');
  // 스위치를 끄면 원래대로
  assert.equal(getConnectContract(MOCK_INVITE_CONTRACT_ID, off, T0)?.status, 'WAITING_PEER');
});

test('F2c 이미 받은 초대는 3분이 지나도 INVITE_EXPIRED 가 아니라 INVALID_STATE (상태를 먼저 본다)', () => {
  acceptInvite(MOCK_INVITE_CONTRACT_ID, off, T0);
  rejectsWith(() => getInvite(MOCK_INVITE_CONTRACT_ID, off, T0 + CONNECT_TTL_MS), 'INVALID_STATE', 409);
  rejectsWith(() => getInvite(MOCK_INVITE_CONTRACT_ID, on({ inviteExpired: true }), T0), 'INVALID_STATE', 409);
  assert.equal(getConnectContract(MOCK_INVITE_CONTRACT_ID, off, T0 + CONNECT_TTL_MS)?.status, 'NEGOTIATING');
});

test('「아니에요」는 내 차례(CONFIRM_PEER)에만: 기다리는 쪽은 INVALID_STATE', () => {
  // 띄운 사람: 하린이 찍었지만 아직 하린 차례
  const join = createJoin({ method: 'QR', myRole: 'LENDER' }, off, T0);
  simulatePeer(join.contractId, off, T0 + 10_000);
  rejectsWith(() => rejectConnect(join.contractId, off, T0 + 20_000), 'INVALID_STATE', 409);
  simulatePeer(join.contractId, off, T0 + 30_000);
  assert.deepEqual(rejectConnect(join.contractId, off, T0 + 40_000), { status: 'CANCELLED', endReason: 'CONNECT_REJECTED' });

  // 찍은 사람: 맞아요를 누른 뒤에는 도윤 차례
  const scan = scanQr('qr', off, T0);
  confirmPeer(scan.contractId, off, T0 + 5_000);
  rejectsWith(() => rejectConnect(scan.contractId, off, T0 + 6_000), 'INVALID_STATE', 409);
  // 기다리는 쪽은 연결 끊기로 끝낸다
  assert.deepEqual(cancelConnect(scan.contractId, off, T0 + 7_000), { status: 'CANCELLED', endReason: 'CONNECT_CANCELLED' });
});

test('받은 초대 7001 은 만료 뒤에도 resetConnectMock(DEV 패널 「연결 목업 처음으로」)으로 다시 3분짜리로 열린다', () => {
  // 처음 본 때(T0)부터 3분
  getInvite(MOCK_INVITE_CONTRACT_ID, off, T0);
  rejectsWith(() => getInvite(MOCK_INVITE_CONTRACT_ID, off, T0 + CONNECT_TTL_MS), 'INVITE_EXPIRED', 410);
  resetConnectMock();
  const invite = getInvite(MOCK_INVITE_CONTRACT_ID, off, T0 + CONNECT_TTL_MS);
  assert.equal(Date.parse(invite.expiresAt) - (T0 + CONNECT_TTL_MS), CONNECT_TTL_MS);
});

test('홈 카드용 목록은 끊긴 연결을 빼고 마지막으로 바뀐 시각을 준다', () => {
  const join = createJoin({ method: 'QR', myRole: 'LENDER' }, off, T0);
  simulatePeer(join.contractId, off, T0 + 10_000);
  const cards = listConnectContracts(off, T0 + 20_000);
  // 받은 초대 7001 은 초대를 열기 전에도 홈 목록에 있다
  assert.deepEqual(cards.map(({ detail }) => detail.contractId).sort(), [join.contractId, MOCK_INVITE_CONTRACT_ID].sort());
  const card = cards.find(({ detail }) => detail.contractId === join.contractId)!;
  assert.equal(card.updatedAt, new Date(T0 + 10_000).toISOString());
  assert.ok(isConnectContract(join.contractId));
  assert.ok(isConnectContract(MOCK_INVITE_CONTRACT_ID));
  // 찍은 QR 연결(F2d, 이하린 시점)은 박도윤 시점 홈 목록에 올리지 않는다. 상세는 그대로 읽힌다
  const scan = scanQr('qr-for-home', off, T0 + 21_000);
  assert.equal(listConnectContracts(off, T0 + 22_000).some(({ detail }) => detail.contractId === scan.contractId), false);
  assert.equal(getConnectContract(scan.contractId, off, T0 + 22_000)?.status, 'PEER_JOINED');
  assert.equal(isConnectContract(42), false);
});

test('없는 계약은 CONTRACT_NOT_FOUND', () => {
  assert.equal(getConnectContract(999, off, T0), null);
  rejectsWith(() => refreshQr(999, off, T0), 'CONTRACT_NOT_FOUND', 404);
});

test('latestConnectId: 가장 최근에 만든 연결 계약 번호, 처음으로 돌리면 null', () => {
  assert.equal(latestConnectId(), null);
  // 받은 초대 7001 은 읽기만 해도 생기지만 만든 계약이 아니다
  getConnectContract(MOCK_INVITE_CONTRACT_ID, off, T0);
  assert.equal(latestConnectId(), null);
  const first = createJoin({ method: 'QR', myRole: 'LENDER' }, off, T0);
  assert.equal(latestConnectId(), first.contractId);
  const scan = scanQr('outside-qr-1', off, T0 + 1_000);
  assert.equal(latestConnectId(), scan.contractId);
  const second = createJoin({ method: 'QR', myRole: 'LENDER' }, off, T0 + 2_000);
  assert.equal(latestConnectId(), second.contractId);
  resetConnectMock();
  assert.equal(latestConnectId(), null);
});

test('F2a s5: 연결된 뒤 상대 한 단계 = 하린이 조건 보냄(RESPOND_OFFER, latestOffer), 그다음은 INVALID_STATE', () => {
  const join = createJoin({ method: 'QR', myRole: 'LENDER' }, off, T0);
  simulatePeer(join.contractId, off, T0 + 5_000);
  simulatePeer(join.contractId, off, T0 + 6_000);
  approveConnect(join.contractId, off, T0 + 7_000);
  const before = getConnectContract(join.contractId, off, T0 + 7_000)!;
  assert.equal(before.myAction, 'WAIT_OFFER');
  assert.equal(before.latestOffer, null);

  const offered = simulatePeer(join.contractId, off, T0 + 8_000);
  assert.equal(offered.status, 'NEGOTIATING');
  assert.equal(offered.myAction, 'RESPOND_OFFER');
  assert.equal(offered.turnRole, 'LENDER');
  assert.equal(offered.latestOffer?.proposerRole, 'BORROWER');
  assert.equal(offered.latestOffer?.terms.amount, 300_000);
  assert.equal(offered.version, before.version + 1);
  assert.equal(offered.turnExpiresAt, new Date(T0 + 8_000 + 24 * 60 * 60_000).toISOString());

  rejectsWith(() => simulatePeer(join.contractId, off, T0 + 9_000), 'INVALID_STATE', 409);
});
