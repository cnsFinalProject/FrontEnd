// F5c 갚을 약속 상세를 실제 화면과 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 탁유진(11번)
// 한 번에 갚는 약속(F6b 피그마 12.20 2316:34 s1, 2316:1050 b1, 2316:1236 b2): 목업 1050(오늘 12/17), 1051(12/14), 1052(12/18).
// 글 자체는 domain/contractDetail.test.ts 가 본다. 여기서는 화면이 그 글을 그리는지만 본다.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as DevState from '../../../store/devState.ts';
import { closeScreens, openScreen, query, real } from '../../connect/shared/testing/renderScreen.ts';

const { useDevState } = real<typeof DevState>('store/devState');

const ROUTE = { path: 'features/contract/shared/ContractDetailRoute', name: 'ContractDetailRoute' };
const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });

type ButtonProps = { label: string; faded?: boolean; onPress: () => void };
type BubbleProps = { title: string };

test.afterEach(async () => {
  await closeScreens();
  useDevState.getState().reset();
});

test('F6b s1 갚는 날: 말풍선 「오늘은 5만원⏎한 번에 갚는 날이에요」, 「한 번에 갚는 약속이에요」, 원장 「한 번에 갚기」, 버튼 「5만원 갚기」 → 갚기 주소', async () => {
  const screen = await openScreen(ROUTE, { contractId: 1050 }, newClient());
  assert.ok(await screen.until(() => screen.button('5만원 갚기') !== undefined));
  assert.equal((screen.parts('BubbleHeader')[0] as BubbleProps).title, '오늘은 5만원\n한 번에 갚는 날이에요');
  assert.ok(screen.has('한 번에 갚는 약속이에요'));
  assert.ok(screen.has('한 번에 갚기'));
  const repay = screen.button('5만원 갚기') as ButtonProps;
  assert.equal(repay.faded, false);
  await screen.run(() => repay.onPress());
  assert.deepEqual(screen.navigations.at(-1), { how: 'push', to: { pathname: '/contract/[id]/repay', params: { id: '1050' } } });
});

test('F6b b1 상환일 전: 「5만원 갚기」 흐림과 이유 「12/17(목)부터 갚을 수 있어요」', async () => {
  const screen = await openScreen(ROUTE, { contractId: 1051 }, newClient());
  assert.ok(await screen.until(() => screen.button('5만원 갚기') !== undefined));
  assert.equal((screen.button('5만원 갚기') as ButtonProps).faded, true);
  assert.ok(screen.has('12/17(목)부터 갚을 수 있어요'));
  assert.equal(screen.has('지금 갚으면 연체가 풀려요'), false);
});

test('F6b b2 연체 중: 「5만원 갚기」 켜짐과 버튼 위 「지금 갚으면 연체가 풀려요. 연체 수수료는 없어요.」', async () => {
  const screen = await openScreen(ROUTE, { contractId: 1052 }, newClient());
  assert.ok(await screen.until(() => screen.button('5만원 갚기') !== undefined));
  assert.equal((screen.button('5만원 갚기') as ButtonProps).faded, false);
  assert.ok(screen.has('지금 갚으면 연체가 풀려요. 연체 수수료는 없어요.'));
});
