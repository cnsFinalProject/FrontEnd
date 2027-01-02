// F1h 계정 찾기를 로그인하지 않고(F1a, F1g) 열었을 때와 로그인한 채(F10d 비밀번호 바꾸기, 주소 from=change) 열었을 때 갈 곳이 다른지
// 실제 화면과 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 탁유진 (4.2.2)

import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';

import type * as AuthMock from '../../../api/mock/fixtures/auth.ts';
import type * as Session from '../../../lib/session.ts';
import type * as TestIdentity from '../../../lib/testIdentity.ts';
import type * as DevState from '../../../store/devState.ts';
import { closeScreens, openScreen, query, real, setCanGoBack, setSearchParams } from '../../connect/shared/testing/renderScreen.ts';

const { useDevState } = real<typeof DevState>('store/devState');
const { resetAuthMock } = real<typeof AuthMock>('api/mock/fixtures/auth');
const client = real<{ USE_MOCK: boolean }>('api/client');
const session = real<typeof Session>('lib/session');
const { closeTestIdentityWindow, registerTestIdentityHost } = real<typeof TestIdentity>('lib/testIdentity');

const LOGIN_ID = { how: 'dismissTo', to: '/(auth)/login-id' };
const PASSWORD = { how: 'dismissTo', to: '/(tabs)/me/password', options: { withAnchor: true } };
const FIND_SIGNED_IN = { pathname: '/(auth)/find', params: { from: 'change' } };
const BACK_LABEL = '비밀번호 바꾸기로 돌아가기';

type Screen = Awaited<ReturnType<typeof openScreen>>;
type Action = { label: string; onPress: () => void };
type Sheet = { title: string; body: string; primary: Action; secondary?: Action };

let unhost: () => void;
beforeEach(() => {
  resetAuthMock();
  unhost = registerTestIdentityHost();
});
afterEach(async () => {
  await closeScreens();
  client.USE_MOCK = true;
  unhost();
  useDevState.getState().reset();
});

const open = (path: string, name: string) => openScreen({ path, name }, {}, new query.QueryClient({ defaultOptions: { queries: { retry: false } } }));

/** 본인인증까지 마친다. from 은 온 곳(없으면 로그인 전) */
async function verified(from?: string): Promise<Screen> {
  setSearchParams({ from });
  const screen = await open('features/auth/F1hFindAccount/F1hFindAccount', 'F1hFindAccount');
  await screen.press('본인인증 하기');
  await screen.run(() => closeTestIdentityWindow(true));
  return screen;
}
const found = async (screen: Screen) => assert.ok(await screen.until(() => screen.canPress('비밀번호도 재설정')));

test('로그인하지 않고 찾았으면 「이 아이디로 로그인」, 「그냥 로그인할게요」가 F1g 로 간다', async () => {
  const screen = await verified();
  await found(screen);
  await screen.press('이 아이디로 로그인');
  await screen.press('비밀번호도 재설정');
  await screen.press('그냥 로그인할게요');
  assert.deepEqual(screen.navigations, [LOGIN_ID, LOGIN_ID]);
});

test('로그인한 채(F10d) 찾았으면 로그인 화면을 열지 않고, 두 버튼 모두 「비밀번호 바꾸기로 돌아가기」로 온 화면에 돌아간다', async () => {
  const screen = await verified('change');
  await found(screen);
  assert.equal(screen.button('이 아이디로 로그인'), undefined);
  await screen.press(BACK_LABEL);
  await screen.press('비밀번호도 재설정');
  assert.equal(screen.button('그냥 로그인할게요'), undefined);
  await screen.press(BACK_LABEL);
  assert.deepEqual(screen.navigations, [PASSWORD, PASSWORD]);
});

test('로그인한 채 연 것은 새 비밀번호 화면(F1h 이어서)과 거기서 다시 찾을 때도 이어진다', async () => {
  const screen = await verified('change');
  await found(screen);
  await screen.press('비밀번호도 재설정');
  await screen.press('새 비밀번호 설정');
  const { to } = screen.navigations[0] as { to: { pathname: string; params: Record<string, string> } };
  assert.equal(to.pathname, '/(auth)/new-password');
  assert.equal(to.params.from, 'change');
  await closeScreens();

  // 재설정 표가 없어 a2 「아이디가 기억 안 나요」 → 다시 F1h. 온 화면이 없을 때의 뒤로도 F1h
  // a2 는 아래에 있는 F1h 로 돌아간다(새로 쌓으면 끝난 F1h 가 뒤로에 남는다)
  for (const [from, href] of [
    ['change', FIND_SIGNED_IN],
    [undefined, '/(auth)/find'],
  ] as const) {
    setSearchParams({ flow: 'gone', from });
    setCanGoBack(false);
    const next = await open('features/auth/F1hFindAccount/F1hNewPassword', 'F1hNewPassword');
    await next.back();
    await next.run(() => (next.sheet() as Sheet).primary.onPress());
    assert.deepEqual(next.navigations, [
      { how: 'replace', to: href },
      { how: 'dismissTo', to: { pathname: '/(auth)/find', params: { from, again: 'gone' } } },
    ]);
    await closeScreens();
  }
});

test('새 비밀번호 a2 에서 돌아온 F1h 는 찾은 결과를 비우고 본인인증부터 다시 한다', async () => {
  setSearchParams({});
  const screen = await open('../app/(auth)/find', 'default');
  await screen.press('본인인증 하기');
  await screen.run(() => closeTestIdentityWindow(true));
  await found(screen);
  await screen.press('비밀번호도 재설정');
  await screen.run(() => setSearchParams({ again: 'flow-1' }));
  assert.ok(screen.canPress('본인인증 하기'));
  assert.equal(screen.button('새 비밀번호 설정'), undefined);
  // 두 번째에도 다시 처음부터
  await screen.press('본인인증 하기');
  await screen.run(() => closeTestIdentityWindow(true));
  await found(screen);
  await screen.run(() => setSearchParams({ again: 'flow-2' }));
  assert.ok(screen.canPress('본인인증 하기'));
});

test('a3 가입한 아이디 없음: 로그인 전이면 「회원가입」, 로그인한 채면 가입 대신 비밀번호 바꾸기로 돌아간다', async () => {
  useDevState.setState({ accountNotFound: true });
  const before = await verified();
  assert.ok(await before.until(() => before.sheet() !== undefined));
  assert.equal((before.sheet() as Sheet).primary.label, '회원가입');
  await before.run(() => (before.sheet() as Sheet).primary.onPress());
  assert.deepEqual(before.navigations, [{ how: 'replace', to: '/(auth)/signup' }]);
  await closeScreens();

  const screen = await verified('change');
  assert.ok(await screen.until(() => screen.sheet() !== undefined));
  const sheet = screen.sheet() as Sheet;
  assert.equal(sheet.title, '가입한 아이디가 없어요');
  assert.ok(!sheet.body.includes('가입부터'));
  assert.deepEqual([sheet.primary.label, sheet.secondary?.label], ['다시 확인하기', BACK_LABEL]);
  await screen.run(() => sheet.secondary?.onPress());
  assert.deepEqual(screen.navigations, [PASSWORD]);
});

test('앱바 뒤로: 온 화면이 있으면 그리로, 없으면(새로고침) 로그인한 채면 비밀번호 바꾸기, 아니면 F1a', async () => {
  for (const [from, away] of [
    ['change', PASSWORD],
    [undefined, { how: 'replace', to: '/(auth)/login' }],
  ] as const) {
    setSearchParams({ from });
    const screen = await open('features/auth/F1hFindAccount/F1hFindAccount', 'F1hFindAccount');
    await screen.back();
    setCanGoBack(false);
    await screen.back();
    assert.deepEqual(screen.navigations, [{ how: 'back' }, away]);
    await closeScreens();
  }
});

test('F10d 의 「지금 비밀번호가 기억 안 나요」는 로그인한 채 왔다는 표시를 달고 F1h 를 연다', async () => {
  const screen = await open('features/me/F10dPassword', 'F10dPassword');
  const link = screen.parts('Pressable').find((part) => part.accessibilityHint === '계정 찾기로 가요') as { onPress: () => void };
  await screen.run(() => link.onPress());
  assert.deepEqual(screen.navigations, [{ how: 'push', to: FIND_SIGNED_IN }]);
});

test('실제 API: 주소에 from=change 가 남아 있어도 로그인이 풀렸으면(웹 새로고침) 로그인 전처럼, 로그인이 있으면 돌아가기로(PR #133 리뷰)', async () => {
  const later = new Date(Date.now() + 3_600_000).toISOString();
  const tokens = { accessToken: 'a', accessTokenExpiresAt: later, refreshToken: 'r', refreshTokenExpiresAt: later };
  for (const [name, prepare, signedIn] of [
    ['아직 읽지 않음', async () => undefined, false],
    ['로그인 풀림', () => session.hasSession(), false],
    ['로그인 있음', () => session.saveTokens(tokens, 'ACTIVE'), true],
  ] as const) {
    session.configureSessionStorage(session.createMemoryStorage());
    await prepare();
    const screen = await verified('change');
    await found(screen);
    // 찾기까지는 목업으로 하고, 그 뒤 그리는 버튼만 실제 API 로 본다
    client.USE_MOCK = false;
    await screen.press('비밀번호도 재설정');
    await screen.press(signedIn ? BACK_LABEL : '그냥 로그인할게요');
    assert.equal(screen.button(signedIn ? '그냥 로그인할게요' : BACK_LABEL), undefined, name);
    await screen.back();
    await screen.press(signedIn ? BACK_LABEL : '이 아이디로 로그인');
    assert.equal(screen.button(signedIn ? '이 아이디로 로그인' : BACK_LABEL), undefined, name);
    setCanGoBack(false);
    await screen.back();
    const to = signedIn ? PASSWORD : LOGIN_ID;
    assert.deepEqual(screen.navigations, [to, to, signedIn ? PASSWORD : { how: 'replace', to: '/(auth)/login' }], name);
    await closeScreens();
    client.USE_MOCK = true;
  }
});
