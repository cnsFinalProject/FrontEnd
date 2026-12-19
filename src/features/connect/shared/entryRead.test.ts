import assert from 'node:assert/strict';
import { test } from 'node:test';

import { QueryClient, QueryObserver } from '@tanstack/react-query';

import { refreshAfterConnectChange } from '../../../api/connectRefresh.ts';
import { entryGate, entryNeedsRead } from './entryRead.ts';

/** 연결 화면처럼 상세 쿼리를 본다. 들어온 순간의 상태를 붙잡고, 다시 읽기(3초)는 refetch 로 흉내 낸다 */
function connectScreen() {
  const client = new QueryClient();
  const queryKey = ['contracts', 'detail', 5001] as const;
  const server = { get: async () => 'old' };
  const enter = () => {
    const state = client.getQueryState(queryKey);
    const entry = { needsRead: entryNeedsRead(state), updatedAt: state?.dataUpdatedAt ?? 0, errorAt: state?.errorUpdatedAt ?? 0 };
    const observer = new QueryObserver(client, { queryKey, queryFn: () => server.get(), retry: false, staleTime: 30_000, networkMode: 'always' });
    const leave = observer.subscribe(() => undefined);
    return { gate: () => entryGate(entry, observer.getCurrentResult()), refetch: () => observer.refetch(), leave };
  };
  const settle = async () => {
    await client.getQueryCache().find({ queryKey })?.promise?.catch(() => undefined);
    // 받은 시각(밀리초)이 앞 읽기와 겹치지 않게
    await new Promise((resolve) => setTimeout(resolve, 3));
  };
  return { client, server, enter, settle };
}

const failing = async (): Promise<string> => {
  throw new Error('network');
};

/** 요청(맞아요, 거두기) 뒤 다시 읽기가 실패한 채 화면을 나간다 */
async function leftUnread() {
  const screen = connectScreen();
  const first = screen.enter();
  await screen.settle();
  assert.equal(first.gate(), 'open');
  screen.server.get = failing;
  await refreshAfterConnectChange(screen.client, [['contracts']]);
  await screen.settle();
  first.leave();
  return screen;
}

test('못 읽은 채 나갔다 들어오면 첫 다시 읽기가 끝날 때까지 잠그고, 새 상세를 받으면 푼다', async () => {
  const screen = await leftUnread();
  screen.server.get = async () => 'new';
  const again = screen.enter();
  assert.equal(again.gate(), 'held');
  await screen.settle();
  assert.equal(again.gate(), 'open');
  // 한 번 읽은 뒤 잠깐 실패한 것은 막지 않는다
  screen.server.get = failing;
  await again.refetch();
  assert.equal(again.gate(), 'open');
  again.leave();
  screen.client.clear();
});

test('다시 들어와 읽기가 또 실패하면 failed, 그 뒤 3초마다 다시 읽는 동안에도 옛 버튼을 열지 않는다', async () => {
  const screen = await leftUnread();
  const again = screen.enter();
  assert.equal(again.gate(), 'held');
  await screen.settle();
  assert.equal(again.gate(), 'failed');
  const gateRead = Promise.withResolvers<string>();
  screen.server.get = () => gateRead.promise;
  const reading = again.refetch();
  assert.equal(again.gate(), 'failed');
  gateRead.resolve('new');
  await reading;
  assert.equal(again.gate(), 'open');
  again.leave();
  screen.client.clear();
});

test('요청을 보내는 중에 나가 무효화만 된 성공 캐시(idle)로 들어와도 잠그고, 읽으면 풀고 실패하면 failed', async () => {
  for (const [get, after] of [
    [async () => 'new', 'open'],
    [failing, 'failed'],
  ] as const) {
    const screen = connectScreen();
    const first = screen.enter();
    await screen.settle();
    first.leave();
    await refreshAfterConnectChange(screen.client, [['contracts']]);
    const state = screen.client.getQueryState(['contracts', 'detail', 5001]);
    assert.deepEqual([state?.status, state?.isInvalidated, state?.fetchStatus], ['success', true, 'idle']);
    screen.server.get = get;
    const again = screen.enter();
    assert.equal(again.gate(), 'held');
    await screen.settle();
    assert.equal(again.gate(), after);
    again.leave();
    screen.client.clear();
  }
});

test('캐시 없이 들어왔거나 방금 읽은 상세면 잠그지 않는다', async () => {
  const screen = connectScreen();
  const first = screen.enter();
  assert.equal(first.gate(), 'open');
  await screen.settle();
  first.leave();
  const again = screen.enter();
  assert.equal(again.gate(), 'open');
  again.leave();
  screen.client.clear();
});
