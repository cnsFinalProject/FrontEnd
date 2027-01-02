import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import type { DevFlags } from '../../../store/devState.ts';
import { approveConnect, createJoin, getConnectContract, resetConnectMock, simulatePeer } from './connect.ts';
import {
  agree,
  changedFieldsOf,
  COUNTER_MAX,
  endNegotiation,
  getNegotiateContract,
  getOfferHistory,
  latestNegotiateId,
  NEGOTIATE_SEED_IDS as SEED,
  resetConnectAndAdopted,
  resetNegotiateMock,
  sendOffer,
  simulateNegotiatePeer,
  withdrawOffer,
} from './negotiate.ts';
import { scheduleFromDue } from '../../../domain/schedule.ts';

// devState.ts 는 zustand 를 불러오므로 테스트는 협상, 연결 목업이 읽는 스위치만 넣어 만든다
const off = {
  networkError: false,
  noMainAccount: false,
  qrExpired: false,
  qrAlreadyUsed: false,
  qrSelfScan: false,
  connectRejected: false,
  inviteExpired: false,
  inviteWithdrawn: false,
  inviteDeclined: false,
  notInvitee: false,
  inviteReplyLost: false,
  negotiateConflict: false,
  agreeUnavailable: false,
  offerNotWithdrawable: false,
  counterUsedUp: false,
} as DevFlags;
const on = (patch: Partial<DevFlags>): DevFlags => ({ ...off, ...patch });
/** 2026-12-17 18:30 (한국 시간) */
const T0 = Date.parse('2026-12-17T09:30:00Z');

function rejectsWith(run: () => unknown, code: string, status?: number) {
  assert.throws(run, (error: { code: string; status: number }) => {
    assert.equal(error.code, code);
    if (status !== undefined) assert.equal(error.status, status);
    return true;
  });
}

const read = (id: number, flags = off, now = T0) => {
  const detail = getNegotiateContract(id, flags, now);
  assert.ok(detail, `협상 목업 ${id}`);
  return detail;
};

const offerBody = (version: number, dueDate = '2027-04-30', count = 3, message?: string) => ({
  version,
  amount: 300_000,
  dueDate,
  installments: scheduleFromDue(300_000, dueDate, count),
  message,
});

beforeEach(() => {
  resetConnectMock();
  resetNegotiateMock();
});

test('시작 번호: F3a s1 은 첫 제안 쓰기, F3b s1 은 하린 1차 제안(피그마 4월 30일까지 3회)', () => {
  const write = read(SEED.borrowerWrite);
  assert.equal(write.myRole, 'BORROWER');
  assert.equal(write.myAction, 'PROPOSE');
  assert.equal(write.latestOffer, null);
  assert.equal(write.counterRemaining, COUNTER_MAX);

  const lender = read(SEED.lenderFirstOffer);
  assert.equal(lender.myAction, 'RESPOND_OFFER');
  assert.equal(lender.latestOffer?.terms.dueDate, '2027-04-30');
  assert.deepEqual(lender.latestOffer?.terms.installments.map((item) => item.dueDate), ['2027-02-28', '2027-03-31', '2027-04-30']);
  assert.equal(lender.latestOffer?.message, '4월 말까지 3번에 나눠 갚을게요');
  assert.equal(latestNegotiateId(), SEED.lenderFirstOffer);
});

test('F3a: 첫 제안을 보내면 답 기다림, 역제안이 아니라 남은 수는 그대로 (API-CTR-15)', () => {
  const before = read(SEED.borrowerWrite);
  const result = sendOffer(SEED.borrowerWrite, offerBody(before.version, '2027-04-30', 3, '  월급날 맞춰 갚을게요 '), off, T0);
  assert.equal(result.offer.round, 1);
  assert.equal(result.offer.message, '월급날 맞춰 갚을게요');
  assert.equal(result.counterRemaining, COUNTER_MAX);
  const after = read(SEED.borrowerWrite);
  assert.equal(after.myAction, 'WAIT_OFFER');
  assert.equal(after.turnRole, 'LENDER');
  assert.equal(after.version, before.version + 1);
  assert.equal(Date.parse(after.turnExpiresAt ?? ''), T0 + 24 * 60 * 60_000);
});

test('옛 version 이면 VERSION_CONFLICT, 내 차례가 아니면 INVALID_STATE, 조건이 틀리면 TERMS_INVALID', () => {
  const before = read(SEED.borrowerWrite);
  rejectsWith(() => sendOffer(SEED.borrowerWrite, offerBody(before.version - 1), off, T0), 'VERSION_CONFLICT', 409);
  rejectsWith(() => sendOffer(SEED.borrowerWrite, offerBody(before.version), on({ negotiateConflict: true }), T0), 'VERSION_CONFLICT', 409);
  const bad = { ...offerBody(before.version), amount: 250_000 };
  rejectsWith(() => sendOffer(SEED.borrowerWrite, bad, off, T0), 'TERMS_INVALID', 422);
  sendOffer(SEED.borrowerWrite, offerBody(before.version), off, T0);
  rejectsWith(() => sendOffer(SEED.borrowerWrite, offerBody(before.version + 1), off, T0), 'INVALID_STATE', 409);
});

test('상대 역제안 → 내 역제안마다 남은 수가 하나씩 줄고, 앞 제안은 COUNTERED', () => {
  const id = SEED.borrowerWrite;
  sendOffer(id, offerBody(read(id).version), off, T0);
  const countered = simulateNegotiatePeer(id, 'auto', off, T0 + 60_000);
  assert.equal(countered.myAction, 'RESPOND_OFFER');
  assert.equal(countered.latestOffer?.proposerRole, 'LENDER');
  assert.equal(countered.latestOffer?.terms.dueDate, '2027-03-31');
  assert.equal(countered.latestOffer?.message, '3월 31일까지 갚아 주면 좋겠어요');
  assert.equal(countered.counterRemaining, COUNTER_MAX - 1);

  const mine = sendOffer(id, offerBody(countered.version, '2027-04-15'), off, T0 + 120_000);
  assert.equal(mine.counterRemaining, COUNTER_MAX - 2);
  assert.equal(mine.offer.round, 3);
  assert.deepEqual(mine.offer.changedFields.slice(0, 1), ['dueDate']);
  const history = getOfferHistory(id, off, T0 + 120_000);
  assert.deepEqual(history.items.map((item) => item.status), ['COUNTERED', 'COUNTERED', 'PROPOSED']);
});

test('거두면 내 제안은 WITHDRAWN, 차례는 다시 나(PROPOSE). 상대가 답했거나 스위치면 INVALID_STATE', () => {
  const id = SEED.borrowerWrite;
  const sent = sendOffer(id, offerBody(read(id).version), off, T0);
  const waiting = read(id);
  rejectsWith(() => withdrawOffer(id, sent.offer.offerId, waiting.version, on({ offerNotWithdrawable: true }), T0), 'INVALID_STATE', 409);
  rejectsWith(() => withdrawOffer(id, sent.offer.offerId, waiting.version - 1, off, T0), 'VERSION_CONFLICT', 409);
  const result = withdrawOffer(id, sent.offer.offerId, waiting.version, off, T0);
  assert.equal(result.offer.status, 'WITHDRAWN');
  const after = read(id);
  assert.equal(after.myAction, 'PROPOSE');
  assert.equal(after.latestOffer?.status, 'WITHDRAWN');
  // 다시 보낸 첫 제안은 역제안이 아니다
  const again = sendOffer(id, offerBody(after.version), off, T0);
  assert.equal(again.counterRemaining, COUNTER_MAX);
});

test('합의하면 SIGNING 과 문서번호, 503 스위치면 협상 그대로 (API-CTR-18)', () => {
  const id = SEED.lenderFirstOffer;
  const detail = read(id);
  const offerId = detail.latestOffer?.offerId ?? 0;
  rejectsWith(() => agree(id, { version: detail.version, offerId }, on({ agreeUnavailable: true }), T0), 'UPSTREAM_UNAVAILABLE', 503);
  assert.equal(read(id).status, 'NEGOTIATING');
  rejectsWith(() => agree(id, { version: detail.version, offerId: offerId + 1 }, off, T0), 'VERSION_CONFLICT');
  const result = agree(id, { version: detail.version, offerId }, off, T0);
  assert.equal(result.status, 'SIGNING');
  assert.match(result.contractNo, /^L-20261217-3002$/);
  assert.equal(read(id).status, 'SIGNING');
});

test('거절하면 ENDED REJECTED, 끝낸 사람은 나. 「모르는 사람이에요」는 PEER_DENIED (API-CTR-19)', () => {
  const id = SEED.borrowerCountered;
  const detail = read(id);
  rejectsWith(() => endNegotiation(id, { reason: 'REJECTED', version: detail.version - 1 }, off, T0), 'VERSION_CONFLICT');
  assert.deepEqual(endNegotiation(id, { reason: 'REJECTED', version: detail.version }, off, T0), { status: 'ENDED', endReason: 'REJECTED' });
  const ended = read(id);
  assert.equal(ended.endedByRole, 'BORROWER');
  assert.equal(ended.myAction, 'NONE');
  assert.equal(Date.parse(ended.offersPurgeAt ?? '') - Date.parse(ended.endedAt ?? ''), 30 * 24 * 60 * 60_000);
  // 끝난 상세에도 마지막 제안, 차례, 남은 수가 남는다(MISSING.md M5)
  assert.ok(ended.latestOffer);
  assert.equal(ended.counterRemaining, COUNTER_MAX - 1);

  const other = SEED.lenderThirdOffer;
  assert.deepEqual(endNegotiation(other, { reason: 'PEER_DENIED' }, off, T0), { status: 'ENDED', endReason: 'PEER_DENIED' });
  rejectsWith(() => endNegotiation(other, { reason: 'PEER_DENIED' }, off, T0), 'INVALID_STATE', 409);
});

test('끝내는 요청값 그대로 다시 읽은 상세의 endReason 이 된다: 거절, 모르는 사람, 서명 전 그만두기 (API-CTR-19 v0.6.39)', () => {
  for (const reason of ['REJECTED', 'PEER_DENIED', 'QUIT'] as const) {
    resetNegotiateMock();
    const id = SEED.borrowerCountered;
    const body = reason === 'REJECTED' ? { reason, version: read(id).version } : { reason };
    assert.deepEqual(endNegotiation(id, body, off, T0), { status: 'ENDED', endReason: reason });
    assert.equal(read(id).status, 'ENDED');
    assert.equal(read(id).endReason, reason);
  }
});

test('두 사람이 번갈아 역제안 5번을 보내면 남은 수 0, 6번째는 막히고 그 제안에 합의할 수 있다(F-CTR-12)', () => {
  const id = SEED.borrowerWrite;
  const sendMine = () => sendOffer(id, offerBody(read(id).version, '2027-04-15'), off, T0).counterRemaining;
  const sendPeer = () => simulateNegotiatePeer(id, 'auto', off, T0).counterRemaining;
  // 첫 제안은 세지 않는다
  assert.equal(sendMine(), COUNTER_MAX);
  assert.deepEqual([sendPeer(), sendMine(), sendPeer(), sendMine(), sendPeer()], [4, 3, 2, 1, 0]);
  const last = read(id);
  assert.equal(last.myAction, 'RESPOND_OFFER');
  rejectsWith(() => sendMine(), 'COUNTER_LIMIT_EXCEEDED', 409);
  assert.deepEqual(read(id), last);
  assert.equal(getOfferHistory(id, off, T0).items.length, 6);
  agree(id, { offerId: last.latestOffer?.offerId ?? 0, version: last.version }, off, T0);
  assert.equal(read(id).status, 'SIGNING');
});

test('남은 역제안 0 에 역제안을 보내면 COUNTER_LIMIT_EXCEEDED 로 막고 협상은 그대로, 받은 제안에 합의하거나 거절할 수 있다(F-CTR-12)', () => {
  const id = SEED.lenderThirdOffer;
  const flags = on({ counterUsedUp: true });
  const detail = read(id, flags);
  assert.equal(detail.counterRemaining, 0);
  rejectsWith(() => sendOffer(id, offerBody(detail.version, '2027-03-31'), flags, T0), 'COUNTER_LIMIT_EXCEEDED', 409);
  assert.deepEqual(read(id, flags), detail);
  assert.equal(agree(id, { version: detail.version, offerId: detail.latestOffer!.offerId }, flags, T0).status, 'SIGNING');
  resetNegotiateMock();
  const again = read(id, flags);
  rejectsWith(() => sendOffer(id, offerBody(again.version, '2027-03-31'), flags, T0), 'COUNTER_LIMIT_EXCEEDED', 409);
  assert.deepEqual(endNegotiation(id, { reason: 'REJECTED', version: again.version }, flags, T0), { status: 'ENDED', endReason: 'REJECTED' });
});

test('상대 흉내: 합의, 거절, 거둠, 24시간 지남', () => {
  const id = SEED.borrowerWrite;
  sendOffer(id, offerBody(read(id).version), off, T0);
  assert.equal(simulateNegotiatePeer(id, 'agree', off, T0).status, 'SIGNING');

  const lender = SEED.lenderFirstOffer;
  const withdrawn = simulateNegotiatePeer(lender, 'withdraw', off, T0);
  assert.equal(withdrawn.myAction, 'WAIT_OFFER');
  assert.equal(withdrawn.latestOffer?.status, 'WITHDRAWN');
  // 거둔 뒤 상대가 다시 보냄
  assert.equal(simulateNegotiatePeer(lender, 'auto', off, T0).myAction, 'RESPOND_OFFER');

  const expired = simulateNegotiatePeer(SEED.borrowerCountered, 'expire', off, T0);
  assert.equal(expired.endReason, 'EXPIRED');
  assert.equal(expired.endedByRole, null);
  assert.equal(expired.turnRole, 'BORROWER');
  rejectsWith(() => simulateNegotiatePeer(SEED.borrowerCountered, 'auto', off, T0), 'INVALID_STATE');
});

test('답 기한(turnExpiresAt)이 지나면 읽을 때 EXPIRED 로 끝난다', () => {
  read(SEED.lenderFirstOffer, off, T0);
  const detail = read(SEED.lenderFirstOffer, off, T0 + 25 * 60 * 60_000);
  assert.equal(detail.status, 'ENDED');
  assert.equal(detail.endReason, 'EXPIRED');
});

test('연결 목업이 협상 중으로 만든 계약을 옮겨 와 이어서 협상한다', () => {
  const join = createJoin({ method: 'QR', myRole: 'LENDER' }, off, T0);
  simulatePeer(join.contractId, off, T0 + 1_000);
  simulatePeer(join.contractId, off, T0 + 2_000);
  approveConnect(join.contractId, off, T0 + 3_000);
  // 옮기기 전: 연결 목업 값 + 남은 역제안 5
  const waiting = read(join.contractId, off, T0 + 3_000);
  assert.equal(waiting.myAction, 'WAIT_OFFER');
  assert.equal(waiting.counterRemaining, COUNTER_MAX);
  // 상대 첫 제안(하린) → 옮겨 와서 내 차례
  const offered = simulateNegotiatePeer(join.contractId, 'auto', off, T0 + 4_000);
  assert.equal(offered.myAction, 'RESPOND_OFFER');
  assert.equal(offered.latestOffer?.terms.dueDate, '2027-04-30');
  assert.equal(read(join.contractId, off, T0 + 4_000).myAction, 'RESPOND_OFFER');
});

test('바뀐 칸: 금액, 기한, 회차 수, 회차별 금액과 날짜', () => {
  const a = { amount: 300_000, dueDate: '2027-04-30', installments: scheduleFromDue(300_000, '2027-04-30', 3) };
  assert.deepEqual(changedFieldsOf(null, a), []);
  assert.deepEqual(changedFieldsOf(a, { ...a, dueDate: '2027-04-15', installments: scheduleFromDue(300_000, '2027-04-15', 3) }), [
    'dueDate',
    'installments[0].dueDate',
    'installments[1].dueDate',
    'installments[2].dueDate',
  ]);
  assert.deepEqual(changedFieldsOf(a, { ...a, installments: scheduleFromDue(300_000, '2027-04-30', 2) }), ['installments']);
});

/** 연결 목업에서 QR 로 연결하고 빌려주는 사람(박도윤)이 하린 첫 제안을 받은 계약. 협상 목업으로는 아직 옮기지 않음 */
function connectedWithFirstOffer(now = T0): number {
  const join = createJoin({ method: 'QR', myRole: 'LENDER' }, off, now);
  simulatePeer(join.contractId, off, now + 1_000);
  simulatePeer(join.contractId, off, now + 2_000);
  approveConnect(join.contractId, off, now + 3_000);
  simulatePeer(join.contractId, off, now + 4_000);
  return join.contractId;
}

test('「역제안 5번 다 씀」은 옮기기 전 연결 계약과 3002 모두 처음부터 0, 끄면 원래 수로 돌아간다', () => {
  for (const id of [connectedWithFirstOffer(), SEED.lenderFirstOffer]) {
    const now = T0 + 5_000;
    const flags = on({ counterUsedUp: true });
    assert.equal(read(id, flags, now).counterRemaining, 0);
    assert.equal(read(id, off, now).counterRemaining, COUNTER_MAX);
    // 켠 채 상대가 거두는 요청을 저장해도 0 이 원본에 남지 않는다
    simulateNegotiatePeer(id, 'withdraw', flags, now);
    assert.equal(read(id, flags, now).counterRemaining, 0);
    assert.equal(read(id, off, now).counterRemaining, COUNTER_MAX);
  }
});

test('거절: 협상 기록(API-CTR-17)과 상세 latestOffer(API-CTR-02)가 같은 상태와 시각', () => {
  const same = (id: number) => {
    const latest = read(id).latestOffer;
    const item = getOfferHistory(id, off, T0).items.find((offer) => offer.offerId === latest?.offerId);
    assert.equal(latest?.status, 'REJECTED');
    assert.ok(latest?.respondedAt);
    assert.deepEqual(item, latest);
  };
  // 내가 거절
  endNegotiation(SEED.borrowerCountered, { reason: 'REJECTED', version: read(SEED.borrowerCountered).version }, off, T0);
  same(SEED.borrowerCountered);
  // 상대가 거절
  sendOffer(SEED.borrowerWrite, offerBody(read(SEED.borrowerWrite).version), off, T0);
  simulateNegotiatePeer(SEED.borrowerWrite, 'reject', off, T0);
  same(SEED.borrowerWrite);
});

test('거둔 역제안은 5번에 세지 않는다: 누가 거두든 하나 돌아오고, 몇 번을 거두고 다시 보내도 같다(F-CTR-12)', () => {
  const id = SEED.borrowerCountered;
  assert.equal(read(id).counterRemaining, COUNTER_MAX - 1);
  for (let i = 0; i < 6; i += 1) {
    assert.equal(simulateNegotiatePeer(id, 'withdraw', off, T0).counterRemaining, COUNTER_MAX);
    assert.equal(simulateNegotiatePeer(id, 'auto', off, T0).counterRemaining, COUNTER_MAX - 1);
  }
  const mine = sendOffer(id, offerBody(read(id).version, '2027-04-15'), off, T0);
  assert.equal(mine.counterRemaining, COUNTER_MAX - 2);
  withdrawOffer(id, mine.offer.offerId, read(id).version, off, T0);
  assert.equal(read(id).counterRemaining, COUNTER_MAX - 1);
  // 거둔 뒤에도 남은 수가 0 이면(스위치) 상대는 역제안을 다시 보내지 않는다
  const other = SEED.lenderThirdOffer;
  simulateNegotiatePeer(other, 'withdraw', off, T0);
  const count = getOfferHistory(other, off, T0).items.length;
  rejectsWith(() => simulateNegotiatePeer(other, 'auto', on({ counterUsedUp: true }), T0), 'INVALID_STATE', 409);
  assert.equal(getOfferHistory(other, off, T0).items.length, count);
});

test('연결 목업을 처음으로 돌리면 옮겨 온 협상도 지워져, 같은 번호의 새 QR 계약이 가려지지 않는다', () => {
  const id = connectedWithFirstOffer();
  const now = T0 + 5_000;
  endNegotiation(id, { reason: 'REJECTED', version: read(id, off, now).version }, off, now);
  assert.equal(read(id, off, now).status, 'ENDED');
  const seedVersion = simulateNegotiatePeer(SEED.lenderFirstOffer, 'withdraw', off, now).version;

  resetConnectAndAdopted();
  const again = createJoin({ method: 'QR', myRole: 'LENDER' }, off, now);
  assert.equal(again.contractId, id);
  assert.equal(getNegotiateContract(id, off, now), null);
  assert.equal(getConnectContract(id, off, now)?.status, 'WAITING_PEER');
  // 시작 번호의 협상은 그대로
  assert.equal(read(SEED.lenderFirstOffer, off, now).version, seedVersion);
});

test('상대가 제안을 거두고 새로 보낸 뒤, 앞 제안에서 본 번호와 version 으로는 합의되지 않는다', () => {
  const id = SEED.lenderFirstOffer;
  const seen = read(id);
  simulateNegotiatePeer(id, 'withdraw', off, T0);
  simulateNegotiatePeer(id, 'auto', off, T0);
  rejectsWith(() => agree(id, { version: seen.version, offerId: seen.latestOffer!.offerId }, off, T0), 'VERSION_CONFLICT', 409);
  assert.equal(read(id).status, 'NEGOTIATING');
  const now = read(id);
  assert.equal(agree(id, { version: now.version, offerId: now.latestOffer!.offerId }, off, T0).status, 'SIGNING');
});

test('협상 기록 확인용 번호(3201~3207): 끝난 때는 마지막 답 뒤, 마지막 조건은 거둔 제안을 뺀 것', () => {
  assert.equal(read(SEED.recordAgreed).status, 'CONCLUDED');
  assert.deepEqual(getOfferHistory(SEED.recordAgreed, off, T0).items.map((item) => item.status), ['COUNTERED', 'ACCEPTED']);
  const withdrawn = getOfferHistory(SEED.recordWithdrawn, off, T0);
  assert.deepEqual(withdrawn.items.map((item) => item.status), ['COUNTERED', 'WITHDRAWN', 'COUNTERED', 'WITHDRAWN']);
  assert.equal(withdrawn.finalTerms?.dueDate, '2027-03-31');
  assert.ok(Date.parse(read(SEED.recordPurged).offersPurgeAt as string) < T0);
  assert.deepEqual(getOfferHistory(SEED.recordEmpty, off, T0), { items: [], finalTerms: null });
  for (const id of [SEED.endedQuitByMe, SEED.recordWithdrawn, SEED.recordUneven]) {
    const answers = getOfferHistory(id, off, T0).items.map((item) => Date.parse(item.respondedAt as string));
    assert.ok(Date.parse(read(id).endedAt as string) > Math.max(...answers), String(id));
  }
  assert.equal(getOfferHistory(SEED.recordMany, off, T0).items[1].terms.installments.length, 12);
  assert.deepEqual(getOfferHistory(SEED.recordOnlyWithdrawn, off, T0).items.map((item) => item.status), ['WITHDRAWN']);
  // 기본 이야기 약속도 협상 기록이 있다
  assert.deepEqual(getOfferHistory(1042, off, T0).items.map((item) => item.status), ['COUNTERED', 'ACCEPTED']);
  // 홈의 상환 중 약속도 회차 목업과 같은 조건의 기록이 있고, 없는 번호는 그대로 404
  for (const [id, amount, count] of [[1043, 120_000, 4], [1044, 50_000, 1]]) {
    const { items } = getOfferHistory(id, off, T0);
    assert.deepEqual(items.map((item) => [item.status, item.proposerRole, item.terms.amount, item.terms.installments.length]), [['ACCEPTED', 'BORROWER', amount, count]]);
  }
  rejectsWith(() => getOfferHistory(999_999, off, T0), 'CONTRACT_NOT_FOUND', 404);
  const uneven = getOfferHistory(SEED.recordUneven, off, T0).items[1];
  assert.equal(uneven.terms.installments.reduce((sum, item) => sum + item.amount, 0), uneven.terms.amount);
  assert.ok(Array.from(uneven.message as string).length <= 100);
});
