// 실시간 연결을 실제 stompjs 와 가짜 웹소켓, 가짜 시계로 돌려 본다(testing/fakeSocket.ts), 주인 탁유진 (4.1.5)

import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';

import type { TokenPair } from '../types/index.ts';
import { createRealtime, realtimeUrl, retryDelay } from './realtime.ts';
import { clearTokens, configureSessionStorage, createMemoryStorage, currentLogin, getDeviceId, renewTokensIf, saveTokens } from './session.ts';
import { installFakeSocket, restoreSocket, sockets } from './testing/fakeSocket.ts';

const URL_WS = 'wss://api.example.com/ws';
const pair = (name: string): TokenPair => ({
  accessToken: `${name}-access`,
  accessTokenExpiresAt: '2027-02-19T10:15:00+09:00',
  refreshToken: `${name}-refresh`,
  refreshTokenExpiresAt: '2027-03-05T10:00:00+09:00',
});
const settle = () => new Promise<void>((resolve) => setImmediate(resolve));
/** 시계를 돌린다. 사이사이 약속(promise)이 끝나게 둔다 */
async function pass(ms: number): Promise<void> {
  await settle();
  for (let left = ms; left > 0; left -= 500) {
    mock.timers.tick(Math.min(500, left));
    await settle();
  }
}

const logs: unknown[][] = [];
const LOGS = ['log', 'warn', 'error', 'info', 'debug'] as const;
/** 한 일을 일어난 차례대로 */
let events: string[];
let askServer: () => Promise<unknown>;
let realtime: ReturnType<typeof createRealtime>;

beforeEach(async () => {
  configureSessionStorage(createMemoryStorage());
  await saveTokens(pair('old'), 'ACTIVE');
  installFakeSocket();
  mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
  mock.method(Math, 'random', () => 0);
  logs.length = 0;
  for (const name of LOGS) mock.method(console, name, (...args: unknown[]) => logs.push(args));
  events = [];
  askServer = async () => events.push('ask');
  realtime = createRealtime({
    url: URL_WS,
    onReady: () => events.push(`ready ${sockets.at(-1)?.sent.some((frame) => frame.startsWith('SUBSCRIBE'))}`),
    onMessage: (body) => events.push(body),
    askServer: () => askServer(),
  });
});
afterEach(async () => {
  realtime.stop();
  mock.timers.reset();
  mock.restoreAll();
  restoreSocket();
  await clearTokens();
  assert.deepEqual(logs, [], '콘솔에 아무것도 남기지 않는다');
});

async function connected() {
  realtime.start();
  await settle();
  sockets.at(-1)!.accept();
  await settle();
  return sockets.at(-1)!;
}

test('주소: https 는 wss, http 는 ws 이고 /api/v1 이 붙지 않는다. 토큰을 보내면 안 되는 주소면 null', () => {
  assert.equal(realtimeUrl('https://api.example.com', false), 'wss://api.example.com/ws');
  assert.equal(realtimeUrl('http://192.168.0.12:8080', true), 'ws://192.168.0.12:8080/ws');
  assert.equal(realtimeUrl('http://192.168.0.12:8080', false), null);
  assert.equal(realtimeUrl('http://api.example.com', true), null);
  assert.equal(realtimeUrl('', true), null);
});

test('다시 잇는 간격은 1~5초, 다섯 번 이어 실패하면 30초까지 늘고 더는 늘지 않는다', () => {
  assert.deepEqual([retryDelay(1, 0), retryDelay(1, 1), retryDelay(5, 0), retryDelay(5, 1)], [1_000, 5_000, 1_000, 5_000]);
  assert.deepEqual([retryDelay(6, 0), retryDelay(8, 0.5), retryDelay(10, 1), retryDelay(99, 1)], [6_000, 18_000, 30_000, 30_000]);
});

test('토큰과 기기 번호는 연결 요청 헤더로만 간다. 구독을 먼저 하고 다시 읽는다', async () => {
  const socket = await connected();
  assert.equal(socket.url, URL_WS);
  assert.deepEqual(socket.headers, { Authorization: 'Bearer old-access', 'X-Device-Id': await getDeviceId() });
  assert.deepEqual(events, ['ready true']);
  const [connect, subscribe] = socket.sent;
  assert.match(connect, /^CONNECT\n/);
  assert.match(connect, /heart-beat:10000,10000/);
  assert.match(subscribe, /destination:\/user\/queue\/signals/);
  assert.doesNotMatch(socket.sent.join(), /old-access|old-refresh/);
  assert.doesNotMatch(socket.sent.join(), new RegExp(await getDeviceId()));
  socket.signal({ type: 'OFFER_SENT', contractId: 7, version: 3 });
  assert.equal(events.at(-1), '{"type":"OFFER_SENT","contractId":7,"version":3}');
});

test('이어졌거나 잇는 중에 다시 시작해도 연결은 하나', async () => {
  realtime.start();
  realtime.start();
  await settle();
  realtime.start();
  await settle();
  assert.equal(sockets.length, 1);
  sockets[0].accept();
  await settle();
  realtime.start();
  await pass(15_000);
  assert.equal(sockets.length, 1);
});

test('끊기면 간격을 두고 새 토큰을 읽어 다시 잇는다. 그 뒤 다시 읽는다', async () => {
  const first = await connected();
  const login = (await currentLogin())!;
  await renewTokensIf(login.generation, pair('new'));
  first.lose();
  await pass(500);
  assert.equal(sockets.length, 1);
  await pass(500);
  assert.equal(sockets.length, 2);
  assert.equal(sockets[1].headers.Authorization, 'Bearer new-access');
  sockets[1].accept();
  await settle();
  assert.deepEqual(events, ['ready true', 'ready true']);
  first.signal('늦은 소식');
  assert.equal(events.length, 2);
});

test('이어서 실패하면 간격이 늘고, 다시 앞으로 오면(start) 바로 잇는다', async () => {
  realtime.start();
  await settle();
  const waits: number[] = [];
  for (let i = 0; i < 7; i += 1) {
    const before = sockets.length;
    sockets.at(-1)!.lose();
    let waited = 0;
    while (sockets.length === before) {
      await pass(500);
      waited += 500;
    }
    waits.push(waited);
  }
  assert.deepEqual(waits, [1_000, 1_000, 1_000, 1_000, 1_000, 6_000, 11_000]);
  // 까닭을 못 알아봐도 다섯 번에 한 번은 로그인을 물어본다
  assert.deepEqual(events, ['ask']);
  sockets.at(-1)!.lose();
  await settle();
  const before = sockets.length;
  realtime.start();
  await settle();
  assert.equal(sockets.length, before + 1);
});

test('이어지자마자 끊기는 일이 되풀이되면 간격이 늘고, 10초 넘게 이어졌으면 처음 간격으로 돌아온다', async () => {
  await connected();
  for (let i = 0; i < 5; i += 1) {
    sockets.at(-1)!.lose();
    await pass(1_000);
    sockets.at(-1)!.accept();
    await settle();
  }
  assert.equal(sockets.length, 6);
  sockets.at(-1)!.lose();
  await pass(5_500);
  assert.equal(sockets.length, 6);
  await pass(500);
  assert.equal(sockets.length, 7);
  sockets.at(-1)!.accept();
  await pass(10_000);
  sockets.at(-1)!.lose();
  await pass(1_000);
  assert.equal(sockets.length, 8);
});

test('401 로 거절되면 서버에 한 번 물어본 뒤(재발급) 새 토큰으로 잇는다. 로그인은 그대로 둔다', async () => {
  askServer = async () => {
    events.push('ask');
    await renewTokensIf((await currentLogin())!.generation, pair('new'));
  };
  realtime.start();
  await settle();
  sockets[0].lose("Expected HTTP 101 response but was '401 Unauthorized'");
  await pass(1_000);
  assert.deepEqual(events, ['ask']);
  assert.equal(sockets.length, 2);
  assert.equal(sockets[1].headers.Authorization, 'Bearer new-access');
  // 물어본 요청이 실패해도 멈추지 않고 다시 잇는다
  askServer = async () => Promise.reject(new Error('NETWORK_ERROR'));
  sockets[1].lose('received bad response code from server: 401.');
  await pass(1_000);
  assert.equal(sockets.length, 3);
  assert.ok(await currentLogin());
});

test('끊으면 바로 닫히고 다시 잇지 않는다. 잇는 중이던 연결이 늦게 열려도 닫고 아무것도 읽지 않는다', async () => {
  const socket = await connected();
  realtime.stop();
  assert.equal(socket.open, false);
  realtime.start();
  await settle();
  realtime.stop();
  sockets[1].accepted();
  assert.equal(sockets[1].open, false);
  assert.deepEqual(sockets[1].sent, []);
  // 토큰을 읽는 사이 끊으면 연결을 만들지 않는다
  realtime.start();
  realtime.stop();
  await pass(60_000);
  assert.equal(sockets.length, 2);
  assert.deepEqual(events, ['ready true']);
});

test('계정이 바뀌면 앞 연결의 늦은 소식을 버린다', async () => {
  const socket = await connected();
  await saveTokens(pair('other'), 'ACTIVE');
  socket.signal({ type: 'REPAID', contractId: 7, version: null });
  assert.deepEqual(events, ['ready true']);
});

test('로그인이 없으면 잇지 않는다', async () => {
  await clearTokens();
  realtime.start();
  await pass(60_000);
  assert.equal(sockets.length, 0);
});

test('안 이어지거나, 서버가 STOMP 오류를 주거나, 심장 소리가 멎으면 닫고 다시 잇는다', async () => {
  realtime.start();
  await pass(10_000);
  await pass(1_000);
  assert.equal(sockets.length, 2, '10초 동안 답 없음');
  sockets[0].accepted();
  assert.equal(sockets[0].open, false, '늦게 열린 앞 연결');
  sockets[1].accept();
  await settle();
  sockets[1].frame('ERROR', { message: '거절' });
  assert.equal(sockets[1].open, false);
  await pass(1_000);
  assert.equal(sockets.length, 3, 'STOMP 오류');
  sockets[2].accept();
  await pass(40_000);
  assert.ok(sockets[2].sent.includes('\n'), '앱도 심장 소리를 보낸다');
  assert.equal(sockets[2].open, false);
  assert.equal(sockets.length, 4, '심장 소리 멎음');
});
