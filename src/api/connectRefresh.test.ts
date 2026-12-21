import assert from 'node:assert/strict';
import { afterEach, mock, test } from 'node:test';

import { focusManager, QueryClient, QueryObserver } from '@tanstack/react-query';

import {
  clearHandledInvites,
  inviteQueryEnabled,
  isInviteHandled,
  QR_REFRESH_MIN_MS,
  qrClockSkew,
  qrRefreshDelay,
  qrRefreshIn,
  qrRetryDelay,
  qrShouldRetry,
  qrStaleTime,
  refreshAfterConnectChange,
  settledHandledInvite,
  unreadSince,
  withSkew,
} from './connectRefresh.ts';

// connect.ts 의 contractKeys.all, connectKeys.all, connectKeys.invite 와 같은 모양
const contractsAll = ['contracts'] as const;
const connectAll = ['connect'] as const;
const invite = (contractId: number) => ['connect', 'invite', contractId] as const;
// app/_layout.tsx 의 기본 staleTime
const STALE_TIME = 30_000;

afterEach(() => {
  mock.timers.reset();
  focusManager.setFocused(undefined);
});

/** 화면이 보고 있는 쿼리처럼 observer 를 붙이고, 부른 횟수를 센다. 초대 조회는 useInvite 처럼 inviteQueryEnabled 를 쓴다 */
async function watch(client: QueryClient, queryKey: readonly unknown[]) {
  let calls = 0;
  let observer: QueryObserver<number> | undefined;
  const subscriptions: (() => void)[] = [];
  const mount = async () => {
    observer = new QueryObserver(client, {
      queryKey,
      queryFn: async () => (calls += 1),
      retry: false,
      staleTime: STALE_TIME,
      enabled: queryKey[1] === 'invite' ? inviteQueryEnabled(client, true) : true,
    });
    subscriptions.push(observer.subscribe(() => undefined));
    await client.getQueryCache().find({ queryKey, exact: true })?.promise;
  };
  await mount();
  return {
    calls: () => calls,
    mount,
    result: () => observer?.getCurrentResult(),
    unsubscribe: () => subscriptions.forEach((unsubscribe) => unsubscribe()),
  };
}

/** 다시 부른 요청이 끝날 때까지 기다린다 */
async function settle(client: QueryClient) {
  await Promise.all(client.getQueryCache().getAll().map((query) => query.promise));
}

test('초대를 받거나 거절한 뒤: 그 초대 조회는 다시 부르지 않고, 계약 목록과 다른 초대는 다시 읽는다', async () => {
  const client = new QueryClient();
  const handled = await watch(client, invite(7001));
  const other = await watch(client, invite(7002));
  const contracts = await watch(client, [...contractsAll, 'list']);

  await refreshAfterConnectChange(client, [contractsAll, connectAll], invite(7001));

  assert.equal(handled.calls(), 1);
  assert.equal(isInviteHandled(client, invite(7001)), true);
  assert.equal(other.calls(), 2);
  assert.equal(contracts.calls(), 2);
  [handled, other, contracts].forEach((watched) => watched.unsubscribe());
  client.clear();
});

test('받은 뒤 나중의 connectKeys 무효화(실시간 알림 등)에도 그 초대는 다시 부르지 않고, 다른 연결 쿼리는 다시 읽는다', async () => {
  const client = new QueryClient();
  const handled = await watch(client, invite(7001));
  const other = await watch(client, invite(7002));
  await refreshAfterConnectChange(client, [contractsAll, connectAll], invite(7001));

  await client.invalidateQueries({ queryKey: connectAll });
  await settle(client);

  assert.equal(handled.calls(), 1);
  assert.equal(other.calls(), 3);
  [handled, other].forEach((watched) => watched.unsubscribe());
  client.clear();
});

test('받은 뒤 staleTime 이 지나 창 포커스가 돌아와도 그 초대는 다시 부르지 않고, 다른 초대는 다시 읽는다', async () => {
  mock.timers.enable({ apis: ['Date'], now: Date.now() });
  const client = new QueryClient();
  client.mount();
  const handled = await watch(client, invite(7001));
  const other = await watch(client, invite(7002));
  await refreshAfterConnectChange(client, [contractsAll, connectAll], invite(7001));
  await settle(client);
  assert.equal(other.calls(), 2);

  mock.timers.tick(STALE_TIME + 1);
  focusManager.setFocused(false);
  focusManager.setFocused(true);
  await new Promise((resolve) => setImmediate(resolve));
  await settle(client);

  assert.equal(handled.calls(), 1);
  assert.equal(other.calls(), 3);
  [handled, other].forEach((watched) => watched.unsubscribe());
  client.unmount();
  client.clear();
});

test('받은 뒤 staleTime 이 지나 화면이 다시 마운트돼도 그 초대는 다시 부르지 않고, 새 초대 번호는 부른다', async () => {
  mock.timers.enable({ apis: ['Date'], now: Date.now() });
  const client = new QueryClient();
  const handled = await watch(client, invite(7001));
  await refreshAfterConnectChange(client, [contractsAll, connectAll], invite(7001));
  handled.unsubscribe();

  mock.timers.tick(STALE_TIME + 1);
  await handled.mount();
  const fresh = await watch(client, invite(7003));

  assert.equal(handled.calls(), 1);
  assert.equal(client.getQueryData(invite(7001)), 1);
  assert.equal(fresh.calls(), 1);
  [handled, fresh].forEach((watched) => watched.unsubscribe());
  client.clear();
});

test('요청이 실패하면 받은 초대 표시 없이 받은 초대까지 모두 다시 읽는다(INVALID_STATE 는 GET 다시)', async () => {
  const client = new QueryClient();
  const opened = await watch(client, invite(7001));
  const contracts = await watch(client, contractsAll);
  const error = new Error('INVALID_STATE');

  assert.deepEqual(settledHandledInvite(null, 7001, invite), invite(7001));
  await refreshAfterConnectChange(client, [contractsAll, connectAll], settledHandledInvite(error, 7001, invite));

  assert.equal(isInviteHandled(client, invite(7001)), false);
  assert.equal(opened.calls(), 2);
  assert.equal(contracts.calls(), 2);
  [opened, contracts].forEach((watched) => watched.unsubscribe());
  client.clear();
});

test('「연결 목업 처음으로」(clearHandledInvites) 뒤에는 같은 초대를 다시 부르고, 캐시에서 지워진 초대는 표시가 풀린다', async () => {
  const client = new QueryClient();
  const handled = await watch(client, invite(7001));
  await refreshAfterConnectChange(client, [contractsAll, connectAll], invite(7001));

  clearHandledInvites(client);
  await client.invalidateQueries();
  await settle(client);

  assert.equal(isInviteHandled(client, invite(7001)), false);
  assert.equal(handled.calls(), 2);

  await refreshAfterConnectChange(client, [contractsAll, connectAll], invite(7001));
  handled.unsubscribe();
  client.removeQueries({ queryKey: invite(7001), exact: true });
  assert.equal(isInviteHandled(client, invite(7001)), false);
  client.clear();
});

test('받아 둔 값이 없는 첫 계약 조회가 요청 전 상태를 늦게 받아도, 갱신이 끝나면 요청 뒤 상태가 남고 받아 둔 값이 있는 조회도 다시 읽는다', async () => {
  const client = new QueryClient();
  let server = 'WAITING_PEER';
  let releaseFirst: () => void = () => undefined;
  let slowCalls = 0;
  const slow = new QueryObserver(client, {
    queryKey: [...contractsAll, 'detail', 7001],
    queryFn: async () => {
      slowCalls += 1;
      const answer = server;
      if (slowCalls === 1) await new Promise<void>((resolve) => (releaseFirst = resolve));
      return answer;
    },
    retry: false,
    staleTime: STALE_TIME,
  });
  const unsubscribeSlow = slow.subscribe(() => undefined);
  const loaded = new QueryObserver(client, {
    queryKey: [...contractsAll, 'list'],
    queryFn: async () => server,
    retry: false,
    staleTime: STALE_TIME,
  });
  const unsubscribeLoaded = loaded.subscribe(() => undefined);
  await client.getQueryCache().find({ queryKey: [...contractsAll, 'list'], exact: true })?.promise;
  assert.equal(client.getQueryData([...contractsAll, 'list']), 'WAITING_PEER');

  server = 'CONNECTED';
  const refreshing = refreshAfterConnectChange(client, [contractsAll, connectAll], invite(7001));
  releaseFirst();
  await refreshing;
  await settle(client);

  assert.equal(client.getQueryData([...contractsAll, 'detail', 7001]), 'CONNECTED');
  assert.equal(slowCalls, 2);
  assert.equal(client.getQueryData([...contractsAll, 'list']), 'CONNECTED');
  unsubscribeSlow();
  unsubscribeLoaded();
  client.clear();
});

test('받은 초대는 화면을 떠나 기본 gcTime(5분)이 지나도 지워지지 않아, 다시 마운트하면 다시 부르지 않고 받아 둔 값을 그린다', async () => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.now() });
  // 브라우저 기본 gcTime. node 에서는 서버로 보여 기본값이 Infinity 라 직접 준다
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: 5 * 60_000 } } });
  const handled = await watch(client, invite(7001));
  await refreshAfterConnectChange(client, [contractsAll, connectAll], invite(7001));
  handled.unsubscribe();
  // 요청이 끝나기 전에 화면을 떠난 초대(지우기가 이미 잡힘)도 같다
  const left = await watch(client, invite(7002));
  left.unsubscribe();
  await refreshAfterConnectChange(client, [contractsAll, connectAll], invite(7002));

  mock.timers.tick(5 * 60_000 + 1);
  await handled.mount();
  await left.mount();

  for (const [watched, contractId] of [[handled, 7001], [left, 7002]] as const) {
    assert.equal(isInviteHandled(client, invite(contractId)), true);
    assert.equal(watched.calls(), 1);
    assert.equal(watched.result()?.status, 'success');
    assert.equal(watched.result()?.isLoading, false);
    assert.equal(watched.result()?.data, 1);
  }
  [handled, left].forEach((watched) => watched.unsubscribe());
  client.clear();
});

test('QR 값은 끝나기 2초 전에 새로 받고, 이미 지났거나 읽을 수 없으면 바닥 1초 (서버 시계)', () => {
  const now = Date.parse('2027-02-19T09:40:00Z');
  assert.equal(qrRefreshDelay(new Date(now + 30_000).toISOString(), now), 28_000);
  assert.equal(qrRefreshDelay(new Date(now + 2_500).toISOString(), now), QR_REFRESH_MIN_MS);
  assert.equal(qrRefreshDelay(new Date(now - 5_000).toISOString(), now), QR_REFRESH_MIN_MS);
  assert.equal(qrRefreshDelay('not-a-date', now), QR_REFRESH_MIN_MS);
  assert.equal(qrRefreshDelay(null, now), QR_REFRESH_MIN_MS);
  assert.equal(qrRefreshIn(new Date(now + 1_000).toISOString(), now), -1_000);
});

test('서버 시계 차이: 폰 시계가 1분 빨라도 받은 뒤 28초에 새로 받는다', () => {
  const server = Date.parse('2027-02-19T09:40:00Z');
  const phone = server + 60_000;
  const qr = { token: 't', tokenExpiresAt: new Date(server + 30_000).toISOString(), expiresAt: new Date(server + 150_000).toISOString() };
  const view = withSkew(qr, phone);
  assert.equal(view.skew, -60_000);
  // 폰 시계로만 재면 이미 지난 값이라 1초마다 부르게 된다
  assert.equal(qrRefreshDelay(qr.tokenExpiresAt, phone), QR_REFRESH_MIN_MS);
  assert.equal(qrRefreshDelay(qr.tokenExpiresAt, phone + view.skew), 28_000);
  // 연결 끝에 잘린 마지막 값은 어림하지 않고 앞 차이를 쓴다
  const last = { ...qr, tokenExpiresAt: qr.expiresAt };
  assert.equal(qrClockSkew(last, phone), null);
  assert.equal(withSkew(last, phone, -60_000).skew, -60_000);
});

test('QR 받기 다시 시도: 끝난 연결, 상태 바뀜은 다시 시도 안 함, 그 밖은 3번까지 1, 2, 4초', () => {
  assert.equal(qrShouldRetry(0, { code: 'NETWORK_ERROR' }), true);
  assert.equal(qrShouldRetry(3, { code: 'NETWORK_ERROR' }), false);
  assert.equal(qrShouldRetry(0, { code: 'JOIN_EXPIRED' }), false);
  assert.equal(qrShouldRetry(0, { code: 'INVALID_STATE' }), false);
  assert.deepEqual([0, 1, 2, 5].map(qrRetryDelay), [1_000, 2_000, 4_000, 8_000]);
});

test('통신 지연 L: 늦게 받은 만큼 서버 시각을 이르게 봐 새로 받기가 L 만큼 늦어지지만 2초 앞당김 안이라 값이 끝나기 전에 받는다', () => {
  const server = Date.parse('2027-02-19T09:40:00Z');
  const latency = 800;
  const qr = { token: 't', tokenExpiresAt: new Date(server + 30_000).toISOString(), expiresAt: new Date(server + 150_000).toISOString() };
  // 폰 시계는 서버와 같고, 응답은 800ms 뒤에 받음
  const receivedAt = server + latency;
  const view = withSkew(qr, receivedAt);
  assert.equal(view.skew, -latency);
  const delay = qrRefreshDelay(qr.tokenExpiresAt, receivedAt + view.skew);
  // 받은 뒤 28초에 다시 받음 = 실제 서버 시각으로는 값이 끝나기 1.2초 전
  assert.equal(delay, 28_000);
  assert.ok(receivedAt + delay < Date.parse(qr.tokenExpiresAt));
});

test('staleTime 은 받은 시각 기준: 받고 14초 뒤에도 낡지 않고(남은 14초 + 지난 14초 = 28초), 28초가 지나면 낡음', () => {
  const server = Date.parse('2027-02-19T09:40:00Z');
  const qr = withSkew(
    { token: 't', tokenExpiresAt: new Date(server + 30_000).toISOString(), expiresAt: new Date(server + 150_000).toISOString() },
    server,
  );
  // TanStack Query v5 timeUntilStale: max(dataUpdatedAt + staleTime - now, 0) 이 0 이면 낡음
  const stale = (now: number) => Math.max(server + qrStaleTime(qr, server, now) - now, 0) === 0;
  assert.equal(qrStaleTime(qr, server, server), 28_000);
  assert.equal(qrStaleTime(qr, server, server + 14_000), 28_000);
  assert.equal(stale(server + 14_000), false);
  assert.equal(stale(server + 29_000), true);
});

test('요청 뒤 다시 읽기가 실패하면 옛 값을 받은 시각을 주고, 다시 읽으면 null', async () => {
  const client = new QueryClient();
  const queryKey = ['contracts', 'detail', 5001] as const;
  let fails = false;
  const observer = new QueryObserver(client, {
    queryKey,
    queryFn: async () => {
      if (fails) throw new Error('network');
      return 'detail';
    },
    retry: false,
  });
  const unsubscribe = observer.subscribe(() => undefined);
  await settle(client);
  const readAt = observer.getCurrentResult().dataUpdatedAt;
  await new Promise((resolve) => setTimeout(resolve, 5));

  fails = true;
  let settledAt = Date.now();
  await refreshAfterConnectChange(client, [contractsAll]);
  // 받아 둔 값은 남아 있어 화면만 보면 모른다
  assert.equal(observer.getCurrentResult().data, 'detail');
  assert.equal(unreadSince(client, queryKey, settledAt), readAt);

  fails = false;
  settledAt = Date.now();
  await refreshAfterConnectChange(client, [contractsAll]);
  assert.equal(unreadSince(client, queryKey, settledAt), null);
  unsubscribe();
  client.clear();
});

test('waitFor 는 키의 값으로 고른다: 따로 만든 같은 키도 다시 읽을 때까지 기다리고, 뺀 키는 기다리지 않는다', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: STALE_TIME } } });
  let answer: (() => void) | undefined;
  let slow = false;
  const observe = (queryKey: readonly unknown[], read: () => Promise<number>) => new QueryObserver(client, { queryKey, queryFn: read }).subscribe(() => undefined);
  const stops = [
    observe(invite(1), () => (slow ? new Promise<number>((resolve) => (answer = () => resolve(2))) : Promise.resolve(1))),
    observe([...contractsAll, 'list'], () => (slow ? new Promise<number>(() => undefined) : Promise.resolve(1))),
  ];
  await settle(client);
  slow = true;
  let done = false;
  const refresh = refreshAfterConnectChange(client, [['contracts'], ['connect']], undefined, [['connect']]).then(() => (done = true));
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(done, false);
  answer?.();
  await refresh;
  assert.equal(client.getQueryData(invite(1)), 2);
  stops.forEach((stop) => stop());
  client.clear();
});
