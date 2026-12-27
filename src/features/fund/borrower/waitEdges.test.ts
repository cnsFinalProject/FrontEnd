// F4i, F4j 의 드문 순서: 답을 잃은 취소, 가려짐, 밀어서 뒤로, 로그인 끝, 볼 수 없음. 가짜 시계로 돌린다. 주인 진성민(4.4.7, 4.4.8)

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { closeScreens, real, setFocused, setSegments } from '../../connect/shared/testing/renderScreen.ts';
import { bubble, contractKeys, fundMock, ids, moved, newClient, open, openScreen, pass, peer, primary, refetch, resetEachTest, rows, type Screen, secondary, session, sheetTitle, swapped, toasts, useDevState } from '../lender/F4fSendMoney/testing/fundScreen.ts';

resetEachTest();

const TOO_LATE = '취소는 안 됐어요';
const arrived = (screen: Screen) => screen.has('내 주계좌에 들어왔어요');
const tapPrimary = (screen: Screen) => screen.run(() => primary(screen).onPress());
const openPaper = (screen: Screen) => screen.run(() => (screen.parts('Row').find((row) => row.title === '차용증') as { onPress: () => void }).onPress());
const swipe = (screen: Screen) => screen.parts('StackScreen').map((part) => (part.options as { gestureEnabled?: boolean }).gestureEnabled);
const lost = { code: 'TIMEOUT', status: 0, message: '' };
const broken = { code: 'INTERNAL_ERROR', status: 500, message: '' };
/** 도착까지 두고 a6 이 늦게라도 뜨는지 본다 */
async function arrive(screen: Screen) {
  assert.ok(await screen.until(() => arrived(screen), 9_000));
  await screen.wait(500);
}

// ─── a6 은 취소하려던 사람에게만 ───

test('거절을 눌렀는데 상대가 먼저 거두고 보냈으면 도착해도 a6 을 띄우지 않는다', async () => {
  const { screen } = await open(ids.waitReceived);
  peer(ids.waitReceived, 'withdraw');
  peer(ids.waitReceived, 'send');
  await tapPrimary(screen);
  await arrive(screen);
  assert.equal(sheetTitle(screen), undefined);
  assert.ok(toasts().includes('취소 요청에 답하지 못했어요'));
});

for (const [name, id, title] of [['withdrawCancel', ids.waitAsked, '거두지 못했어요'], ['rejectCancel', ids.waitReceived, '답하지 못했어요']] as const) {
  test(`${name} 이 닿았는데 답을 잃고 상대가 곧 보냈으면 못 했다고도, a6 도 말하지 않는다`, async () => {
    const { screen } = await open(id);
    const act = fundMock[name];
    const fake = (contractId: number, requestId: number, flags: Parameters<typeof act>[2]) => {
      act(contractId, requestId, flags);
      peer(id, 'send');
      throw lost;
    };
    await swapped(name, fake, async () => {
      if (name === 'withdrawCancel') await screen.press('취소 요청 거두기');
      await tapPrimary(screen);
      await arrive(screen);
    });
    assert.equal(sheetTitle(screen), undefined);
    assert.ok(!toasts().includes(title));
  });
}

test('거절된 것을 못 본 채 도착하면 a6. 거두려다 막혔으면 못 거뒀다고만 하고 a6 은 없다', async () => {
  for (const withdraws of [false, true]) {
    const { screen, client } = await open(ids.waitAsked);
    if (withdraws) await screen.press('취소 요청 거두기');
    peer(ids.waitAsked, 'reject');
    peer(ids.waitAsked, 'send');
    if (withdraws) await tapPrimary(screen);
    else await refetch(screen, client, ids.waitAsked);
    await arrive(screen);
    assert.equal(sheetTitle(screen), withdraws ? undefined : TOO_LATE);
    assert.equal(toasts().includes('거두지 못했어요'), withdraws);
    await closeScreens();
    fundMock.resetFundMock();
    real<{ resetNegotiateMock: () => void }>('api/mock/fixtures/negotiate').resetNegotiateMock();
  }
});

test('a6 도 가려진 동안에는 띄우지 않고 돌아오면 띄운다', async () => {
  const { screen, client } = await open(ids.waiting);
  await screen.press('취소 요청하기');
  peer(ids.waiting, 'send');
  await tapPrimary(screen);
  await screen.wait(400);
  await screen.run(() => setFocused(false));
  peer(ids.waiting, 'arrive');
  await refetch(screen, client, ids.waiting);
  assert.ok(await screen.until(() => arrived(screen), 1_000));
  assert.equal(sheetTitle(screen), undefined);
  await screen.run(() => setFocused(true));
  assert.ok(await screen.until(() => sheetTitle(screen) === TOO_LATE, 1_000));
});

test('동의가 송금에 막히면 도착한 뒤 a6 을 띄운다', async () => {
  const { screen } = await open(ids.waitReceived);
  await screen.run(() => secondary(screen).onPress());
  peer(ids.waitReceived, 'withdraw');
  peer(ids.waitReceived, 'send');
  await tapPrimary(screen);
  await arrive(screen);
  assert.equal(sheetTitle(screen), TOO_LATE);
  assert.ok(toasts().includes('취소 요청에 답하지 못했어요'));
});

test('거두려다 거절된 뒤 다시 요청했으면, 그 거절을 못 본 채 도착할 때 a6 을 띄운다', async () => {
  const { screen, client } = await open(ids.waitAsked);
  await screen.press('취소 요청 거두기');
  peer(ids.waitAsked, 'reject');
  await tapPrimary(screen);
  assert.ok(await screen.until(() => sheetTitle(screen) === '도윤님이 취소를 거절했어요'));
  await tapPrimary(screen);
  await screen.press('취소 요청하기');
  await tapPrimary(screen);
  assert.ok(await screen.until(() => bubble(screen).includes('기다리고 있어요')));
  peer(ids.waitAsked, 'reject');
  peer(ids.waitAsked, 'send');
  await refetch(screen, client, ids.waitAsked);
  await arrive(screen);
  assert.equal(sheetTitle(screen), TOO_LATE);
});

// ─── a5 는 거둔 사람에게 뜨지 않는다 ───

test('거두기가 5xx 로 끝나고 늦게 처리되면, 한참 뒤 돌아와 다시 거두다 4xx 로 막혀도 거절됐다고 하지 않는다', async () => {
  const { screen, client } = await open(ids.waitAsked);
  await swapped('withdrawCancel', () => { throw broken; }, async () => {
    await screen.press('취소 요청 거두기');
    await tapPrimary(screen);
    assert.ok(await screen.until(() => toasts().includes('거두지 못했어요'), 2_000));
  });
  await screen.close();
  await pass(4_000);
  const again = await open(ids.waitAsked, client);
  await again.screen.press('취소 요청 거두기');
  fundMock.withdrawCancel(ids.waitAsked, 1, useDevState.getState());
  await tapPrimary(again.screen);
  assert.ok(await again.screen.until(() => bubble(again.screen).includes('보낼 차례예요'), 1_000));
  await again.screen.wait(500);
  assert.equal(sheetTitle(again.screen), undefined);
});

test('거두는 중에 나갔다 와도, 거둔 뒤 도착해도 아무 알림이 없다', async () => {
  const { screen, client } = await open(ids.waitAsked);
  await screen.press('취소 요청 거두기');
  await tapPrimary(screen);
  await screen.close();
  const again = await open(ids.waitAsked, client);
  assert.ok(await again.screen.until(() => bubble(again.screen).includes('보낼 차례예요'), 6_000));
  await again.screen.wait(500);
  assert.equal(sheetTitle(again.screen), undefined);
  peer(ids.waitAsked, 'send');
  await refetch(again.screen, client, ids.waitAsked);
  await arrive(again.screen);
  assert.equal(sheetTitle(again.screen), undefined);
  assert.ok(!toasts().includes('못했어요'));
});

// ─── 끝난 뒤 ───

test('도착하거나 취소되면 홈 목록을 다시 읽게 한다', async () => {
  for (const action of ['arrive', 'expire'] as const) {
    const id = action === 'arrive' ? ids.waitSending : ids.waiting;
    const { screen, client } = await open(id);
    const key = [...contractKeys.lists, 'test'];
    client.setQueryData(key, []);
    peer(id, action);
    await refetch(screen, client, id);
    assert.equal(client.getQueryState(key)?.isInvalidated, false);
    assert.ok(await screen.until(() => client.getQueryState(key)?.isInvalidated === true, 1_000));
    await closeScreens();
  }
});

test('차용증(s3)에서는 iOS 밀어서 뒤로를 끄고, 닫거나 단계가 바뀌면 다시 켠다', async () => {
  const { screen, client } = await open(ids.waiting);
  await openPaper(screen);
  assert.deepEqual(swipe(screen), [false]);
  await screen.back();
  assert.deepEqual(swipe(screen), [true]);
  await openPaper(screen);
  peer(ids.waiting, 'ask');
  await refetch(screen, client, ids.waiting);
  assert.ok(await screen.until(() => bubble(screen) === '취소 요청에 답해 주세요', 1_000));
  assert.deepEqual(swipe(screen), [true]);
  peer(ids.waiting, 'withdraw');
  await refetch(screen, client, ids.waiting);
  assert.ok(await screen.until(() => rows(screen).includes('차용증'), 1_000));
  await openPaper(screen);
  peer(ids.waiting, 'send');
  peer(ids.waiting, 'arrive');
  await refetch(screen, client, ids.waiting);
  assert.ok(await screen.until(() => arrived(screen), 1_000));
  assert.deepEqual(swipe(screen), [true]);
});

// ─── 로그인 끝, 볼 수 없음 ───

/** 로그인 저장은 계정 상태를 같이 받는 모양(4.1.3)으로 바뀔 예정이라 둘 다 되게 부른다 */
async function logIn() {
  const later = new Date(Date.now() + 3_600_000).toISOString();
  const save = session.saveTokens as (...args: unknown[]) => Promise<void>;
  await save({ accessToken: 'a', accessTokenExpiresAt: later, refreshToken: 'r', refreshTokenExpiresAt: later }, 'ACTIVE');
}
/** 앱처럼 로그인 끝 공통 처리를 먼저 그려 두고 연다 */
async function openWatched(id: number) {
  session.configureSessionStorage(session.createMemoryStorage());
  setSegments('contract', '[id]', 'fund');
  await logIn();
  const client = newClient();
  await openScreen({ path: 'features/auth/parts/SessionEndWatcher', name: 'SessionEndWatcher' }, {}, client);
  return open(id, client);
}

test('기다리는 중 다른 기기에서 로그인하면 로그인으로 한 번만 가고 알림창이 없다', async () => {
  const { screen } = await openWatched(ids.waitAsked);
  useDevState.setState({ sessionReplaced: true });
  assert.ok(await screen.until(() => screen.navigations.length > 0, 8_000));
  await screen.wait(1_000);
  assert.deepEqual(screen.navigations, [{ how: 'dismissAll' }, { how: 'replace', to: { pathname: '/(auth)/login', params: { reason: 'replaced' } } }]);
  assert.equal(sheetTitle(screen), undefined);
  assert.equal(await session.hasSession(), false);
});

test('거두기를 누른 때와 F4j 에서 로그인이 끝나면 로그인으로. 도착한 뒤 다시 들어오면 약속 상세', async () => {
  for (const at of ['withdraw', 'arrived']) {
    const id = at === 'withdraw' ? ids.waitAsked : ids.waitSending;
    const { screen, client } = await openWatched(id);
    if (at === 'withdraw') {
      await screen.press('취소 요청 거두기');
    } else {
      peer(id, 'arrive');
      await refetch(screen, client, id);
      await arrive(screen);
    }
    useDevState.setState({ sessionEnded: true });
    if (at === 'withdraw') await tapPrimary(screen);
    else await screen.run(() => client.invalidateQueries({ queryKey: contractKeys.all }));
    assert.ok(await screen.until(() => screen.navigations.length > 0, 8_000));
    await screen.wait(1_000);
    assert.deepEqual(screen.navigations, [{ how: 'dismissAll' }, { how: 'replace', to: '/(auth)/login' }]);
    assert.equal(sheetTitle(screen), undefined);
    useDevState.setState({ sessionEnded: false });
    await closeScreens();
  }
  await logIn();
  const again = await open(ids.waitSending);
  assert.deepEqual(moved(again.screen), ['/contract/[id]']);
});

test('보는 중 볼 수 없는 약속(403)이 되면 알림창 없이 「약속을 찾을 수 없어요」', async () => {
  const { screen } = await open(ids.waitAsked);
  const api = real<Record<string, unknown>>('api/mock/fixtures/negotiate');
  const load = api.getNegotiateContract;
  api.getNegotiateContract = () => { throw { code: 'NOT_PARTY', status: 403, message: '' }; };
  try {
    assert.ok(await screen.until(() => screen.has('약속을 찾을 수 없어요'), 8_000));
    assert.equal(sheetTitle(screen), undefined);
  } finally {
    api.getNegotiateContract = load;
  }
});
