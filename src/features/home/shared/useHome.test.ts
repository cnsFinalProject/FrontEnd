// 홈의 「다시 불러오기」와 당겨서 새로 읽기(둘 다 useHome 의 refetch)가 인사말 이름(API-USR-19)까지 다시 읽는지
// 실제 React 와 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts, 시험용 부품 testing/HomeProbe). 주인 탁유진 (4.2.2)

import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';

import type * as UserMock from '../../../api/mock/fixtures/user.ts';
import type * as DevState from '../../../store/devState.ts';
import { closeScreens, openScreen, query, real } from '../../connect/shared/testing/renderScreen.ts';

const { useDevState } = real<typeof DevState>('store/devState');
const userMock = real<{ -readonly [K in keyof typeof UserMock]: (typeof UserMock)[K] }>('api/mock/fixtures/user');
const { mockMe } = userMock;

type Probe = { cards: number | null; firstName: string | null; failed: boolean; refetch: () => Promise<boolean> };
type Screen = Awaited<ReturnType<typeof openScreen>>;
const probe = (screen: Screen) => screen.parts('View').find((part) => part.probe) as unknown as Probe;

/** 내 정보를 읽은 횟수. broken 이면 읽을 때마다 실패 */
let reads: number;
let broken: boolean;
/** 지금 화면의 읽기 저장소(openHome 이 만듦) */
let client: InstanceType<typeof query.QueryClient>;

beforeEach(() => {
  reads = 0;
  broken = false;
  userMock.mockMe = (flags) => {
    reads += 1;
    if (broken) throw { code: 'HTTP_500', message: '잠시 뒤 다시 해 주세요.', status: 500 };
    return mockMe(flags);
  };
});
afterEach(async () => {
  await closeScreens();
  userMock.mockMe = mockMe;
  useDevState.getState().reset();
});

/** 홈을 열어 읽기가 모두 끝날 때까지(성공이든 실패든) 기다린다 */
async function openHome(): Promise<Screen> {
  client = new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });
  const screen = await openScreen({ path: 'features/home/shared/testing/HomeProbe', name: 'HomeProbe' }, {}, client);
  assert.ok(await screen.until(() => client.isFetching() === 0 && (probe(screen).failed || probe(screen).cards !== null)));
  await screen.wait(0); // 마지막 답이 화면에 그려진 뒤(알림은 답보다 한 박자 늦다)
  return screen;
}

/** 다시 읽고, 돌려준 값(목록과 요약이 둘 다 됐는지)을 준다. 이름은 그 뒤에 올 수 있어 읽기가 모두 끝날 때까지 기다린다 */
async function refetch(screen: Screen): Promise<boolean | undefined> {
  let result: boolean | undefined;
  let started = 0;
  await screen.run(() => {
    void probe(screen).refetch().then((ok) => (result = ok));
    started = client.isFetching();
  });
  assert.ok(started >= 2, '목록과 요약을 다시 읽기 시작했다');
  assert.ok(await screen.until(() => result !== undefined && client.isFetching() === 0));
  await screen.wait(0); // 마지막 답이 화면에 그려진 뒤
  return result;
}

test('처음 열 때 약속도 이름도 못 읽었으면, 다시 불러오기가 둘 다 다시 읽는다', async () => {
  useDevState.setState({ networkError: true });
  const screen = await openHome();
  assert.deepEqual([probe(screen).failed, probe(screen).firstName], [true, null]);
  useDevState.setState({ networkError: false });
  assert.equal(await refetch(screen), true);
  assert.ok(probe(screen).cards);
  assert.equal(probe(screen).firstName, '도윤');
});

test('이름만 못 읽었어도 다시 읽는다. 이름이 또 실패해도 목록과 요약이 됐으면 됐다고 답한다', async () => {
  broken = true;
  const screen = await openHome();
  assert.equal(probe(screen).firstName, null);
  assert.equal(await refetch(screen), true);
  assert.deepEqual([reads, probe(screen).firstName], [2, null]);
  broken = false;
  assert.equal(await refetch(screen), true);
  assert.deepEqual([reads, probe(screen).firstName], [3, '도윤']);
});

test('이름이 이미 있으면 내 정보를 더 부르지 않는다. 목록이나 요약이 실패하면 전처럼 안 됐다고 답한다', async () => {
  const screen = await openHome();
  assert.equal(probe(screen).firstName, '도윤');
  assert.equal(await refetch(screen), true);
  useDevState.setState({ networkError: true });
  assert.equal(await refetch(screen), false);
  assert.deepEqual([reads, probe(screen).firstName], [1, '도윤']);
});
