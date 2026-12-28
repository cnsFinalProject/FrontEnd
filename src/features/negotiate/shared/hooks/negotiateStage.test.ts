import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Offer } from '../../../../types/index.ts';
import { scheduleFromDue } from '../../../../domain/schedule.ts';
import {
  counterUsedUp,
  EMPTY_NEGOTIATE_VIEW,
  followNegotiate,
  negotiateRefetchInterval,
  negotiateStage,
  peerWithdrewWhileAnswering,
  shownSectionOf,
  WAIT_OFFER_REFETCH_MS,
  withdrawnByMe,
  writeBlockedByCounter,
} from './negotiateStage.ts';
import { previousOffer, termsChanges } from './termsDiff.ts';
import { negotiateFailure } from './negotiateErrors.ts';

const offer = (round: number, proposerRole: Offer['proposerRole'], status: Offer['status'] = 'PROPOSED', dueDate = '2027-04-30'): Offer => ({
  offerId: round,
  round,
  proposerRole,
  terms: { amount: 300_000, dueDate, installments: scheduleFromDue(300_000, dueDate, 3) },
  changedFields: [],
  status,
  createdAt: '2026-12-17T09:31:00Z',
});

type Input = Parameters<typeof negotiateStage>[0];
const base: Input = { status: 'NEGOTIATING', myRole: 'BORROWER', myAction: 'PROPOSE', method: 'QR', latestOffer: null };
const stageOf = (patch: Partial<Input>) => negotiateStage({ ...base, ...patch });

test('빌리는 사람: 첫 제안 쓰기(F3a s1) → 보냄(s2) → 역제안 받음(s3) → 역제안 보냄(s5)', () => {
  assert.deepEqual(stageOf({}), { kind: 'section', section: 'write', counter: false, peerWithdrew: false });
  assert.deepEqual(stageOf({ myAction: 'WAIT_OFFER', latestOffer: offer(1, 'BORROWER') }), {
    kind: 'section',
    section: 'sent',
    counter: false,
    peerWithdrew: false,
  });
  assert.deepEqual(stageOf({ myAction: 'RESPOND_OFFER', latestOffer: offer(2, 'LENDER') }), {
    kind: 'section',
    section: 'received',
    counter: true,
    peerWithdrew: false,
  });
  const s5 = stageOf({ myAction: 'WAIT_OFFER', latestOffer: offer(3, 'BORROWER') });
  assert.equal(s5.kind === 'section' && s5.section, 'sent');
  assert.equal(s5.kind === 'section' && s5.counter, true);
});

test('빌려주는 사람: 첫 제안 전 기다림, 1차 받음(F3b s1, counter false), 3차 받음(s4)', () => {
  const lender = { myRole: 'LENDER' as const };
  assert.deepEqual(stageOf({ ...lender, myAction: 'WAIT_OFFER' }), { kind: 'section', section: 'waiting', counter: false, peerWithdrew: false });
  const s1 = stageOf({ ...lender, myAction: 'RESPOND_OFFER', latestOffer: offer(1, 'BORROWER') });
  assert.deepEqual(s1, { kind: 'section', section: 'received', counter: false, peerWithdrew: false });
  const s4 = stageOf({ ...lender, myAction: 'RESPOND_OFFER', latestOffer: offer(3, 'BORROWER') });
  assert.equal(s4.kind === 'section' && s4.counter, true);
});

test('거둔 뒤: 내가 거두면 다시 쓰기(1차를 거두면 첫 제안, 역제안을 거두면 역제안), 상대가 거두면 기다림 + peerWithdrew', () => {
  const firstWithdrawn = stageOf({ myAction: 'PROPOSE', latestOffer: offer(1, 'BORROWER', 'WITHDRAWN') });
  assert.deepEqual(firstWithdrawn, { kind: 'section', section: 'write', counter: false, peerWithdrew: false });
  const counterWithdrawn = stageOf({ myRole: 'LENDER', myAction: 'PROPOSE', latestOffer: offer(2, 'LENDER', 'WITHDRAWN') });
  assert.equal(counterWithdrawn.kind === 'section' && counterWithdrawn.counter, true);
  const peerWithdrew = stageOf({ myAction: 'WAIT_OFFER', latestOffer: offer(2, 'LENDER', 'WITHDRAWN') });
  assert.deepEqual(peerWithdrew, { kind: 'section', section: 'waiting', counter: false, peerWithdrew: true });
  assert.equal(peerWithdrewWhileAnswering('received', peerWithdrew), true);
  assert.equal(peerWithdrewWhileAnswering(null, peerWithdrew), false);
});

test('합의를 푼 뒤: 내 1차 제안이 합의됐던 것이어도 다음 제안은 역제안이고, 다른 상태의 1차는 그대로 첫 제안이다', () => {
  const write = (latestOffer: Offer) => stageOf({ myAction: 'PROPOSE', latestOffer });
  assert.deepEqual(write(offer(1, 'BORROWER', 'ACCEPTED')), { kind: 'section', section: 'write', counter: true, peerWithdrew: false });
  for (const status of ['PROPOSED', 'WITHDRAWN', 'REJECTED', 'COUNTERED', 'EXPIRED'] as const) {
    assert.deepEqual(write(offer(1, 'BORROWER', status)), { kind: 'section', section: 'write', counter: false, peerWithdrew: false }, status);
  }
});

test('F3f s3 다시 내 차례: 내가 거둔 제안이 있고 다시 보낼 수 있을 때만', () => {
  const mine = offer(2, 'LENDER', 'WITHDRAWN');
  const back = { ...base, myRole: 'LENDER' as const, latestOffer: mine, counterRemaining: 4 };
  assert.equal(withdrawnByMe(back), mine);
  // 남은 수를 모르면 막지 않는다
  assert.equal(withdrawnByMe({ ...back, counterRemaining: null }), mine);
  // 역제안을 다 썼으면 쓰기 구역의 안내로, 첫 제안을 거둔 것은 남은 수와 상관없다
  assert.equal(withdrawnByMe({ ...back, counterRemaining: 0 }), null);
  const first = offer(1, 'BORROWER', 'WITHDRAWN');
  assert.equal(withdrawnByMe({ ...base, latestOffer: first, counterRemaining: 0 }), first);
  // 합의를 풀고 다시 협상할 때처럼 거둔 것이 아니면 바로 쓰기 칸
  assert.equal(withdrawnByMe({ ...back, latestOffer: offer(2, 'LENDER', 'ACCEPTED') }), null);
  // 첫 제안 전, 상대가 거둠, 끝난 협상
  assert.equal(withdrawnByMe(base), null);
  assert.equal(withdrawnByMe({ ...back, myAction: 'WAIT_OFFER', latestOffer: offer(3, 'BORROWER', 'WITHDRAWN') }), null);
  assert.equal(withdrawnByMe({ ...back, status: 'ENDED' }), null);
});

test('협상 밖 상태: 합의(SIGNING), 끝남(내 안전 멈춤 구분), 연결 단계, 그 뒤 단계', () => {
  assert.deepEqual(stageOf({ status: 'SIGNING' }), { kind: 'signing' });
  assert.deepEqual(stageOf({ status: 'ENDED', endReason: 'REJECTED', endedByRole: 'LENDER' }), { kind: 'ended', mySafetyStop: false });
  assert.deepEqual(stageOf({ status: 'ENDED', endReason: 'SAFETY_STOP', endedByRole: 'BORROWER' }), { kind: 'ended', mySafetyStop: true });
  assert.deepEqual(stageOf({ status: 'PEER_JOINED' }), { kind: 'connecting', to: 'scan' });
  assert.deepEqual(stageOf({ status: 'PEER_CONFIRMED', myRole: 'LENDER' }), { kind: 'connecting', to: 'qr' });
  assert.deepEqual(stageOf({ status: 'WAITING_PEER', method: 'INVITE' }), { kind: 'connecting', to: 'invite' });
  assert.deepEqual(stageOf({ status: 'REPAYING' }), { kind: 'elsewhere' });
});

test('다시 읽기: 협상 중 WAIT_OFFER 만 5초', () => {
  assert.equal(negotiateRefetchInterval({ status: 'NEGOTIATING', myAction: 'WAIT_OFFER' }), WAIT_OFFER_REFETCH_MS);
  assert.equal(negotiateRefetchInterval({ status: 'NEGOTIATING', myAction: 'RESPOND_OFFER' }), false);
  assert.equal(negotiateRefetchInterval({ status: 'ENDED', myAction: 'NONE' }), false);
  assert.equal(negotiateRefetchInterval(undefined), false);
});

test('도착 띠: 보냄 → 받음은 offer 띠, 보냄 → 합의는 agreed 띠, 내가 보낸 이동은 바로', () => {
  let view = followNegotiate(EMPTY_NEGOTIATE_VIEW, 'sent', 0);
  assert.deepEqual(view, { shown: 'sent', arrival: null, seen: 'sent' });
  view = followNegotiate(view, 'received', 1_000);
  assert.deepEqual(view, { shown: 'sent', arrival: { kind: 'offer', at: 1_000 }, seen: 'received' });
  assert.deepEqual(followNegotiate({ shown: 'sent', arrival: null, seen: 'sent' }, 'agreed', 5).arrival, { kind: 'agreed', at: 5 });
  // 받음 → 보냄(내가 보냄), 쓰기 → 보냄은 띠 없이
  assert.deepEqual(followNegotiate({ shown: 'received', arrival: null, seen: 'received' }, 'sent', 9), { shown: 'sent', arrival: null, seen: 'sent' });
  assert.deepEqual(followNegotiate({ shown: 'write', arrival: null, seen: 'write' }, 'sent', 9).arrival, null);
  assert.equal(shownSectionOf({ kind: 'signing' }), 'agreed');
  assert.equal(shownSectionOf({ kind: 'ended', mySafetyStop: false }), null);
});

test('역제안 다 씀은 서버 값 0 일 때만(null 은 막지 않음)', () => {
  assert.equal(counterUsedUp(0), true);
  assert.equal(counterUsedUp(3), false);
  assert.equal(counterUsedUp(null), false);
});

test('직전 제안: 거둔 제안을 건너뛰고, 바뀐 칸만 담는다', () => {
  const items = [offer(1, 'BORROWER', 'COUNTERED'), offer(2, 'LENDER', 'WITHDRAWN'), { ...offer(2, 'LENDER', 'PROPOSED', '2027-03-31'), offerId: 9 }];
  const prev = previousOffer(items, { offerId: 9 });
  assert.equal(prev?.offerId, 1);
  const changes = termsChanges(prev?.terms, items[2].terms);
  assert.deepEqual(changes, {
    dueDate: { before: '2027-04-30', after: '2027-03-31' },
    firstDate: { before: '2027-02-28', after: '2027-01-31' },
  });
  assert.deepEqual(termsChanges(null, items[2].terms), {});
  const fewer = { ...items[2].terms, installments: scheduleFromDue(300_000, '2027-03-31', 2) };
  assert.deepEqual(termsChanges(items[2].terms, fewer).count, { before: 3, after: 2 });
});


test('요청 실패 나누기: 409 네 가지는 내용 바뀜, 503 은 합의 못 마침, 5번 넘김, 조건 틀림, 그 밖', () => {
  for (const code of ['VERSION_CONFLICT', 'NOT_YOUR_TURN', 'OFFER_NOT_WITHDRAWABLE', 'INVALID_STATE']) {
    assert.equal(negotiateFailure({ code, status: 409 }), 'conflict');
  }
  assert.equal(negotiateFailure({ code: 'UPSTREAM_UNAVAILABLE', status: 503 }), 'unavailable');
  assert.equal(negotiateFailure({ code: 'SOMETHING', status: 503 }), 'unavailable');
  assert.equal(negotiateFailure({ code: 'COUNTER_LIMIT_EXCEEDED', status: 409 }), 'counterLimit');
  assert.equal(negotiateFailure({ code: 'TERMS_INVALID', status: 422 }), 'terms');
  assert.equal(negotiateFailure({ code: 'NETWORK_ERROR', status: 0 }), 'unknown');
  assert.equal(negotiateFailure({ code: 'TIMEOUT', status: 0 }), 'unknown');
  assert.equal(negotiateFailure({ code: 'HTTP_504', status: 504 }), 'unknown');
  assert.equal(negotiateFailure({ code: 'INTERNAL_ERROR', status: 500 }), 'other');
  assert.equal(negotiateFailure(null), 'other');
});

test('쓰기 구역에서 남은 역제안 0 이면 보내기를 막는다(답할 상대 제안이 없어 a1 을 띄울 수 없음)', () => {
  // 내가 보낸 역제안(3차)을 거둔 뒤 다시 내 차례
  const afterWithdraw = stageOf({ myAction: 'PROPOSE', latestOffer: offer(3, 'BORROWER', 'WITHDRAWN') });
  assert.equal(writeBlockedByCounter(afterWithdraw, 0), true);
  assert.equal(writeBlockedByCounter(afterWithdraw, 1), false);
  assert.equal(writeBlockedByCounter(afterWithdraw, null), false);
  // 첫 제안 쓰기는 역제안이 아니라 막지 않는다
  assert.equal(writeBlockedByCounter(stageOf({}), 0), false);
  // 받은 제안 구역은 a1 로 가므로 여기서 막지 않는다
  const received = stageOf({ myAction: 'RESPOND_OFFER', latestOffer: offer(2, 'LENDER') });
  assert.equal(writeBlockedByCounter(received, 0), false);
});
