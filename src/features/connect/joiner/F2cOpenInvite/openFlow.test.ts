// F2c 화면을 실제 화면과 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts). 규칙만 보는 것은 hooks/openStage.test.ts.
// 읽기와 요청이 끝나는 차례를 보므로 가짜 시계(F4f 도우미)로 돌린다. 진짜 시계로는 PC 가 바쁠 때 0.2초 차이의 차례가 뒤바뀌었다.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as AuthMock from '../../../../api/mock/fixtures/auth.ts';
import type * as ConnectMock from '../../../../api/mock/fixtures/connect.ts';
import type * as NegotiateMock from '../../../../api/mock/fixtures/negotiate.ts';
import type * as Session from '../../../../lib/session.ts';
import type * as DevState from '../../../../store/devState.ts';
import type * as Toast from '../../../../ui/toast.ts';
import { openScreen, pass, resetEachTest } from '../../../fund/lender/F4fSendMoney/testing/fundScreen.ts';
import { query, real } from '../../shared/testing/renderScreen.ts';

const connect = real<typeof ConnectMock>('api/mock/fixtures/connect');
const { MOCK_LOGIN, resetAuthMock } = real<typeof AuthMock>('api/mock/fixtures/auth');
const { changeStoredContract, resetNegotiateMock, simulateNegotiatePeer } = real<typeof NegotiateMock>('api/mock/fixtures/negotiate');
const session = real<typeof Session>('lib/session');
const { getDevFlags, useDevState } = real<typeof DevState>('store/devState');
const { useToastStore } = real<typeof Toast>('ui/toast');
const { contractKeys } = real<{ contractKeys: { lists: readonly unknown[]; detail: (id: number) => readonly unknown[] } }>('api/contract');
const { connectKeys } = real<{ connectKeys: { invite: (id: number) => readonly unknown[] } }>('api/connect');

const NEGOTIATE = { path: 'features/negotiate/shared/NegotiateRoute', name: 'NegotiateRoute' };
const OPEN = { path: 'features/connect/joiner/F2cOpenInvite/F2cOpenInvite', name: 'F2cOpenInvite' };
const ID = connect.MOCK_INVITE_CONTRACT_ID;
const LENDER_ID = connect.MOCK_LENDER_INVITE_CONTRACT_ID;
const ACCEPT = '맞아요, 시작할게요';
const DECLINE = '제 상대가 아니에요';
const TERMS = { pathname: '/contract/[id]/negotiate', params: { id: String(ID) } };
const DETAIL = { pathname: '/contract/[id]', params: { id: String(ID) } };
/** 로그인 전 화면이 아래에 남지 않게 스택을 비우고 홈, 그 위에 to */
const overLogin = (to: typeof TERMS) => [{ how: 'dismissAll' }, { how: 'replace', to: '/(tabs)/home' }, { how: 'push', to }];
const HOME = { how: 'dismissTo', to: '/(tabs)/home' };
const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });

type Screen = Awaited<ReturnType<typeof openScreen>>;
type SheetProps = { title: string; body: string; tag: string; primary: { label: string; onPress: () => void }; onClose: () => void };
const sheet = (screen: Screen) => screen.sheet() as SheetProps | undefined;
const status = (id = ID) => connect.getConnectContract(id, getDevFlags())?.status;
const toastText = () => useToastStore.getState().current?.message;
const field = (screen: Screen, label: string) => screen.parts('Field').find((part) => part.label === label) as { onChangeText: (text: string) => void; error?: string };

async function signIn() {
  const later = new Date(Date.now() + 3_600_000).toISOString();
  await session.saveTokens({ accessToken: 'a', accessTokenExpiresAt: later, refreshToken: 'r', refreshTokenExpiresAt: later }, 'ACTIVE');
}

/** 로그인한 채 s2 까지 */
async function openConfirm(client = newClient(), contractId = ID) {
  await signIn();
  const screen = await openScreen(OPEN, { contractId }, client);
  assert.ok(await screen.until(() => screen.canPress(ACCEPT)));
  return screen;
}

async function logIn(screen: Screen, password = MOCK_LOGIN.password) {
  await screen.press('로그인하기');
  await screen.run(() => field(screen, '아이디').onChangeText(MOCK_LOGIN.loginId));
  await screen.run(() => field(screen, '비밀번호').onChangeText(password));
  await screen.press('로그인하고 초대 열기');
}

resetEachTest();
test.beforeEach(async () => {
  connect.resetConnectMock();
  resetNegotiateMock();
  resetAuthMock();
  session.configureSessionStorage(session.createMemoryStorage());
  useToastStore.setState({ current: null });
});
test.afterEach(async () => {
  useDevState.getState().reset();
  query.onlineManager.setOnline(true);
});

test('로그인 전: 초대를 읽지 않고 보낸 사람도 보이지 않는다. 로그인하면 홈으로 가지 않고 s2', async () => {
  const client = newClient();
  const screen = await openScreen(OPEN, { contractId: ID }, client);
  assert.ok(await screen.until(() => screen.canPress('로그인하기')));
  await screen.wait(400);
  assert.equal(client.getQueryState(connectKeys.invite(ID)), undefined);
  assert.equal(screen.has('도윤'), false);

  await logIn(screen);
  assert.ok(await screen.until(() => screen.canPress(ACCEPT)));
  assert.ok(screen.has('박도윤님이 맞나요?'));
  assert.deepEqual(screen.navigations, []);
  // 로그인 전 화면이 뒤로 가기로 다시 보이지 않게 스택을 비우고 홈으로
  await screen.back();
  assert.deepEqual(screen.navigations, [{ how: 'dismissAll' }, { how: 'replace', to: '/(tabs)/home' }]);
});

test('여기서 로그인한 뒤 연 협상은 아래의 로그인 전 화면까지 비우고 홈 위에 연다', async () => {
  const screen = await openScreen(OPEN, { contractId: ID }, newClient());
  assert.ok(await screen.until(() => screen.canPress('로그인하기')));
  await logIn(screen);
  assert.ok(await screen.until(() => screen.canPress(ACCEPT)));
  await screen.press(ACCEPT);
  assert.ok(await screen.until(() => screen.canPress('조건 쓰기')));
  await screen.press('조건 쓰기');
  assert.deepEqual(screen.navigations, overLogin(TERMS));
});

// 협상 종료(24시간 지남)는 협상 화면으로, 서명한 뒤 취소된 약속은 약속 상세로 저절로 넘긴다
for (const [name, to, advance] of [
  ['협상', TERMS, () => simulateNegotiatePeer(ID, 'expire', getDevFlags())],
  ['약속 상세', DETAIL, () => changeStoredContract(ID, getDevFlags(), Date.now(), (detail) => ({ ...detail, status: 'CANCELLED', endReason: 'CANCEL_AGREED', myAction: 'NONE' }))],
] as const) {
  test(`이미 나아간 약속(${name}): 연 곳을 남기고 넘기고, 여기서 로그인했으면 로그인 전 화면까지 비우고 홈 위에 연다`, async () => {
    connect.acceptInvite(ID, getDevFlags());
    advance();
    await signIn();
    const opened = await openScreen(OPEN, { contractId: ID }, newClient());
    assert.ok(await opened.until(() => opened.navigations.length > 0));
    assert.deepEqual(opened.navigations, [{ how: 'replace', to }]);
    await opened.close();

    session.configureSessionStorage(session.createMemoryStorage());
    const late = await openScreen(OPEN, { contractId: ID }, newClient());
    assert.ok(await late.until(() => late.canPress('로그인하기')));
    await logIn(late);
    assert.ok(await late.until(() => late.navigations.length > 0));
    assert.deepEqual(late.navigations, overLogin(to));
  });
}

test('로그인 실패는 비밀번호 칸 아래에만, 가입을 덜 마친 계정은 남은 가입 단계로', async () => {
  const client = newClient();
  const screen = await openScreen(OPEN, { contractId: ID }, client);
  assert.ok(await screen.until(() => screen.canPress('로그인하기')));
  await logIn(screen, 'wrong');
  assert.ok(await screen.until(() => field(screen, '비밀번호').error === '아이디나 비밀번호가 맞지 않아요'));
  assert.equal(toastText(), undefined);

  useDevState.setState({ noMainAccount: true });
  await screen.run(() => field(screen, '비밀번호').onChangeText(MOCK_LOGIN.password));
  await screen.press('로그인하고 초대 열기');
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.deepEqual(screen.navigations, [{ how: 'dismissAll' }, { how: 'replace', to: '/(auth)/account' }]);
  await screen.wait(400);
  assert.equal(client.getQueryState(connectKeys.invite(ID)), undefined);
});

test('받기: 두 번 눌러도 한 번, s3 에서 「조건 쓰기」 → 협상. 나갔다 다시 열어도 받기 버튼이 나오지 않는다', async () => {
  const client = newClient();
  const screen = await openConfirm(client);
  const press = screen.button(ACCEPT)?.onPress as () => void;
  await screen.run(() => {
    press();
    press();
  });
  // 보내는 중에는 뒤로가 듣지 않는다
  await screen.back();
  assert.deepEqual(screen.navigations, []);
  assert.ok(await screen.until(() => screen.canPress('조건 쓰기')));
  assert.equal(connect.getConnectContract(ID, getDevFlags())?.version, 2);
  assert.equal(toastText(), undefined);
  await screen.press('조건 쓰기');
  // 홈까지 돌아간 뒤 연다: 협상의 뒤로는 홈(shared/goNegotiate.ts)
  assert.deepEqual(screen.navigations, [
    { how: 'dismissTo', to: '/(tabs)/home' },
    { how: 'push', to: { pathname: '/contract/[id]/negotiate', params: { id: String(ID) } } },
  ]);
  await screen.close();

  const again = await openScreen(OPEN, { contractId: ID }, client);
  assert.ok(await again.until(() => again.canPress('조건 쓰기')));
  assert.equal(again.button(ACCEPT), undefined);
});

test('내가 빌려주는 사람인 초대: 받으면 조건 기다림, 조건이 오면 띠', async () => {
  const screen = await openConfirm(newClient(), LENDER_ID);
  assert.ok(screen.has('빌려주는 사람'));
  await screen.press(ACCEPT);
  assert.ok(await screen.until(() => screen.canPress('홈에서 기다리기')));
  connect.simulatePeer(LENDER_ID, getDevFlags());
  assert.ok(await screen.until(() => screen.parts('NoticeBar').length === 1, 7_000));
  assert.equal(screen.parts('NoticeBar')[0].text, '하린님이 조건을 보냈어요');
});

test('거절: a3 에서 거절하면 홈과 토스트. 같은 주소를 다시 열어도 받기 버튼 없이 홈', async () => {
  const client = newClient();
  const screen = await openConfirm(client);
  await screen.press(DECLINE);
  assert.equal(sheet(screen)?.title, '이 초대를 거절할까요?');
  assert.equal(status(), 'WAITING_PEER');
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.deepEqual(screen.navigations, [HOME]);
  assert.equal(toastText(), '초대를 거절했어요');
  assert.equal(connect.getConnectContract(ID, getDevFlags())?.endReason, 'INVITE_DECLINED');
  await screen.close();

  for (const cache of [client, newClient()]) {
    const again = await openScreen(OPEN, { contractId: ID }, cache);
    assert.equal(again.button(ACCEPT), undefined);
    assert.ok(await again.until(() => again.navigations.length > 0));
    assert.equal(again.button(ACCEPT), undefined);
    assert.deepEqual(again.navigations, [HOME]);
    await again.close();
  }
});

for (const [flag, tag, title, body, watchedTitle, watchedBody] of [
  ['inviteExpired', '시간 지남', '초대 시간이 지났어요', '보낸 사람에게 다시 보내 달라고 해 주세요.', '초대 시간이 지났어요', '도윤님께 다시 보내 달라고 해 주세요.'],
  ['notInvitee', '열 수 없음', '내게 온 초대가 아니에요', '초대받은 아이디로 로그인해야 열 수 있어요.', '내게 온 초대가 아니에요', '초대받은 아이디로 로그인해야 열 수 있어요.'],
  ['inviteWithdrawn', '열 수 없음', '보낸 사람이 초대를 거뒀어요', '약속은 시작되지 않았어요.', '도윤님이 초대를 거뒀어요', '약속은 시작되지 않았어요.'],
] as const) {
  test(`끝난 초대 ${title}: 열 때, a3 을 연 채 보는 도중, 받기를 누른 순간 모두 같은 창 하나로 알리고 홈으로`, async () => {
    await signIn();
    useDevState.setState({ [flag]: true });
    const first = await openScreen(OPEN, { contractId: ID }, newClient());
    assert.ok(await first.until(() => sheet(first) !== undefined));
    assert.deepEqual([sheet(first)?.tag, sheet(first)?.title, sheet(first)?.body], [tag, title, body]);
    assert.equal(first.has('도윤'), false);
    assert.equal(first.button(ACCEPT), undefined);
    await first.run(() => sheet(first)?.onClose());
    assert.deepEqual(first.navigations, [HOME]);
    await first.close();

    for (const during of ['asking', 'accepting'] as const) {
      useDevState.setState({ [flag]: false });
      const screen = await openConfirm();
      if (during === 'asking') await screen.press(DECLINE);
      useDevState.setState({ [flag]: true });
      if (during === 'accepting') await screen.press(ACCEPT);
      assert.ok(await screen.until(() => sheet(screen)?.title === watchedTitle));
      assert.equal(sheet(screen)?.body, watchedBody);
      assert.equal(screen.sheets().length, 1);
      assert.equal(toastText(), undefined);
      // 다른 계정이면 앞서 읽은 보낸 사람도 치운다
      assert.equal(screen.has('박도윤'), flag !== 'notInvitee');
      assert.equal(screen.canPress(ACCEPT), false);
      await screen.close();
    }
  });
}

test('다른 기기에서 먼저 받았으면 오류 토스트 없이 s3, 먼저 거절했으면 홈', async () => {
  const screen = await openConfirm();
  connect.acceptInvite(ID, getDevFlags());
  await screen.press(ACCEPT);
  assert.ok(await screen.until(() => screen.canPress('조건 쓰기')));
  assert.equal(toastText(), undefined);
  await screen.close();

  connect.resetConnectMock();
  const other = await openConfirm();
  connect.declineInvite(ID, getDevFlags());
  // 누르지 않아도 3초 다시 읽기가 알아챈다
  assert.ok(await other.until(() => other.navigations.length > 0));
  assert.deepEqual(other.navigations, [HOME]);
});

test('받기 응답을 못 받음: 다시 보내지 않고 다시 읽은 상태로 s3. 거절이면 홈', async () => {
  // 목업은 상태를 바꾼 뒤 응답만 잃는다. 다시 보내도 같은 화면에 닿으므로 보낸 횟수를 센다
  let accepts = 0;
  let declines = 0;
  const countAccept = (original: typeof ConnectMock.acceptInvite): typeof ConnectMock.acceptInvite => (...args) => {
    accepts += 1;
    return original(...args);
  };
  const countDecline = (original: typeof ConnectMock.declineInvite): typeof ConnectMock.declineInvite => (...args) => {
    declines += 1;
    return original(...args);
  };
  await swapMock('acceptInvite', countAccept, async () => {
    const screen = await openConfirm();
    useDevState.setState({ inviteReplyLost: true });
    await screen.press(ACCEPT);
    assert.ok(await screen.until(() => screen.canPress('조건 쓰기')));
    assert.equal(toastText(), undefined);
    assert.equal(accepts, 1);
    await screen.close();
  });

  connect.resetConnectMock();
  await swapMock('declineInvite', countDecline, async () => {
    const other = await openConfirm();
    await other.press(DECLINE);
    await other.run(() => sheet(other)?.primary.onPress());
    assert.ok(await other.until(() => other.navigations.length > 0));
    assert.deepEqual(other.navigations, [HOME]);
    assert.equal(toastText(), '초대를 거절했어요');
    assert.equal(declines, 1);
  });
});

test('받기도 다시 읽기도 실패하면 읽을 때까지 받기 버튼을 치운다', async () => {
  const screen = await openConfirm();
  useDevState.setState({ networkError: true });
  await screen.press(ACCEPT);
  assert.ok(await screen.until(() => screen.has('불러오지 못했어요')));
  assert.equal(screen.button(ACCEPT), undefined);
  useDevState.setState({ networkError: false });
  await screen.press('다시 불러오기');
  assert.ok(await screen.until(() => screen.canPress(ACCEPT)));
  assert.equal(status(), 'WAITING_PEER');
});

test('받기도 거절도, 요청과 다시 읽기가 화면을 다시 그리기 전에 실패해도 읽을 때까지 다시 보내지 못한다', async () => {
  const timer = globalThis.setTimeout;
  try {
    for (const label of [ACCEPT, DECLINE]) {
      for (const delay of [-1, 20]) {
        connect.resetConnectMock();
        const screen = await openConfirm();
        if (label === DECLINE) await screen.press(DECLINE);
        useDevState.setState({ networkError: true });
        // 목업의 300ms 기다림만 줄인다(-1 은 곧바로)
        globalThis.setTimeout = ((run: () => void, ms?: number) => {
          if (ms !== 300) return timer(run, ms);
          return delay < 0 ? queueMicrotask(run) : timer(run, delay);
        }) as typeof setTimeout;
        if (label === ACCEPT) await screen.press(ACCEPT);
        else await screen.run(() => sheet(screen)?.primary.onPress());
        await screen.wait(400);
        const seen = [screen.has('불러오지 못했어요'), screen.canPress(ACCEPT), screen.canPress(DECLINE)];
        globalThis.setTimeout = timer;
        assert.deepEqual(seen, [true, false, false], `${label} ${delay}ms`);
        useDevState.setState({ networkError: false });
        await screen.press('다시 불러오기');
        assert.ok(await screen.until(() => screen.canPress(ACCEPT)));
        await screen.close();
      }
    }
  } finally {
    globalThis.setTimeout = timer;
  }
});

test('거절 확인창을 연 채 못 읽어 안내로 바뀌었다가 다시 읽히면, 누르지 않은 확인창이 저절로 뜨지 않는다', async () => {
  const client = newClient();
  const first = await openConfirm(client);
  await first.close();
  useDevState.setState({ networkError: true });
  const screen = await openScreen(OPEN, { contractId: ID }, client);
  assert.ok(await screen.until(() => screen.canPress(DECLINE)));
  await screen.press(DECLINE);
  assert.equal(sheet(screen)?.title, '이 초대를 거절할까요?');
  // 들어온 뒤 첫 다시 읽기(3초 간격)가 실패한다
  assert.ok(await screen.until(() => screen.has('불러오지 못했어요'), 5_000));
  assert.equal(sheet(screen), undefined);
  useDevState.setState({ networkError: false });
  await screen.press('다시 불러오기');
  assert.ok(await screen.until(() => screen.canPress(DECLINE), 3_000));
  assert.equal(sheet(screen), undefined);
  await screen.press(DECLINE);
  assert.equal(sheet(screen)?.title, '이 초대를 거절할까요?');
});

/** 이 화면 아래에 떠 있는 홈의 목록처럼, 다시 읽기에 답이 오지 않는 약속 조회 */
function slowHome(client: ReturnType<typeof newClient>) {
  const queryKey = [...contractKeys.lists, 'slow'];
  client.setQueryData(queryKey, []);
  const observer = new query.QueryObserver(client, { queryKey, queryFn: () => new Promise<never>(() => undefined), staleTime: Infinity });
  return observer.subscribe(() => undefined);
}

test('홈 목록의 답이 늦어도 받기와 거절은 기다리지 않는다', async () => {
  const client = newClient();
  const stop = slowHome(client);
  const accepted = await openConfirm(client);
  await accepted.press(ACCEPT);
  assert.ok(await accepted.until(() => accepted.canPress('조건 쓰기'), 3_000));
  await accepted.back();
  assert.deepEqual(accepted.navigations, [HOME]);
  await accepted.close();
  const declined = await openConfirm(client, LENDER_ID);
  await declined.press(DECLINE);
  assert.equal(sheet(declined)?.body, '하린님 화면에도 거절했다고 보여요.\n이 초대는 다시 열 수 없어요.');
  await declined.run(() => sheet(declined)?.primary.onPress());
  assert.ok(await declined.until(() => declined.navigations.length > 0, 3_000));
  assert.deepEqual(declined.navigations, [HOME]);
  stop();
});

test('홈 목록의 답이 늦어도 받기 실패는 초대만 다시 읽고 알린다', async () => {
  const client = newClient();
  const stop = slowHome(client);
  const screen = await openConfirm(client);
  useDevState.setState({ networkError: true });
  await screen.press(ACCEPT);
  assert.ok(await screen.until(() => screen.has('불러오지 못했어요'), 3_000));
  stop();
});

test('주계좌가 없으면 받기를 보내지 않고 a0', async () => {
  const screen = await openConfirm();
  useDevState.setState({ noMainAccount: true });
  await screen.press(ACCEPT);
  assert.ok(await screen.until(() => sheet(screen)?.title === '주계좌를 먼저 등록해 주세요'));
  assert.equal(status(), 'WAITING_PEER');
  await screen.run(() => sheet(screen)?.primary.onPress());
  assert.deepEqual(screen.navigations, [{ how: 'push', to: '/(auth)/account' }]);
});

test('받기를 보내는 중에 나갔다 돌아오면 옛 s2 의 버튼이 열리지 않는다', async () => {
  const client = newClient();
  const screen = await openConfirm(client);
  await screen.press(ACCEPT);
  await screen.close();
  const again = await openScreen(OPEN, { contractId: ID }, client);
  let opened = false;
  assert.ok(
    await again.until(() => {
      opened ||= again.canPress(ACCEPT) && status() !== 'WAITING_PEER';
      return again.canPress('조건 쓰기');
    }),
  );
  assert.equal(opened, false);
});

test('못 읽은 채 돌아오면 첫 다시 읽기까지 버튼을 잠그고, 또 실패하면 「불러오지 못했어요」', async () => {
  const client = newClient();
  const screen = await openConfirm(client);
  await screen.close();
  useDevState.setState({ networkError: true });
  await Promise.all([client.refetchQueries({ queryKey: connectKeys.invite(ID), type: 'all' }), pass(400)]);
  useDevState.setState({ networkError: false });
  const held = await openScreen(OPEN, { contractId: ID }, client);
  assert.ok(await held.until(() => held.button(ACCEPT) !== undefined));
  assert.equal(held.canPress(ACCEPT), false);
  assert.equal(held.canPress(DECLINE), false);
  assert.ok(await held.until(() => held.canPress(ACCEPT)));
  await held.close();

  useDevState.setState({ networkError: true });
  await Promise.all([client.refetchQueries({ queryKey: connectKeys.invite(ID), type: 'all' }), pass(400)]);
  const failed = await openScreen(OPEN, { contractId: ID }, client);
  assert.ok(await failed.until(() => failed.has('불러오지 못했어요'), 2_000));
  assert.equal(failed.button(ACCEPT), undefined);
});

test('인터넷이 끊긴 채 열면 불러오는 중에 멈추지 않고, 뒤로는 거절하지 않고 홈', async () => {
  await signIn();
  useDevState.setState({ networkError: true });
  query.onlineManager.setOnline(false);
  const screen = await openScreen(OPEN, { contractId: ID }, newClient());
  assert.ok(await screen.until(() => screen.has('불러오지 못했어요'), 2_000));
  await screen.back();
  assert.deepEqual(screen.navigations, [HOME]);
  assert.equal(status(), 'WAITING_PEER');
});

test('주소의 번호가 잘못됐으면 「약속을 찾을 수 없어요」', async () => {
  await signIn();
  for (const contractId of [undefined, 999]) {
    const screen = await openScreen(OPEN, { contractId }, newClient());
    assert.ok(await screen.until(() => screen.has('약속을 찾을 수 없어요')));
    await screen.close();
  }
});

test('로그인이 풀리면 토큰을 지우고 같은 화면의 s1, 다른 기기 로그인이면 F1a(reason=replaced)', async () => {
  const mock = connect as { getInvite: typeof ConnectMock.getInvite };
  const original = mock.getInvite;
  try {
    for (const code of ['UNAUTHENTICATED', 'SESSION_REPLACED']) {
      const client = newClient();
      await signIn();
      mock.getInvite = () => {
        throw { code, message: '다시 로그인해 주세요.', status: 401 };
      };
      const screen = await openScreen(OPEN, { contractId: ID }, client);
      if (code === 'UNAUTHENTICATED') {
        assert.ok(await screen.until(() => screen.canPress('로그인하기')));
        assert.deepEqual(screen.navigations, []);
      } else {
        assert.ok(await screen.until(() => screen.navigations.length > 0));
        assert.deepEqual(screen.navigations, [{ how: 'replace', to: { pathname: '/(auth)/login', params: { reason: 'replaced' } } }]);
      }
      assert.equal(await session.hasSession(), false);
      assert.equal(client.getQueryState(connectKeys.invite(ID)), undefined);
      await screen.close();
    }
  } finally {
    mock.getInvite = original;
  }
});

test('받기가 「시간 지남」을 받고 그 뒤 다시 읽기에 실패해도 a1 을 보인다', async () => {
  const mock = connect as { acceptInvite: typeof ConnectMock.acceptInvite };
  const original = mock.acceptInvite;
  try {
    const screen = await openConfirm();
    mock.acceptInvite = () => {
      useDevState.setState({ networkError: true });
      throw { code: 'INVITE_EXPIRED', message: '초대 시간이 지났어요.', status: 410 };
    };
    await screen.press(ACCEPT);
    assert.ok(await screen.until(() => sheet(screen)?.title === '초대 시간이 지났어요'));
    assert.equal(screen.has('불러오지 못했어요'), false);
    assert.equal(screen.canPress(ACCEPT), false);
  } finally {
    mock.acceptInvite = original;
  }
});

/** 목업 함수를 잠깐 바꾼다. 화면은 같은 목업을 부른다 */
async function swapMock<K extends 'acceptInvite' | 'declineInvite' | 'getInvite'>(name: K, change: (original: (typeof ConnectMock)[K]) => (typeof ConnectMock)[K], work: () => Promise<void>) {
  const mock = connect as { -readonly [P in K]: (typeof ConnectMock)[P] };
  const original = mock[name];
  mock[name] = change(original);
  try {
    await work();
  } finally {
    mock[name] = original;
  }
}

test('받기의 답이 오기 전에 나갔다 바로 다시 열어도 끝날 때까지 잠겨 또 보내지 않고, 실패했으면 다시 읽은 뒤 풀린다', async () => {
  let sent = 0;
  await swapMock(
    'acceptInvite',
    (original) => (...args) => {
      sent += 1;
      if (sent === 1) throw { code: 'INTERNAL_ERROR', message: '잠시 뒤 다시 해 주세요', status: 500 };
      return original(...args);
    },
    async () => {
      const client = newClient();
      const screen = await openConfirm(client);
      await screen.press(ACCEPT);
      await screen.close();

      const again = await openScreen(OPEN, { contractId: ID }, client);
      assert.ok(await again.until(() => again.button(ACCEPT) !== undefined, 200));
      assert.equal(again.canPress(ACCEPT), false);
      assert.equal(again.canPress(DECLINE), false);
      // 잠기기 전에 그려진 버튼을 눌러도 나가지 않는다
      await again.press(ACCEPT);
      await again.back();
      assert.deepEqual(again.navigations, []);
      // 실패한 뒤 받은 초대를 새로 읽고 나서 풀린다
      const before = client.getQueryState(connectKeys.invite(ID))?.dataUpdatedAt ?? 0;
      assert.ok(await again.until(() => again.canPress(ACCEPT)));
      assert.ok((client.getQueryState(connectKeys.invite(ID))?.dataUpdatedAt ?? 0) > before);
      assert.equal(sent, 1);
      await again.press(ACCEPT);
      assert.ok(await again.until(() => again.canPress('조건 쓰기')));
      assert.equal(sent, 2);
    },
  );
});

test('다시 연 화면이 앞 요청보다 먼저 초대를 읽었어도, 그 요청의 응답도 다시 읽기도 실패하면 버튼을 풀지 않고 「불러오지 못했어요」', async () => {
  for (const [name, label] of [
    ['acceptInvite', ACCEPT],
    ['declineInvite', DECLINE],
  ] as const) {
    connect.resetConnectMock();
    let sent = 0;
    const lose = () => {
      sent += 1;
      useDevState.setState({ networkError: true });
      throw { code: 'TIMEOUT', message: '응답이 늦어요', status: 0 };
    };
    await swapMock(name, () => lose, async () => {
      const client = newClient();
      const readAt = () => client.getQueryState(connectKeys.invite(ID))?.dataUpdatedAt ?? 0;
      const screen = await openConfirm(client);
      if (label === DECLINE) await screen.press(DECLINE);
      // 다시 읽기가 도는 중에 누르고 바로 나갔다 돌아온다. 읽기가 요청보다 먼저 끝난다
      const before = readAt();
      void client.refetchQueries({ queryKey: connectKeys.invite(ID) });
      await screen.wait(120);
      if (label === ACCEPT) await screen.press(ACCEPT);
      else await screen.run(() => sheet(screen)?.primary.onPress());
      await screen.close();
      const again = await openScreen(OPEN, { contractId: ID }, client);
      assert.equal(readAt(), before);

      let opened = false;
      let readFirst = false;
      const watch = () => {
        opened ||= again.canPress(ACCEPT) || again.canPress(DECLINE);
        readFirst ||= sent === 0 && readAt() > before;
        return again.has('불러오지 못했어요');
      };
      const stop = client.getQueryCache().subscribe(watch);
      assert.ok(await again.until(watch), label);
      stop();
      assert.deepEqual({ readFirst, opened, sent }, { readFirst: true, opened: false, sent: 1 });
      // 새로 읽으면 풀린다
      useDevState.setState({ networkError: false });
      await again.press('다시 불러오기');
      assert.ok(await again.until(() => again.canPress(ACCEPT)));
      await again.close();
    });
  }
});

test('거절 확인창을 연 사이 다른 기기에서 받았으면, 상세를 읽는 동안 창이 닫히고 거절을 보내지 않는다', async () => {
  let sent = 0;
  await swapMock(
    'declineInvite',
    (original) => (...args) => {
      sent += 1;
      return original(...args);
    },
    async () => {
      const client = newClient();
      const screen = await openConfirm(client);
      await screen.press(DECLINE);
      connect.acceptInvite(ID, getDevFlags());
      const invite = () => client.getQueryState(connectKeys.invite(ID));
      assert.ok(await screen.until(() => invite()?.status === 'error'));
      // 창은 다음 그리기에서 닫힌다. 상세가 오기 전이어야 한다
      assert.ok(await screen.until(() => sheet(screen) === undefined));
      assert.equal(client.getQueryState(contractKeys.detail(ID))?.data, undefined);
      assert.ok(await screen.until(() => screen.canPress('조건 쓰기')));
      assert.equal(sent, 0);
    },
  );
});

test('로그인하는 중에 화면을 닫은 가입을 덜 마친 계정은, 다시 열면 초대를 읽지 않고 남은 가입 단계로', async () => {
  const client = newClient();
  const screen = await openScreen(OPEN, { contractId: ID }, client, 'web');
  assert.ok(await screen.until(() => screen.canPress('로그인하기')));
  useDevState.setState({ noMainAccount: true });
  await logIn(screen);
  await screen.close();
  await screen.wait(500);
  assert.equal(await session.hasSession(), true);
  assert.deepEqual(screen.navigations, []);

  const again = await openScreen(OPEN, { contractId: ID }, client, 'web');
  assert.ok(await again.until(() => again.navigations.length > 0));
  assert.deepEqual(again.navigations, [{ how: 'dismissAll' }, { how: 'replace', to: '/(auth)/account' }]);
  await again.wait(400);
  assert.equal(client.getQueryState(connectKeys.invite(ID)), undefined);
  await again.close();

  // 가입을 마친 계정으로 다시 로그인하면 같은 주소에서 초대를 읽는다
  useDevState.setState({ noMainAccount: false });
  await openConfirm(client);
});

test('401 뒤 기기에서 토큰을 못 지웠으면, 다시 열 때 그 세션으로 초대를 읽지 않고 지우기를 다시 한다', async () => {
  const storage = session.createMemoryStorage();
  let broken = true;
  session.configureSessionStorage({
    ...storage,
    remove: async (key) => {
      if (broken) throw new Error('저장소 오류');
      await storage.remove(key);
    },
  });
  let reads = 0;
  await swapMock(
    'getInvite',
    () => () => {
      reads += 1;
      throw { code: 'UNAUTHENTICATED', message: '다시 로그인해 주세요.', status: 401 };
    },
    async () => {
      await signIn();
      const client = newClient();
      for (const failing of [true, true, false]) {
        broken = failing;
        const screen = await openScreen(OPEN, { contractId: ID }, client);
        assert.ok(await screen.until(() => screen.canPress('로그인하기')));
        await screen.wait(400);
        assert.equal(reads, 1);
        assert.equal(await session.hasSession(), failing);
        await screen.close();
      }
    },
  );
  await openConfirm();
});

test('받기를 보낸 뒤 다른 계정으로 로그인하면, 늦게 온 앞 계정의 응답이 새 계정의 초대에 「받음」을 남기지 않는다', async () => {
  const client = newClient();
  const screen = await openConfirm(client);
  await screen.press(ACCEPT);
  await screen.close();
  // useLogin 처럼 토큰을 바꾸고 불러온 값을 지운다
  await signIn();
  client.clear();
  await screen.wait(500);
  assert.equal(status(), 'NEGOTIATING');
  connect.resetConnectMock();
  const again = await openScreen(OPEN, { contractId: ID }, client);
  assert.ok(await again.until(() => again.canPress(ACCEPT)));
});

test('받기 전에 읽어 둔 상세가 남아 있어도 「조건 쓰기」는 연결 화면으로 되돌아가지 않는다. 못 읽으면 다시 불러오기', async () => {
  for (const offline of [false, true]) {
    connect.resetConnectMock();
    const client = newClient();
    client.setQueryData(contractKeys.detail(ID), { ...connect.getConnectContract(ID, getDevFlags()), me: 'borrower' });
    const screen = await openConfirm(client);
    await screen.press(ACCEPT);
    assert.ok(await screen.until(() => screen.canPress('조건 쓰기')));
    // 새 상세를 받기 전에 넘어간다
    await screen.press('조건 쓰기');
    assert.equal((client.getQueryData(contractKeys.detail(ID)) as { status: string }).status, 'WAITING_PEER');
    await screen.close();
    if (offline) {
      await client.cancelQueries({ queryKey: contractKeys.detail(ID) });
      useDevState.setState({ networkError: true });
    }
    const next = await openScreen(NEGOTIATE, { contractId: ID }, client);
    if (offline) {
      assert.ok(await next.until(() => next.has('불러오지 못했어요')));
      assert.deepEqual(next.navigations, []);
      useDevState.setState({ networkError: false });
      await next.press('다시 불러오기');
    }
    assert.ok(await next.until(() => next.parts('Button').some((part) => part.label !== '다시 불러오기')));
    assert.deepEqual(next.navigations, []);
    await next.close();
  }
});

test('로그인이 끝나고 s2 로 바뀌기 전에는 로그인 버튼이 다시 눌리지 않는다', async () => {
  // 로그인했는지 보는 답을 늦춰 그 틈을 늘린다
  const lib = session as { hasSession: typeof Session.hasSession };
  const original = lib.hasSession;
  const screen = await openScreen(OPEN, { contractId: ID }, newClient());
  assert.ok(await screen.until(() => screen.canPress('로그인하기')));
  lib.hasSession = async () => {
    await new Promise((resolve) => setTimeout(resolve, 600));
    return original();
  };
  try {
    await logIn(screen);
    // 보내는 중 잠금은 다음 그리기에서 걸린다(그 사이 두 번 누르기는 once 가 막음)
    assert.ok(await screen.until(() => !screen.canPress('로그인하고 초대 열기')));
    let reopened = false;
    assert.ok(
      await screen.until(() => {
        reopened ||= screen.canPress('로그인하고 초대 열기');
        return screen.canPress(ACCEPT);
      }),
    );
    assert.equal(reopened, false);
  } finally {
    lib.hasSession = original;
  }
});

test('로그인은 끝났는데 토큰을 읽지 못해 s1 에 남으면, 잠긴 채 두지 않고 다시 로그인할 수 있다', async () => {
  const lib = session as { hasSession: typeof Session.hasSession };
  const original = lib.hasSession;
  const screen = await openScreen(OPEN, { contractId: ID }, newClient());
  assert.ok(await screen.until(() => screen.canPress('로그인하기')));
  lib.hasSession = () => Promise.reject(new Error('저장소를 읽지 못함'));
  try {
    await logIn(screen);
    assert.ok(await screen.until(() => screen.canPress('로그인하기')));
    assert.equal(screen.holdsBack(), false);
  } finally {
    lib.hasSession = original;
  }
  await logIn(screen);
  assert.ok(await screen.until(() => screen.canPress(ACCEPT)));
});

test('로그인이 풀려 s1 로 돌아온 뒤에도 다시 로그인할 수 있다', async () => {
  const screen = await openScreen(OPEN, { contractId: ID }, newClient());
  assert.ok(await screen.until(() => screen.canPress('로그인하기')));
  await logIn(screen);
  assert.ok(await screen.until(() => screen.canPress(ACCEPT)));
  await swapMock(
    'getInvite',
    () => () => {
      throw { code: 'UNAUTHENTICATED', message: '', status: 401 };
    },
    async () => {
      assert.ok(await screen.until(() => screen.canPress('로그인하기'), 5_000));
    },
  );
  await logIn(screen);
  assert.ok(await screen.until(() => screen.canPress(ACCEPT)));
});

test('남은 시간이 0 이 되면 3초를 기다리지 않고 한 번만 바로 다시 읽는다', async () => {
  const reads: number[] = [];
  await swapMock(
    'getInvite',
    (original) => (...args) => {
      reads.push(Date.now());
      // 첫 답을 준 때부터 잰다(화면을 여는 데 오래 걸려도 같게)
      return { ...original(...args), expiresAt: new Date(reads[0] + 1_500).toISOString() };
    },
    async () => {
      const screen = await openConfirm();
      assert.ok(await screen.until(() => reads.length > 1));
      // 3초 다시 읽기는 앞 답을 받고 3초 뒤라 이보다 늦다
      assert.ok(reads[1] - reads[0] < 2_900, `${reads[1] - reads[0]}ms 뒤에 읽음`);
      // 서버가 아직 끝내지 않아 같은 답이 와도 0 인 채로 되풀이하지 않는다
      await screen.wait(1_200);
      assert.equal(reads.length, 2);
    },
  );
});

test('0.25초 시계는 남은 시간이 보이는 s2 에서만 돈다', async () => {
  const [start, stop] = [globalThis.setInterval, globalThis.clearInterval];
  const fast = new Set<unknown>();
  globalThis.setInterval = ((run: () => void, ms?: number) => {
    const id = start(run, ms);
    if (ms === 250) fast.add(id);
    return id;
  }) as typeof setInterval;
  globalThis.clearInterval = ((id: NodeJS.Timeout) => {
    fast.delete(id);
    stop(id);
  }) as typeof clearInterval;
  try {
    const screen = await openConfirm();
    assert.equal(fast.size, 1);
    await screen.press(ACCEPT);
    assert.ok(await screen.until(() => screen.canPress('조건 쓰기')));
    assert.equal(fast.size, 0);
    await screen.close();
  } finally {
    globalThis.setInterval = start;
    globalThis.clearInterval = stop;
  }
});
