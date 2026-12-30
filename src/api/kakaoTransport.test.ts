// 카카오 로그인(API-USR-14)과 연동(API-USR-15)이 서버로 보내는 요청을 실제 모드로 본다: 화면 → 가짜 SDK → 가짜 fetch. 토큰은 모두 가짜 값이다. 주인 탁유진
// KAKAO_LOGIN_ON 이 꺼져 있어, 켠 것처럼 requestKakaoAuth 자리에 스위치 없는 requestWithSdk 를 끼운다. 꺼진 동안의 동작은 src/lib/kakao.test.ts.

import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';
import { inspect } from 'node:util';

import { closeScreens, fakePackage, openScreen, query, real } from '../features/connect/shared/testing/renderScreen.ts';
import type * as Session from '../lib/session.ts';

process.env.EXPO_PUBLIC_USE_MOCK = '0';
process.env.EXPO_PUBLIC_API_BASE_URL = 'https://api.example.com';
process.env.EXPO_PUBLIC_KAKAO_NATIVE_APP_KEY = 'test-native-key';

const SECRET = 'secret-from-kakao';
/** SDK 창을 연 횟수. 열 때마다 다른 액세스 토큰을 준다 */
let logins = 0;
const KAKAO_TOKENS = { refreshToken: `${SECRET}-refresh`, idToken: `${SECRET}-id`, scopes: ['profile'] };
const bodyOf = (login: number) => ({ accessToken: `${SECRET}-access-${login}` });

const toasts: unknown[][] = [];
fakePackage('react-native', { TurboModuleRegistry: { get: () => ({}) } });
fakePackage('@react-native-kakao/core', { then: undefined, initializeKakaoSDK: () => Promise.resolve() });
fakePackage('@react-native-kakao/user', { then: undefined, login: () => Promise.resolve({ ...KAKAO_TOKENS, ...bodyOf((logins += 1)) }) });
fakePackage('@/ui/toast', { toast: (...args: unknown[]) => void toasts.push(args) });

const kakao = real<Record<'requestKakaoAuth' | 'requestWithSdk', () => Promise<unknown>>>('lib/kakao');
kakao.requestKakaoAuth = kakao.requestWithSdk;
const session = real<typeof Session>('lib/session');
real<{ installSession: () => void }>('lib/sessionSetup').installSession();

const pair = { accessToken: 'our-access', accessTokenExpiresAt: '2027-02-19T10:15:00+09:00', refreshToken: 'our-refresh', refreshTokenExpiresAt: '2027-03-05T10:00:00+09:00' };
const ME = { loginId: 'doyun_park', name: '박도윤', status: 'ACTIVE', nextStep: 'NONE', kakaoLinked: false };
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

type Sent = { url: string; method?: string; headers: Record<string, string>; body: unknown };
const originalFetch = globalThis.fetch;
let sent: Sent[];
/** 저장소에 쓴 모든 것(지운 것 포함) */
let written: string[];
const logs: unknown[][] = [];
let answer: () => Response | Promise<Response>;

beforeEach(() => {
  logins = 0;
  sent = [];
  written = [];
  toasts.length = 0;
  logs.length = 0;
  const memory = session.createMemoryStorage();
  session.configureSessionStorage({ ...memory, set: (key, value) => (written.push(`${key}=${value}`), memory.set(key, value)) });
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    if (init.method === 'GET') return json(200, ME);
    sent.push({ url, method: init.method, headers: init.headers as Record<string, string>, body: JSON.parse(String(init.body)) });
    return answer();
  }) as typeof fetch;
  for (const level of ['log', 'info', 'warn', 'error', 'debug'] as const) mock.method(console, level, (...args: unknown[]) => void logs.push(args));
});
afterEach(async () => {
  await closeScreens();
  mock.restoreAll();
  globalThis.fetch = originalFetch;
  // 카카오 토큰은 요청 본문에만 있고 로그, 저장소, 안내 글에는 없다
  assert.deepEqual(logs, []);
  assert.doesNotMatch(inspect({ written, toasts }, { depth: null }), new RegExp(SECRET));
});

const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false } } });

async function pressKakaoLogin() {
  const screen = await openScreen({ path: 'features/auth/F1aStart', name: 'F1aStart' }, {}, newClient());
  const button = screen.parts('Pressable').find((part) => part.accessibilityLabel === '카카오로 로그인') as { onPress: () => void };
  await screen.run(() => button.onPress());
  return screen;
}

type Screen = Awaited<ReturnType<typeof openScreen>>;
type Sheet = { onClose: () => void; secondary: { onPress: () => void } };
/** F10c 에서 카카오로 로그인해 a1 을 연다. 열린 화면을 주면 그 화면에서 다시 한다 */
async function openLinkSheet(client = newClient(), again?: Screen) {
  await session.saveTokens(pair, 'ACTIVE');
  const screen = again ?? (await openScreen({ path: 'features/me/F10cKakao', name: 'F10cKakao' }, {}, client));
  const before = sent.length;
  const button = () => screen.parts('Pressable').find((part) => part.accessibilityLabel === '카카오 계정 연결하기') as { onPress: () => void } | undefined;
  assert.ok(await screen.until(() => Boolean(button())));
  await screen.run(() => button()?.onPress());
  assert.ok(await screen.until(() => Boolean(screen.sheet())));
  assert.equal(sent.length, before, '「연결하기」를 누르기 전에는 보내지 않는다');
  return screen;
}
/** a1 「연결하기」. times 는 화면이 다시 그려지기 전에 이어서 누른 횟수 */
const confirm = (screen: Screen, times = 1) => {
  const { onPress } = (screen.sheet() as { primary: { onPress: () => void } }).primary;
  return screen.run(() => Array.from({ length: times }, onPress));
};
async function pressKakaoLink(client = newClient(), again?: Screen) {
  const screen = await openLinkSheet(client, again);
  await confirm(screen);
  return screen;
}

test('카카오 로그인: /auth/kakao/login 으로 { accessToken } 만 보낸다. 기기 번호는 있고 인증 헤더는 없다. 저장하는 것은 우리 토큰뿐', async () => {
  // 앞 로그인이 남아 있어도 싣지 않는다
  await session.saveTokens(pair, 'ACTIVE');
  answer = () => json(200, { tokens: pair, status: 'ACTIVE', nextStep: 'NONE', replacedOtherDevice: false });
  const screen = await pressKakaoLogin();
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.equal(sent.length, 1);
  const [{ url, method, headers, body }] = sent;
  assert.equal(url, 'https://api.example.com/api/v1/auth/kakao/login');
  assert.equal(method, 'POST');
  assert.deepEqual(body, bodyOf(1));
  assert.equal('Authorization' in headers, false);
  assert.ok(headers['X-Device-Id']);
  assert.ok(written.some((entry) => entry.includes('our-access')));
});

test('카카오 연동: /me/social/kakao 로 { accessToken } 만 보낸다. 인증 헤더는 우리 토큰이다', async () => {
  answer = () => json(200, { kakaoLinked: true });
  const screen = await pressKakaoLink();
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.equal(sent.length, 1);
  const [{ url, method, headers, body }] = sent;
  assert.equal(url, 'https://api.example.com/api/v1/me/social/kakao');
  assert.equal(method, 'POST');
  assert.deepEqual(body, bodyOf(1));
  assert.equal(headers.Authorization, 'Bearer our-access');
  assert.ok(headers['X-Device-Id']);
  assert.deepEqual(toasts, [['카카오를 연결했어요']]);
});

test('서버가 카카오 토큰을 거절하면(KAKAO_AUTH_FAILED) 로그인도 연동도 안내만 하고 그 화면에 머문다. 다시 보내지 않는다', async () => {
  answer = () => json(422, { code: 'KAKAO_AUTH_FAILED', message: '카카오 인증에 실패했어요. 다시 시도해 주세요.' });
  for (const [press, toast] of [
    [() => pressKakaoLogin(), ['카카오 인증에 실패했어요. 다시 시도해 주세요.']],
    [() => pressKakaoLink(), ['카카오를 연결하지 못했어요', { sub: '잠시 뒤 다시 해 주세요' }]],
  ] as const) {
    sent = [];
    toasts.length = 0;
    const screen = await press();
    assert.ok(await screen.until(() => toasts.length > 0));
    assert.deepEqual(toasts, [toast]);
    assert.equal(sent.length, 1);
    assert.deepEqual(screen.navigations, []);
    assert.ok(await screen.until(() => !screen.sheet()));
    await closeScreens();
  }
});

test('카카오 연동이 되거나 실패한 뒤 화면을 떠나면 요청 기록에 카카오 토큰이 남지 않는다. 되면 내 정보에 연결됨이 바로 보인다', async () => {
  for (const [linked, response, toast] of [
    [true, () => json(200, { kakaoLinked: true }), '카카오를 연결했어요'],
    [false, () => json(422, { code: 'KAKAO_AUTH_FAILED', message: '카카오 인증에 실패했어요. 다시 시도해 주세요.' }), '카카오를 연결하지 못했어요'],
  ] as const) {
    answer = response;
    sent = [];
    toasts.length = 0;
    const client = newClient();
    /** 내 정보 저장소에 적힌 연결 여부가 바뀐 차례. 다시 읽은 가짜 서버 값(false)이 덮기 전의 것도 본다 */
    const seen: unknown[] = [];
    client.getQueryCache().subscribe(() => void seen.push(client.getQueryData<{ kakaoLinked: boolean }>(['user', 'me'])?.kakaoLinked));
    const screen = await pressKakaoLink(client);
    assert.ok(await screen.until(() => toasts.length > 0));
    assert.equal(toasts[0][0], toast);
    assert.equal(seen.includes(true), linked);
    assert.deepEqual(screen.navigations, linked ? [{ how: 'dismissTo', to: '/(tabs)/me' }] : []);
    await screen.close();
    await new Promise((resolve) => setTimeout(resolve, 20));
    assert.deepEqual(client.getMutationCache().getAll(), []);
    assert.doesNotMatch(inspect(client.getQueryCache().getAll().map((one) => one.state), { depth: null }), new RegExp(SECRET));
    client.clear();
  }
});

test('카카오 연동을 보내는 중과 실패 뒤 머무는 동안에도 요청 기록에 토큰이 없다. 다시 누르면 카카오 창부터 새로 열어 새 토큰을 보낸다', async () => {
  const client = newClient();
  /** 요청 기록의 상태. 감싼 본문은 이미 꺼내 비었어야 한다 */
  const statuses = () =>
    client.getMutationCache().getAll().map(({ state }) => {
      assert.throws(state.variables as () => unknown, /이미 꺼낸 값/);
      assert.doesNotMatch(inspect(state, { depth: null, showHidden: true }), new RegExp(SECRET));
      return state.status;
    });
  let finish = (_response: Response) => {};
  answer = () => new Promise((resolve) => (finish = resolve));
  const screen = await pressKakaoLink(client);
  assert.ok(await screen.until(() => sent.length === 1));
  assert.deepEqual(statuses(), ['pending']);
  assert.ok(await screen.until(() => (screen.sheet() as { primary: { busy: boolean } }).primary.busy));
  await screen.run(() => finish(json(422, { code: 'KAKAO_AUTH_FAILED', message: '' })));
  assert.ok(await screen.until(() => toasts.length > 0));
  assert.deepEqual(statuses(), ['error']);
  assert.ok(await screen.until(() => !screen.sheet()));

  answer = () => json(200, { kakaoLinked: true });
  await pressKakaoLink(client, screen);
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.equal(logins, 2);
  assert.deepEqual(sent.map((one) => one.body), [bodyOf(1), bodyOf(2)]);
  assert.deepEqual(toasts.map(([text]) => text), ['카카오를 연결하지 못했어요', '카카오를 연결했어요']);
  assert.deepEqual(statuses(), ['success']);
});

test('「연결하기」를 같은 순간 두 번 눌러도 요청은 한 번. 되거나, 실패하거나, 그사이 로그인이 바뀌어도 끝나면 풀려 다시 연결할 수 있다', async () => {
  const relogin = () => session.saveTokens({ ...pair, accessToken: 'other-access' }, 'ACTIVE');
  const linked = () => json(200, { kakaoLinked: true });
  const refused = () => json(422, { code: 'KAKAO_AUTH_FAILED', message: '' });
  for (const [name, meanwhile, response] of [
    ['됨', async () => undefined, linked],
    ['실패', async () => undefined, refused],
    ['로그인이 바뀐 뒤 됨', relogin, linked],
    ['로그인이 바뀐 뒤 실패', relogin, refused],
    ['연결 끊김', async () => undefined, () => Promise.reject(new Error('끊김'))],
  ] as const) {
    sent = [];
    toasts.length = 0;
    let finish = (_response: Response | Promise<Response>) => {};
    answer = () => new Promise((resolve) => (finish = resolve));
    const client = newClient();
    const screen = await openLinkSheet(client);
    await confirm(screen, 2);
    assert.ok(await screen.until(() => sent.length > 0), name);
    await screen.wait(20);
    assert.equal(sent.length, 1, name);
    await meanwhile();
    await screen.run(() => finish(response()));
    assert.ok(await screen.until(() => toasts.length > 0 && !screen.sheet()), name);

    answer = linked;
    await pressKakaoLink(client, screen);
    assert.ok(await screen.until(() => sent.length === 2), name);
    assert.ok(await screen.until(() => toasts.length === 2), name);
    await closeScreens();
  }
});

test('보내기 전 a1 은 「취소」와 덮개로 닫히고 화면 뒤로도 막지 않는다. 닫은 뒤 다시 연결할 수 있다', async () => {
  answer = () => json(200, { kakaoLinked: true });
  const client = newClient();
  const screen = await openLinkSheet(client);
  for (const close of [(sheet: Sheet) => sheet.secondary.onPress(), (sheet: Sheet) => sheet.onClose()]) {
    assert.equal(screen.holdsBack(), false);
    await screen.run(() => close(screen.sheet() as Sheet));
    assert.ok(await screen.until(() => !screen.sheet()));
    assert.deepEqual(sent, []);
    await openLinkSheet(client, screen);
  }
  await confirm(screen);
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.equal(sent.length, 1);
  assert.equal(screen.holdsBack(), false);
});
