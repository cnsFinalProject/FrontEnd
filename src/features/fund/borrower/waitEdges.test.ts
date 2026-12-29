// F4i, F4j 의 드문 순서: 답을 잃은 취소, 가려짐, 밀어서 뒤로, 로그인 끝, 볼 수 없음. 가짜 시계로 돌린다. 주인 진성민(4.4.7, 4.4.8)

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { closeScreens, real, setFocused, setSegments } from '../../connect/shared/testing/renderScreen.ts';
import { bubble, contractKeys, fundMock, ids, moved, newClient, open, openScreen, pass, peer, primary, refetch, resetEachTest, rows, type Screen, secondary, session, sheetTitle, swapped, toasts, useDevState } from '../lender/F4fSendMoney/testing/fundScreen.ts';

resetEachTest();

const TOO_LATE = '취소는 안 됐어요';
const FIRST = '도윤님이 보낸 30만 원이 먼저 왔어요.\n이제 갚는 약속이 시작돼요.';
const REFUSED = '도윤님이 취소를 거절하고\n30만 원을 보냈어요.\n이제 갚는 약속이 시작돼요.';
/** 숫자와 단위를 붙이는 공백은 보통 공백으로 읽는다 */
const sheetBody = (screen: Screen) => (screen.sheet() ? String(screen.sheet()?.body).replaceAll('\u{a0}', ' ') : undefined);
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
    assert.equal(sheetBody(screen), withdraws ? undefined : REFUSED);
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
  assert.equal(sheetBody(screen), FIRST);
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
  assert.equal(sheetBody(screen), REFUSED);
});

test('막혔던 송금이 되돌아오고 상대가 취소를 요청한 뒤 다시 보냈으면, 옛 취소 실패로 a6 을 띄우지 않는다', async () => {
  const { screen, client } = await open(ids.waiting);
  await screen.press('취소 요청하기');
  peer(ids.waiting, 'send');
  await tapPrimary(screen);
  assert.ok(await screen.until(() => bubble(screen).includes('보내고 있어요'), 1_000));
  // 다시 읽기 사이에 되돌아오고 요청까지 와서 s1 을 거치지 않는다
  peer(ids.waiting, 'return');
  peer(ids.waiting, 'ask');
  await refetch(screen, client, ids.waiting);
  assert.ok(await screen.until(() => sheetTitle(screen) === '도윤님이 취소하자고 해요', 1_000));
  const reject = fundMock.rejectCancel;
  const fake = (...args: Parameters<typeof reject>) => {
    const answer = reject(...args);
    peer(ids.waiting, 'send');
    return answer;
  };
  await swapped('rejectCancel', fake, async () => {
    await tapPrimary(screen);
    await arrive(screen);
  });
  assert.equal(sheetTitle(screen), undefined);
});

test('취소가 송금에 막힌 뒤 첫 다시 읽기가 실패해도, 다음에 읽은 상태로 a6 을 띄울지 정한다', async () => {
  for (const after of ['sending', 'returned', 'asked'] as const) {
    const { screen, client } = await open(ids.waiting);
    await screen.press('취소 요청하기');
    peer(ids.waiting, 'send');
    const blocked = () => {
      useDevState.setState({ networkError: true });
      throw { code: 'FUNDING_IN_PROGRESS', status: 409, message: '' };
    };
    await swapped('requestCancel', blocked, async () => {
      await tapPrimary(screen);
      assert.ok(await screen.until(() => sheetTitle(screen) === '불러오지 못했어요', 1_000), after);
    });
    if (after !== 'sending') peer(ids.waiting, 'return');
    if (after === 'asked') peer(ids.waiting, 'ask');
    useDevState.setState({ networkError: false });
    await tapPrimary(screen);
    const next = { sending: '보내고 있어요', returned: '보낼 차례예요', asked: '답해 주세요' }[after];
    assert.ok(await screen.until(() => sheetTitle(screen) !== '불러오지 못했어요' && bubble(screen).includes(next), 1_000), after);
    if (after === 'asked') peer(ids.waiting, 'withdraw');
    if (after !== 'sending') peer(ids.waiting, 'send');
    await refetch(screen, client, ids.waiting);
    await arrive(screen);
    assert.equal(sheetTitle(screen), after === 'sending' ? TOO_LATE : undefined, after);
    await closeScreens();
    fundMock.resetFundMock();
    real<{ resetNegotiateMock: () => void }>('api/mock/fixtures/negotiate').resetNegotiateMock();
  }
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

async function logIn() {
  const later = new Date(Date.now() + 3_600_000).toISOString();
  await session.saveTokens({ accessToken: 'a', accessTokenExpiresAt: later, refreshToken: 'r', refreshTokenExpiresAt: later }, 'ACTIVE');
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

const NO_CONTRACT = '약속을 찾을 수 없어요';
const DENIED = [{ code: 'NOT_PARTY', status: 403, message: '' }, { code: 'CONTRACT_NOT_FOUND', status: 404, message: '' }];
/** 목업 읽기를 error 로 실패하게 한다. 돌려준 함수를 부르면 되돌린다 */
function deny(name: 'getNegotiateContract' | 'negotiatedInstallments', error: unknown) {
  const api = real<Record<string, unknown>>('api/mock/fixtures/negotiate');
  const load = api[name];
  api[name] = () => { throw error; };
  return () => void (api[name] = load);
}

test('볼 수 없음이 온 뒤 다시 읽기가 통신 오류로 끝나도 F4i 와 알림창을 되살리지 않고, 새로 읽히면 다시 연다', async () => {
  for (const error of DENIED) {
    const { screen, client } = await open(ids.waitReceived);
    const again = () => refetch(screen, client, ids.waitReceived);
    assert.ok(sheetTitle(screen));
    const restore = deny('getNegotiateContract', error);
    try {
      assert.ok(await screen.until(() => screen.has(NO_CONTRACT), 8_000), error.code);
      assert.equal(sheetTitle(screen), undefined);
      useDevState.setState({ networkError: true });
      await again();
      await screen.wait(1_000);
      assert.equal((client.getQueryState(contractKeys.detail(ids.waitReceived))?.error as { code?: string } | null)?.code, 'NETWORK_ERROR');
      assert.ok(screen.has(NO_CONTRACT), error.code);
      assert.equal(sheetTitle(screen), undefined, error.code);
    } finally {
      restore();
      useDevState.setState({ networkError: false });
    }
    await again();
    assert.ok(await screen.until(() => sheetTitle(screen) !== undefined, 2_000), error.code);
    await screen.close();
  }
});

test('F4j 에서 회차가 볼 수 없음이면 받은 돈, 일정, a6 을 감추고, 그 뒤 통신 오류에도 그대로다가 새로 읽히면 다시 보인다', async () => {
  for (const error of DENIED) {
    const { screen, client } = await open(ids.waiting);
    const again = () => screen.run(() => client.invalidateQueries({ queryKey: contractKeys.installments(ids.waiting) }));
    // 취소 요청이 그사이 시작된 송금에 막혀 a6 이 떠 있다
    await screen.press('취소 요청하기');
    peer(ids.waiting, 'send');
    await tapPrimary(screen);
    await arrive(screen);
    assert.ok(await screen.until(() => screen.has('10만 원씩 3번'), 2_000));
    assert.equal(sheetTitle(screen), TOO_LATE);
    const restore = deny('negotiatedInstallments', error);
    const hidden = () => screen.has(NO_CONTRACT) && !arrived(screen) && !screen.has('10만 원씩 3번') && sheetTitle(screen) === undefined;
    try {
      await again();
      assert.ok(await screen.until(hidden, 2_000), error.code);
      useDevState.setState({ networkError: true });
      await again();
      await screen.wait(1_000);
      assert.equal((client.getQueryState(contractKeys.installments(ids.waiting))?.error as { code?: string } | null)?.code, 'NETWORK_ERROR');
      assert.ok(hidden(), error.code);
    } finally {
      restore();
      useDevState.setState({ networkError: false });
    }
    await again();
    assert.ok(await screen.until(() => arrived(screen) && screen.has('10만 원씩 3번'), 2_000), error.code);
    await screen.close();
    fundMock.resetFundMock();
    real<{ resetNegotiateMock: () => void }>('api/mock/fixtures/negotiate').resetNegotiateMock();
  }
});

test('캐시에 있던 약속으로 F4i 를 연 뒤 첫 다시 읽기가 실패해도 내리지 않고 최신이 아니라고 알린다', async () => {
  const client = newClient();
  await (await open(ids.waiting, client)).screen.close();
  await pass(31_000);
  const { screen } = await open(ids.waiting, client);
  useDevState.setState({ networkError: true });
  assert.ok(await screen.until(() => screen.has('최신 내용을 불러오지 못했어요'), 8_000));
  assert.ok(bubble(screen).includes('보낼 차례예요'));
  assert.ok(screen.canPress('취소 요청하기'));
});

// ─── 캐시로 다시 열기 ───

/** F4i 를 열어 캐시에 남기고 나간다 */
async function leaveCached(id: number) {
  const client = newClient();
  await (await open(id, client)).screen.close();
  return client;
}

test('캐시에 보내는 중으로 남은 약속을 도착한 뒤 다시 열면 F4j 가 아니라 약속 상세로 간다', async () => {
  for (const away of [0, 31_000]) {
    const client = await leaveCached(ids.waitSending);
    await pass(away);
    peer(ids.waitSending, 'arrive');
    const { screen } = await open(ids.waitSending, client);
    assert.ok(await screen.until(() => screen.navigations.length > 0 || arrived(screen), 6_000));
    assert.ok(!arrived(screen), String(away));
    assert.deepEqual(moved(screen), ['/contract/[id]'], String(away));
    await closeScreens();
    fundMock.resetFundMock();
    real<{ resetNegotiateMock: () => void }>('api/mock/fixtures/negotiate').resetNegotiateMock();
  }
});

test('캐시로 다시 열어도 새로 읽은 상태가 아직 보내는 중이면, 보는 도중 도착할 때 F4j 로 바뀐다', async () => {
  const client = await leaveCached(ids.waitSending);
  const { screen } = await open(ids.waitSending, client);
  await screen.wait(1_000);
  peer(ids.waitSending, 'arrive');
  await arrive(screen);
  assert.deepEqual(screen.navigations, []);
});

test('캐시로 다시 연 뒤 첫 읽기가 실패하면 F4i 를 두고, 다시 읽혀 이미 도착했으면 약속 상세로 간다', async () => {
  const client = await leaveCached(ids.waitSending);
  peer(ids.waitSending, 'arrive');
  useDevState.setState({ networkError: true });
  const { screen } = await open(ids.waitSending, client);
  assert.ok(await screen.until(() => screen.has('최신 내용을 불러오지 못했어요'), 8_000));
  assert.ok(bubble(screen).includes('보내고 있어요'));
  useDevState.setState({ networkError: false });
  await screen.press('다시 불러오기');
  assert.ok(await screen.until(() => screen.navigations.length > 0 || arrived(screen), 1_000));
  assert.deepEqual(moved(screen), ['/contract/[id]']);
});

test('첫 읽기가 실패한 F4i 에서 취소를 요청했다가 이미 도착한 것을 알면, 상세로 넘기지 않고 F4j 에서 a6 을 띄운다', async () => {
  const client = await leaveCached(ids.waiting);
  useDevState.setState({ networkError: true });
  const { screen } = await open(ids.waiting, client);
  assert.ok(await screen.until(() => screen.has('최신 내용을 불러오지 못했어요'), 8_000));
  peer(ids.waiting, 'send');
  peer(ids.waiting, 'arrive');
  useDevState.setState({ networkError: false });
  await screen.press('취소 요청하기');
  await tapPrimary(screen);
  await arrive(screen);
  assert.equal(sheetTitle(screen), TOO_LATE);
  assert.deepEqual(screen.navigations, []);
});
