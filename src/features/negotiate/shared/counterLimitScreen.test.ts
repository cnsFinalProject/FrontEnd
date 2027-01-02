// 역제안을 보냈는데 그사이 5번을 다 쓴 때(COUNTER_LIMIT_EXCEEDED)를 실제 화면(F3a, F3b)과 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 진성민
// 약속은 깨지지 않는다(F-CTR-12): 알림창 하나 뒤 받은 제안으로 돌아가 합의하거나 거절한다.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as Client from '../../../api/client.ts';
import type * as NegotiateMock from '../../../api/mock/fixtures/negotiate.ts';
import type * as DevState from '../../../store/devState.ts';
import { closeScreens, openScreen, query, real } from '../../connect/shared/testing/renderScreen.ts';

const mock = real<{ -readonly [K in keyof typeof NegotiateMock]: (typeof NegotiateMock)[K] }>('api/mock/fixtures/negotiate');
const { NEGOTIATE_SEED_IDS: SEED, getNegotiateContract, resetNegotiateMock, sendOffer, simulateNegotiatePeer } = mock;
const { apiError } = real<typeof Client>('api/client');
const { getDevFlags, useDevState } = real<typeof DevState>('store/devState');

const ROUTE = { path: 'features/negotiate/shared/NegotiateRoute', name: 'NegotiateRoute' };
const TITLE = '역제안을 더 보낼 수 없어요';
const SIDES = [
  ['F3a', SEED.borrowerCountered],
  ['F3b', SEED.lenderThirdOffer],
] as const;

type Screen = Awaited<ReturnType<typeof openScreen>>;
type SheetProps = { title: string; body: string; primary: { label: string; onPress: () => void }; secondary?: { label: string; onPress: () => void } };
const sheets = (screen: Screen) => screen.parts('Sheet').filter((part) => part.visible) as unknown as SheetProps[];

/** 남은 수가 있다고 알고 역제안 확인창까지 연 뒤, 그사이 5번을 다 쓴 것으로 보내기. meanwhile = 서버가 거절하는 순간에 더 할 일 */
async function sendTooLate(contractId: number, meanwhile: () => void = () => undefined) {
  const client = new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });
  const screen = await openScreen(ROUTE, { contractId }, client);
  assert.ok(await screen.until(() => screen.canPress('역제안')));
  await screen.press('역제안');
  await screen.press('역제안 보내기');
  assert.equal(sheets(screen).length, 1);
  useDevState.setState({ counterUsedUp: true });
  mock.sendOffer = (...args) => {
    try {
      return sendOffer(...args);
    } finally {
      meanwhile();
    }
  };
  await screen.run(sheets(screen)[0].primary.onPress);
  return screen;
}

test.beforeEach(() => resetNegotiateMock());
test.afterEach(async () => {
  await closeScreens();
  useDevState.setState({ counterUsedUp: false });
  mock.sendOffer = sendOffer;
  mock.getNegotiateContract = getNegotiateContract;
});

for (const [name, contractId] of SIDES) {
  test(`${name}: 깨졌다고 하지 않고 알림창 하나, 「받은 제안 보기」면 받은 제안에서 합의와 거절을 할 수 있다`, async () => {
    const screen = await sendTooLate(contractId);
    assert.ok(await screen.until(() => sheets(screen)[0]?.title === TITLE));
    assert.equal(sheets(screen).length, 1);
    const [sheet] = sheets(screen);
    assert.equal(sheet.body, '두 분이 역제안 5번을 다 썼어요.\n받은 제안에 합의하거나 거절해 주세요.');
    assert.equal(sheet.primary.label, '받은 제안 보기');
    await screen.run(sheet.primary.onPress);
    // 이어서 다른 알림창이 저절로 뜨지 않는다
    assert.deepEqual(sheets(screen), []);
    assert.equal(screen.canPress('이 조건으로 합의'), true);
    assert.equal(screen.canPress('거절하기'), true);
    assert.equal(getNegotiateContract(contractId, getDevFlags())?.status, 'NEGOTIATING');
    await screen.press('이 조건으로 합의');
    await screen.run(sheets(screen)[0].primary.onPress);
    assert.ok(await screen.until(() => screen.navigations.length > 0));
    assert.deepEqual(screen.navigations, [{ how: 'replace', to: { pathname: '/contract/[id]/sign', params: { id: String(contractId) } } }]);
  });

  test(`${name}: 그 뒤 다시 읽지 못하면 알림창을 두고 「다시 불러오기」와 「홈으로」, 읽히면 받은 제안으로`, async () => {
    const screen = await sendTooLate(contractId, () => {
      mock.getNegotiateContract = () => {
        throw apiError('NETWORK_ERROR', '인터넷 연결을 확인해 주세요.', 0);
      };
    });
    assert.ok(await screen.until(() => sheets(screen)[0]?.title === TITLE));
    await screen.run(sheets(screen)[0].primary.onPress);
    assert.ok(await screen.until(() => sheets(screen)[0]?.primary.label === '다시 불러오기'));
    assert.deepEqual([sheets(screen).length, sheets(screen)[0].title, sheets(screen)[0].secondary?.label], [1, TITLE, '홈으로']);
    mock.getNegotiateContract = getNegotiateContract;
    await screen.run(sheets(screen)[0].primary.onPress);
    assert.ok(await screen.until(() => sheets(screen).length === 0));
    assert.equal(screen.canPress('이 조건으로 합의'), true);
  });

  test(`${name}: 그사이 협상이 끝났으면 「협상이 끝났어요」 하나만`, async () => {
    const screen = await sendTooLate(contractId, () => simulateNegotiatePeer(contractId, 'expire', getDevFlags()));
    assert.ok(await screen.until(() => sheets(screen)[0]?.title === '협상이 끝났어요'));
    assert.equal(sheets(screen).length, 1);
  });
}
