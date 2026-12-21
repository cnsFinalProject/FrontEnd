// useMemoryDelete 를 실제 React 와 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts, 시험용 부품 testing/MemoryDeleteProbe).
// 대기열 규칙만 보는 것은 memoryDeleteQueue.test.ts. 주인 탁유진(4.5.1, PR #61 리뷰)

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as AssistantMock from '../../../../api/mock/fixtures/assistant.ts';
import type * as Toast from '../../../../ui/toast.ts';
import { closeScreens, openScreen, query, real } from '../../../connect/shared/testing/renderScreen.ts';

const { mockAssistantMemories, resetAssistantMock } = real<typeof AssistantMock>('api/mock/fixtures/assistant');
const { useToastStore } = real<typeof Toast>('ui/toast');

const PROBE = { path: 'features/contract/borrower/hooks/testing/MemoryDeleteProbe', name: 'MemoryDeleteProbe' };
const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });

type Probe = { hide: (memoryId: number) => void; hidden: readonly number[]; setOpen: (open: boolean) => void };
type Screen = Awaited<ReturnType<typeof openScreen>>;
const probe = (screen: Screen) => screen.parts('View').find((part) => part.probe) as unknown as Probe;
const stored = () => mockAssistantMemories(false).map((memory) => memory.memoryId);
/** 서버에 보낸 지우기 수 */
const sent = (client: ReturnType<typeof newClient>) => client.getMutationCache().getAll().length;

test.beforeEach(() => {
  resetAssistantMock();
  useToastStore.setState({ current: null });
});
test.afterEach(async () => {
  await closeScreens();
  useToastStore.setState({ current: null });
});

async function hideFirst() {
  const client = newClient();
  const screen = await openScreen(PROBE, {}, client);
  const memoryId = stored()[0];
  await screen.run(() => probe(screen).hide(memoryId));
  assert.deepEqual(probe(screen).hidden, [memoryId]);
  assert.equal(useToastStore.getState().current?.message, '기억한 답을 지웠어요');
  // 되돌리기 토스트(4초) 동안은 보내지 않는다
  await screen.wait(400);
  assert.equal(sent(client), 0);
  return { client, screen, memoryId };
}

test('s3 구역을 떠나면(「약속 상세로」) 기다리던 지우기를 바로 한 번 보내고 되돌리기 토스트를 닫는다', async () => {
  const { client, screen, memoryId } = await hideFirst();
  await screen.run(() => probe(screen).setOpen(false));
  assert.equal(useToastStore.getState().current, null);
  assert.equal(sent(client), 1);
  await screen.wait(400);
  assert.equal(stored().includes(memoryId), false);
  // 4초가 지나도 다시 보내지 않는다
  await screen.wait(4_000);
  assert.equal(sent(client), 1);
});

test('화면이 사라질 때도 기다리던 지우기를 바로 보낸다', async () => {
  const { client, screen, memoryId } = await hideFirst();
  await screen.close();
  assert.equal(useToastStore.getState().current, null);
  assert.equal(sent(client), 1);
  await new Promise((resolve) => setTimeout(resolve, 400));
  assert.equal(stored().includes(memoryId), false);
});
