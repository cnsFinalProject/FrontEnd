import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import type { DevFlags } from '../../../store/devState.ts';
import { approveConnect, createJoin, resetConnectMock, simulatePeer } from './connect.ts';
import {
  agree,
  changedFieldsOf,
  COUNTER_MAX,
  endNegotiation,
  getNegotiateContract,
  getOfferHistory,
  latestNegotiateId,
  NEGOTIATE_SEED_IDS as SEED,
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

test('옛 version 이면 VERSION_CONFLICT, 내 차례가 아니면 NOT_YOUR_TURN, 조건이 틀리면 TERMS_INVALID', () => {
  const before = read(SEED.borrowerWrite);
  rejectsWith(() => sendOffer(SEED.borrowerWrite, offerBody(before.version - 1), off, T0), 'VERSION_CONFLICT', 409);
  rejectsWith(() => sendOffer(SEED.borrowerWrite, offerBody(before.version), on({ negotiateConflict: true }), T0), 'VERSION_CONFLICT', 409);
  const bad = { ...offerBody(before.version), amount: 250_000 };
  rejectsWith(() => sendOffer(SEED.borrowerWrite, bad, off, T0), 'TERMS_INVALID', 422);
  sendOffer(SEED.borrowerWrite, offerBody(before.version), off, T0);
  rejectsWith(() => sendOffer(SEED.borrowerWrite, offerBody(before.version + 1), off, T0), 'NOT_YOUR_TURN', 409);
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

test('거두면 내 제안은 WITHDRAWN, 차례는 다시 나(PROPOSE). 상대가 답했거나 스위치면 OFFER_NOT_WITHDRAWABLE', () => {
  const id = SEED.borrowerWrite;
  const sent = sendOffer(id, offerBody(read(id).version), off, T0);
  const waiting = read(id);
  rejectsWith(() => withdrawOffer(id, sent.offer.offerId, waiting.version, on({ offerNotWithdrawable: true }), T0), 'OFFER_NOT_WITHDRAWABLE', 409);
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
  rejectsWith(() => endNegotiation(id, { reason: 'REJECT', version: detail.version - 1 }, off, T0), 'VERSION_CONFLICT');
  assert.deepEqual(endNegotiation(id, { reason: 'REJECT', version: detail.version }, off, T0), { status: 'ENDED', endReason: 'REJECTED' });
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

test('남은 역제안 0 에 역제안을 보내면 COUNTER_LIMIT_EXCEEDED 와 계약 파기(ENDED, COUNTER_LIMIT)', () => {
  const id = SEED.lenderThirdOffer;
  const flags = on({ counterUsedUp: true });
  const detail = read(id, flags);
  assert.equal(detail.counterRemaining, 0);
  rejectsWith(() => sendOffer(id, offerBody(detail.version, '2027-03-31'), flags, T0), 'COUNTER_LIMIT_EXCEEDED', 409);
  const ended = read(id, flags);
  assert.equal(ended.status, 'ENDED');
  assert.equal(ended.endReason, 'COUNTER_LIMIT');
  assert.equal(ended.endedByRole, null);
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
