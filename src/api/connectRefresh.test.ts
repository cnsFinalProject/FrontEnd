import assert from 'node:assert/strict';
import { test } from 'node:test';

import { QueryClient, QueryObserver } from '@tanstack/react-query';

import { refreshAfterConnectChange } from './connectRefresh.ts';

// connect.ts 의 contractKeys.all, connectKeys.all, connectKeys.invite 와 같은 모양
const contractsAll = ['contracts'] as const;
const connectAll = ['connect'] as const;
const invite = (contractId: number) => ['connect', 'invite', contractId] as const;

/** 화면이 보고 있는 쿼리처럼 observer 를 붙이고, 부른 횟수를 센다 */
async function watch(client: QueryClient, queryKey: readonly unknown[]) {
  let calls = 0;
  const observer = new QueryObserver(client, { queryKey, queryFn: async () => (calls += 1), retry: false });
  const unsubscribe = observer.subscribe(() => undefined);
  await client.getQueryCache().find({ queryKey, exact: true })?.promise;
  return { calls: () => calls, unsubscribe };
}

test('초대를 받거나 거절한 뒤: 그 초대 조회는 다시 부르지 않고, 계약 목록과 다른 초대는 다시 읽는다', async () => {
  const client = new QueryClient();
  const handled = await watch(client, invite(7001));
  const other = await watch(client, invite(7002));
  const contracts = await watch(client, [...contractsAll, 'list']);

  await refreshAfterConnectChange(client, [contractsAll, connectAll], invite(7001));

  assert.equal(handled.calls(), 1);
  assert.equal(client.getQueryState(invite(7001))?.isInvalidated, false);
  assert.equal(other.calls(), 2);
  assert.equal(contracts.calls(), 2);
  [handled, other, contracts].forEach((watched) => watched.unsubscribe());
  client.clear();
});

test('다른 요청이나 실패 뒤(handledInvite 없음): 받은 초대까지 모두 다시 읽는다(INVALID_STATE 는 GET 다시)', async () => {
  const client = new QueryClient();
  const opened = await watch(client, invite(7001));
  const contracts = await watch(client, contractsAll);

  await refreshAfterConnectChange(client, [contractsAll, connectAll]);

  assert.equal(opened.calls(), 2);
  assert.equal(contracts.calls(), 2);
  [opened, contracts].forEach((watched) => watched.unsubscribe());
  client.clear();
});
