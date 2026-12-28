// F4f 를 보는 중에 로그인이 끝날 때(공통 처리 lib/sessionEnd 와 함께). 실제 화면과 목업으로 돌린다. 주인 진성민(4.4.5)

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { closeScreens, real, setFocused, setSegments } from '../../../connect/shared/testing/renderScreen.ts';
import { ids, mockDisburseCount, newClient, open, openFundAttempt, openScreen, pass, resetEachTest, SEND, sendMoney, session, sheetTitle, swapped, toasts, useDevState, useToastStore } from './testing/fundScreen.ts';

resetEachTest();

const { getMe } = real<{ getMe: () => Promise<unknown> }>('api/user');

const LOGIN = { how: 'replace', to: '/(auth)/login' };
const REPLACED = { how: 'replace', to: { pathname: '/(auth)/login', params: { reason: 'replaced' } } };
const UNRESOLVED = '송금 결과를 아직 확인하지 못했어요';

async function logIn() {
  const later = new Date(Date.now() + 3_600_000).toISOString();
  await session.saveTokens({ accessToken: 'a', accessTokenExpiresAt: later, refreshToken: 'r', refreshTokenExpiresAt: later }, 'ACTIVE');
}

/** 앱처럼 공통 처리를 먼저 그려 두고 연다 */
async function openWatched(id: number) {
  session.configureSessionStorage(session.createMemoryStorage());
  setSegments('contract', '[id]', 'fund');
  await logIn();
  const client = newClient();
  await openScreen({ path: 'features/auth/parts/SessionEndWatcher', name: 'SessionEndWatcher' }, {}, client);
  return open(id, client);
}

test('송금 결과를 모르는 채 로그인이 끝나면 알리고 로그인으로 한 번만 간다. 다시 들어오면 새로 보내지 않고 이어서 확인한다', async () => {
  const { screen, client } = await openWatched(ids.requestLost);
  await sendMoney(screen);
  assert.ok(await screen.until(() => sheetTitle(screen) === '확인하고 있어요', 9_000));
  useDevState.setState({ sessionReplaced: true });
  assert.ok(await screen.until(() => screen.navigations.length > 0, 8_000));
  await screen.wait(50);
  assert.deepEqual(screen.navigations, [{ how: 'dismissAll' }, REPLACED]);
  assert.ok(toasts().includes(UNRESOLVED));
  assert.equal(await session.hasSession(), false);
  assert.equal(client.getQueryCache().findAll({ predicate: (item) => item.state.data !== undefined }).length, 0, '불러온 값이 남지 않는다');
  await screen.close();
  await logIn();
  const again = await open(ids.requestLost);
  assert.equal(again.screen.button(SEND), undefined);
  assert.equal(mockDisburseCount(), 2);
});

test('다른 요청이 먼저 401 을 받아 로그인이 끝나도 결과를 모른다고 알린다. 직접 로그아웃하면 알리지 않는다', async () => {
  for (const ended of [true, false]) {
    useToastStore.setState(useToastStore.getInitialState());
    const { screen } = await openWatched(ids.sending);
    await screen.wait(1_000);
    if (ended) {
      useDevState.setState({ sessionEnded: true });
      const refused = assert.rejects(getMe(), { code: 'UNAUTHENTICATED' });
      await screen.wait(300);
      await refused;
      assert.ok(await screen.until(() => screen.navigations.length > 0));
      await screen.wait(50);
      assert.deepEqual(screen.navigations, [{ how: 'dismissAll' }, LOGIN]);
    } else {
      await screen.run(() => session.clearTokens());
      await screen.wait(3_500);
    }
    assert.equal(toasts().includes(UNRESOLVED), ended);
    await closeScreens();
  }
});

test('늦게 닿을 수 있는 시도의 실패를 가려진 채 안 뒤 로그인이 끝나면, 아직 확인하지 못한 것이라 결과를 모른다고 알린다', async () => {
  let count = 0;
  await swapped('disburse', () => {
    count += 1;
    throw count === 1 ? { code: 'TIMEOUT', status: 0, message: '' } : { code: 'INSUFFICIENT_BALANCE', status: 422, message: '' };
  }, async () => {
    const { screen } = await openWatched(ids.ready);
    await sendMoney(screen);
    assert.ok(await screen.until(() => count === 2, 9_000));
    await screen.run(() => setFocused(false));
    await screen.wait(1_000);
    assert.equal(openFundAttempt(1, ids.ready)?.outcome?.kind, 'alert');
    useDevState.setState({ sessionEnded: true });
    const refused = assert.rejects(getMe(), { code: 'UNAUTHENTICATED' });
    await screen.wait(300);
    await refused;
    assert.ok(await screen.until(() => screen.navigations.length > 0));
    await screen.wait(50);
    assert.ok(toasts().includes(UNRESOLVED), toasts() + JSON.stringify(screen.navigations));
    assert.ok(openFundAttempt(1, ids.ready));
  });
});

test('보내기 전에 로그인이 끝나면 토스트 없이 로그인으로 한 번만', async () => {
  const { screen } = await openWatched(ids.ready);
  useDevState.setState({ sessionEnded: true });
  assert.ok(await screen.until(() => screen.navigations.length > 0, 8_000));
  await screen.wait(50);
  assert.deepEqual(screen.navigations, [{ how: 'dismissAll' }, LOGIN]);
  assert.ok(!toasts().includes(UNRESOLVED));
  assert.equal(openFundAttempt(1, ids.ready), null);
});

test('공통 처리가 맡지 않는 401(코드 없음)이면 화면이 스스로 로그인으로 가 갇히지 않는다', async () => {
  await swapped('disburse', () => { throw { code: 'HTTP_401', message: '', status: 401 }; }, async () => {
    const { screen } = await openWatched(ids.ready);
    await sendMoney(screen);
    assert.ok(await screen.until(() => screen.navigations.length > 0, 8_000));
    assert.deepEqual(screen.navigations, [LOGIN]);
  });
});

test('화면을 떠난 사이 보내기가 401 로 끊겼으면, 다시 들어왔을 때 로그인으로 또 보내지 않고 못 보냈다고 알린다', async () => {
  await swapped('disburse', () => { throw { code: 'UNAUTHENTICATED', message: '', status: 401 }; }, async () => {
    const { screen } = await open(ids.ready);
    await sendMoney(screen);
    assert.ok(await screen.until(() => openFundAttempt(1, ids.ready) !== null));
    await screen.close();
    await pass(600);
    assert.equal(openFundAttempt(1, ids.ready)?.outcome?.kind, 'login');
  });
  const { screen } = await open(ids.ready);
  assert.ok(await screen.until(() => sheetTitle(screen) === '30만 원을 못 보냈어요'));
  assert.deepEqual(screen.navigations, []);
  assert.equal(openFundAttempt(1, ids.ready), null);
});
