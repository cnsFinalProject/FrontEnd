// 요청을 보내는 중에 나갔다 돌아온 협상 화면(F3b)을 실제 화면과 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 진성민
// 규칙만 보는 것은 hooks/negotiateFlowRules.test.ts.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as NegotiateMock from '../../../api/mock/fixtures/negotiate.ts';
import type * as DevState from '../../../store/devState.ts';
import { closeScreens, openScreen, query, real, setCanGoBack } from '../../connect/shared/testing/renderScreen.ts';

const { NEGOTIATE_SEED_IDS, resetNegotiateMock } = real<typeof NegotiateMock>('api/mock/fixtures/negotiate');
const { useDevState } = real<typeof DevState>('store/devState');
const { contractKeys } = real<{ contractKeys: { detail: (id: number) => readonly unknown[] } }>('api/contract');

const ROUTE = { path: 'features/negotiate/shared/NegotiateRoute', name: 'NegotiateRoute' };
const contractId = NEGOTIATE_SEED_IDS.lenderFirstOffer;
const queryKey = contractKeys.detail(contractId);
const ACTIONS = ['이 조건으로 합의', '역제안', '거절하기', '모르는 사람이에요'];

/** 받은 제안(F3b s1)에서 합의를 보내는 중에 나가고, 그 뒤 응답이 온 캐시: 무효화됐지만 읽는 중이 아님 */
async function leftWhileAgreeing() {
  resetNegotiateMock();
  const client = new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });
  const screen = await openScreen(ROUTE, { contractId }, client);
  assert.ok(await screen.until(() => screen.canPress('이 조건으로 합의')));
  await screen.press('이 조건으로 합의');
  const primary = screen.parts('Sheet').find((part) => part.visible)?.primary as { label: string; onPress: () => void };
  assert.equal(primary.label, '합의');
  await screen.run(primary.onPress);
  await screen.close();
  await screen.wait(400);
  const left = client.getQueryState(queryKey);
  assert.deepEqual([left?.status, left?.isInvalidated, left?.fetchStatus], ['success', true, 'idle']);
  return client;
}

test.afterEach(async () => {
  await closeScreens();
  useDevState.setState({ networkError: false });
});

test('F3b s1: 합의를 보내는 중에 나갔다 응답 뒤에 돌아오면 첫 다시 읽기까지 옛 버튼을 잠그고, 읽으면 서명으로 간다', async () => {
  const client = await leftWhileAgreeing();
  const screen = await openScreen(ROUTE, { contractId }, client);
  for (const label of ACTIONS) {
    assert.ok(screen.button(label), label);
    assert.equal(screen.canPress(label), false, label);
  }
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.deepEqual(screen.navigations[0], { how: 'replace', to: { pathname: '/contract/[id]/sign', params: { id: String(contractId) } } });
});

test('F3b s1: 그렇게 돌아와 못 읽으면 잠긴 채 남지 않고 「불러오지 못했어요」, 다시 불러오면 이어진다', async () => {
  const client = await leftWhileAgreeing();
  useDevState.setState({ networkError: true });
  const screen = await openScreen(ROUTE, { contractId }, client);
  assert.equal(screen.canPress('이 조건으로 합의'), false);
  const notice = () => screen.parts('Sheet').find((part) => part.visible && part.title === '불러오지 못했어요');
  assert.ok(await screen.until(() => notice() !== undefined));
  useDevState.setState({ networkError: false });
  await screen.run((notice()?.primary as { onPress: () => void }).onPress);
  assert.ok(await screen.until(() => screen.navigations.length > 0));
});

test('주소로 바로 열었는데 처음 읽기가 실패하면 앱바 뒤로는 홈. 앞 화면이 있으면 그리로(Page 기본값)', async () => {
  resetNegotiateMock();
  useDevState.setState({ networkError: true });
  for (const stacked of [false, true]) {
    setCanGoBack(stacked);
    const screen = await openScreen(ROUTE, { contractId }, new query.QueryClient({ defaultOptions: { queries: { retry: false } } }));
    // 불러오는 중에도 나갈 수 있다
    assert.equal(screen.parts('Page')[0].onBack === undefined, stacked);
    assert.ok(await screen.until(() => screen.canPress('다시 불러오기')));
    assert.equal(screen.parts('Page')[0].onBack === undefined, stacked);
    if (!stacked) {
      await screen.back();
      assert.deepEqual(screen.navigations, [{ how: 'dismissTo', to: '/(tabs)/home' }]);
    }
    await screen.close();
  }
});
