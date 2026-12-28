// F1c 계좌 등록(API-TR-11 SIGNUP)을 실제 화면과 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 탁유진 (4.2.2)
// 후보가 0개인 가입자는 목업 스위치 「가입 때 등록된 계좌 없음」으로 만든다. 서버 답을 바꿔야 하는 경우만 목업 함수를 바꿔 끼운다.
// F10b 는 등록 함수와 테스트베드 자리(lib/testbedRegistration)를 같이 쓰므로 그대로인지 마지막에 본다.

import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';

import type * as UserMock from '../../api/mock/fixtures/user.ts';
import type * as Session from '../../lib/session.ts';
import type * as Testbed from '../../lib/testbedRegistration.ts';
import type * as DevState from '../../store/devState.ts';
import type * as Toast from '../../ui/toast.ts';
import { closeScreens, openScreen, pressHardwareBack, query, real, setFocused, setSegments } from '../connect/shared/testing/renderScreen.ts';

type Writable<T> = { -readonly [K in keyof T]: T[K] };
type Screen = Awaited<ReturnType<typeof openScreen>>;
type Sheet = { title: string; body: string; tone?: string; primary: { label: string; onPress: () => void }; onClose: () => void };
type Check = { accessibilityLabel?: string; accessibilityRole?: string; disabled?: boolean; onPress: () => void };

const mock = real<Writable<typeof UserMock>>('api/mock/fixtures/user');
const testbed = real<Writable<typeof Testbed>>('lib/testbedRegistration');
const session = real<typeof Session>('lib/session');
const { useDevState } = real<typeof DevState>('store/devState');
const { useToastStore } = real<typeof Toast>('ui/toast');
const { clearSignupDraft, readSignupDraft } = real<{ clearSignupDraft: () => void; readSignupDraft: () => unknown }>('features/auth/hooks/signupDraft');
const { mockAccountCandidates, mockRegisterAccount } = mock;
const { openTestbedRegistration } = testbed;

const F1C = { path: 'features/auth/F1cMainAccount', name: 'F1cMainAccount' };
const F10B = { path: 'features/me/F10bAccount', name: 'F10bAccount' };
const WATCHER = { path: 'features/auth/parts/SessionEndWatcher', name: 'SessionEndWatcher' };
const ACCOUNT = '모의은행 입출금';
const NONE = '불러올 본인 명의 계좌가 없어요';
const LOAD_FAILED = '계좌를 불러오지 못했어요';
const A2 = '은행 답이 늦어요';
const A3 = '계좌를 등록하지 못했어요';
const TESTBED_ANSWER = { mode: 'TESTBED', registered: false, authorizeUrl: 'https://testbed.example/authorize', state: null, expiresAt: null } as const;
const TO_LOGIN_ID = { how: 'replace', to: '/(auth)/login-id' };

/** 서버에 닿은 차례. read = 후보(API-USR-06), register:<purpose> = 계좌 등록(API-TR-11) */
let calls: string[] = [];
/** 정하면 목업 대신 답한다 */
let answerRead: (() => ReturnType<typeof mockAccountCandidates>) | null = null;
let answerRegister: (() => ReturnType<typeof mockRegisterAccount>) | null = null;

const fail = (code: string, status: number) => (): never => {
  throw { code, message: '서버 글', status };
};
const toastText = () => useToastStore.getState().current?.message;
const registers = () => calls.filter((call) => call.startsWith('register')).length;
const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });
const later = new Date(Date.now() + 3_600_000).toISOString();
const TOKENS = { accessToken: 'a', accessTokenExpiresAt: later, refreshToken: 'r', refreshTokenExpiresAt: later };

beforeEach(async () => {
  calls = [];
  answerRead = null;
  answerRegister = null;
  mock.resetUserMock();
  mock.mockAccountCandidates = (flags, purpose, ...rest) => {
    calls.push('read');
    return answerRead ? answerRead() : mockAccountCandidates(flags, purpose, ...rest);
  };
  mock.mockRegisterAccount = (flags, body, ...rest) => {
    calls.push(`register:${body.purpose}`);
    return answerRegister ? answerRegister() : mockRegisterAccount(flags, body, ...rest);
  };
  useDevState.setState({ signupNoAccount: true });
  useToastStore.setState({ current: null });
  clearSignupDraft();
  session.configureSessionStorage(session.createMemoryStorage());
  await session.saveTokens(TOKENS, 'PENDING');
  setSegments('(auth)', 'account');
});
afterEach(async () => {
  await closeScreens();
  Object.assign(mock, { mockAccountCandidates, mockRegisterAccount });
  testbed.openTestbedRegistration = openTestbedRegistration;
  useDevState.getState().reset();
});

const open = (client = newClient()) => openScreen(F1C, {}, client);
const sheet = (screen: Screen) => screen.sheet() as Sheet | undefined;
const checks = (screen: Screen) => (screen.parts('Pressable') as Check[]).filter((part) => part.accessibilityRole === 'checkbox');
const shows = async (screen: Screen, text: string) => assert.ok(await screen.until(() => screen.has(text)), text);
const showsSheet = async (screen: Screen, title: string) => assert.ok(await screen.until(() => sheet(screen)?.title === title), title);
const pressSheet = (screen: Screen) => screen.run(() => sheet(screen)?.primary.onPress());
const loading = (screen: Screen) => screen.parts('ActivityIndicator').length === 1 && !screen.has(NONE) && !screen.has(LOAD_FAILED);
/** 요청이 하나 더 나갔으면 알 수 있을 만큼 기다린다(목업은 300ms 뒤에 답한다) */
const settle = (screen: Screen) => screen.wait(400);
/** 계좌 등록을 보내는 중(밀어서 뒤로가 꺼짐) */
const sending = (screen: Screen) => screen.parts('StackScreen').some((part) => !(part.options as { gestureEnabled: boolean }).gestureEnabled);

/** 동의를 모두 하고 「주계좌 등록」 */
async function registerMain(screen: Screen) {
  assert.ok(await screen.until(() => checks(screen).length === 3), '동의 줄');
  await screen.run(() => checks(screen).find((part) => part.accessibilityLabel === '모두 동의')?.onPress());
  assert.ok(screen.canPress('주계좌 등록'));
  await screen.press('주계좌 등록');
}

test('후보가 있으면 등록을 부르지 않고 바로 s1(다시 로그인해 이어 하는 사람)', async () => {
  useDevState.setState({ signupNoAccount: false });
  const screen = await open();
  await shows(screen, ACCOUNT);
  await settle(screen);
  assert.deepEqual(calls, ['read']);
});

test('후보가 0개면 계좌 등록(SIGNUP)을 저절로 한 번 보내고 다시 읽어 s1. 보내는 동안 뒤로, 버튼, 동의가 잠기고 불러오는 모양만 보인다', async () => {
  const screen = await open();
  assert.ok(await screen.until(() => checks(screen).length === 3 && sending(screen)), '보내는 중');
  assert.ok(loading(screen));
  assert.ok(checks(screen).every((part) => part.disabled));
  assert.equal(screen.canPress('주계좌 등록'), false);
  assert.equal(Boolean(screen.button('주계좌 등록')?.busy), false);
  await screen.back();
  await screen.run(() => assert.equal(pressHardwareBack(), true));
  assert.deepEqual(screen.navigations, []);
  await shows(screen, ACCOUNT);
  assert.deepEqual(calls, ['read', 'register:SIGNUP', 'read']);
  await settle(screen);
  assert.equal(calls.length, 3);
  assert.equal(sheet(screen), undefined);
  assert.equal(toastText(), undefined);
  // 다 되면 잠금이 풀려 그대로 이어 간다
  await registerMain(screen);
  await shows(screen, '주계좌를 등록했어요');
  assert.equal(registers(), 1);
});

test('등록했는데도 0개면 되풀이하지 않고 「계좌 등록」 버튼. 두 번 눌러도 한 번만 보낸다', async () => {
  answerRead = () => ({ items: [] });
  const screen = await open();
  assert.ok(await screen.until(() => screen.canPress('계좌 등록')));
  await settle(screen);
  assert.deepEqual(calls, ['read', 'register:SIGNUP', 'read']);
  assert.ok(screen.has(NONE));
  assert.equal(screen.button('다시 불러오기'), undefined);
  assert.equal(sheet(screen), undefined);

  // 두 번째 등록 뒤에야 계좌가 생긴다
  answerRead = () => (registers() < 2 ? { items: [] } : mockAccountCandidates(useDevState.getState(), 'SIGNUP'));
  const press = screen.button('계좌 등록') as { onPress: () => void };
  await screen.run(() => {
    press.onPress();
    press.onPress();
  });
  assert.ok(loading(screen));
  assert.ok(sending(screen), '후보를 읽는 동안에도 잠근다');
  await shows(screen, ACCOUNT);
  assert.deepEqual(calls.slice(3), ['read', 'register:SIGNUP', 'read']);
});

for (const [name, answer] of [
  ['503', fail('UPSTREAM_UNAVAILABLE', 503)],
  ['500', fail('INTERNAL_ERROR', 500)],
  ['연결 끊김', fail('NETWORK_ERROR', 0)],
  ['시간 초과', fail('TIMEOUT', 0)],
  ['400(앱 실수)', fail('VALIDATION_FAILED', 400)],
  ['TESTBED 인데 은행 주소 없음', () => ({ ...TESTBED_ANSWER, authorizeUrl: null })],
] as const) {
  test(`등록 실패 ${name}: a3, 「다시 하기」는 후보를 읽고 0개면 계좌 등록을 다시 보낸다`, async (t) => {
    const warn = t.mock.method(console, 'warn', () => undefined);
    answerRegister = answer;
    const screen = await open();
    await showsSheet(screen, A3);
    assert.deepEqual([sheet(screen)?.tone, sheet(screen)?.body, sheet(screen)?.primary.label], ['warn', '다시 시도해 주세요', '다시 하기']);
    await settle(screen);
    assert.deepEqual(calls, ['read', 'register:SIGNUP']);
    // 코드만 남긴다(앱이 잘못 보낸 400 만)
    assert.deepEqual(warn.mock.calls.map((call) => call.arguments), name.startsWith('400') ? [['[F1c] 계좌 등록 요청이 잘못됨', 'VALIDATION_FAILED']] : []);
    answerRegister = null;
    await pressSheet(screen);
    assert.equal(sheet(screen), undefined);
    assert.ok(loading(screen));
    await shows(screen, ACCOUNT);
    assert.deepEqual(calls, ['read', 'register:SIGNUP', 'read', 'register:SIGNUP', 'read']);
    assert.deepEqual(screen.navigations, []);
  });
}

test('응답은 못 받았지만 서버에는 등록됨: a3 「다시 하기」나 닫고 「계좌 등록」은 후보만 읽어 s1. 등록은 한 번뿐', async () => {
  for (const close of [false, true]) {
    calls = [];
    mock.resetUserMock();
    answerRegister = () => {
      mockRegisterAccount(useDevState.getState(), { purpose: 'SIGNUP' });
      return fail('TIMEOUT', 0)();
    };
    const screen = await open();
    await showsSheet(screen, A3);
    if (close) {
      await screen.run(() => sheet(screen)?.onClose());
      await screen.press('계좌 등록');
    } else await pressSheet(screen);
    assert.ok(loading(screen));
    assert.ok(sending(screen));
    await shows(screen, ACCOUNT);
    await settle(screen);
    assert.deepEqual(calls, ['read', 'register:SIGNUP', 'read']);
    assert.equal(sheet(screen), undefined);
    await closeScreens();
    setSegments('(auth)', 'account');
    // 저절로 보내기는 로그인 하나에 한 번이라, 다시 열기 전에 새로 로그인한다
    await session.saveTokens(TOKENS, 'PENDING');
  }
});

test('누른 뒤 후보 읽기가 실패하면 등록을 보내지 않고 a2, 「다시 불러오기」 자리로. 401 이면 아이디 로그인으로', async () => {
  answerRegister = fail('UPSTREAM_UNAVAILABLE', 503);
  const screen = await open();
  await showsSheet(screen, A3);
  answerRead = fail('UPSTREAM_UNAVAILABLE', 503);
  await pressSheet(screen);
  await showsSheet(screen, A2);
  assert.equal(screen.sheets().filter((part) => part.visible).length, 1);
  await screen.run(() => sheet(screen)?.onClose());
  assert.ok(screen.has(LOAD_FAILED));
  assert.equal(screen.button('계좌 등록'), undefined);
  await settle(screen);
  assert.deepEqual(calls, ['read', 'register:SIGNUP', 'read']);
  // 다시 읽어 0개여도 저절로 보내지 않고 버튼이 남는다
  answerRead = null;
  await screen.press('다시 불러오기');
  assert.ok(await screen.until(() => screen.canPress('계좌 등록')));
  await settle(screen);
  assert.equal(registers(), 1);
  answerRead = fail('UNAUTHENTICATED', 401);
  await screen.press('계좌 등록');
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.deepEqual(screen.navigations, [TO_LOGIN_ID]);
  assert.equal(registers(), 1);
});

test('계정이 바뀐 뒤 「계좌 등록」을 누르거나 저절로 보낼 차례가 오면 보내지 않고 지금 세션이 갈 곳으로', async () => {
  for (const [name, change, to, message] of [
    ['다른 계정', () => session.saveTokens({ ...TOKENS, accessToken: 'other' }, 'ACTIVE'), '/(tabs)/home', '다른 계정으로 로그인해서 가입을 멈췄어요'],
    ['로그아웃', () => session.clearTokens(), '/(auth)/login-id', '로그인해서 이어 주세요'],
  ] as const) {
    for (const byItself of [false, true]) {
      calls = [];
      useToastStore.setState({ current: null });
      answerRead = () => ({ items: [] });
      const screen = await open();
      if (byItself) await screen.run(() => setFocused(false));
      assert.ok(await screen.until(() => (byItself ? calls.length === 1 : screen.canPress('계좌 등록'))));
      await settle(screen);
      const before = [...calls];
      await screen.run(change);
      if (byItself) await screen.run(() => setFocused(true));
      else {
        const press = screen.button('계좌 등록') as { onPress: () => void };
        await screen.run(() => {
          press.onPress();
          press.onPress();
        });
      }
      assert.ok(await screen.until(() => screen.navigations.length > 0), name);
      await settle(screen);
      assert.deepEqual(screen.navigations, [{ how: 'replace', to }], name);
      assert.equal(toastText(), message, name);
      assert.deepEqual(calls, before, name);
      assert.equal(registers(), byItself ? 0 : 1, name);
      await closeScreens();
      setSegments('(auth)', 'account');
      await session.saveTokens(TOKENS, 'PENDING');
    }
  }
});

test('바뀐 계정이 가입 대기면 F1c 를 새로 열고 도는 표시가 풀린다. 새 화면은 그 계정으로 이어 한다', async () => {
  useDevState.setState({ noMainAccount: true });
  answerRead = () => ({ items: [] });
  const screen = await open();
  assert.ok(await screen.until(() => screen.canPress('계좌 등록')));
  await screen.run(() => session.saveTokens({ ...TOKENS, accessToken: 'other' }, 'PENDING'));
  await screen.press('계좌 등록');
  assert.ok(sending(screen));
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.deepEqual(screen.navigations, [{ how: 'replace', to: '/(auth)/account' }]);
  assert.equal(toastText(), '다른 계정으로 로그인해서 가입을 멈췄어요');
  assert.ok(await screen.until(() => !sending(screen) && screen.canPress('계좌 등록')));
  assert.equal(registers(), 1);
  await screen.close();
  answerRead = null;
  const next = await open();
  await shows(next, ACCOUNT);
  assert.equal(sending(next), false);
});

test('바뀐 세션이 갈 곳을 읽는 사이 화면이 사라지면 늦게 옮기거나 토스트를 띄우지 않는다', async () => {
  answerRead = () => ({ items: [] });
  const screen = await open();
  assert.ok(await screen.until(() => screen.canPress('계좌 등록')));
  await screen.run(() => session.saveTokens({ ...TOKENS, accessToken: 'other' }, 'ACTIVE'));
  await screen.press('계좌 등록');
  assert.deepEqual(screen.navigations, []);
  await screen.close();
  await settle(screen);
  assert.deepEqual(screen.navigations, []);
  assert.equal(toastText(), undefined);
});

test('누른 뒤 후보를 읽는 사이 계정이 바뀌면 등록을 보내지 않는다', async () => {
  answerRead = () => ({ items: [] });
  const screen = await open();
  assert.ok(await screen.until(() => screen.canPress('계좌 등록')));
  await screen.press('계좌 등록');
  await screen.run(() => session.saveTokens({ ...TOKENS, accessToken: 'other' }, 'PENDING'));
  await screen.until(() => calls.length === 4);
  await settle(screen);
  assert.deepEqual(calls, ['read', 'register:SIGNUP', 'read', 'read']);
  assert.deepEqual(screen.navigations, []);
});

test('목업 스위치 「계좌 등록 실패」도 a3. 닫으면 창만 닫고 「계좌 등록」이 남아, 누르면 다시 보낸다', async () => {
  useDevState.setState({ accountRegisterFail: true });
  const screen = await open();
  await showsSheet(screen, A3);
  await screen.run(() => sheet(screen)?.onClose());
  assert.equal(sheet(screen), undefined);
  assert.ok(screen.canPress('계좌 등록'));
  await settle(screen);
  assert.equal(registers(), 1);
  useDevState.setState({ accountRegisterFail: false });
  await screen.press('계좌 등록');
  await shows(screen, ACCOUNT);
  assert.equal(registers(), 2);
});

test('등록이 401: 안내 뒤 아이디 로그인으로(후보 읽기의 401 과 같은 길), a3 은 없다', async () => {
  answerRegister = fail('UNAUTHENTICATED', 401);
  const screen = await open();
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.deepEqual(screen.navigations, [TO_LOGIN_ID]);
  assert.equal(toastText(), '로그인해서 이어 주세요');
  assert.equal(sheet(screen), undefined);
});

test('등록 중 다른 기기에서 로그인(SESSION_REPLACED): 토큰을 지우고 로그인 첫 화면 a2 로', async () => {
  const client = newClient();
  await openScreen(WATCHER, {}, client);
  answerRegister = fail('SESSION_REPLACED', 401);
  const screen = await open(client);
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  await screen.wait(50);
  assert.deepEqual(screen.navigations, [{ how: 'dismissAll' }, { how: 'replace', to: { pathname: '/(auth)/login', params: { reason: 'replaced' } } }]);
  assert.equal(await session.hasSession(), false);
  assert.equal(toastText(), undefined);
});

test('등록이 가입 기한 지남(410): 토큰을 지우고 회원가입을 처음부터 하라고 알린다', async () => {
  answerRegister = fail('SIGNUP_EXPIRED', 410);
  const screen = await open();
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.deepEqual(screen.navigations, [{ how: 'dismissTo', to: '/(auth)/login' }]);
  assert.equal(toastText(), '가입 기한이 지났어요. 회원가입을 처음부터 해 주세요');
  assert.equal(await session.hasSession(), false);
});

test('은행 화면(테스트베드): 성공이면 후보를 다시 읽어 s1, 실패면 a3, 그냥 닫으면 알림창 없이 후보를 다시 읽고 그 자리', async () => {
  for (const outcome of ['SUCCESS', 'FAILED', 'CANCEL'] as const) {
    calls = [];
    mock.resetUserMock();
    answerRegister = () => ({ ...TESTBED_ANSWER });
    const opened: unknown[] = [];
    testbed.openTestbedRegistration = async (result, sub) => {
      opened.push([result.authorizeUrl, sub]);
      if (outcome === 'SUCCESS') answerRead = () => mockAccountCandidates({ ...useDevState.getState(), signupNoAccount: false }, 'SIGNUP');
      return outcome;
    };
    const screen = await open();
    if (outcome === 'SUCCESS') await shows(screen, ACCOUNT);
    else if (outcome === 'FAILED') await showsSheet(screen, A3);
    else assert.ok(await screen.until(() => screen.canPress('계좌 등록')));
    await settle(screen);
    assert.deepEqual(opened, [[TESTBED_ANSWER.authorizeUrl, '모의 은행에서만 등록할 수 있어요']], outcome);
    assert.deepEqual(calls, outcome === 'FAILED' ? ['read', 'register:SIGNUP'] : ['read', 'register:SIGNUP', 'read'], outcome);
    if (outcome !== 'FAILED') assert.equal(sheet(screen), undefined, outcome);
    await closeScreens();
    answerRead = null;
    setSegments('(auth)', 'account');
    // 저절로 보내기는 로그인 하나에 한 번이라, 다시 열기 전에 새로 로그인한다
    await session.saveTokens(TOKENS, 'PENDING');
  }
});

test('보내는 사이 로그아웃하거나 다른 계정으로 로그인하면 늦게 온 결과를 버린다', async () => {
  for (const [name, answer, change] of [
    ['성공, 다른 계정', null, () => session.saveTokens({ ...TOKENS, accessToken: 'other' }, 'PENDING')],
    ['401, 로그아웃', fail('UNAUTHENTICATED', 401), () => session.clearTokens()],
    ['503, 다른 계정', fail('UPSTREAM_UNAVAILABLE', 503), () => session.saveTokens({ ...TOKENS, accessToken: 'other' }, 'ACTIVE')],
    ['기한 지남, 다른 계정', fail('SIGNUP_EXPIRED', 410), () => session.saveTokens({ ...TOKENS, accessToken: 'other' }, 'ACTIVE')],
  ] as const) {
    calls = [];
    answerRegister = answer;
    const screen = await open();
    assert.ok(await screen.until(() => sending(screen)), `${name}: 보내는 중`);
    await screen.run(change);
    await screen.until(() => registers() === 1);
    await settle(screen);
    assert.deepEqual(calls, ['read', 'register:SIGNUP'], name);
    assert.deepEqual(screen.navigations, [], name);
    assert.equal(sheet(screen), undefined, name);
    assert.equal(toastText(), undefined, name);
    await closeScreens();
    mock.resetUserMock();
    await session.saveTokens(TOKENS, 'PENDING');
  }
});

test('보내는 사이 화면을 떠나면 늦게 온 401 로 화면을 옮기거나 토스트를 띄우지 않는다', async () => {
  answerRegister = fail('UNAUTHENTICATED', 401);
  const screen = await open();
  assert.ok(await screen.until(() => sending(screen)));
  await screen.close();
  await settle(screen);
  assert.equal(registers(), 1);
  assert.deepEqual(screen.navigations, []);
  assert.equal(toastText(), undefined);
});

test('등록은 됐는데 후보 다시 읽기가 503 이면 a2 만. 「다시 하기」는 후보만 다시 읽고 등록을 또 보내지 않는다', async () => {
  const screen = await open();
  await screen.until(() => calls.length === 1);
  answerRead = fail('UPSTREAM_UNAVAILABLE', 503);
  await showsSheet(screen, A2);
  assert.equal(screen.sheets().filter((part) => part.visible).length, 1);
  answerRead = null;
  await pressSheet(screen);
  await shows(screen, ACCOUNT);
  assert.deepEqual(calls, ['read', 'register:SIGNUP', 'read', 'read']);
});

test('처음 후보 읽기가 실패하면 등록을 보내지 않고 「다시 불러오기」, 다시 읽어 0개면 그때 저절로 보낸다', async () => {
  answerRead = fail('UPSTREAM_UNAVAILABLE', 503);
  const screen = await open();
  await showsSheet(screen, A2);
  await screen.run(() => sheet(screen)?.onClose());
  assert.ok(screen.has(LOAD_FAILED));
  assert.equal(screen.button('계좌 등록'), undefined);
  assert.equal(registers(), 0);
  answerRead = null;
  await screen.press('다시 불러오기');
  await shows(screen, ACCOUNT);
  assert.deepEqual(calls, ['read', 'read', 'register:SIGNUP', 'read']);
});

test('약관 원문이 위에 열려 있는 동안에는 저절로 보내지 않고, 보낸 뒤의 a3, 토스트와 이동, 은행 화면은 돌아왔을 때', async () => {
  let screen = await open();
  await screen.run(() => setFocused(false));
  await settle(screen);
  assert.deepEqual(calls, ['read']);
  answerRegister = fail('UPSTREAM_UNAVAILABLE', 503);
  await screen.run(() => setFocused(true));
  await screen.run(() => setFocused(false));
  await screen.until(() => registers() === 1);
  await settle(screen);
  assert.equal(sheet(screen), undefined, 'a3 은 뒤에서 뜨지 않는다');
  await screen.run(() => setFocused(true));
  assert.equal(sheet(screen)?.title, A3);

  for (const [answer, came] of [
    [fail('UNAUTHENTICATED', 401), () => toastText() === '로그인해서 이어 주세요' && screen.navigations.length === 1],
    [() => ({ ...TESTBED_ANSWER }), () => toastText() === '은행 계좌 등록 화면은 아직 연결 전이에요' && screen.canPress('계좌 등록')],
  ] as const) {
    await closeScreens();
    // 저절로 보내기는 로그인 하나에 한 번이라, 다시 열기 전에 새로 로그인한다
    await session.saveTokens(TOKENS, 'PENDING');
    calls = [];
    answerRegister = answer;
    screen = await open();
    assert.ok(await screen.until(() => sending(screen)));
    await screen.run(() => setFocused(false));
    await screen.until(() => registers() === 1);
    await settle(screen);
    assert.equal(toastText(), undefined);
    assert.deepEqual(screen.navigations, []);
    await screen.run(() => setFocused(true));
    assert.ok(await screen.until(came));
    assert.equal(registers(), 1);
    useToastStore.setState({ current: null });
  }
});

test('F1d 「계좌부터 다시 고르기」로 돌아오면 s1 이고 다시 등록하지 않는다', async () => {
  const screen = await open();
  await shows(screen, ACCOUNT);
  await registerMain(screen);
  await shows(screen, '주계좌를 등록했어요');
  assert.ok(readSignupDraft());
  await screen.press('PIN 설정');
  await screen.run(() => setFocused(false));
  // F1d 가 표를 지우고 뒤로 온다
  clearSignupDraft();
  await screen.run(() => setFocused(true));
  assert.ok(await screen.until(() => screen.button('주계좌 등록') !== undefined && screen.has(ACCOUNT)));
  await settle(screen);
  assert.equal(registers(), 1);
});

test('「주계좌 등록」을 눌러 다시 읽었는데 계좌가 없어졌으면 토스트 없이 「계좌 등록」. 저절로 보내지는 않는다', async () => {
  useDevState.setState({ signupNoAccount: false });
  const screen = await open();
  await shows(screen, ACCOUNT);
  useDevState.setState({ signupNoAccount: true });
  await registerMain(screen);
  assert.ok(await screen.until(() => screen.canPress('계좌 등록')));
  await settle(screen);
  assert.ok(screen.has(NONE));
  assert.equal(toastText(), undefined);
  assert.equal(registers(), 0);
  await screen.press('계좌 등록');
  await shows(screen, ACCOUNT);
  assert.equal(registers(), 1);
});

test('화면을 다시 열면 전에 읽은 빈 목록을 믿지 않고 새로 읽는다: 그사이 계좌가 생겼으면 등록을 보내지 않는다', async () => {
  const client = newClient();
  answerRead = () => ({ items: [] });
  const before = await open(client);
  assert.ok(await before.until(() => before.canPress('계좌 등록')));
  await before.close();
  calls = [];
  answerRead = null;
  useDevState.setState({ signupNoAccount: false });
  const screen = await open(client);
  assert.ok(loading(screen));
  await shows(screen, ACCOUNT);
  await settle(screen);
  assert.deepEqual(calls, ['read']);
});

test('등록 응답은 못 받았는데 뒤에서 다시 읽은 후보에 계좌가 있으면 a3 을 거두고 s1', async () => {
  const client = newClient();
  answerRegister = fail('TIMEOUT', 0);
  const screen = await open(client);
  await showsSheet(screen, A3);
  useDevState.setState({ signupNoAccount: false });
  await screen.run(() => void client.refetchQueries());
  await shows(screen, ACCOUNT);
  assert.equal(sheet(screen), undefined);
});

test('F10b 는 그대로: CHANGE 로 등록하고, 테스트베드 안내는 「바꿀 수 있어요」, 실패는 a2', async () => {
  useDevState.setState({ signupNoAccount: false });
  await session.saveTokens(TOKENS, 'ACTIVE');
  setSegments('(tabs)', 'me', 'account');
  answerRegister = () => ({ ...TESTBED_ANSWER });
  const screen = await openScreen(F10B, {}, newClient());
  assert.ok(await screen.until(() => screen.canPress('주계좌 바꾸기')));
  await screen.press('주계좌 바꾸기');
  assert.ok(await screen.until(() => toastText() !== undefined));
  assert.deepEqual([toastText(), useToastStore.getState().current?.sub], ['은행 계좌 등록 화면은 아직 연결 전이에요', '모의 은행에서만 바꿀 수 있어요']);
  assert.ok(await screen.until(() => screen.canPress('주계좌 바꾸기')));
  answerRegister = fail('UPSTREAM_UNAVAILABLE', 503);
  await screen.press('주계좌 바꾸기');
  await showsSheet(screen, A3);
  answerRegister = null;
  await pressSheet(screen);
  await shows(screen, '본인 명의 계좌만 쓸 수 있어요');
  assert.ok(await screen.until(() => screen.canPress('주계좌로 쓰기')));
  assert.deepEqual(calls, ['register:CHANGE', 'register:CHANGE', 'register:CHANGE', 'read']);
});

test('보내는 중에 닫혔다 같은 세션에서 다시 열리면 저절로 또 보내지 않고 「계좌 등록」. 새로 로그인하면 다시 한 번 저절로 보낸다(PR #134 리뷰)', async () => {
  answerRead = () => ({ items: [] });
  const first = await open();
  assert.ok(await first.until(() => sending(first)), '보내는 중');
  await first.close();
  const again = await open();
  assert.ok(await again.until(() => again.canPress('계좌 등록')));
  await settle(again);
  assert.equal(registers(), 1);
  assert.ok(again.has(NONE));
  assert.equal(sheet(again), undefined);
  // 버튼은 후보부터 읽어, 그사이 등록된 계좌가 있으면 또 보내지 않는다
  answerRead = null;
  await again.press('계좌 등록');
  await shows(again, ACCOUNT);
  assert.equal(registers(), 1);
  assert.equal(calls.at(-1), 'read');
  await again.close();

  for (const [name, change] of [
    ['로그아웃 뒤 다시 가입', async () => { await session.clearTokens(); await session.saveTokens(TOKENS, 'PENDING'); }],
    ['다른 계정', () => session.saveTokens({ ...TOKENS, accessToken: 'other' }, 'PENDING')],
  ] as const) {
    calls = [];
    mock.resetUserMock();
    await change();
    const next = await open();
    await shows(next, ACCOUNT);
    assert.deepEqual(calls, ['read', 'register:SIGNUP', 'read'], name);
    await next.close();
  }
});
