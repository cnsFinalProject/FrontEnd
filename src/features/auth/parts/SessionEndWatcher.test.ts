// 로그인이 끝났을 때 앱이 하는 일을 실제 화면과 목업 스위치로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 탁유진 (4.1.4)
// 앱처럼 SessionEndWatcher 를 먼저 그려 두고 그 옆에 화면을 연다. 재발급 셈은 lib/tokenRefresh.test.ts, 알림을 모으는 셈은 lib/sessionEnd.test.ts.

import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';

import type * as Auth from '../../../api/auth.ts';
import type * as AuthMock from '../../../api/mock/fixtures/auth.ts';
import type * as Session from '../../../lib/session.ts';
import type * as DevState from '../../../store/devState.ts';
import type * as Toast from '../../../ui/toast.ts';
import { closeScreens, openScreen, query, real, setFocused, setSegments } from '../../connect/shared/testing/renderScreen.ts';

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
  await session.saveTokens({ accessToken: 'a', accessTokenExpiresAt: later, refreshToken: 'r', refreshTokenExpiresAt: later });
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
  assert.deepEqual(screen.navigations, [REPLACED]);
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
  await screen.run(() => session.saveTokens({ accessToken: 'b', accessTokenExpiresAt: later, refreshToken: 's', refreshTokenExpiresAt: later }));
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
