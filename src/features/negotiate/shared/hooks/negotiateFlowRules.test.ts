import assert from 'node:assert/strict';
import { test } from 'node:test';

import { QueryClient, QueryObserver } from '@tanstack/react-query';

import { refreshAfterConnectChange } from '../../../../api/connectRefresh.ts';
import { scheduleFromDue } from '../../../../domain/schedule.ts';
import type { Offer } from '../../../../types/index.ts';
import { entryHeld, entryNeedsRead, entryReadFailed } from '../../../connect/shared/entryRead.ts';
import {
  agreeRetryValid,
  agreeTarget,
  detailUnread,
  dialogStillValid,
  endedNoticeVisible,
  holdsBackWhileWriting,
  offerReplacedWhileAnswering,
  reloadNeeded,
  reloadOutcome,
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

test('끝났으면 실패 알림창(409, 503, 역제안 5번 다 씀)은 거두고 a8 하나만(두 알림창을 겹쳐 띄우지 않음)', () => {
  assert.equal(visibleProblem('conflict', true), null);
  assert.equal(visibleProblem('unavailable', true), null);
  assert.equal(visibleProblem('counterLimit', true), null);
  assert.equal(visibleProblem('conflict', false), 'conflict');
  assert.equal(visibleProblem('counterLimit', false), 'counterLimit');

  const base = { ended: true, endingByMe: false, closed: false };
  assert.equal(endedNoticeVisible({ ...base, problem: 'conflict' }), true);
  assert.equal(endedNoticeVisible({ ...base, problem: 'unavailable' }), true);
  assert.equal(endedNoticeVisible({ ...base, problem: null }), true);
  // 5번을 다 쓴 것은 끝난 이유가 아니다
  assert.equal(endedNoticeVisible({ ...base, problem: 'counterLimit' }), true);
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

test('역제안 쓰는 중 앱 뒤로 잡기: 웹, 끝난 협상, 스스로 떠나는 중(「홈으로」)은 잡지 않는다', () => {
  const writing = { web: false, writing: true, ended: false, leaving: false };
  assert.equal(holdsBackWhileWriting(writing), true);
  assert.equal(holdsBackWhileWriting({ ...writing, ended: true }), false);
  assert.equal(holdsBackWhileWriting({ ...writing, leaving: true }), false);
  assert.equal(holdsBackWhileWriting({ ...writing, writing: false }), false);
  assert.equal(holdsBackWhileWriting({ ...writing, web: true }), false);
});

test('캐시 상세로 들어와 다시 읽기가 실패하면 알리고, 한 번이라도 읽은 뒤의 실패는 알리지 않는다', () => {
  const entered = { entryUpdatedAt: 100, dataUpdatedAt: 100, isError: true, isFetching: false };
  assert.equal(entryReadFailed(entered), true);
  // 읽는 중, 읽기 성공
  assert.equal(entryReadFailed({ ...entered, isFetching: true }), false);
  assert.equal(entryReadFailed({ ...entered, isError: false }), false);
  // 들어온 뒤 새로 읽었고, 그다음 5초 다시 읽기가 실패
  assert.equal(entryReadFailed({ ...entered, dataUpdatedAt: 200 }), false);
  // 캐시 없이 들어옴(첫 읽기 실패는 NegotiateRoute 의 판이 맡음)
  assert.equal(entryReadFailed({ ...entered, entryUpdatedAt: 0, dataUpdatedAt: 0 }), false);
});

test('다시 불러오기: 409 뒤 이미 다시 읽었으면 또 읽지 않고, 못 읽었거나 앞서 실패했으면 읽는다', () => {
  assert.equal(reloadNeeded({ unread: false, failed: false }), false);
  assert.equal(reloadNeeded({ unread: true, failed: false }), true);
  assert.equal(reloadNeeded({ unread: false, failed: true }), true);
});

test('다시 읽은 결과: 실패면 알림창과 쓰던 조건을 남기고, 409 와 역제안 5번 다 씀은 성공했을 때만 둘 다 닫는다', () => {
  const kept = { failed: true, closeProblem: false, closeWriting: false };
  // 쿼리는 실패해도 옛 값을 함께 준다
  assert.deepEqual(reloadOutcome({ isError: true, hasData: true }, 'conflict'), kept);
  assert.deepEqual(reloadOutcome({ isError: false, hasData: false }, 'conflict'), kept);
  for (const problem of ['conflict', 'counterLimit'] as const) {
    assert.deepEqual(reloadOutcome({ isError: false, hasData: true }, problem), { failed: false, closeProblem: true, closeWriting: true });
  }
  assert.deepEqual(reloadOutcome({ isError: true, hasData: true }, 'counterLimit'), kept);
  // 요청 뒤 못 읽은 것이면 쓰던 조건을 남긴다
  assert.deepEqual(reloadOutcome({ isError: false, hasData: true }, null), { failed: false, closeProblem: false, closeWriting: false });
});

test('합의할 제안: 확인창은 본 제안 그대로(지금 제안으로 바꾸지 않음), 다시 합의는 같은 제안일 때만 지금 version', () => {
  const current = { receivedOfferId: 2, version: 5 };
  assert.deepEqual(agreeTarget({ confirmed: { offerId: 1, version: 3 } }, current), { offerId: 1, version: 3 });
  assert.equal(agreeTarget({ confirmed: { offerId: null, version: 3 } }, current), null);
  assert.deepEqual(agreeTarget({ triedOfferId: 2 }, current), { offerId: 2, version: 5 });
  assert.equal(agreeTarget({ triedOfferId: 1 }, current), null);
  assert.equal(agreeTarget({ triedOfferId: null }, current), null);
});

/**
 * NegotiateRoute 처럼 상세 쿼리를 본다. get 을 바꿔 응답을 성공, 실패, 지연으로 만든다.
 * enter 는 화면에 들어온 것(들어온 순간의 상태를 붙잡음), 돌려준 leave 로 나간다
 */
function detailScreen() {
  const client = new QueryClient();
  const queryKey = ['contracts', 'detail', 3002] as const;
  const server = { get: async () => 'old' };
  const enter = () => {
    const state = client.getQueryState(queryKey);
    const needsRead = entryNeedsRead(state);
    const entryUpdatedAt = state?.dataUpdatedAt ?? 0;
    const observer = new QueryObserver(client, { queryKey, queryFn: () => server.get(), retry: false, staleTime: 30_000, networkMode: 'always' });
    const leave = observer.subscribe(() => undefined);
    const look = () => {
      const { data, dataUpdatedAt, isError, isFetching } = observer.getCurrentResult();
      const at = { entryUpdatedAt, dataUpdatedAt };
      return { data, isFetching, held: entryHeld({ ...at, needsRead, isFetching }), notice: entryReadFailed({ ...at, isError, isFetching }) };
    };
    return { look, leave };
  };
  const settle = async () => {
    await client.getQueryCache().find({ queryKey })?.promise?.catch(() => undefined);
    // 받은 시각(밀리초)이 앞 읽기와 겹치지 않게
    await new Promise((resolve) => setTimeout(resolve, 3));
  };
  /** 요청(POST)이 끝난 뒤 협상 훅이 하는 다시 읽기 */
  const afterPost = () => refreshAfterConnectChange(client, [['contracts']]);
  /** 응답을 붙잡아 두는 GET */
  const delay = () => {
    const gate = Promise.withResolvers<string>();
    server.get = () => gate.promise;
    return gate;
  };
  return { client, server, enter, settle, afterPost, delay };
}

const failing = async (): Promise<string> => {
  throw new Error('network');
};

test('보내기 성공, 다시 읽기 실패 뒤 나갔다 들어오면: 다시 읽는 동안 잠그고 성공하면 푼다(30초 안이어도 바로 읽음)', async () => {
  const screen = detailScreen();
  const first = screen.enter();
  await screen.settle();
  assert.equal(first.look().held, false);
  screen.server.get = failing;
  await screen.afterPost();
  first.leave();

  const get = screen.delay();
  const again = screen.enter();
  // 옛 상세가 보이고 읽는 중이며, 실패 안내는 아직 없다
  assert.deepEqual(again.look(), { data: 'old', isFetching: true, held: true, notice: false });
  get.resolve('new');
  await screen.settle();
  assert.deepEqual(again.look(), { data: 'new', isFetching: false, held: false, notice: false });
  again.leave();
  screen.client.clear();
});

test('다시 들어와 읽기가 또 실패하면 잠금 대신 「불러오지 못했어요」, 그 뒤 다시 들어와도 다시 잠근다', async () => {
  const screen = detailScreen();
  const first = screen.enter();
  await screen.settle();
  screen.server.get = failing;
  await screen.afterPost();
  first.leave();

  const get = screen.delay();
  const again = screen.enter();
  assert.equal(again.look().held, true);
  get.reject(new Error('network'));
  await screen.settle();
  assert.deepEqual(again.look(), { data: 'old', isFetching: false, held: false, notice: true });
  again.leave();

  screen.delay().resolve('new');
  const third = screen.enter();
  assert.equal(third.look().held, true);
  await screen.settle();
  assert.equal(third.look().held, false);
  third.leave();
  screen.client.clear();
});

test('보낸 뒤 다시 읽는 중에 빨리 나갔다 들어와도 잠그고, 읽으면 푼다', async () => {
  const screen = detailScreen();
  const first = screen.enter();
  await screen.settle();
  const get = screen.delay();
  const refreshing = screen.afterPost();
  await new Promise((resolve) => setTimeout(resolve, 3));
  first.leave();
  const again = screen.enter();
  assert.equal(again.look().held, true);
  get.resolve('new');
  await refreshing;
  await screen.settle();
  assert.equal(again.look().data, 'new');
  assert.equal(again.look().held, false);
  again.leave();
  screen.client.clear();
});

test('처음 열거나 방금 읽은 상세면 잠그지 않고, 화면이 없을 때 무효화된 상세면 첫 다시 읽기까지 잠근다', async () => {
  const screen = detailScreen();
  const first = screen.enter();
  // 캐시 없이 처음 여는 동안은 NegotiateRoute 의 「불러오는 중」
  assert.equal(first.look().held, false);
  await screen.settle();
  first.leave();
  const fresh = screen.enter();
  assert.deepEqual(fresh.look(), { data: 'old', isFetching: false, held: false, notice: false });
  fresh.leave();
  // 화면이 없을 때 무효화되면(요청을 보내는 중에 나감) 읽지 않고 남아 있다가, 들어와서 다시 읽는다
  await screen.afterPost();
  const get = screen.delay();
  const again = screen.enter();
  assert.deepEqual(again.look(), { data: 'old', isFetching: true, held: true, notice: false });
  get.resolve('new');
  await screen.settle();
  assert.deepEqual(again.look(), { data: 'new', isFetching: false, held: false, notice: false });
  again.leave();
  screen.client.clear();
});
