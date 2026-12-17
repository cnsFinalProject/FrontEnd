import assert from 'node:assert/strict';
import { test } from 'node:test';

import { scheduleFromDue } from '../../../../domain/schedule.ts';
import type { Offer } from '../../../../types/index.ts';
import { endedNoticeVisible, sentSnapshotOf, sentSnapshotStale, visibleProblem } from './negotiateFlowRules.ts';

const offer = (offerId: number): Offer => ({
  offerId,
  round: offerId,
  proposerRole: 'BORROWER',
  terms: { amount: 300_000, dueDate: '2027-04-30', installments: scheduleFromDue(300_000, '2027-04-30', 3) },
  changedFields: [],
  status: 'PROPOSED',
  createdAt: '2026-12-17T09:31:00Z',
});

test('보낸 제안 값: 서버가 turnExpiresAt 칸을 빼고 보내도 한 번 붙잡은 뒤에는 다시 고치지 않는다(무한 다시 그리기 막기)', () => {
  const latest = offer(1);
  const missing = { counterRemaining: 5 };
  const snapshot = sentSnapshotOf(latest, missing);
  assert.equal(snapshot.turnExpiresAt, null);
  assert.equal(sentSnapshotStale(snapshot, latest, missing), false);
  assert.equal(sentSnapshotStale(snapshot, latest, { turnExpiresAt: null }), false);
});

test('보낸 제안 값: 처음, 마지막 제안이 바뀜, 답 기한이 바뀜일 때만 새로 붙잡는다', () => {
  const latest = offer(1);
  const detail = { turnExpiresAt: '2026-12-18T09:31:00Z', counterRemaining: 5 };
  const snapshot = sentSnapshotOf(latest, detail);
  assert.equal(sentSnapshotStale(null, latest, detail), true);
  assert.equal(sentSnapshotStale(snapshot, latest, detail), false);
  assert.equal(sentSnapshotStale(snapshot, offer(3), detail), true);
  assert.equal(sentSnapshotStale(snapshot, latest, { ...detail, turnExpiresAt: '2026-12-18T10:00:00Z' }), true);
  assert.equal(sentSnapshotStale(snapshot, latest, {}), true);
});

test('끝났으면 409, 503 알림창은 거두고 a8 하나만(두 알림창을 겹쳐 띄우지 않음)', () => {
  assert.equal(visibleProblem('conflict', true), null);
  assert.equal(visibleProblem('unavailable', true), null);
  assert.equal(visibleProblem('counterLimit', true), 'counterLimit');
  assert.equal(visibleProblem('conflict', false), 'conflict');

  const base = { ended: true, endingByMe: false, closed: false };
  assert.equal(endedNoticeVisible({ ...base, problem: 'conflict' }), true);
  assert.equal(endedNoticeVisible({ ...base, problem: 'unavailable' }), true);
  assert.equal(endedNoticeVisible({ ...base, problem: null }), true);
  // 5번 넘김(N2)이 떠 있으면 a8 은 숨긴다
  assert.equal(endedNoticeVisible({ ...base, problem: 'counterLimit' }), false);
  assert.equal(endedNoticeVisible({ ...base, problem: null, endingByMe: true }), false);
  assert.equal(endedNoticeVisible({ ...base, problem: null, closed: true }), false);
  assert.equal(endedNoticeVisible({ ...base, ended: false, problem: null }), false);
});
