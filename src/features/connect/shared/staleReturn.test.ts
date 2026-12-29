// 못 읽은 채 나갔다 돌아온 연결 화면(F2a, F2d)과 오프라인 뒤로를 실제 화면과 목업으로 돌려 본다(testing/renderScreen.ts).
// 규칙만 보는 것은 entryRead.test.ts.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as ConnectMock from '../../../api/mock/fixtures/connect.ts';
import type * as DevState from '../../../store/devState.ts';
import type * as Toast from '../../../ui/toast.ts';
import { closeScreens, openScreen, query, real } from './testing/renderScreen.ts';

const { confirmPeer, createJoin, resetConnectMock, scanQr, simulatePeer } = real<typeof ConnectMock>('api/mock/fixtures/connect');
const { getDevFlags, useDevState } = real<typeof DevState>('store/devState');
const { useToastStore } = real<typeof Toast>('ui/toast');
const { contractKeys, getContract } = real<{ contractKeys: { detail: (id: number) => readonly unknown[] }; getContract: (id: number) => Promise<unknown> }>('api/contract');

const F2A = { path: 'features/connect/starter/F2aShowQr/F2aShowQr', name: 'F2aShowQr' };
const F2D = { path: 'features/connect/joiner/F2dScanQr/F2dScanQr', name: 'F2dScanQr' };

const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });
const setNetworkError = (networkError: boolean) => useDevState.setState({ networkError });

/** 상세를 한 번 읽어 둔 뒤 다시 읽기에 실패한 채 화면을 나간 캐시 */
async function leftUnread(contractId: number): Promise<ReturnType<typeof newClient>> {
  const client = newClient();
  const queryKey = contractKeys.detail(contractId);
  const queryFn = () => getContract(contractId);
  await client.fetchQuery({ queryKey, queryFn });
  setNetworkError(true);
  await client.fetchQuery({ queryKey, queryFn, staleTime: 0 }).catch(() => undefined);
  assert.equal(client.getQueryState(queryKey)?.status, 'error');
  return client;
}

/** 띄운 QR 을 상대가 찍고 맞아요까지 한 계약(F2a s4) */
function askedToConfirm(): number {
  resetConnectMock();
  const { contractId } = createJoin({ method: 'QR', myRole: 'LENDER' }, getDevFlags());
  simulatePeer(contractId, getDevFlags());
  simulatePeer(contractId, getDevFlags());
  return contractId;
}

/** 내가 찍은 계약(F2d s2) */
function scanned(): number {
  resetConnectMock();
  return scanQr('test-qr', getDevFlags()).contractId;
}

test.afterEach(async () => {
  await closeScreens();
  setNetworkError(false);
  query.onlineManager.setOnline(true);
});

for (const [name, file, make] of [
  ['F2a s4', F2A, askedToConfirm],
  ['F2d s2', F2D, scanned],
] as const) {
  test(`${name}: 못 읽은 채 돌아오면 첫 다시 읽기까지 「맞아요」, 「아니에요」를 잠그고, 읽으면 연다`, async () => {
    const contractId = make();
    const client = await leftUnread(contractId);
    setNetworkError(false);
    const screen = await openScreen(file, { contractId }, client);
    assert.ok(screen.button('맞아요'));
    assert.equal(screen.canPress('맞아요'), false);
    assert.equal(screen.canPress('아니에요'), false);
    assert.ok(await screen.until(() => screen.canPress('맞아요') && screen.canPress('아니에요')));
  });

  test(`${name}: 돌아와 또 못 읽으면 옛 버튼 대신 「불러오지 못했어요」, 연결되면 저절로 돌아온다`, async () => {
    const contractId = make();
    const client = await leftUnread(contractId);
    const screen = await openScreen(file, { contractId }, client);
    assert.ok(await screen.until(() => screen.has('불러오지 못했어요')));
    assert.equal(screen.button('맞아요'), undefined);
    // 확인창을 띄울 수 없는 판이라 앱 뒤로를 막지 않는다
    assert.equal(screen.holdsBack(), false);
    setNetworkError(false);
    assert.ok(await screen.until(() => screen.canPress('맞아요')));
  });

  test(`${name}: 인터넷이 끊긴 채 열면 불러오는 중에 멈추지 않고 「불러오지 못했어요」`, async () => {
    const contractId = make();
    const client = newClient();
    setNetworkError(true);
    query.onlineManager.setOnline(false);
    const screen = await openScreen(file, { contractId }, client);
    assert.ok(await screen.until(() => screen.has('불러오지 못했어요'), 2_000));
  });
}

for (const [name, file, make] of [
  ['F2a s4', F2A, askedToConfirm],
  ['F2d s2', F2D, scanned],
] as const) {
  test(`${name}: 「맞아요」를 보내는 중에 나갔다 응답 뒤에 돌아와도(무효화됐지만 읽는 중이 아님) 첫 다시 읽기까지 옛 버튼을 잠근다`, async () => {
    const contractId = make();
    const client = newClient();
    const queryKey = contractKeys.detail(contractId);
    const first = await openScreen(file, { contractId }, client);
    assert.ok(await first.until(() => first.canPress('맞아요')));
    await first.press('맞아요');
    await first.close();
    await first.wait(400);
    const left = client.getQueryState(queryKey);
    assert.deepEqual([left?.status, left?.isInvalidated, left?.fetchStatus], ['success', true, 'idle']);

    const again = await openScreen(file, { contractId }, client);
    // 첫 그림부터 옛 구역이 잠겨 있고, 새 상세를 읽으면 다음 구역으로 간다
    assert.ok(again.button('맞아요'));
    assert.equal(again.canPress('맞아요'), false);
    assert.equal(again.canPress('아니에요'), false);
    assert.ok(await again.until(() => client.getQueryState(queryKey)?.dataUpdatedAt !== left?.dataUpdatedAt));
    assert.equal(client.getQueryState(queryKey)?.isInvalidated, false);
  });
}

test('F2d s2: 「내 주계좌」는 내 정보로만 그리고, 못 읽었으면 줄을 숨긴 채 「맞아요」는 열어 둔다', async () => {
  const users = real<Record<string, unknown>>('api/mock/fixtures/user');
  const load = users.mockMe;
  for (const broken of [false, true]) {
    const contractId = scanned();
    if (broken) users.mockMe = () => { throw { code: 'INTERNAL_ERROR', status: 500, message: '' }; };
    try {
      const screen = await openScreen(F2D, { contractId }, newClient());
      assert.ok(await screen.until(() => screen.canPress('맞아요')));
      await screen.wait(600);
      assert.equal(screen.has('내 주계좌'), !broken);
      // 상대와 맞춰 보는 값은 「…」로 자르지 않는다
      const values = screen.parts('Text').filter((part) => typeof part.children === 'string' && (part.children === '박도윤' || part.children.includes('***')));
      assert.equal(values.length, broken ? 2 : 3);
      assert.ok(values.every((part) => part.numberOfLines === undefined));
      assert.equal(screen.canPress('맞아요'), true);
      await screen.close();
    } finally {
      users.mockMe = load;
    }
  }
});

test('F2d s2, s3: 첫 다시 읽기를 기다리는 동안 뒤로를 누르면 조용히 무시하지 않고 알리고, 읽은 뒤에는 끊기 확인창을 연다', async () => {
  for (const confirmed of [false, true]) {
    const contractId = scanned();
    if (confirmed) confirmPeer(contractId, getDevFlags());
    const client = await leftUnread(contractId);
    setNetworkError(false);
    useToastStore.setState({ current: null });
    const screen = await openScreen(F2D, { contractId }, client);
    const disconnect = () => screen.sheet()?.title === '연결을 끊을까요?';
    assert.equal(screen.holdsBack(), true);
    await screen.back();
    assert.equal(useToastStore.getState().current?.message, '불러오는 중이에요');
    assert.equal(disconnect(), false);
    assert.deepEqual(screen.navigations, []);
    assert.ok(await screen.until(() => screen.canPress(confirmed ? '연결 끊기' : '맞아요')));
    await screen.back();
    assert.equal(disconnect(), true);
    await screen.close();
  }
});

test('F2a s3, F2d s3: 못 읽은 채 돌아오면 「연결 끊기」도 잠근다', async () => {
  resetConnectMock();
  const shown = createJoin({ method: 'QR', myRole: 'LENDER' }, getDevFlags()).contractId;
  simulatePeer(shown, getDevFlags());
  const mine = scanQr('test-qr', getDevFlags()).contractId;
  confirmPeer(mine, getDevFlags());
  for (const [file, contractId] of [
    [F2A, shown],
    [F2D, mine],
  ] as const) {
    const client = await leftUnread(contractId);
    setNetworkError(false);
    const screen = await openScreen(file, { contractId }, client);
    assert.equal(screen.button('연결 끊기')?.disabled, true);
    assert.ok(await screen.until(() => screen.canPress('연결 끊기')));
    await screen.close();
  }
});

test('F2a s2: 인터넷이 끊겨 QR 을 닫지 못해도 앱 뒤로로 나간다(갇히지 않음)', async () => {
  resetConnectMock();
  const { contractId } = createJoin({ method: 'QR', myRole: 'LENDER' }, getDevFlags());
  const client = newClient();
  const screen = await openScreen(F2A, { contractId }, client);
  assert.ok(await screen.until(() => screen.holdsBack()));
  setNetworkError(true);
  query.onlineManager.setOnline(false);
  await screen.back();
  assert.ok(await screen.until(() => screen.navigations.length > 0, 2_000));
  assert.deepEqual(screen.navigations, [{ how: 'dismissTo', to: '/connect' }]);
});
