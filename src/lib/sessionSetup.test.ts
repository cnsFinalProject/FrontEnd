// 앱 시작 때의 연결(installSession)과 실제 API 함수를 가짜 서버(fetch)로 돌려 본다. 셈은 tokenRefresh.test.ts. 주인 탁유진 (4.1.4)
// client.ts 는 파일을 읽을 때 주소와 목업 여부를 정하므로, 값을 넣은 뒤에 읽는다.

import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';

import type * as Auth from '../api/auth.ts';
import { closeScreens, openScreen, query, real } from '../features/connect/shared/testing/renderScreen.ts';
import type * as Session from './session.ts';
import type * as SessionEnd from './sessionEnd.ts';

process.env.EXPO_PUBLIC_USE_MOCK = '0';
process.env.EXPO_PUBLIC_API_BASE_URL = 'https://api.example.com';

const { installSession } = real<{ installSession: () => void }>('lib/sessionSetup');
const session = real<typeof Session>('lib/session');
const { hostSessionEnd } = real<typeof SessionEnd>('lib/sessionEnd');
const auth = real<typeof Auth>('api/auth');
const { getMe } = real<{ getMe: () => Promise<unknown> }>('api/user');

/** 비밀번호 바꾸기, 탈퇴, 가입 훅을 앱처럼 부품 안에서 부른다 */
type Ending = Record<'change' | 'withdraw' | 'identity' | 'finish', { mutateAsync: (body: unknown) => Promise<unknown> }>;
let hooks: Ending;
(auth as unknown as Record<string, unknown>).EndingProbe = function EndingProbe() {
  hooks = { change: auth.useChangePassword(), withdraw: auth.useWithdraw(), identity: auth.useConfirmSignupIdentity(), finish: auth.useCompleteSignup() } as Ending;
  return null;
};

const pair = (name: string) => ({ accessToken: `${name}-access`, accessTokenExpiresAt: '2027-02-19T10:15:00+09:00', refreshToken: `${name}-refresh`, refreshTokenExpiresAt: '2027-03-05T10:00:00+09:00' });
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

const original = globalThis.fetch;
let calls: string[];
let answerRefresh: () => Response;
/** 이 주소로 끝나는 요청의 답을 바꾼다 */
let answers: Record<string, () => Promise<Response>>;
let went: unknown[];
let unhost: () => void;

installSession();

beforeEach(async () => {
  calls = [];
  went = [];
  answers = {};
  answerRefresh = () => json(200, { tokens: pair('new') });
  session.configureSessionStorage(session.createMemoryStorage());
  unhost = hostSessionEnd({ segments: () => ['(tabs)', 'me'], goToLogin: (href) => void went.push(href), goToSignup: () => assert.fail() });
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    const headers = init.headers as Record<string, string>;
    assert.ok(headers['X-Device-Id']);
    calls.push(`${init.method} ${new URL(url).pathname} ${headers.Authorization ?? '-'} ${init.body ?? '-'}`);
    if (url.endsWith('/auth/token/refresh')) return answerRefresh();
    const answer = Object.entries(answers).find(([path]) => url.endsWith(path))?.[1];
    if (answer) return answer();
    if (headers.Authorization === 'Bearer old-access') return json(401, { code: 'TOKEN_EXPIRED', message: '로그인이 만료됐어요. 다시 로그인해 주세요.' });
    return new Response(null, { status: 204 });
  }) as typeof fetch;
  await session.saveTokens(pair('old'), 'ACTIVE');
});
afterEach(async () => {
  await closeScreens();
  unhost();
  globalThis.fetch = original;
});

const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 5));

test('만료된 채 로그아웃: 재발급 → 새 토큰으로 서버 로그아웃 → 토큰 지우기', async () => {
  await auth.logoutAndClearTokens();
  assert.deepEqual(calls, [
    'POST /api/v1/auth/logout Bearer old-access -',
    'POST /api/v1/auth/token/refresh - {"refreshToken":"old-refresh"}',
    'POST /api/v1/auth/logout Bearer new-access -',
  ]);
  assert.equal(await session.hasSession(), false);
});

test('재발급은 gateway 의 10초보다 오래(15초) 기다린다. 먼저 끊으면 서버만 토큰을 바꿔 로그인이 풀린다', async () => {
  let signal: AbortSignal | null | undefined;
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const sent = new Promise<void>((started) => {
      globalThis.fetch = ((_url: string, init: RequestInit) => {
        signal = init.signal;
        started();
        return new Promise<Response>((_resolve, reject) => signal?.addEventListener('abort', () => reject(new Error('aborted'))));
      }) as typeof fetch;
    });
    const lost = assert.rejects(auth.refreshTokens('old-refresh'), { code: 'TIMEOUT' });
    await sent;
    mock.timers.tick(14_999);
    assert.equal(signal?.aborted, false);
    mock.timers.tick(1);
    await lost;
  } finally {
    mock.timers.reset();
  }
});

test('다른 기기 로그인으로 끝난 뒤 로그아웃: 「다른 기기」 안내로 보내지 않고 토큰만 지운다', async () => {
  answerRefresh = () => json(401, { code: 'SESSION_REPLACED', message: '다른 기기에서 로그인해 로그아웃됐어요.' });
  await auth.logoutAndClearTokens();
  await settle();
  assert.equal(await session.hasSession(), false);
  assert.deepEqual(went, []);
});

for (const [name, path, end] of [
  ['로그아웃', '/auth/logout', () => auth.logoutAndClearTokens()],
  ['비밀번호 바꾸기', '/me/password', () => hooks.change.mutateAsync({})],
  ['탈퇴', '/me/withdrawal', () => hooks.withdraw.mutateAsync({})],
] as const) {
  test(`${name}의 답이 늦는 동안 다른 요청이 401 이어도, 그 일이 끝나기 전에 화면을 옮기지 않는다`, async () => {
    answers['/me'] = async () => json(401, { code: 'SESSION_REPLACED', message: '' });
    answers[path] = async () => {
      await new Promise((resolve) => setTimeout(resolve, 40));
      return new Response(null, { status: 204 });
    };
    const screen = await openScreen({ path: 'api/auth', name: 'EndingProbe' }, {}, new query.QueryClient());
    let ending: Promise<unknown> = Promise.resolve();
    await screen.run(() => {
      ending = end();
    });
    await assert.rejects(getMe(), { code: 'SESSION_REPLACED' });
    await settle();
    assert.deepEqual(went, []);
    await screen.wait(60);
    await ending;
    await settle();
    assert.ok(calls.some((call) => call.includes(path)), path);
    assert.equal(await session.hasSession(), false);
    assert.deepEqual(went, []);
  });
}

test('가입: 본인인증이 되면 가입 대기로, 가입을 마치면 회원으로 기기에 저장한다. 다시 켜도 그대로', async () => {
  const storage = session.createMemoryStorage();
  session.configureSessionStorage(storage);
  answers['/me/identity'] = async () => json(200, { tokens: pair('signup'), status: 'PENDING', nextStep: 'ACCOUNT' });
  answers['/me/pin'] = async () => json(200, { tokens: pair('member'), status: 'ACTIVE' });
  const screen = await openScreen({ path: 'api/auth', name: 'EndingProbe' }, {}, new query.QueryClient());
  for (const [send, kind, token] of [
    [() => hooks.identity.mutateAsync({ signupToken: 'request', identityVerificationId: 'test-1' }), 'pending', 'signup-access'],
    [() => hooks.finish.mutateAsync({}), 'member', 'member-access'],
  ] as const) {
    await screen.run(send);
    await screen.wait(5);
    session.configureSessionStorage(storage);
    assert.equal(await session.readLoginKind(), kind);
    assert.equal(await session.getAccessToken(), token);
  }
});

test('로그아웃 재발급이 503 이어도 이 기기에서는 로그아웃한다', async () => {
  answerRefresh = () => json(503, { code: 'UPSTREAM_UNAVAILABLE', message: '' });
  await auth.logoutAndClearTokens();
  assert.equal(await session.hasSession(), false);
  assert.equal(calls.length, 2);
});
