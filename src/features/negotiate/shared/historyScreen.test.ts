// 협상 기록 F3e 를 실제 화면과 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 진성민
// 글과 줄 규칙은 hooks/historyView.test.ts.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as NegotiateMock from '../../../api/mock/fixtures/negotiate.ts';
import type * as DevState from '../../../store/devState.ts';
import type { Contract } from '../../../types/index.ts';
import { closeScreens, openScreen, query, real } from '../../connect/shared/testing/renderScreen.ts';

const { NEGOTIATE_SEED_IDS: SEED, resetNegotiateMock } = real<typeof NegotiateMock>('api/mock/fixtures/negotiate');
const { useDevState } = real<typeof DevState>('store/devState');
const { contractKeys, getContract } = real<{
  contractKeys: { detail: (id: number) => readonly unknown[] };
  getContract: (id: number) => Promise<Contract>;
}>('api/contract');

const ROUTE = { path: 'features/negotiate/shared/F3eHistory', name: 'F3eHistory' };
const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });

test.beforeEach(() => resetNegotiateMock());
test.afterEach(async () => {
  await closeScreens();
  useDevState.setState({ networkError: false });
  query.onlineManager.setOnline(true);
});

test('끝난 협상: 기록과 마지막 조건, 「홈으로」는 두 번 눌러도 한 번', async () => {
  const screen = await openScreen(ROUTE, { contractId: SEED.endedRejectedByPeer }, newClient());
  assert.ok(screen.has('불러오는 중이에요'));
  assert.ok(await screen.until(() => screen.has('마지막 조건')));
  for (const text of ['1차 제안', '2차 역제안', '협상이 끝났어요', '합의 안 됨', '바뀜']) assert.ok(screen.has(text), text);
  // 끝난 이유는 적지 않는다
  assert.equal(screen.has('거절'), false);
  await screen.press('홈으로');
  await screen.press('홈으로');
  assert.deepEqual(screen.navigations, [{ how: 'dismissTo', to: '/(tabs)/home' }]);
});

test('맺은 약속: 「차용증으로 돌아가기」는 열었던 화면으로', async () => {
  const screen = await openScreen(ROUTE, { contractId: SEED.recordAgreed }, newClient());
  assert.ok(await screen.until(() => screen.has('합의한 조건')));
  assert.ok(screen.has('이하린님이 합의했어요'));
  assert.equal(screen.has('지워져요'), false);
  await screen.press('차용증으로 돌아가기');
  assert.deepEqual(screen.navigations, [{ how: 'back' }]);
});

test('상대가 거둔 제안은 그리지 않는다', async () => {
  const screen = await openScreen(ROUTE, { contractId: SEED.recordWithdrawn }, newClient());
  assert.ok(await screen.until(() => screen.has('거둔 역제안')));
  assert.equal(screen.has('3차'), false);
  assert.equal(screen.has('월급날'), false);
});

test('a1: 지우는 날이 지났으면 기록을 부르지 않고 알림창만 띄운다', async () => {
  const client = newClient();
  const screen = await openScreen(ROUTE, { contractId: SEED.recordPurged }, client);
  assert.ok(await screen.until(() => screen.sheet() !== undefined));
  assert.equal(screen.sheet()?.title, '협상 기록이 지워졌어요');
  const reads = client.getQueryCache().findAll({ queryKey: ['negotiate'] });
  assert.ok(reads.every((item) => item.state.dataUpdatedAt === 0 && item.state.fetchStatus === 'idle'));
  await screen.run((screen.sheet()?.primary as { onPress: () => void }).onPress);
  assert.deepEqual(screen.navigations, [{ how: 'dismissTo', to: '/(tabs)/home' }]);
});

test('못 읽으면 「다시 불러오기」, 다시 읽으면 이어진다', async () => {
  useDevState.setState({ networkError: true });
  const screen = await openScreen(ROUTE, { contractId: SEED.endedRejectedByMe }, newClient());
  assert.ok(await screen.until(() => screen.canPress('다시 불러오기')));
  useDevState.setState({ networkError: false });
  await screen.press('다시 불러오기');
  assert.ok(await screen.until(() => screen.has('마지막 조건')));
});

test('상세는 읽었는데 기록만 못 읽어도 「다시 불러오기」로 기록을 읽는다', async () => {
  const client = newClient();
  const contractId = SEED.endedRejectedByMe;
  client.setQueryData(contractKeys.detail(contractId), await getContract(contractId));
  useDevState.setState({ networkError: true });
  const screen = await openScreen(ROUTE, { contractId }, client);
  assert.ok(await screen.until(() => screen.canPress('다시 불러오기')));
  useDevState.setState({ networkError: false });
  await screen.press('다시 불러오기');
  assert.ok(await screen.until(() => screen.has('마지막 조건')));
});

test('오프라인이어도 불러오는 중에 멈추지 않는다', async () => {
  query.onlineManager.setOnline(false);
  useDevState.setState({ networkError: true });
  const screen = await openScreen(ROUTE, { contractId: SEED.endedRejectedByMe }, newClient());
  assert.ok(await screen.until(() => screen.has('불러오지 못했어요')));
});

test('아직 협상 중인 약속의 주소면 협상 화면으로 한 번만 보낸다', async () => {
  const contractId = SEED.borrowerCountered;
  const screen = await openScreen(ROUTE, { contractId }, newClient());
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  await screen.wait(400);
  assert.deepEqual(screen.navigations, [{ how: 'replace', to: { pathname: '/contract/[id]/negotiate', params: { id: String(contractId) } } }]);
});

test('캐시에 협상 중으로 남아 있어도 다시 읽어 끝났으면 다른 화면으로 보내지 않는다', async () => {
  const client = newClient();
  const contractId = SEED.endedRejectedByPeer;
  const ended = await getContract(contractId);
  client.setQueryData(contractKeys.detail(contractId), { ...ended, status: 'NEGOTIATING', endReason: null });
  await client.invalidateQueries({ queryKey: contractKeys.detail(contractId) });
  const screen = await openScreen(ROUTE, { contractId }, client);
  assert.ok(await screen.until(() => screen.has('마지막 조건')));
  assert.deepEqual(screen.navigations, []);
});

test('그 다시 읽기가 실패해도 옛 상태로 보내지 않고 「불러오지 못했어요」', async () => {
  const client = newClient();
  const contractId = SEED.endedRejectedByPeer;
  client.setQueryData(contractKeys.detail(contractId), { ...(await getContract(contractId)), status: 'NEGOTIATING', endReason: null });
  await client.invalidateQueries({ queryKey: contractKeys.detail(contractId) });
  useDevState.setState({ networkError: true });
  const screen = await openScreen(ROUTE, { contractId }, client);
  assert.ok(await screen.until(() => screen.has('불러오지 못했어요')));
  assert.deepEqual(screen.navigations, []);
});

test('없는 약속', async () => {
  const screen = await openScreen(ROUTE, { contractId: 999_999 }, newClient());
  assert.ok(await screen.until(() => screen.has('약속을 찾을 수 없어요')));
  assert.ok(screen.canPress('홈으로'));
});
