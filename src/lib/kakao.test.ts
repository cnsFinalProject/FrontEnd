// 실제 모드의 카카오 로그인 창(kakao.ts, kakaoSdk.ts)을 가짜 SDK 로 돌려 본다. 키와 토큰은 모두 가짜 값이다. 주인 탁유진
// 진짜 창은 개발 빌드에서만 열려 휴대폰에서 본다(docs/frontend.md 「카카오」). 목업 모드는 kakaoMock.test.ts, 서버로 보내는 요청은 src/api/kakaoTransport.test.ts.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, mock, test } from 'node:test';
import { inspect } from 'node:util';

import { closeScreens, fakePackage, openScreen, query, real } from '../features/connect/shared/testing/renderScreen.ts';
import type * as Kakao from './kakao.ts';
import type * as KakaoSdk from './kakaoSdk.ts';

process.env.EXPO_PUBLIC_USE_MOCK = '0';
process.env.EXPO_PUBLIC_API_BASE_URL = 'https://api.example.com';

/** 밖으로 나가면 안 되는 글(가짜 토큰, 카카오 오류 원문) */
const SECRET = 'secret-from-kakao';
const TOKENS = { accessToken: `${SECRET}-access`, refreshToken: `${SECRET}-refresh`, idToken: `${SECRET}-id`, scopes: [] };
const sdkError = (code: string) => Object.assign(new Error(`${SECRET} ${code}`), { code, userInfo: { nativeErrorMessage: SECRET } });
const NOT_READY = { code: 'KAKAO_NOT_READY', message: '카카오 연결은 아직 준비 중이에요.', status: 0 };

/** 앱에 들어 있는 네이티브 부품. Expo Go 와 옛 개발 빌드에는 없다 */
let parts: string[];
let sdkCalls: string[];
let login: () => Promise<unknown>;
let initialize: () => Promise<void>;
const toasts: unknown[][] = [];

fakePackage('react-native', { TurboModuleRegistry: { get: (name: string) => (parts.includes(name) ? {} : null) } });
// then: 가짜 모듈은 무엇을 꺼내도 값을 줘서, import() 를 기다릴 때 프로미스로 오해하지 않게 비운다
fakePackage('@react-native-kakao/core', {
  then: undefined,
  initializeKakaoSDK: (appKey: string) => {
    sdkCalls.push(`init:${appKey}`);
    return initialize();
  },
});
fakePackage('@react-native-kakao/user', {
  then: undefined,
  login: () => {
    sdkCalls.push('login');
    return login();
  },
});
fakePackage('@/ui/toast', { toast: (...args: unknown[]) => void toasts.push(args) });

const { requestKakaoAuth, requestWithSdk } = real<typeof Kakao>('lib/kakao');
const { canOpenKakao, openKakaoLogin } = real<typeof KakaoSdk>('lib/kakaoSdk');

const logs: unknown[][] = [];
const originalFetch = globalThis.fetch;
let requests: number;

beforeEach(() => {
  process.env.EXPO_PUBLIC_KAKAO_NATIVE_APP_KEY = 'test-native-key';
  parts = ['RNCKakaoCore', 'RNCKakaoUser'];
  sdkCalls = [];
  login = () => Promise.resolve(TOKENS);
  initialize = () => Promise.resolve();
  toasts.length = 0;
  logs.length = 0;
  requests = 0;
  globalThis.fetch = () => {
    requests += 1;
    return Promise.reject(new Error('시험에서 서버를 불렀다'));
  };
  for (const level of ['log', 'info', 'warn', 'error', 'debug'] as const) mock.method(console, level, (...args: unknown[]) => void logs.push(args));
});
afterEach(async () => {
  mock.restoreAll();
  await closeScreens();
  globalThis.fetch = originalFetch;
  delete process.env.EXPO_PUBLIC_KAKAO_NATIVE_APP_KEY;
  assert.deepEqual(logs, []);
  assert.equal(requests, 0);
});

/** 던진 오류를 받는다. 카카오 글이 어디에도(원인, 숨은 칸까지) 들어 있지 않아야 한다 */
async function failureOf(run: () => Promise<unknown>): Promise<unknown> {
  const error = await run().then(
    () => assert.fail('실패해야 한다'),
    (thrown: unknown) => thrown,
  );
  assert.doesNotMatch(inspect(error, { depth: null, showHidden: true }), new RegExp(SECRET));
  return error;
}

// 맨 처음에 둔다: 준비(초기화)가 끝난 것은 기억되어 다시 하지 않는다
test('SDK 준비에 실패하면 창을 열지 않고 실패하고, 다시 누르면 준비부터 새로 한다. 된 뒤에는 준비를 되풀이하지 않는다', async () => {
  initialize = () => Promise.reject(sdkError('Package-Unknown'));
  assert.deepEqual(await failureOf(openKakaoLogin), { code: 'KAKAO_WINDOW_FAILED', message: '카카오 로그인을 하지 못했어요. 다시 해 주세요.', status: 0 });
  assert.deepEqual(sdkCalls, ['init:test-native-key']);
  initialize = () => Promise.resolve();
  await openKakaoLogin();
  await openKakaoLogin();
  assert.deepEqual(sdkCalls, ['init:test-native-key', 'init:test-native-key', 'login', 'login']);
});

test('로그인하면 액세스 토큰만 넘기고 갱신 토큰 등은 버린다', async () => {
  assert.deepEqual(await openKakaoLogin(), { accessToken: TOKENS.accessToken });
});

test('사용자가 창을 닫거나 카카오 동의 화면에서 취소하면 null(실패가 아님)', async () => {
  for (const code of ['Cancelled', 'AccessDenied']) {
    login = () => Promise.reject(sdkError(code));
    assert.equal(await openKakaoLogin(), null);
    assert.equal(await requestWithSdk(), null);
  }
});

test('그 밖의 실패는 앱 글로만 알리고 카카오 오류 원문은 남기지 않는다', async () => {
  for (const thrown of [sdkError('Misconfigured'), sdkError('Package-Unknown'), new Error(SECRET), SECRET, undefined]) {
    login = () => Promise.reject(thrown);
    assert.deepEqual(await failureOf(requestWithSdk), { code: 'KAKAO_WINDOW_FAILED', message: '카카오 로그인을 하지 못했어요. 다시 해 주세요.', status: 0 });
  }
});

test('두 번 눌러도 창은 하나만 열린다. 둘째는 아무 일 없고(null), 첫 창이 끝나면 다시 열 수 있다', async () => {
  let close = () => {};
  login = () => new Promise((_resolve, reject) => (close = () => reject(sdkError('Cancelled'))));
  const first = requestWithSdk();
  assert.equal(await requestWithSdk(), null);
  await new Promise((resolve) => setTimeout(resolve, 5));
  assert.equal(await requestWithSdk(), null);
  assert.deepEqual(sdkCalls.filter((call) => call === 'login'), ['login']);
  close();
  assert.equal(await first, null);
  login = () => Promise.reject(sdkError('Cancelled'));
  await requestWithSdk();
  assert.equal(sdkCalls.filter((call) => call === 'login').length, 2);
});

test('서버로 보낼 값은 액세스 토큰 하나뿐이다. 갱신 토큰, ID 토큰, 권한 목록은 담지 않는다', async () => {
  assert.deepEqual(await requestWithSdk(), { accessToken: TOKENS.accessToken });
});

test('키가 없거나(빈칸 포함) 네이티브 부품이 없으면 SDK 를 건드리지 않고 KAKAO_NOT_READY', async () => {
  for (const key of [undefined, '', '  ']) {
    if (key === undefined) delete process.env.EXPO_PUBLIC_KAKAO_NATIVE_APP_KEY;
    else process.env.EXPO_PUBLIC_KAKAO_NATIVE_APP_KEY = key;
    assert.equal(canOpenKakao(), false);
    assert.deepEqual(await failureOf(requestWithSdk), NOT_READY);
  }
  process.env.EXPO_PUBLIC_KAKAO_NATIVE_APP_KEY = 'test-native-key';
  for (const some of [[], ['RNCKakaoCore'], ['RNCKakaoUser']]) {
    parts = some;
    assert.equal(canOpenKakao(), false);
    assert.deepEqual(await failureOf(requestWithSdk), NOT_READY);
  }
  assert.deepEqual(sdkCalls, []);
});

test('SDK 는 누른 때에만 불러온다: 파일 첫머리에서 불러오면 Expo Go 앱이 켜지다 멈춘다', () => {
  const source = (name: string) => readFileSync(new URL(name, import.meta.url), 'utf8');
  assert.doesNotMatch(source('./kakaoSdk.ts'), /^import .*@react-native-kakao/m);
  assert.doesNotMatch(source('./kakao.ts'), /^import .*@react-native-kakao/m);
  assert.doesNotMatch(source('./kakaoSdk.web.ts'), /import/);
});

test('웹은 카카오 창을 열 수 없다', () => {
  assert.equal(real<typeof KakaoSdk>('lib/kakaoSdk.web').canOpenKakao(), false);
});

test('스위치가 꺼진 동안은 창을 열지 않고 바로 KAKAO_NOT_READY. F1a 는 준비 중이라고 알리고 버튼이 풀린다', async () => {
  assert.deepEqual(await failureOf(requestKakaoAuth), NOT_READY);
  const screen = await openScreen({ path: 'features/auth/F1aStart', name: 'F1aStart' }, {}, new query.QueryClient());
  const button = () => screen.parts('Pressable').find((part) => part.accessibilityLabel === '카카오로 로그인') as { onPress: () => void; disabled: boolean };
  await screen.run(() => button().onPress());
  assert.ok(await screen.until(() => toasts.length > 0));
  assert.deepEqual(toasts, [[NOT_READY.message]]);
  assert.ok(await screen.until(() => !button().disabled));
  assert.deepEqual(sdkCalls, []);
});
