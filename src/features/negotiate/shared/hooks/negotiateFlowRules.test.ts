import assert from 'node:assert/strict';
import { test } from 'node:test';

import { scheduleFromDue } from '../../../../domain/schedule.ts';
import type { Offer } from '../../../../types/index.ts';
import {
  agreeRetryValid,
  detailUnread,
  dialogStillValid,
  endedNoticeVisible,
  holdsBackWhileWriting,
  offerReplacedWhileAnswering,
  sentSnapshotOf,
  sentSnapshotStale,
  visibleProblem,
} from './negotiateFlowRules.ts';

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

test('확인 알림창: 연 때의 제안, version, 구역이 그대로일 때만. 바뀌거나 끝나면 닫힌다', () => {
  const opened = { section: 'received', offerId: 1, version: 3 };
  assert.equal(dialogStillValid(opened, { ...opened }), true);
  // 상대가 1번을 거두고 2번을 보냄(구역은 received 그대로)
  assert.equal(dialogStillValid(opened, { section: 'received', offerId: 2, version: 5 }), false);
  assert.equal(dialogStillValid(opened, { ...opened, version: 4 }), false);
  // 거두기 창: 상대 제안이 와 숨은 뒤 내 다음 제안(같은 sent 구역)에서 다시 열리지 않는다
  assert.equal(dialogStillValid({ section: 'sent', offerId: 1, version: 3 }, { section: 'sent', offerId: 3, version: 5 }), false);
  assert.equal(dialogStillValid(opened, null), false);
});

test('다시 합의: 합의하려던 제안이 아직 답할 제안일 때만', () => {
  assert.equal(agreeRetryValid(1, 1), true);
  assert.equal(agreeRetryValid(1, 2), false);
  assert.equal(agreeRetryValid(1, null), false);
  assert.equal(agreeRetryValid(null, null), false);
});

test('답하던 제안이 다른 제안으로 바로 바뀌었을 때만 알린다', () => {
  assert.equal(offerReplacedWhileAnswering(1, 2), true);
  assert.equal(offerReplacedWhileAnswering(1, 1), false);
  assert.equal(offerReplacedWhileAnswering(null, 2), false);
  assert.equal(offerReplacedWhileAnswering(1, null), false);
});

test('요청 뒤 못 읽은 상세: 새 상세를 받을 때까지만', () => {
  assert.equal(detailUnread(null, 100), false);
  assert.equal(detailUnread(100, 100), true);
  assert.equal(detailUnread(100, 101), false);
});

test('역제안 쓰는 중 앱 뒤로 잡기: 웹과 끝난 협상(「홈으로」)은 잡지 않는다', () => {
  assert.equal(holdsBackWhileWriting({ web: false, writing: true, ended: false }), true);
  assert.equal(holdsBackWhileWriting({ web: false, writing: true, ended: true }), false);
  assert.equal(holdsBackWhileWriting({ web: false, writing: false, ended: false }), false);
  assert.equal(holdsBackWhileWriting({ web: true, writing: true, ended: false }), false);
});
