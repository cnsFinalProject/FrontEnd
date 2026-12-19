import assert from 'node:assert/strict';
import { test } from 'node:test';

import { advanceSection } from '../../../shared/arrival.ts';
import {
  closeQrDecision,
  arrivalBetween,
  CONNECTING_REFETCH_MS,
  connectRefetchInterval,
  connectStage,
  EMPTY_VIEW,
  expiredAfterScan,
  expiredBeforeScan,
  followSection,
  isAhead,
  WAIT_OFFER_REFETCH_MS,
} from './connectStage.ts';

const lender = { myRole: 'LENDER' as const, endReason: null, endedByRole: null };

test('연결 단계 상태 → 구역', () => {
  assert.deepEqual(connectStage({ ...lender, status: 'WAITING_PEER', myAction: 'WAIT_PEER' }), {
    kind: 'section',
    section: 's2',
    offerArrived: false,
  });
  assert.equal(connectStage({ ...lender, status: 'PEER_JOINED', myAction: 'WAIT_PEER' }).kind, 'section');
  assert.deepEqual(connectStage({ ...lender, status: 'PEER_JOINED', myAction: 'WAIT_PEER' }), {
    kind: 'section',
    section: 's3',
    offerArrived: false,
  });
  assert.deepEqual(connectStage({ ...lender, status: 'PEER_CONFIRMED', myAction: 'CONFIRM_PEER' }), {
    kind: 'section',
    section: 's4',
    offerArrived: false,
  });
  assert.deepEqual(connectStage({ ...lender, status: 'NEGOTIATING', myAction: 'WAIT_OFFER' }), {
    kind: 'section',
    section: 's5',
    offerArrived: false,
  });
  assert.deepEqual(connectStage({ ...lender, status: 'NEGOTIATING', myAction: 'RESPOND_OFFER' }), {
    kind: 'section',
    section: 's5',
    offerArrived: true,
  });
});

test('끝난 연결: 만료 a1, 상대가 끝냄 a2, 내가 끝냄 F2e', () => {
  const cancelled = { ...lender, status: 'CANCELLED' as const, myAction: 'NONE' as const };
  assert.deepEqual(connectStage({ ...cancelled, endReason: 'CONNECT_EXPIRED' }), { kind: 'expired' });
  assert.deepEqual(connectStage({ ...cancelled, endReason: 'CONNECT_REJECTED', endedByRole: 'BORROWER' }), {
    kind: 'peerEnded',
    reason: 'CONNECT_REJECTED',
  });
  assert.deepEqual(connectStage({ ...cancelled, endReason: 'CONNECT_CANCELLED', endedByRole: 'BORROWER' }), {
    kind: 'peerEnded',
    reason: 'CONNECT_CANCELLED',
  });
  assert.deepEqual(connectStage({ ...cancelled, endReason: 'CONNECT_REJECTED', endedByRole: 'LENDER' }), { kind: 'iEnded', reason: 'CONNECT_REJECTED' });
  assert.deepEqual(connectStage({ ...cancelled, endReason: 'CONNECT_CANCELLED', endedByRole: 'LENDER' }), { kind: 'iEnded', reason: 'CONNECT_CANCELLED' });
  // 끝낸 사람을 모르면 내 화면에서 끝난 것으로 본다(F2e)
  assert.deepEqual(connectStage({ ...cancelled, endReason: 'CONNECT_CANCELLED', endedByRole: null }), { kind: 'iEnded', reason: 'CONNECT_CANCELLED' });
});

test('연결 단계가 아닌 이유로 끝난 CANCELLED 는 F2e 가 아니라 약속 상세로', () => {
  const cancelled = { ...lender, status: 'CANCELLED' as const, myAction: 'NONE' as const };
  for (const endReason of ['CANCEL_AGREED', 'UNSENT_24H', 'INVITE_DECLINED', 'INVITE_WITHDRAWN', 'INVITE_EXPIRED', null] as const) {
    assert.deepEqual(connectStage({ ...cancelled, endReason, endedByRole: 'LENDER' }), { kind: 'elsewhere' }, String(endReason));
  }
});

test('QR 을 띄운 빌려주는 사람 계약이 아니면 맞는 흐름으로', () => {
  assert.deepEqual(connectStage({ ...lender, method: 'QR', myRole: 'BORROWER', status: 'PEER_JOINED', myAction: 'CONFIRM_PEER' }), {
    kind: 'otherFlow',
    to: 'scan',
  });
  assert.deepEqual(connectStage({ ...lender, method: 'INVITE', status: 'WAITING_PEER', myAction: 'WAIT_PEER' }), {
    kind: 'otherFlow',
    to: 'invite',
  });
  assert.deepEqual(connectStage({ ...lender, method: 'INVITE', status: 'NEGOTIATING', myAction: 'WAIT_OFFER' }), {
    kind: 'otherFlow',
    to: 'contract',
  });
  assert.equal(connectStage({ ...lender, method: 'QR', status: 'WAITING_PEER', myAction: 'WAIT_PEER' }).kind, 'section');
  // 빌리는 사람이라도 연결 단계를 지났으면 약속 상세
  assert.deepEqual(connectStage({ ...lender, method: 'QR', myRole: 'BORROWER', status: 'NEGOTIATING', myAction: 'PROPOSE' }), {
    kind: 'otherFlow',
    to: 'contract',
  });
});

test('연결 단계를 지난 계약은 약속 상세로', () => {
  for (const status of ['SIGNING', 'CONCLUDED', 'REPAYING', 'ENDED'] as const) {
    assert.deepEqual(connectStage({ ...lender, status, myAction: 'NONE' }), { kind: 'elsewhere' });
  }
});

test('다시 읽기 간격: 연결 중 3초, 조건 기다림 5초, 그 밖 멈춤', () => {
  assert.equal(connectRefetchInterval(undefined), CONNECTING_REFETCH_MS);
  assert.equal(connectRefetchInterval({ status: 'WAITING_PEER', myAction: 'WAIT_PEER' }), 3_000);
  assert.equal(connectRefetchInterval({ status: 'PEER_JOINED', myAction: 'WAIT_PEER' }), 3_000);
  assert.equal(connectRefetchInterval({ status: 'PEER_CONFIRMED', myAction: 'CONFIRM_PEER' }), 3_000);
  assert.equal(connectRefetchInterval({ status: 'NEGOTIATING', myAction: 'WAIT_OFFER' }), WAIT_OFFER_REFETCH_MS);
  assert.equal(connectRefetchInterval({ status: 'NEGOTIATING', myAction: 'RESPOND_OFFER' }), false);
  assert.equal(connectRefetchInterval({ status: 'CANCELLED', myAction: 'NONE' }), false);
  assert.equal(connectRefetchInterval({ status: 'SIGNING', myAction: 'SIGN' }), false);
});

test('도착 띠는 상대가 한 일로 앞 구역에 갈 때만', () => {
  assert.equal(arrivalBetween('s2', 's3'), 'peerJoined');
  assert.equal(arrivalBetween('s2', 's4'), 'peerJoined');
  assert.equal(arrivalBetween('s3', 's4'), 'peerConfirmed');
  assert.equal(arrivalBetween('s4', 's5'), null);
  assert.equal(arrivalBetween('s4', 's3'), null);
  assert.equal(arrivalBetween('s2', 's2'), null);
  assert.equal(isAhead('s2', 's4'), true);
  assert.equal(isAhead('s4', 's3'), false);
  assert.equal(isAhead('s5', 's5'), false);
});

test('보이는 구역: 처음은 바로, 상대가 한 일은 띠를 띄우고 넘기면 마지막 서버 구역', () => {
  // 새로고침해서 s4 부터 열면 띠 없이 바로 s4
  assert.deepEqual(followSection(EMPTY_VIEW, 's4', 1_000), { shown: 's4', arrival: null, seen: 's4' });

  const s2 = followSection(EMPTY_VIEW, 's2', 0);
  const joined = followSection(s2, 's3', 5_000);
  assert.deepEqual(joined, { shown: 's2', arrival: { kind: 'peerJoined', at: 5_000 }, seen: 's3' });
  // 띠가 떠 있는 동안 서버가 한 번 더 넘어가도 띠 시각은 그대로, 넘기면 마지막 구역(s4)
  const confirmed = followSection(joined, 's4', 6_000);
  assert.deepEqual(confirmed.arrival, { kind: 'peerJoined', at: 5_000 });
  assert.deepEqual(advanceSection(confirmed), { shown: 's4', arrival: null, seen: 's4' });

  // 내가 맞아요(s4 → s5)는 바로
  assert.deepEqual(followSection({ shown: 's4', arrival: null, seen: 's4' }, 's5', 9_000), { shown: 's5', arrival: null, seen: 's5' });
  // 뒤 구역으로 돌아가면(INVALID_STATE 뒤 다시 고름) 바로
  assert.deepEqual(followSection({ shown: 's4', arrival: null, seen: 's4' }, 's3', 9_000), { shown: 's3', arrival: null, seen: 's3' });
});

test('QR 닫기 직전 다시 읽은 상태: 기다리는 중만 끊고, 상대가 찍었으면 끊지 않고 넘김, 못 읽으면 그대로', () => {
  assert.equal(closeQrDecision({ status: 'WAITING_PEER' }), 'cancel');
  assert.equal(closeQrDecision({ status: 'PEER_JOINED' }), 'advance');
  assert.equal(closeQrDecision({ status: 'PEER_CONFIRMED' }), 'advance');
  assert.equal(closeQrDecision({ status: 'CANCELLED' }), 'advance');
  assert.equal(closeQrDecision(undefined), 'stay');
});

test('3분 지남: QR 을 기다리던 중(s2)만 a1, 상대가 찍은 뒤(s3, s4)면 a1 글이 맞지 않아 F2e s3', () => {
  assert.equal(expiredBeforeScan('s2', null), true);
  assert.equal(expiredBeforeScan('s2', undefined), true);
  assert.equal(expiredBeforeScan('s3', null), false);
  assert.equal(expiredBeforeScan('s4', null), false);
  // s2 를 보는 동안 상대가 만료 직전에 찍어 PEER_JOINED 를 건너뛰고 끝난 상세가 옴: joinedAt 이 있으면 찍힌 뒤라 a1 아님
  assert.equal(expiredBeforeScan('s2', '2026-12-17T03:00:00Z'), false);
  // 구역을 하나도 안 그림(열었을 때 이미 끝남)은 어차피 F2e
  assert.equal(expiredBeforeScan(null, null), false);
});

test('3분 지남을 F2e 로 보낼 때 찍힌 뒤였는지(scanned=1): 보던 구역, 다시 열었으면 joinedAt', () => {
  // 보는 도중: s2 는 찍기 전(어차피 a1), s3, s4 는 찍힌 뒤
  assert.equal(expiredAfterScan('s2', null), false);
  assert.equal(expiredAfterScan('s3', null), true);
  assert.equal(expiredAfterScan('s4', '2026-12-17T03:00:00Z'), true);
  // 마지막 구역이 s2 여도 끝난 상세에 joinedAt 이 있으면 찍힌 뒤(PEER_JOINED 를 건너뛴 경우)
  assert.equal(expiredAfterScan('s2', '2026-12-17T03:00:00Z'), true);
  // 열었을 때 이미 지남: 상대가 찍은 시각이 있으면 찍힌 뒤, 없으면 찍기 전
  assert.equal(expiredAfterScan(null, '2026-12-17T03:00:00Z'), true);
  assert.equal(expiredAfterScan(null, null), false);
  assert.equal(expiredAfterScan(null, undefined), false);
});
