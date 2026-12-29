// F2b 화면을 실제 화면과 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts). 규칙만 보는 것은 hooks/*.test.ts.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as ConnectMock from '../../../../api/mock/fixtures/connect.ts';
import type * as DevState from '../../../../store/devState.ts';
import type * as Toast from '../../../../ui/toast.ts';
import { closeScreens, openScreen, query, real } from '../../shared/testing/renderScreen.ts';

const { createJoin, getConnectContract, listConnectContracts, resetConnectMock, simulatePeer } = real<typeof ConnectMock>('api/mock/fixtures/connect');
const { getDevFlags, useDevState } = real<typeof DevState>('store/devState');
const { useToastStore } = real<typeof Toast>('ui/toast');
const { contractKeys, getContract } = real<{ contractKeys: { all: readonly unknown[]; lists: readonly unknown[]; detail: (id: number) => readonly unknown[] }; getContract: (id: number) => Promise<unknown> }>('api/contract');

const FIND = { path: 'features/connect/starter/F2bInviteById/FindFlow', name: 'FindFlow' };
const WAIT = { path: 'features/connect/starter/F2bInviteById/WaitFlow', name: 'WaitFlow' };
const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });

type Screen = Awaited<ReturnType<typeof openScreen>>;
type SheetProps = { title: string; body: string; primary: { onPress: () => void }; secondary: { onPress: () => void }; onClose: () => void };
const sheet = (screen: Screen) => screen.sheet() as SheetProps | undefined;
const field = (screen: Screen) => screen.parts('Field')[0] as { value: string; onChangeText: (text: string) => void };
const sent = () => listConnectContracts(getDevFlags()).filter(({ detail }) => detail.method === 'INVITE' && detail.myAction === 'WAIT_PEER');

async function find(screen: Screen, text: string) {
  await screen.run(() => field(screen).onChangeText(text));
  await screen.run(() => (screen.parts('Pressable').find((part) => part.accessibilityLabel === '찾기') as { onPress: () => void }).onPress());
}

/** 찾아서 a2 까지 */
async function askToSend(client: ReturnType<typeof newClient>, text = 'harin_lee') {
  const screen = await openScreen(FIND, { role: 'LENDER', again: undefined }, client);
  await find(screen, text);
  assert.ok(await screen.until(() => screen.canPress('초대 보내기')));
  await screen.press('초대 보내기');
  assert.equal(sheet(screen)?.title, 'harin_lee 님께 보낼까요?');
  return screen;
}

test.beforeEach(() => {
  resetConnectMock();
  useToastStore.setState({ current: null });
});
test.afterEach(async () => {
  await closeScreens();
  useDevState.getState().reset();
  query.onlineManager.setOnline(true);
});

test('보내기: 칸의 글이 아니라 찾은 아이디로 한 번만 보내고, 뒤로로 돌아오지 않게 replace 로 s2 에 간다', async () => {
  const client = newClient();
  const screen = await askToSend(client, ' @harin_lee ');
  const send = sheet(screen)?.primary.onPress;
  await screen.run(() => {
    send?.();
    send?.();
  });
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.deepEqual(screen.navigations, [{ how: 'replace', to: { pathname: '/connect/invite', params: { contractId: '5001' } } }]);
  assert.deepEqual(sent().map(({ detail }) => detail.peer?.loginId), ['harin_lee']);
});

test('보냈는지 모름: 저절로 다시 보내지 않고 알림창. 「닫기」면 아이디 글은 남기고 찾기부터 다시', async () => {
  const client = newClient();
  const screen = await askToSend(client);
  useDevState.setState({ inviteReplyLost: true });
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await screen.until(() => sheet(screen)?.title === '초대를 보냈는지\n확인하지 못했어요'));
  await screen.run(() => sheet(screen)?.secondary.onPress());
  assert.equal(sheet(screen), undefined);
  assert.equal(field(screen).value, 'harin_lee');
  assert.equal(screen.canPress('초대 보내기'), false);
  await screen.wait(800);
  assert.equal(sent().length, 1);
  assert.deepEqual(screen.navigations, []);
});

test('너무 많이 보냄(429 RATE_LIMITED, 1분 10번): 알림창을 닫고 서버 글로 알린다. 저절로 다시 보내지 않고, 찾은 사람은 남아 다시 누를 수 있다', async () => {
  const mock = real<{ createJoin: unknown }>('api/mock/fixtures/connect');
  const { apiError } = real<{ apiError: (code: string, message: string, status: number) => Error }>('api/client');
  const original = mock.createJoin;
  let sends = 0;
  mock.createJoin = () => {
    sends += 1;
    throw apiError('RATE_LIMITED', '잠시 뒤에 다시 시도해 주세요.', 429);
  };
  try {
    const screen = await askToSend(newClient());
    await screen.run(() => sheet(screen)?.primary.onPress());
    assert.ok(await screen.until(() => useToastStore.getState().current?.message === '잠시 뒤에 다시 시도해 주세요.'));
    await screen.wait(1_500);
    assert.deepEqual([sends, sheet(screen), screen.canPress('초대 보내기'), screen.navigations], [1, undefined, true, []]);
  } finally {
    mock.createJoin = original;
  }
});

for (const failing of ['목록', '요약'] as const) {
  test(`「홈에서 확인하기」: 홈의 ${failing}만 새로 읽지 못해도 알린다`, async () => {
    const client = newClient();
    const screen = await askToSend(client);
    useDevState.setState({ inviteReplyLost: true });
    await screen.run(() => sheet(screen)?.primary.onPress());
    assert.ok(await screen.until(() => sheet(screen)?.title === '초대를 보냈는지\n확인하지 못했어요'));
    // 뒤에 쌓여 있는 홈이 읽는 두 조회(api/repay.ts useHomeData)
    let broken = false;
    const watch = (queryKey: readonly unknown[], name: string) =>
      new query.QueryObserver(client, {
        queryKey,
        queryFn: async () => {
          if (broken && name === failing) throw new Error('읽지 못함');
          return name;
        },
      }).subscribe(() => undefined);
    const stops = [watch([...contractKeys.lists, 'ACTIVE'], '목록'), watch([...contractKeys.all, 'summary', false], '요약')];
    await screen.wait(50);
    broken = true;
    await screen.run(() => sheet(screen)?.primary.onPress());
    assert.ok(await screen.until(() => useToastStore.getState().current?.message === '새로 불러오지 못했어요', 2_000));
    assert.deepEqual(screen.navigations, [{ how: 'dismissTo', to: '/(tabs)/home' }]);
    stops.forEach((stop) => stop());
  });
}

test('a1 은 닫히는 동안에도 본문에 찾던 아이디가 남고, 창은 늘 하나다', async () => {
  const client = newClient();
  const screen = await openScreen(FIND, { role: 'LENDER', again: undefined }, client);
  await find(screen, 'harin_le');
  assert.ok(await screen.until(() => sheet(screen)?.title === '아이디를 못 찾았어요'));
  await screen.run(() => sheet(screen)?.onClose());
  assert.equal(screen.sheets().length, 1);
  const closing = screen.sheets()[0] as SheetProps & { visible: boolean };
  assert.equal(closing.visible, false);
  assert.equal(closing.body, 'harin_le 아이디는 없어요. 철자를 다시 확인해 주세요.');
});

const invite = () => createJoin({ method: 'INVITE', myRole: 'LENDER', inviteeLoginId: 'harin_lee' }, getDevFlags()).contractId;

/** 상세를 한 번 읽어 둔 뒤 다시 읽기에 실패한 채 s2 를 나간 캐시 */
async function leftUnread(contractId: number) {
  const client = newClient();
  const queryKey = contractKeys.detail(contractId);
  const queryFn = () => getContract(contractId);
  await client.fetchQuery({ queryKey, queryFn });
  useDevState.setState({ networkError: true });
  await client.fetchQuery({ queryKey, queryFn, staleTime: 0 }).catch(() => undefined);
  return client;
}

test('s2 못 읽은 채 돌아오면 첫 다시 읽기까지 「보낸 초대 거두기」를 잠근다', async () => {
  const contractId = invite();
  const client = await leftUnread(contractId);
  useDevState.setState({ networkError: false });
  const screen = await openScreen(WAIT, { contractId }, client);
  assert.equal(screen.button('보낸 초대 거두기')?.disabled, true);
  assert.ok(await screen.until(() => screen.canPress('보낸 초대 거두기')));
});

test('s2 돌아와 또 못 읽으면 옛 구역 대신 「불러오지 못했어요」', async () => {
  const contractId = invite();
  const client = await leftUnread(contractId);
  const screen = await openScreen(WAIT, { contractId }, client);
  assert.ok(await screen.until(() => screen.has('불러오지 못했어요'), 2_000));
  assert.equal(screen.button('보낸 초대 거두기'), undefined);
});

test('s2 를 인터넷이 끊긴 채 열면 불러오는 중에 멈추지 않는다', async () => {
  const contractId = invite();
  const client = newClient();
  useDevState.setState({ networkError: true });
  query.onlineManager.setOnline(false);
  const screen = await openScreen(WAIT, { contractId }, client);
  assert.ok(await screen.until(() => screen.has('불러오지 못했어요'), 2_000));
});

test('a3 을 연 채 만료되면 같은 창이 a4 로 바뀐다(두 창이 겹치지 않음)', async () => {
  const contractId = invite();
  const client = newClient();
  const screen = await openScreen(WAIT, { contractId }, client);
  assert.ok(await screen.until(() => screen.canPress('보낸 초대 거두기')));
  await screen.press('보낸 초대 거두기');
  assert.equal(sheet(screen)?.title, '보낸 초대를 거둘까요?');
  useDevState.setState({ inviteExpired: true });
  assert.ok(await screen.until(() => sheet(screen)?.title === '초대 시간이 지났어요'));
  assert.equal(screen.sheets().length, 1);
});

test('거두기: 성공하면 홈과 토스트, 그사이 상대가 받았으면 오류 없이 확인창만 닫힌다', async () => {
  const contractId = invite();
  const client = newClient();
  const screen = await openScreen(WAIT, { contractId }, client);
  assert.ok(await screen.until(() => screen.canPress('보낸 초대 거두기')));
  await screen.press('보낸 초대 거두기');
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.deepEqual(screen.navigations, [{ how: 'dismissTo', to: '/(tabs)/home' }]);
  assert.equal(useToastStore.getState().current?.message, '보낸 초대를 거뒀어요');
  assert.equal(getConnectContract(contractId, getDevFlags())?.endReason, 'INVITE_WITHDRAWN');
  await screen.close();

  useToastStore.setState({ current: null });
  const taken = invite();
  const other = await openScreen(WAIT, { contractId: taken }, client);
  assert.ok(await other.until(() => other.canPress('보낸 초대 거두기')));
  await other.press('보낸 초대 거두기');
  simulatePeer(taken, getDevFlags());
  await other.run(() => sheet(other)?.primary.onPress());
  assert.ok(await other.until(() => other.parts('NoticeBar').length === 1));
  assert.equal(sheet(other), undefined);
  assert.equal(useToastStore.getState().current, null);
  assert.deepEqual(other.navigations, []);
});

test('거두기도 다시 읽기도 실패하면 새로 읽을 때까지 거두기를 감추고, 읽으면 다시 연다(캐시 없이 연 화면)', async () => {
  const contractId = invite();
  const screen = await openScreen(WAIT, { contractId }, newClient());
  assert.ok(await screen.until(() => screen.canPress('보낸 초대 거두기')));
  await screen.press('보낸 초대 거두기');
  useDevState.setState({ networkError: true });
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await screen.until(() => screen.has('불러오지 못했어요')));
  assert.equal(screen.button('보낸 초대 거두기'), undefined);
  assert.equal(sheet(screen), undefined);
  // 또 실패해도 그대로 잠겨 있다
  await screen.press('다시 불러오기');
  await screen.wait(400);
  assert.equal(screen.button('보낸 초대 거두기'), undefined);
  useDevState.setState({ networkError: false });
  await screen.press('다시 불러오기');
  assert.ok(await screen.until(() => screen.canPress('보낸 초대 거두기')));
  assert.deepEqual(screen.navigations, []);
});

/** s2 를 보다 나간 캐시. 다시 들어오면 바로 새로 읽는다(staleTime 0) */
async function leftWaiting(contractId: number) {
  const client = new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 0 } } });
  await client.fetchQuery({ queryKey: contractKeys.detail(contractId), queryFn: () => getContract(contractId) });
  return client;
}

for (const [flag, reason, title] of [
  ['inviteExpired', 'INVITE_EXPIRED', '초대 시간이 지났어요'],
  ['inviteDeclined', 'INVITE_DECLINED', undefined],
] as const) {
  test(`기다림 캐시를 남기고 나간 사이 끝났으면(${reason}) 알림창이 아니라 F2e 로 간다`, async () => {
    const contractId = invite();
    const client = await leftWaiting(contractId);
    useDevState.setState({ [flag]: true });
    const screen = await openScreen(WAIT, { contractId }, client);
    assert.ok(await screen.until(() => screen.navigations.length > 0 || sheet(screen) !== undefined));
    assert.equal(sheet(screen), undefined);
    const [move] = screen.navigations as { how: string; to: { pathname: string; params: { reason: string } } }[];
    assert.equal(move.how, 'replace');
    assert.equal(move.to.pathname, '/connect/failed');
    assert.equal(move.to.params.reason, reason);
  });

  test(`돌아와 기다림을 새로 읽은 뒤 끝나면(${reason}) 그 자리 알림창`, async () => {
    const contractId = invite();
    const client = await leftWaiting(contractId);
    const entered = client.getQueryState(contractKeys.detail(contractId))?.dataUpdatedAt;
    const screen = await openScreen(WAIT, { contractId }, client);
    assert.ok(await screen.until(() => client.getQueryState(contractKeys.detail(contractId))?.dataUpdatedAt !== entered));
    useDevState.setState({ [flag]: true });
    assert.ok(await screen.until(() => sheet(screen) !== undefined));
    if (title) assert.equal(sheet(screen)?.title, title);
    assert.deepEqual(screen.navigations, []);
  });
}

test('기다림 캐시로 돌아온 직후에도 거두기를 누르면 확인창이 뜨고 거둘 수 있다', async () => {
  const contractId = invite();
  const client = await leftWaiting(contractId);
  const queryKey = contractKeys.detail(contractId);
  const entered = client.getQueryState(queryKey)?.dataUpdatedAt;
  const screen = await openScreen(WAIT, { contractId }, client);
  assert.equal(screen.canPress('보낸 초대 거두기'), true);
  await screen.press('보낸 초대 거두기');
  assert.equal(client.getQueryState(queryKey)?.dataUpdatedAt, entered, '아직 새로 읽기 전');
  assert.equal(sheet(screen)?.title, '보낸 초대를 거둘까요?');
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.deepEqual(screen.navigations, [{ how: 'dismissTo', to: '/(tabs)/home' }]);
  assert.equal(getConnectContract(contractId, getDevFlags())?.endReason, 'INVITE_WITHDRAWN');
});

test('돌아온 직후 연 거두기 확인창은 새로 읽은 상세가 끝남이면 닫히고 F2e 로 간다', async () => {
  const contractId = invite();
  const client = await leftWaiting(contractId);
  useDevState.setState({ inviteExpired: true });
  const screen = await openScreen(WAIT, { contractId }, client);
  await screen.press('보낸 초대 거두기');
  assert.equal(sheet(screen)?.title, '보낸 초대를 거둘까요?');
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.equal(sheet(screen), undefined);
  assert.equal((screen.navigations[0] as { to: { pathname: string } }).to.pathname, '/connect/failed');
});

test('거두기 확인창을 연 채 못 읽어 안내로 바뀌었다가 다시 읽히면, 누르지 않은 확인창이 저절로 뜨지 않는다', async () => {
  const contractId = invite();
  const client = await leftWaiting(contractId);
  useDevState.setState({ networkError: true });
  const screen = await openScreen(WAIT, { contractId }, client);
  await screen.press('보낸 초대 거두기');
  assert.equal(sheet(screen)?.title, '보낸 초대를 거둘까요?');
  assert.ok(await screen.until(() => screen.has('불러오지 못했어요'), 2_000));
  assert.equal(sheet(screen), undefined);
  useDevState.setState({ networkError: false });
  await screen.press('다시 불러오기');
  assert.ok(await screen.until(() => screen.canPress('보낸 초대 거두기'), 3_000));
  assert.equal(sheet(screen), undefined);
  await screen.press('보낸 초대 거두기');
  assert.equal(sheet(screen)?.title, '보낸 초대를 거둘까요?');
});
