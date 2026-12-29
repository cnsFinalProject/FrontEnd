// 첫 화면, 로그인 문, 가입 대기 안내를 실제 모드(가짜 서버 fetch)로 돌려 본다. 주인 탁유진 (4.1.3)
// 목업 모드는 SessionEndWatcher.test.ts, 어느 화면이 막히는지는 hooks/entry.test.ts 가 본다.

import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';

import React from 'react';

import type * as Session from '../../../lib/session.ts';
import type * as Toast from '../../../ui/toast.ts';
import { closeScreens, openScreen, query, real, setFocused, setRootState, setSearchParams, setSegments } from '../../connect/shared/testing/renderScreen.ts';

process.env.EXPO_PUBLIC_USE_MOCK = '0';
process.env.EXPO_PUBLIC_API_BASE_URL = 'https://api.example.com';

const session = real<typeof Session>('lib/session');
const { request } = real<{ request: (path: string) => Promise<unknown> }>('api/client');
const { useToastStore } = real<typeof Toast>('ui/toast');
real<{ installSession: () => void }>('lib/sessionSetup').installSession();

/** 문 안에서 서버를 부르는 회원 화면 흉내 */
const gate = real<Record<string, unknown> & { gateScreen: (args: { route: { name: string }; children: React.ReactElement }) => React.ReactElement }>('features/auth/parts/MemberGate');
function Member() {
  React.useEffect(() => void request('/me').catch(() => undefined), []);
  return null;
}
gate.Gated = ({ name }: { name: string }) => gate.gateScreen({ route: { name }, children: React.createElement(Member) });

const pair = { accessToken: 'a', accessTokenExpiresAt: '2027-02-19T10:15:00+09:00', refreshToken: 'r', refreshTokenExpiresAt: '2027-03-05T10:00:00+09:00' };
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const INCOMPLETE = () => json(403, { code: 'ONBOARDING_INCOMPLETE', message: '가입을 마저 해 주세요.', details: { nextStep: 'ACCOUNT' } });
const EXPIRED = '가입 기한이 지났어요. 회원가입을 처음부터 해 주세요';
const LOGIN = { how: 'replace', to: '/(auth)/login' };
const TO_ACCOUNT = [{ how: 'dismissAll' }, { how: 'replace', to: '/(auth)/account' }];

const originalFetch = globalThis.fetch;
let storage: Session.SessionStorage;
let calls: string[];
let answer: (path: string) => Response;

beforeEach(() => {
  storage = session.createMemoryStorage();
  session.configureSessionStorage(storage);
  useToastStore.setState({ current: null });
  calls = [];
  answer = () => json(200, {});
  globalThis.fetch = (async (url: string) => {
    const path = new URL(url).pathname.replace('/api/v1', '');
    calls.push(path);
    return answer(path);
  }) as typeof fetch;
});
afterEach(async () => {
  await closeScreens();
  globalThis.fetch = originalFetch;
});

const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false } } });
/** 앱을 껐다 켠 것처럼 저장소를 다시 읽게 한다 */
const restart = (from = storage) => session.configureSessionStorage(from);
const openFirst = () => openScreen({ path: '../app/index', name: 'default' }, {}, newClient());
const openGate = (name: string) => openScreen({ path: 'features/auth/parts/MemberGate', name: 'Gated' }, { name }, newClient());
const watch = () => openScreen({ path: 'features/auth/parts/SessionEndWatcher', name: 'SessionEndWatcher' }, {}, newClient());

// ─── 첫 화면 ───

for (const [name, prepare, href] of [
  ['로그인이 없으면 F1a', async () => undefined, '/(auth)/login'],
  ['가입 대기면 남은 가입 단계 F1c', () => session.saveTokens(pair, 'PENDING'), '/(auth)/account'],
  ['가입을 마쳤으면 홈', () => session.saveTokens(pair, 'ACTIVE'), '/(tabs)/home'],
  ['가입 대기 표시가 없던 때 저장한 로그인도 홈', () => storage.set(session.SESSION_KEYS.tokens, JSON.stringify(pair)), '/(tabs)/home'],
] as const) {
  test(`첫 화면: ${name}. 서버에 묻지 않는다`, async () => {
    await prepare();
    restart();
    const screen = await openFirst();
    await screen.until(() => screen.parts('Redirect').length > 0);
    assert.deepEqual(screen.parts('Redirect').map((part) => part.href), [href]);
    assert.deepEqual(calls, []);
  });
}

test('첫 화면: 저장소를 읽는 동안에는 아무 데로도 가지 않고, 읽기가 실패하면 F1a', async () => {
  const reads: ((error: Error) => void)[] = [];
  restart({ ...storage, get: () => new Promise((_resolve, reject) => void reads.push(reject)) });
  const screen = await openFirst();
  assert.deepEqual(screen.parts('Redirect'), []);
  await screen.run(() => reads.forEach((fail) => fail(new Error('읽기 실패'))));
  await screen.wait(5);
  assert.deepEqual(screen.parts('Redirect').map((part) => part.href), ['/(auth)/login']);
});

test('없는 주소는 첫 화면으로', async () => {
  const screen = await openScreen({ path: '../app/+not-found', name: 'default' }, {}, newClient());
  assert.deepEqual(screen.parts('Redirect').map((part) => part.href), ['/']);
});

// ─── 로그인 문 ───

test('문: 로그인 없이 회원 화면을 열면 화면도 요청도 없이 F1a 로 한 번 간다', async () => {
  for (const name of ['(tabs)', 'contract/[id]/index', 'connect/index', 'new-screen']) {
    restart();
    const screen = await openGate(name);
    await screen.wait(20);
    assert.deepEqual(screen.navigations, [LOGIN], name);
    assert.deepEqual(calls, [], name);
    await closeScreens();
  }
});

test('문: 로그인, 가입, 받은 초대, 개발용 화면은 로그인 없이 열린다', async () => {
  for (const name of ['(auth)', 'connect/open/[contractId]', 'index', '+not-found', 'dev/ui']) {
    calls = [];
    const screen = await openGate(name);
    await screen.wait(20);
    assert.deepEqual(screen.navigations, [], name);
    assert.deepEqual(calls, ['/me'], name);
    await closeScreens();
  }
});

test('문: 로그인했으면(가입 대기도) 연다. 열린 뒤 로그인이 끝나도 문이 또 옮기지 않는다', async () => {
  for (const status of ['ACTIVE', 'PENDING'] as const) {
    calls = [];
    await session.saveTokens(pair, status);
    restart();
    const screen = await openGate('(tabs)');
    await screen.wait(20);
    assert.deepEqual(calls, ['/me'], status);
    await screen.run(() => session.clearTokens());
    await screen.run(() => setFocused(false));
    await screen.run(() => setFocused(true));
    await screen.wait(20);
    assert.deepEqual(screen.navigations, [], status);
    await closeScreens();
  }
});

test('문: 막힌 화면이 가려져 있으면 기다리고, 그사이 로그인했으면 보일 때 연다', async () => {
  setFocused(false);
  const screen = await openGate('(tabs)');
  await screen.wait(20);
  assert.deepEqual(screen.navigations, []);
  await session.saveTokens(pair, 'ACTIVE');
  await screen.run(() => setFocused(true));
  await screen.wait(20);
  assert.deepEqual(screen.navigations, []);
  assert.deepEqual(calls, ['/me']);
});

// ─── 새 PIN 설정 F1j(로그인 묶음에 있지만 로그인한 채 쓰는 화면) ───

const NEEDS_LOGIN = '로그인이 풀렸어요. 다시 로그인한 뒤 새 PIN을 정해 주세요.';
/** 인증 앱을 다녀와 주소에 붙은 결과(시험 값) */
const RETURNED = { transactionType: 'IDENTITY_VERIFICATION', identityVerificationId: 'test-entry' };
const openResetPin = () => openScreen({ path: 'features/auth/F1jResetPin/F1jResetPin', name: 'F1jResetPin' }, {}, newClient());
/** 뜬 토스트 글을 모은다 */
function watchToasts() {
  const shown: (string | undefined)[] = [];
  const stop = useToastStore.subscribe(({ current }) => void shown.push(current?.message));
  return { shown, stop };
}

for (const [name, params] of [
  ['그냥 열면', {}],
  ['인증 앱을 다녀와 열려도', RETURNED],
  ['인증 앱에서 취소하고 와도', { ...RETURNED, code: 'FAILURE_TYPE_PG' }],
] as const) {
  test(`F1j 를 로그인 없이 ${name} 본인인증을 시키지 않고, 한 번 알리고 한 번만 F1a 로 간다`, async () => {
    setSearchParams(params);
    const { shown, stop } = watchToasts();
    const screen = await openResetPin();
    await screen.wait(20);
    stop();
    assert.equal(screen.button('본인인증 하기'), undefined);
    assert.deepEqual(shown, [NEEDS_LOGIN]);
    assert.deepEqual(screen.navigations, [LOGIN]);
    assert.deepEqual(calls, []);
  });
}

test('F1j: 로그인을 확인하는 동안에는 본인인증 버튼을 누를 수 없고, 로그인이 있으면 그대로 열린다', async () => {
  await session.saveTokens(pair, 'ACTIVE');
  let release: () => void = () => undefined;
  const slow = new Promise<void>((resolve) => (release = resolve));
  restart({ ...storage, get: async (key) => (await slow, storage.get(key)) });
  const screen = await openResetPin();
  assert.equal(screen.canPress('본인인증 하기'), false);
  await screen.run(release);
  assert.ok(await screen.until(() => screen.canPress('본인인증 하기')));
  assert.equal(useToastStore.getState().current, null);
  assert.deepEqual(screen.navigations, []);
});

test('F1j: 연 뒤 본인인증을 하는 사이 로그인이 없어졌으면 확인을 보내지 않고 F1a 로 간다', async () => {
  await session.saveTokens(pair, 'ACTIVE');
  const screen = await openResetPin();
  assert.ok(await screen.until(() => screen.canPress('본인인증 하기')));
  await screen.run(() => session.clearTokens());
  // 같은 결과는 앱에서 한 번만 받으므로 위 시험과 다른 값
  await screen.run(() => setSearchParams({ ...RETURNED, identityVerificationId: 'test-entry-later' }));
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  await screen.wait(20);
  assert.deepEqual(screen.navigations, [LOGIN]);
  assert.equal(useToastStore.getState().current?.message, NEEDS_LOGIN);
  assert.deepEqual(calls, ['/me']);
});

// ─── 가입을 덜 마친 계정(403 ONBOARDING_INCOMPLETE) ───

test('403 ONBOARDING_INCOMPLETE: 회원 화면이면 쌓인 화면을 걷고 F1c 로. 여러 요청이 막혀도 한 번, 로그인은 그대로', async () => {
  await session.saveTokens(pair, 'ACTIVE');
  setSegments('(tabs)', 'home');
  const screen = await watch();
  answer = INCOMPLETE;
  await Promise.all(['/me', '/contracts'].map((path) => assert.rejects(request(path), { code: 'ONBOARDING_INCOMPLETE', details: { nextStep: 'ACCOUNT' } })));
  assert.deepEqual(screen.navigations, TO_ACCOUNT);
  assert.equal(await session.hasSession(), true);
  // 가입을 마치지 않고 회원 화면을 또 열면 또 보낸다
  await screen.run(() => setSegments('(auth)', 'account'));
  await screen.run(() => setSegments('contract', '[id]'));
  await assert.rejects(request('/contracts/42'));
  assert.deepEqual(screen.navigations, [...TO_ACCOUNT, ...TO_ACCOUNT]);
});

test('403 ONBOARDING_INCOMPLETE: 스스로 안내하는 연결 화면과 로그인, 가입 화면에는 끼어들지 않는다', async () => {
  await session.saveTokens(pair, 'ACTIVE');
  const screen = await watch();
  answer = INCOMPLETE;
  for (const segments of [['connect'], ['connect', 'open', '[contractId]'], ['(auth)', 'account'], ['(auth)', 'reset-pin']]) {
    await screen.run(() => setSegments(...segments));
    await assert.rejects(request('/me'));
  }
  assert.deepEqual(screen.navigations, []);
});

test('403 ONBOARDING_INCOMPLETE: 답이 오는 사이 다른 계정으로 로그인했으면 그 계정의 화면을 옮기지 않는다', async () => {
  await session.saveTokens(pair, 'ACTIVE');
  setSegments('(tabs)', 'home');
  const screen = await watch();
  let release: () => void = () => undefined;
  const late = new Promise<void>((resolve) => (release = resolve));
  globalThis.fetch = (async () => {
    await late;
    return INCOMPLETE();
  }) as typeof fetch;
  const sent = assert.rejects(request('/me'));
  await screen.wait(5);
  await session.saveTokens({ ...pair, accessToken: 'other' }, 'ACTIVE');
  release();
  await sent;
  assert.deepEqual(screen.navigations, []);
});

test('다른 403 은 화면을 옮기지 않는다', async () => {
  await session.saveTokens(pair, 'ACTIVE');
  setSegments('(tabs)', 'home');
  const screen = await watch();
  answer = () => json(403, { code: 'FORBIDDEN', message: '' });
  await assert.rejects(request('/contracts/42'));
  assert.deepEqual(screen.navigations, []);
});

// ─── 가입 기한 지남 ───

test('쓰는 중 재발급이 410 이면 토큰을 지우고 로그인으로 가며 가입을 처음부터 하라고 알린다', async () => {
  await session.saveTokens(pair, 'PENDING');
  setSegments('(tabs)', 'home');
  const screen = await watch();
  answer = (path) => (path === '/auth/token/refresh' ? json(410, { code: 'SIGNUP_EXPIRED', message: '' }) : json(401, { code: 'TOKEN_EXPIRED', message: '' }));
  await assert.rejects(request('/me'), { code: 'SIGNUP_EXPIRED' });
  await screen.until(() => screen.navigations.length > 0);
  assert.deepEqual(screen.navigations, [{ how: 'dismissAll' }, LOGIN]);
  assert.equal(useToastStore.getState().current?.message, EXPIRED);
  assert.equal(await session.hasSession(), false);
});

for (const [name, status, code, message, went] of [
  ['가입 기한이 지난 계정이면 알리고 회원가입으로', 410, 'SIGNUP_EXPIRED', EXPIRED, [{ how: 'replace', to: '/(auth)/signup' }]],
  ['그 밖의 실패는 그 자리에 머문다', 429, 'RATE_LIMITED', '너무 많이 시도했어요', []],
] as const) {
  test(`F1g 로그인: ${name}`, async () => {
    const screen = await openScreen({ path: 'features/auth/F1gLoginWithId', name: 'F1gLoginWithId' }, {}, newClient());
    for (const label of ['아이디', '비밀번호']) {
      const field = screen.parts('Field').find((part) => part.label === label) as { onChangeText: (text: string) => void };
      await screen.run(() => field.onChangeText('test1234'));
    }
    answer = () => json(status, { code, message });
    await screen.press('로그인');
    assert.ok(await screen.until(() => useToastStore.getState().current !== null));
    assert.equal(useToastStore.getState().current?.message, message);
    assert.deepEqual(screen.navigations, went);
  });
}

// ─── 로그인한 뒤 ───

test('로그인이 되면 홈으로, 가입 대기 계정이면 F1c 로 가고 표시도 저장한다. 회원 화면이 깔려 있으면 모두 걷고, 로그인 전에 연 초대 F2c 만 있으면 남긴다', async () => {
  const INVITE = 'connect/open/[contractId]';
  for (const [status, href, kind, below, levels] of [
    ['ACTIVE', '/(tabs)/home', 'member', ['contract/[id]/index'], 2],
    ['PENDING', '/(auth)/account', 'pending', ['contract/[id]/index'], 2],
    ['ACTIVE', '/(tabs)/home', 'member', [INVITE], 1],
    ['ACTIVE', '/(tabs)/home', 'member', ['(tabs)', INVITE], 2],
  ] as const) {
    // 앞 화면(below) 위에 연 로그인 묶음 안에서 F1a → F1g
    setRootState({ type: 'stack', index: below.length, routes: [...below.map((name) => ({ name })), { name: '(auth)', state: { type: 'stack', index: 1, routes: [{ name: 'login' }, { name: 'login-id' }] } }] });
    const client = newClient();
    await openScreen({ path: 'features/auth/parts/SessionEndWatcher', name: 'SessionEndWatcher' }, {}, client);
    const screen = await openScreen({ path: 'features/auth/F1gLoginWithId', name: 'F1gLoginWithId' }, {}, client);
    for (const label of ['아이디', '비밀번호']) {
      const field = screen.parts('Field').find((part) => part.label === label) as { onChangeText: (text: string) => void };
      await screen.run(() => field.onChangeText('test1234'));
    }
    answer = () => json(200, { tokens: pair, status, nextStep: 'NONE', replacedOtherDevice: false });
    await screen.press('로그인');
    await screen.until(() => screen.navigations.length > 0);
    assert.deepEqual(screen.navigations, [...Array.from({ length: levels }, () => ({ how: 'dismissAll' })), { how: 'replace', to: href }]);
    restart();
    assert.equal(await session.readLoginKind(), kind);
    await closeScreens();
  }
});

// ─── 로그인한 뒤 가려던 화면으로(4.1.6) ───

/** F1a 위의 F1g 에서 로그인한다. 간 곳을 준다 */
async function loginAt(status: 'ACTIVE' | 'PENDING' = 'ACTIVE', replacedOtherDevice = false) {
  setRootState({ type: 'stack', index: 0, routes: [{ name: '(auth)', state: { type: 'stack', index: 1, routes: [{ name: 'login' }, { name: 'login-id' }] } }] });
  setSegments('(auth)', 'login-id');
  const client = newClient();
  await openScreen({ path: 'features/auth/parts/SessionEndWatcher', name: 'SessionEndWatcher' }, {}, client);
  const screen = await openScreen({ path: 'features/auth/F1gLoginWithId', name: 'F1gLoginWithId' }, {}, client);
  for (const label of ['아이디', '비밀번호']) {
    const field = screen.parts('Field').find((part) => part.label === label) as { onChangeText: (text: string) => void };
    await screen.run(() => field.onChangeText('test1234'));
  }
  answer = () => json(200, { tokens: pair, status, nextStep: 'NONE', replacedOtherDevice });
  await screen.press('로그인');
  await screen.until(() => screen.navigations.length > 0);
  const went = [...screen.navigations];
  await closeScreens();
  return went;
}
/** 카카오 창(SDK)이 인가 값을 준 것처럼 하고 F1a 에서 카카오로 로그인한다. 실제 모드의 창은 아직 없다(src/lib/kakao.ts). 간 곳을 준다 */
async function kakaoLoginAt(status: 'ACTIVE' | 'PENDING' = 'ACTIVE') {
  setRootState({ type: 'stack', index: 0, routes: [{ name: '(auth)', state: { type: 'stack', index: 0, routes: [{ name: 'login' }] } }] });
  setSegments('(auth)', 'login');
  const kakao = real<{ requestKakaoAuth: () => Promise<unknown> }>('lib/kakao');
  const { requestKakaoAuth } = kakao;
  kakao.requestKakaoAuth = async () => ({ authorizationCode: 'test-code', redirectUri: 'baroborrow://kakao' });
  try {
    const client = newClient();
    await openScreen({ path: 'features/auth/parts/SessionEndWatcher', name: 'SessionEndWatcher' }, {}, client);
    const screen = await openScreen({ path: 'features/auth/F1aStart', name: 'F1aStart' }, {}, client);
    calls = [];
    answer = () => json(200, { tokens: pair, status, nextStep: 'NONE', replacedOtherDevice: false });
    const button = screen.parts('Pressable').find((part) => part.accessibilityLabel === '카카오로 로그인') as { onPress: () => void };
    await screen.run(() => button.onPress());
    await screen.until(() => screen.navigations.length > 0);
    assert.equal(calls[0], '/auth/kakao/login');
    const went = [...screen.navigations];
    await closeScreens();
    return went;
  } finally {
    kakao.requestKakaoAuth = requestKakaoAuth;
  }
}
/** 로그인 없이 회원 화면을 열어 문에 막힌다 */
async function blockedAt(segments: string[], params: Record<string, string> = {}) {
  setSegments(...segments);
  setSearchParams(params);
  const screen = await openGate(segments.join('/'));
  await screen.wait(20);
  assert.deepEqual(screen.navigations, [LOGIN], '로그인 주소에 가려던 곳을 붙이지 않는다');
  await closeScreens();
}
const HOME = [{ how: 'dismissAll' }, { how: 'replace', to: '/(tabs)/home' }];

test('문에 막힌 뒤 로그인하면 홈을 깔고 그 화면을 한 번만 연다. 본인인증 결과는 따라가지 않는다', async () => {
  await blockedAt(['contract', '[id]', 'sign'], { id: '42', ...RETURNED });
  assert.deepEqual(await loginAt('ACTIVE', true), [...HOME, { how: 'push', to: { pathname: '/contract/[id]/sign', params: { id: '42' } } }]);
  assert.equal(useToastStore.getState().current?.message, '다른 기기의 로그인을 끊었어요');
  await session.clearTokens();
  assert.deepEqual(await loginAt(), HOME);
});

test('카카오로 로그인해도 막혔던 화면을 한 번만 열고, 가입 대기 계정이면 남은 가입으로 가며 버린다', async () => {
  const home = { how: 'replace', to: '/(tabs)/home' };
  await blockedAt(['contract', '[id]'], { id: '42' });
  assert.deepEqual(await kakaoLoginAt(), [home, { how: 'push', to: { pathname: '/contract/[id]', params: { id: '42' } } }]);
  await session.clearTokens();
  assert.deepEqual(await kakaoLoginAt(), [home], '한 번 쓰면 지운다');
  await session.clearTokens();
  await blockedAt(['contract', '[id]'], { id: '42' });
  assert.deepEqual(await kakaoLoginAt('PENDING'), [{ how: 'replace', to: '/(auth)/account' }]);
  await session.clearTokens();
  assert.deepEqual(await kakaoLoginAt(), [home], '가입 대기로 로그인할 때 버렸다');
});

test('하단 탭 묶음의 화면은 홈을 따로 깔지 않고 그 탭으로 바꾸며, 내 정보 아래 화면도 받치게 withAnchor 를 준다', async () => {
  for (const segments of [['(tabs)', 'inbox'], ['(tabs)', 'me', 'password']]) {
    await blockedAt(segments);
    assert.deepEqual(await loginAt(), [{ how: 'dismissAll' }, { how: 'replace', to: { pathname: `/${segments.join('/')}`, params: {} }, options: { withAnchor: true } }]);
    await session.clearTokens();
  }
});

test('가입 대기 계정이면 남은 가입이 먼저이고, 가려던 화면은 버린다', async () => {
  await blockedAt(['contract', '[id]'], { id: '42' });
  assert.deepEqual(await loginAt('PENDING'), [{ how: 'dismissAll' }, { how: 'replace', to: '/(auth)/account' }]);
  await session.clearTokens();
  assert.deepEqual(await loginAt(), HOME);
});

test('문에 막힌 뒤 회원가입을 열었다 돌아와 로그인하면 홈', async () => {
  await blockedAt(['contract', '[id]'], { id: '42' });
  setSegments('(auth)', 'signup');
  await watch();
  await closeScreens();
  assert.deepEqual(await loginAt(), HOME);
});

test('세션이 끝나 F1a 로 간 것은 보던 화면으로 돌아오지 않는다', async () => {
  await session.saveTokens(pair, 'ACTIVE');
  setSegments('contract', '[id]');
  setSearchParams({ id: '42' });
  const screen = await watch();
  answer = () => json(401, { code: 'SESSION_REPLACED', message: '' });
  await assert.rejects(request('/contracts/42'));
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  await closeScreens();
  assert.deepEqual(await loginAt(), HOME);
});
