// 기억한 답 고치기(API-AI-10)가 진짜 서버로 보내는 것과 응답을 쓰는 방법. 주인 탁유진
// client.ts 는 읽을 때 목업 여부를 정하므로 값을 넣은 뒤에 화면을 읽는다(assistantConsent.test.ts 와 같은 방식). 창의 규칙은 F5cBorrowerDetail.test.ts

import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';

import { closeScreens, openScreen, query, real } from '../features/connect/shared/testing/renderScreen.ts';
import type * as Session from '../lib/session.ts';
import type { TokenPair } from '../types/index.ts';
import type * as AssistantApi from './assistant.ts';

process.env.EXPO_PUBLIC_USE_MOCK = '0';
process.env.EXPO_PUBLIC_API_BASE_URL = 'https://api.example.com';

const { assistantKeys } = real<typeof AssistantApi>('api/assistant');
const session = real<typeof Session>('lib/session');

// 서버의 번호는 UUID 글자다(src/api/MISSING.md 「기억한 답 번호의 형식」). 뒤의 / 는 주소에 그대로 들어가지 않는지 본다
const ID = '0b8f2c1e-5a77-4a5e-9a54-1f0e6b8d9c21/x' as unknown as number;
const memory = (memoryId: number, value: string) => ({ memoryId, lenderName: null, question: '돈이 들어오는 날', value, updatedAt: '2027-02-01T00:10:00Z' });
const pair: TokenPair = { accessToken: 'b-access', accessTokenExpiresAt: '2099-01-01T00:00:00Z', refreshToken: 'b-refresh', refreshTokenExpiresAt: '2099-01-01T00:00:00Z' };

const originalFetch = globalThis.fetch;
let sent: { url: string; method?: string; body: unknown }[];
/** 서버가 답하기 전에 할 일 */
let beforeAnswer: () => Promise<void>;

beforeEach(() => {
  session.configureSessionStorage(session.createMemoryStorage());
  sent = [];
  beforeAnswer = async () => undefined;
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    sent.push({ url: String(url), method: init?.method, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    await beforeAnswer();
    return new Response(JSON.stringify({ memoryId: ID, value: '매달 10일 [가림]', updatedAt: '2027-02-03T00:00:00Z' }), { status: 200 });
  }) as typeof fetch;
});
afterEach(async () => {
  await closeScreens();
  await session.clearTokens();
  globalThis.fetch = originalFetch;
});

/** 창을 열고 「 매달 10일 01012345678 」로 고쳐 저장한다(가짜 번호) */
async function save() {
  const client = new query.QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { gcTime: Infinity } } });
  client.setQueryData(assistantKeys.memories, [memory(ID, '매달 5일'), memory(502, '네')]);
  let closed = false;
  const props = { memory: memory(ID, '매달 5일'), onClose: () => (closed = true) };
  const screen = await openScreen({ path: 'features/contract/borrower/parts/MemoryEditSheet', name: 'MemoryEditSheet' }, props, client);
  await screen.run(() => (screen.parts('TextInput')[0] as { onChangeText: (text: string) => void }).onChangeText(' 매달 10일 01012345678 '));
  await screen.press('이 답으로 저장');
  assert.ok(await screen.until(() => closed));
  /** 요청이 끝나고 창이 아직 떠 있을 때의 요청 기록 */
  const [{ state }] = client.getMutationCache().getAll();
  const values = client.getQueryData<{ value: string }[]>(assistantKeys.memories)?.map(({ value }) => value);
  return { client, screen, state, values, stale: client.getQueryState(assistantKeys.memories)?.isInvalidated };
}

test('PUT 으로 빈칸을 뗀 답만 보내고 번호는 받은 그대로 주소에 넣는다. 목록에는 서버가 준 값을 쓰고 다시 읽는다', async () => {
  const { client, screen, state, values, stale } = await save();
  assert.deepEqual(sent, [{ url: `https://api.example.com/api/v1/assistant/memories/${encodeURIComponent(String(ID))}`, method: 'PUT', body: { value: '매달 10일 01012345678' } }]);
  assert.deepEqual(values, ['매달 10일 [가림]', '네']);
  assert.equal(stale, true);
  const { value } = state.variables as { value: () => string };
  assert.throws(() => value(), '요청 기록에 적은 답이 남지 않는다');
  assert.equal(state.data, undefined, '서버가 준 답도 남지 않는다');
  await screen.close();
  await screen.wait(20);
  assert.equal(client.getMutationCache().getAll().length, 0, '창이 사라지면 요청 기록도 비운다');
});

test('보낸 뒤 계정이 바뀌면 늦게 온 응답으로 목록을 고치지도, 다시 읽지도 않는다', async () => {
  beforeAnswer = () => session.saveTokens(pair, 'ACTIVE');
  const { values, stale } = await save();
  assert.deepEqual(values, ['매달 5일', '네']);
  assert.equal(stale, false);
});
