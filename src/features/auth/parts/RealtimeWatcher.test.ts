// 실시간 연결을 앱처럼 RealtimeWatcher 를 먼저 그려 두고 그 옆에 실제 화면을 열어 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 탁유진 (4.1.5)
// 요청 층은 실제 서버 모드이고 fetch 와 웹소켓만 가짜다. 약속 값은 목업 이야기(fixtures)를 그대로 돌려준다.
// 다시 잇는 간격과 거절은 lib/realtime.test.ts, 무엇을 다시 읽는지는 api/realtime.test.ts.

import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';

import * as stompjs from '@stomp/stompjs';

import type * as ContractMock from '../../../api/mock/fixtures/contract.ts';
import type * as NegotiateMock from '../../../api/mock/fixtures/negotiate.ts';
import type * as Session from '../../../lib/session.ts';
import { installFakeSocket, restoreSocket, sockets } from '../../../lib/testing/fakeSocket.ts';
import type * as DevState from '../../../store/devState.ts';
import type { InstallmentList } from '../../../types/index.ts';
import { closeScreens, fakePackage, openScreen, query, real } from '../../connect/shared/testing/renderScreen.ts';

process.env.EXPO_PUBLIC_USE_MOCK = '0';
process.env.EXPO_PUBLIC_API_BASE_URL = 'https://api.example.com';
fakePackage('@stomp/stompjs', { ...stompjs });
/** 앱이 앞에 있는지 */
const app = { currentState: 'active', listeners: new Set<(state: string) => void>() };
fakePackage('react-native', {
  AppState: {
    get currentState() {
      return app.currentState;
    },
    addEventListener: (_event: string, listener: (state: string) => void) => {
      app.listeners.add(listener);
      return { remove: () => void app.listeners.delete(listener) };
    },
  },
});

const session = real<typeof Session>('lib/session');
const { createAuthSource } = real<{ createAuthSource: (refresh: unknown) => unknown }>('lib/tokenRefresh');
const { refreshTokens } = real<{ refreshTokens: unknown }>('api/auth');
const clientApi = real<{ setAuthSource: (source: unknown) => void; setDeviceIdProvider: (get: unknown) => void; USE_MOCK: boolean }>('api/client');
const { getDevFlags } = real<typeof DevState>('store/devState');
const story = real<typeof NegotiateMock>('api/mock/fixtures/negotiate');
const { baseContractAsLender, homeInstallmentLists, LENDER_CONTRACT_ID, YUNA_CONTRACT_ID } = real<typeof ContractMock>('api/mock/fixtures/contract');

const WATCHER = { path: 'features/auth/parts/RealtimeWatcher', name: 'RealtimeWatcher' };
const NEGOTIATE = { path: 'features/negotiate/shared/NegotiateRoute', name: 'NegotiateRoute' };
const DETAIL = { path: 'features/contract/shared/ContractDetailRoute', name: 'ContractDetailRoute' };

const later = '2099-01-01T00:00:00Z';
const pair = (name: string) => ({ accessToken: `${name}-access`, accessTokenExpiresAt: later, refreshToken: `${name}-refresh`, refreshTokenExpiresAt: later });
const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });
type Screen = Awaited<ReturnType<typeof openScreen>>;

/** 서버가 받은 요청(GET 은 주소만) */
let asked: string[];
/** 이 토큰은 만료됐다고 답한다 */
let expired: string | null;
/** 약속 상세의 회차 */
let installments: InstallmentList;
const { fetch: realFetch, console: realConsole } = globalThis;
const logs: unknown[][] = [];

function answer(path: string): [number, unknown] {
  const [, kind, id, part] = path.split('/');
  if (path === '/auth/token/refresh') return [200, { tokens: pair('new') }];
  if (path.startsWith('/me/inbox/unread-count')) return [200, { count: 0 }];
  if (kind !== 'contracts') return [404, { code: 'NOT_FOUND', message: '' }];
  if (Number(id) === LENDER_CONTRACT_ID) {
    if (!part) return [200, baseContractAsLender];
    if (part.startsWith('installments')) return [200, installments];
    return [200, { items: [] }];
  }
  return part ? [200, { items: [] }] : [200, story.getNegotiateContract(Number(id), getDevFlags())];
}

beforeEach(async () => {
  assert.equal(clientApi.USE_MOCK, false);
  asked = [];
  expired = null;
  installments = homeInstallmentLists[YUNA_CONTRACT_ID];
  story.resetNegotiateMock();
  installFakeSocket();
  session.configureSessionStorage(session.createMemoryStorage());
  clientApi.setAuthSource(createAuthSource(refreshTokens));
  clientApi.setDeviceIdProvider(session.getDeviceId);
  await session.saveTokens(pair('old'), 'ACTIVE');
  app.currentState = 'active';
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    const path = new URL(url).pathname.replace('/api/v1', '');
    asked.push(path);
    const token = (init.headers as Record<string, string>).Authorization;
    const [status, body] = token && token === expired ? [401, { code: 'TOKEN_EXPIRED', message: '' }] : answer(path);
    return new Response(JSON.stringify(body), { status });
  }) as typeof fetch;
  logs.length = 0;
  globalThis.console = new Proxy(realConsole, { get: () => (...args: unknown[]) => void logs.push(args) });
});
afterEach(async () => {
  await closeScreens();
  globalThis.console = realConsole;
  globalThis.fetch = realFetch;
  restoreSocket();
  assert.equal(app.listeners.size, 0);
  assert.doesNotMatch(JSON.stringify(logs), /-access|-refresh/);
});

const moveApp = (screen: Screen, state: string) =>
  screen.run(() => {
    app.currentState = state;
    for (const listener of app.listeners) listener(state);
  });
/** 이어진 연결 */
async function connect(screen: Screen) {
  assert.ok(await screen.until(() => sockets.length > 0));
  await screen.run(() => sockets.at(-1)!.accept());
  return sockets.at(-1)!;
}
const count = (path: string) => asked.filter((one) => one === path).length;

test('회원이고 앱이 앞에 있을 때만 잇는다. 뒤로 가면 끊고, 앞으로 오면 바로, 잠깐 가려진 것은 그대로 둔다', async () => {
  const screen = await openScreen(WATCHER, {}, newClient());
  const first = await connect(screen);
  assert.equal(first.url, 'wss://api.example.com/ws');
  assert.equal(first.headers.Authorization, 'Bearer old-access');
  await moveApp(screen, 'inactive');
  await moveApp(screen, 'active');
  assert.deepEqual([sockets.length, first.open], [1, true]);
  await moveApp(screen, 'background');
  assert.equal(first.open, false);
  await screen.wait(1_200);
  assert.equal(sockets.length, 1);
  await moveApp(screen, 'active');
  assert.equal(sockets.length, 2);
  await screen.run(() => sockets[1].accept());
  await screen.close();
  assert.equal(sockets[1].open, false);
});

test('로그아웃하면 바로 끊고, 다른 계정으로 로그인하면 그 계정으로 새로 잇는다. 가입을 덜 마친 계정은 잇지 않는다', async () => {
  const screen = await openScreen(WATCHER, {}, newClient());
  const first = await connect(screen);
  await screen.run(() => session.clearTokens());
  assert.equal(first.open, false);
  await screen.run(() => session.saveTokens(pair('joining'), 'PENDING'));
  await screen.wait(50);
  assert.equal(sockets.length, 1);
  await screen.run(() => session.saveTokens(pair('other'), 'ACTIVE'));
  assert.ok(await screen.until(() => sockets.length === 2));
  assert.equal(sockets[1].headers.Authorization, 'Bearer other-access');
  // 앞 계정에서 늦게 온 소식으로 아무것도 읽지 않는다
  asked = [];
  await screen.run(() => first.signal({ type: 'REPAID', contractId: 7, version: null }));
  await screen.wait(400);
  assert.deepEqual(asked, []);
});

test('401 이면 재발급을 한 번 받아 새 토큰으로 잇는다. 재발급까지 거절되기 전에는 로그아웃되지 않는다', async () => {
  const screen = await openScreen(WATCHER, {}, newClient());
  expired = 'Bearer old-access';
  assert.ok(await screen.until(() => sockets.length === 1));
  await screen.run(() => sockets[0].lose("Expected HTTP 101 response but was '401 Unauthorized'"));
  assert.ok(await screen.until(() => sockets.length === 2, 6_000));
  assert.deepEqual(asked, ['/me/inbox/unread-count', '/auth/token/refresh', '/me/inbox/unread-count']);
  assert.equal(sockets[1].headers.Authorization, 'Bearer new-access');
  assert.equal(await session.hasSession(), true);
});

test('웹과 목업에서는 잇지 않는다', async () => {
  const web = await openScreen(WATCHER, {}, newClient(), 'web');
  await web.wait(100);
  clientApi.USE_MOCK = true;
  try {
    const mocked = await openScreen(WATCHER, {}, newClient());
    await mocked.wait(100);
  } finally {
    clientApi.USE_MOCK = false;
  }
  assert.equal(sockets.length, 0);
  assert.equal(app.listeners.size, 0);
});

test('협상 기다림: 상대가 합의한 소식이 오면 5초를 기다리지 않고 띠가 뜨고, 띠를 지나 서명으로 간다', async () => {
  const contractId = story.NEGOTIATE_SEED_IDS.lenderFirstOffer;
  const { latestOffer, version } = story.getNegotiateContract(contractId, getDevFlags())!;
  story.sendOffer(contractId, { version, ...latestOffer!.terms } as never, getDevFlags());
  const client = newClient();
  const watcher = await openScreen(WATCHER, {}, client);
  const socket = await connect(watcher);
  const screen = await openScreen(NEGOTIATE, { contractId }, client);
  assert.ok(await screen.until(() => count(`/contracts/${contractId}`) >= 1 && screen.parts('Page').length > 0));
  await screen.wait(700);
  assert.equal(screen.parts('NoticeBar').length, 0);
  const next = story.simulateNegotiatePeer(contractId, 'agree', getDevFlags());
  await screen.run(() => socket.signal({ type: 'AGREED', contractId, version: next.version }));
  assert.ok(await screen.until(() => screen.parts('NoticeBar').length > 0, 1_500), '「바로 보기」 띠');
  assert.deepEqual(screen.navigations, []);
  assert.ok(await screen.until(() => screen.navigations.length > 0, 4_000));
  assert.deepEqual(screen.navigations[0], { how: 'replace', to: { pathname: '/contract/[id]/sign', params: { id: String(contractId) } } });
});

test('역제안을 쓰는 중에 소식이 와도 쓰던 글과 고른 값, 열린 알림창이 그대로다', async () => {
  const contractId = story.NEGOTIATE_SEED_IDS.lenderFirstOffer;
  const client = newClient();
  const watcher = await openScreen(WATCHER, {}, client);
  const socket = await connect(watcher);
  const screen = await openScreen(NEGOTIATE, { contractId }, client);
  assert.ok(await screen.until(() => screen.canPress('역제안')));
  await screen.press('역제안');
  await screen.run(() => (screen.parts('Pressable').find((part) => String(part.accessibilityLabel).includes('한마디')) as { onPress: () => void }).onPress());
  const message = () => screen.parts('Field').find((part) => String(part.label).includes('보낼 말')) as { value: string; onChangeText: (text: string) => void } | undefined;
  await screen.run(() => message()!.onChangeText('이달은 조금 늦을 것 같아요'));
  const lines = () => JSON.stringify(screen.parts('InstallmentEditor')[0]?.lines);
  const before = lines();
  await screen.press('역제안 보내기');
  const sheet = () => screen.sheet()?.title;
  const opened = sheet();
  assert.ok(opened);
  const reads = count(`/contracts/${contractId}`);
  await screen.run(() => socket.signal({ type: 'DOCUMENT_READY', contractId, version: null }));
  assert.ok(await screen.until(() => count(`/contracts/${contractId}`) > reads, 1_500));
  await screen.wait(100);
  assert.deepEqual([message()?.value, lines(), sheet()], ['이달은 조금 늦을 것 같아요', before, opened]);
});

test('약속 상세 F5a: 갚았다는 소식(version 없음)이 오면 남은 돈이 바뀐다', async () => {
  const client = newClient();
  const watcher = await openScreen(WATCHER, {}, client);
  const socket = await connect(watcher);
  const screen = await openScreen(DETAIL, { contractId: LENDER_CONTRACT_ID }, client);
  const title = () => String(screen.parts('BubbleHeader')[0]?.title ?? '');
  assert.ok(await screen.until(() => title() !== ''));
  await screen.wait(700);
  const before = title();
  const [first, ...rest] = installments.installments;
  installments = {
    ...installments,
    paid: installments.paid + first.amount,
    remaining: installments.remaining - first.amount,
    installments: [{ ...first, status: 'PAID', paidAt: '2027-03-01T00:00:00Z', receiptDocumentId: 1 }, ...rest],
  };
  await screen.run(() => socket.signal({ type: 'REPAID', contractId: LENDER_CONTRACT_ID, version: null }));
  assert.ok(await screen.until(() => title() !== before, 1_500), `${before} → ${title()}`);
});

for (const sending of [false, true]) {
  test(`${sending ? '보내는 요청 때문에 미루던 중' : '소식 직후'} 뒤로 가면 읽지 않고, 돌아오면 웹소켓이 이어지지 않아도 최신을 읽는다`, async () => {
    const client = newClient();
    const watcher = await openScreen(WATCHER, {}, client);
    const socket = await connect(watcher);
    const screen = await openScreen(DETAIL, { contractId: LENDER_CONTRACT_ID }, client);
    const title = () => String(screen.parts('BubbleHeader')[0]?.title ?? '');
    assert.ok(await screen.until(() => title() !== ''));
    await screen.wait(700);
    const before = title();
    const [first, ...rest] = installments.installments;
    installments = { ...installments, paid: installments.paid + first.amount, remaining: installments.remaining - first.amount, installments: [{ ...first, status: 'PAID', paidAt: '2027-03-01T00:00:00Z', receiptDocumentId: 1 }, ...rest] };
    let finish = () => undefined as void;
    if (sending) void client.getMutationCache().build(client, { mutationFn: () => new Promise<void>((resolve) => (finish = resolve)), networkMode: 'always' }).execute(undefined);
    asked = [];
    await screen.run(() => socket.signal({ type: 'REPAID', contractId: LENDER_CONTRACT_ID, version: null }));
    if (sending) await screen.wait(700);
    await moveApp(screen, 'background');
    await screen.run(() => finish());
    await screen.wait(1_000);
    assert.deepEqual(asked, []);
    await moveApp(screen, 'active');
    assert.ok(await screen.until(() => title() !== before, 1_500), '새 값');
    assert.deepEqual([sockets.length, sockets[1].open], [2, false]);
  });
}
