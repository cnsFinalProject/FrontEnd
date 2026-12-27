// 로그인이 끝났을 때 앱이 하는 일을 실제 화면과 목업 스위치로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 탁유진 (4.1.4)
// 앱처럼 SessionEndWatcher 를 먼저 그려 두고 그 옆에 화면을 연다. 재발급 셈은 lib/tokenRefresh.test.ts, 알림을 모으는 셈은 lib/sessionEnd.test.ts.

import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';

import type * as Auth from '../../../api/auth.ts';
import type * as AuthMock from '../../../api/mock/fixtures/auth.ts';
import type * as Session from '../../../lib/session.ts';
import type * as DevState from '../../../store/devState.ts';
import type * as Toast from '../../../ui/toast.ts';
import { closeScreens, openScreen, query, real, setCanGoBack, setFocused, setRootState, setSearchParams, setSegments } from '../../connect/shared/testing/renderScreen.ts';

const { useDevState, getDevFlags } = real<typeof DevState>('store/devState');
const session = real<typeof Session>('lib/session');
const auth = real<typeof Auth>('api/auth');
const { getMe } = real<{ getMe: () => Promise<{ userId: number }> }>('api/user');
const { MOCK_LOGIN, resetAuthMock } = real<typeof AuthMock>('api/mock/fixtures/auth');
const { useToastStore } = real<typeof Toast>('ui/toast');
const connect = real<{ MOCK_INVITE_CONTRACT_ID: number; resetConnectMock: () => void }>('api/mock/fixtures/connect');

const repayMock = real<{ mockTransfer: (...args: never[]) => unknown }>('api/mock/fixtures/repayStory');
const { mockTransfer } = repayMock;

const WATCHER = { path: 'features/auth/parts/SessionEndWatcher', name: 'SessionEndWatcher' };
const LOGIN = { how: 'replace', to: '/(auth)/login' };
const REPLACED = { how: 'replace', to: { pathname: '/(auth)/login', params: { reason: 'replaced' } } };
/** 쌓인 화면을 걷고(시험 속 이동 상태는 한 겹) 로그인으로 */
const leftTo = (login: unknown) => [{ how: 'dismissAll' }, login];

const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });
const watch = (client = newClient()) => openScreen(WATCHER, {}, client);
const fails = (work: Promise<unknown>, code: string) => assert.rejects(work, { code });

beforeEach(async () => {
  resetAuthMock();
  connect.resetConnectMock();
  session.configureSessionStorage(session.createMemoryStorage());
  useToastStore.setState({ current: null });
  setSegments('(tabs)', 'home');
  await auth.login(MOCK_LOGIN);
  const later = new Date(Date.now() + 3_600_000).toISOString();
  await session.saveTokens({ accessToken: 'a', accessTokenExpiresAt: later, refreshToken: 'r', refreshTokenExpiresAt: later }, 'ACTIVE');
});
afterEach(async () => {
  await closeScreens();
  repayMock.mockTransfer = mockTransfer;
  useDevState.getState().reset();
});

test('목업 스위치 「다른 기기에서 로그인됨」: 다음 요청들이 401, 토큰과 불러온 값을 지우고 a2 주소로 한 번만. 스위치는 저절로 꺼진다', async () => {
  const client = newClient();
  client.setQueryData(['앞 사람 값'], 1);
  const screen = await watch(client);
  useDevState.setState({ sessionReplaced: true });
  await Promise.all([fails(getMe(), 'SESSION_REPLACED'), fails(getMe(), 'SESSION_REPLACED')]);
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  await screen.wait(50);
  assert.deepEqual(screen.navigations, leftTo(REPLACED));
  assert.equal(client.getQueryData(['앞 사람 값']), undefined);
  assert.equal(await session.hasSession(), false);
  assert.equal(getDevFlags().sessionReplaced, false);
});

test('목업 스위치 「로그인 끝남」: 안내 없이 로그인으로', async () => {
  const screen = await watch();
  useDevState.setState({ sessionEnded: true });
  await fails(getMe(), 'UNAUTHENTICATED');
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.deepEqual(screen.navigations, leftTo(LOGIN));
});

test('두 스위치가 켜져 있어도 로그인 같은 공개 요청은 막히지 않는다', async () => {
  const screen = await watch();
  useDevState.setState({ sessionReplaced: true, sessionEnded: true });
  await auth.login(MOCK_LOGIN);
  await auth.checkLoginId('hello123');
  await auth.getSignupTerms();
  await screen.wait(20);
  assert.deepEqual(screen.navigations, []);
});

test('직접 로그아웃하면 「다른 기기」 안내로 보내지 않는다', async () => {
  const screen = await watch();
  useDevState.setState({ sessionReplaced: true });
  await auth.logoutAndClearTokens();
  await screen.wait(20);
  assert.equal(await session.hasSession(), false);
  assert.deepEqual(screen.navigations, []);
});

test('F10b 계좌 등록이 401: 화면이 스스로 끝내므로 이동은 한 번뿐', async () => {
  setSegments('(tabs)', 'me', 'account');
  const client = newClient();
  await watch(client);
  const screen = await openScreen({ path: 'features/me/F10bAccount', name: 'F10bAccount' }, {}, client);
  assert.ok(await screen.until(() => screen.canPress('주계좌 바꾸기')));
  useDevState.setState({ sessionReplaced: true });
  await screen.press('주계좌 바꾸기');
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  await screen.wait(50);
  assert.deepEqual(screen.navigations, leftTo(REPLACED));
  assert.equal(await session.hasSession(), false);
});

test('F2c 받은 초대는 같은 화면의 로그인으로 돌아가고, 공통 처리는 화면을 옮기지 않는다', async () => {
  setSegments('connect', 'open', '[id]');
  const client = newClient();
  await watch(client);
  useDevState.setState({ sessionEnded: true });
  const screen = await openScreen({ path: 'features/connect/joiner/F2cOpenInvite/F2cOpenInvite', name: 'F2cOpenInvite' }, { contractId: connect.MOCK_INVITE_CONTRACT_ID }, client);
  assert.ok(await screen.until(() => screen.canPress('로그인하기')));
  await screen.wait(50);
  assert.deepEqual(screen.navigations, []);
});

test('가입 중(F1c)에 가입 전용 토큰이 끝나면 화면이 제 안내로 「로그인하고 이어가기」로 가고, 공통 처리는 끼어들지 않는다', async () => {
  setSegments('(auth)', 'account');
  const client = newClient();
  await watch(client);
  useDevState.setState({ sessionEnded: true });
  const screen = await openScreen({ path: 'features/auth/F1cMainAccount', name: 'F1cMainAccount' }, {}, client);
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  await screen.wait(50);
  assert.deepEqual(screen.navigations, [{ how: 'replace', to: '/(auth)/login-id' }]);
});

test('가입 중(F1c)에 다른 기기에서 로그인하면 서버 글 토스트가 아니라 로그인으로, a2', async () => {
  setSegments('(auth)', 'account');
  const client = newClient();
  await watch(client);
  useDevState.setState({ sessionReplaced: true });
  const screen = await openScreen({ path: 'features/auth/F1cMainAccount', name: 'F1cMainAccount' }, {}, client);
  await screen.until(() => screen.navigations.length > 0, 2_000);
  await screen.wait(50);
  assert.deepEqual(screen.navigations, leftTo(REPLACED));
  assert.equal(await session.hasSession(), false);
  assert.equal(useToastStore.getState().current, null);
});

test('F1c 위에 F1d 가 열려 있는 동안 다른 기기 로그인으로 끝나도, F1c 로 돌아오면 로그인으로, a2', async () => {
  setSegments('(auth)', 'pin');
  const client = newClient();
  await watch(client);
  const screen = await openScreen({ path: 'features/auth/F1cMainAccount', name: 'F1cMainAccount' }, {}, client);
  await screen.run(() => setFocused(false));
  useDevState.setState({ sessionReplaced: true });
  await screen.run(() => void client.refetchQueries());
  await screen.wait(400);
  assert.deepEqual(screen.navigations, []);
  await screen.run(() => {
    setSegments('(auth)', 'account');
    setFocused(true);
  });
  await screen.until(() => screen.navigations.length > 0, 2_000);
  assert.deepEqual(screen.navigations, leftTo(REPLACED));
});

test('갚기 결과를 모르는 채 로그인이 끝나면 토스트를 띄운 뒤 토큰을 지우고 로그인으로', async () => {
  setSegments('contract', '[id]', 'repay');
  useDevState.setState({ repayConfirming: true });
  const client = newClient();
  await watch(client);
  const screen = await openScreen({ path: 'features/repay/borrower/F6aRepay/F6aRepay', name: 'F6aRepay' }, { contractId: 42 }, client);
  assert.ok(await screen.until(() => screen.parts('StepCard').some((part) => (part as { header?: { title: string } }).header?.title === '진행 상황')), 'a7');
  useDevState.setState({ sessionReplaced: true });
  assert.ok(await screen.until(() => screen.navigations.length > 0, 8_000));
  await screen.wait(50);
  assert.equal(useToastStore.getState().current?.message, '갚기 결과를 아직 확인하지 못했어요');
  assert.deepEqual(screen.navigations, leftTo(REPLACED), '이동은 한 번');
  assert.equal(await session.hasSession(), false);
});

test('뒤로 가기를 막던 화면도 로그인이 끝나면 비켜 주고, 다시 로그인하면 도로 막는다', async () => {
  const guard = real<Record<string, unknown> & { usePreventRemove: (on: boolean, onBack: () => void) => unknown }>('lib/usePreventRemove');
  guard.HoldProbe = function HoldProbe() {
    guard.usePreventRemove(true, () => undefined);
    return null;
  };
  const client = newClient();
  await watch(client);
  const screen = await openScreen({ path: 'lib/usePreventRemove', name: 'HoldProbe' }, {}, client);
  assert.equal(screen.holdsBack(), true);
  useDevState.setState({ sessionEnded: true });
  await fails(getMe(), 'UNAUTHENTICATED');
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.equal(screen.holdsBack(), false);
  const later = new Date(Date.now() + 3_600_000).toISOString();
  await screen.run(() => session.saveTokens({ accessToken: 'b', accessTokenExpiresAt: later, refreshToken: 's', refreshTokenExpiresAt: later }, 'ACTIVE'));
  assert.equal(screen.holdsBack(), true);
});

test('공통 처리가 맡지 않는 401(본문 코드 없음)이면 갚기 화면이 스스로 로그인으로 가, 갇히지 않는다', async () => {
  setSegments('contract', '[id]', 'repay');
  useDevState.setState({ repayConfirming: true });
  repayMock.mockTransfer = () => {
    throw { code: 'HTTP_401', message: '', status: 401 };
  };
  const client = newClient();
  await watch(client);
  const screen = await openScreen({ path: 'features/repay/borrower/F6aRepay/F6aRepay', name: 'F6aRepay' }, { contractId: 42 }, client);
  assert.ok(await screen.until(() => screen.navigations.length > 0, 8_000));
  await screen.wait(50);
  assert.equal(useToastStore.getState().current?.message, '갚기 결과를 아직 확인하지 못했어요');
  assert.deepEqual(screen.navigations, [LOGIN]);
});

// ─── 스스로 로그인을 끝내는 화면 ───

type Opened = Awaited<ReturnType<typeof openScreen>>;

/** 약속 상세에서 연 내 정보 안 화면(useDetailLinks 의 상환 알림 설정): 뿌리에 [홈, 약속, 내 정보], 내 정보 안에 [F10a, 지금 화면] */
const overContract = (name: string) =>
  setRootState({
    type: 'stack',
    index: 2,
    routes: [
      { name: '(tabs)' },
      { name: 'contract/[id]/index' },
      { name: '(tabs)', state: { type: 'tab', index: 0, routes: [{ name: 'me', state: { type: 'stack', index: 1, routes: [{ name: 'index' }, { name }] } }] } },
    ],
  });
const typeIn = (screen: Opened, at: number, text: string) => screen.run(() => (screen.parts('Field')[at] as { onChangeText: (text: string) => void }).onChangeText(text));
const pressSheet = (screen: Opened) => screen.run(() => (screen.sheet() as { primary: { onPress: () => void } }).primary.onPress());
const PASSWORD = MOCK_LOGIN.password;
const NEW_PASSWORD = 'barobaro2!';

for (const [name, file, leave] of [
  [
    'F10a 로그아웃',
    { path: 'features/me/F10aMe', name: 'F10aMe' },
    async (screen: Opened) => {
      await screen.press('로그아웃');
      await pressSheet(screen);
    },
  ],
  [
    'F10d 비밀번호 바꾸기',
    { path: 'features/me/F10dPassword', name: 'F10dPassword' },
    async (screen: Opened) => {
      await typeIn(screen, 0, PASSWORD);
      await screen.press('확인하기');
      await screen.until(() => screen.has('확인됐어요') || screen.parts('OkLine').length > 0 || !screen.button('확인하기'));
      await typeIn(screen, 1, NEW_PASSWORD);
      await typeIn(screen, 2, NEW_PASSWORD);
      await screen.press('비밀번호 바꾸기');
      assert.ok(await screen.until(() => screen.sheet() !== undefined));
      await pressSheet(screen);
    },
  ],
  [
    'F10f 회원 탈퇴',
    { path: 'features/me/F10fWithdraw/F10fWithdraw', name: 'F10fWithdraw' },
    async (screen: Opened) => {
      assert.ok(await screen.until(() => screen.canPress('확인')));
      await screen.press('확인');
      await pressSheet(screen);
      await typeIn(screen, 0, PASSWORD);
      await screen.press('탈퇴하기');
      assert.ok(await screen.until(() => screen.button('동의하고 탈퇴하기') !== undefined));
      const agree = screen.parts('Pressable').find((part) => part.accessibilityRole === 'checkbox') as { onPress: () => void };
      await screen.run(() => agree.onPress());
      await screen.press('동의하고 탈퇴하기');
      assert.ok(await screen.until(() => screen.canPress('처음으로')));
      await screen.press('처음으로');
    },
  ],
] as const) {
  test(`${name}: 약속 상세 위에서 연 내 정보여도 쌓인 화면을 모두 걷고 로그인으로`, async () => {
    overContract('password');
    useDevState.setState({ emptyList: true });
    const client = newClient();
    client.setQueryData(['앞 사람 값'], 1);
    await watch(client);
    const screen = await openScreen(file, {}, client);
    await leave(screen);
    assert.ok(await screen.until(() => screen.navigations.length > 0));
    await screen.wait(20);
    assert.deepEqual(screen.navigations, [{ how: 'dismissAll' }, { how: 'dismissAll' }, LOGIN]);
    assert.equal(await session.hasSession(), false);
    assert.equal(client.getQueryData(['앞 사람 값']), undefined);
  });
}

/** F1h 이어서(새 비밀번호)를 연다. below 는 로그인 묶음 아래에 깔린 화면 */
async function openNewPassword(below: string, platform: 'ios' | 'web' | 'android' = 'ios') {
  setRootState({ type: 'stack', index: 1, routes: [{ name: below }, { name: '(auth)', state: { type: 'stack', index: 1, routes: [{ name: 'find' }, { name: 'new-password' }] } }] });
  setSegments('(auth)', 'new-password');
  const client = newClient();
  await watch(client);
  const mock = real<{ mockVerifyIdentity: (body: unknown) => { verificationToken: string }; markMockIdentityVerified: (id: string) => void }>('api/mock/fixtures/auth');
  const tickets = real<{ saveResetTicket: (token: string, loginId: string) => string }>('features/auth/F1hFindAccount/hooks/resetTicket');
  mock.markMockIdentityVerified('test-identity');
  const { verificationToken } = mock.mockVerifyIdentity({ identityVerificationId: 'test-identity', purpose: 'RESET_PASSWORD', loginId: MOCK_LOGIN.loginId });
  setSearchParams({ flow: tickets.saveResetTicket(verificationToken, 'do***') });
  const screen = await openScreen({ path: 'features/auth/F1hFindAccount/F1hNewPassword', name: 'F1hNewPassword' }, {}, client, platform);
  await typeIn(screen, 0, NEW_PASSWORD);
  await typeIn(screen, 1, NEW_PASSWORD);
  return screen;
}
const changePassword = async (screen: Opened) => {
  await screen.press('비밀번호 변경');
  assert.ok(await screen.until(() => screen.canPress('로그인 화면')));
};
/** levels 겹을 걷고 F1a 위에 F1g */
const toLoginId = (levels: number) => [...Array.from({ length: levels }, () => ({ how: 'dismissAll' })), LOGIN, { how: 'push', to: '/(auth)/login-id' }];

for (const [name, below, levels] of [
  ['로그인한 채 F10d 에서 왔으면 내 정보까지 걷는다', '(tabs)', 2],
  ['로그인 전에 받은 초대 F2c 에서 왔으면 초대는 남긴다', 'connect/open/[contractId]', 1],
] as const) {
  test(`비밀번호 재설정을 마치면 F1a 위에 아이디 로그인을 연다. ${name}`, async () => {
    const screen = await openNewPassword(below);
    await changePassword(screen);
    await screen.press('로그인 화면');
    assert.deepEqual(screen.navigations, toLoginId(levels));
  });
}

for (const platform of ['android', 'ios'] as const) {
  test(`비밀번호 재설정 끝에서 기기 뒤로(${platform})도 앞 화면 대신 로그인으로 한 번만 간다. 보내는 중에는 막기만 한다`, async () => {
    const screen = await openNewPassword('(tabs)', platform);
    assert.equal(screen.holdsBack(), false, '보내기 전에는 막지 않는다');
    await screen.press('비밀번호 변경');
    await screen.wait(20);
    assert.equal(screen.holdsBack(), true, '보내는 중');
    await screen.deviceBack();
    assert.deepEqual(screen.navigations, []);
    assert.ok(await screen.until(() => screen.canPress('로그인 화면')));
    assert.equal(await session.hasSession(), false);
    await screen.deviceBack();
    assert.equal(screen.holdsBack(), false, '스스로 떠나는 이동은 막지 않는다');
    await screen.press('로그인 화면');
    await screen.back();
    await screen.close();
    await screen.wait(20);
    assert.deepEqual(screen.navigations, toLoginId(2));
  });
}

for (const [name, press] of [
  ['브라우저 뒤로: 막지 않고, 화면이 사라지면 로그인으로 간다', false],
  ['웹에서 버튼으로 떠났으면 화면이 사라질 때 또 옮기지 않는다', true],
] as const) {
  test(`비밀번호 재설정 끝에서 ${name}`, async () => {
    const screen = await openNewPassword('(tabs)', 'web');
    await changePassword(screen);
    assert.equal(screen.holdsBack(), false);
    if (press) await screen.press('로그인 화면');
    await screen.close();
    await screen.wait(20);
    assert.deepEqual(screen.navigations, toLoginId(2));
  });
}

test('비밀번호를 바꾸기 전에 브라우저 뒤로로 떠나면 로그인으로 옮기지 않는다', async () => {
  const screen = await openNewPassword('(tabs)', 'web');
  await screen.close();
  await screen.wait(20);
  assert.deepEqual(screen.navigations, []);
});

test('로그아웃한 뒤 바로 한 비밀번호 재설정도 보내는 중에는 뒤로를 막는다', async () => {
  await session.clearTokens();
  real<{ returnToLogin: () => void }>('lib/sessionEnd').returnToLogin();
  const screen = await openNewPassword('index', 'android');
  await screen.press('비밀번호 변경');
  await screen.wait(20);
  assert.equal(screen.holdsBack(), true);
});

test('목업 모드에서는 로그인 없이도 화면을 그대로 연다(주소로 화면 확인)', async () => {
  await session.clearTokens();
  const { gateScreen } = real<{ gateScreen: (args: { route: { name: string }; children: unknown }) => unknown }>('features/auth/parts/MemberGate');
  const screen = {};
  assert.equal(gateScreen({ route: { name: '(tabs)' }, children: screen }), screen);
});

test('아직 안 만든 화면: 뒤로 버튼으로 돌아가고, 온 곳이 없으면 홈으로', async () => {
  const screen = await openScreen({ path: 'dev/ScreenPlaceholder', name: 'ScreenPlaceholder' }, { title: '7a', owner: '진성민' }, newClient());
  const press = () => screen.run(() => (screen.parts('RoundBackButton')[0] as { onPress: () => void }).onPress());
  await press();
  setCanGoBack(false);
  await press();
  assert.deepEqual(screen.navigations, [{ how: 'back' }, { how: 'replace', to: '/(tabs)/home' }]);
});
